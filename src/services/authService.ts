import { SystemUser, UserRole } from '../types';
import { supabase } from './supabaseClient';

const LEGACY_KEYS = ['cpem_auth_current_user_v1', 'cpem_system_users_v1'];

function cleanLegacyLocalStorage() {
  if (typeof window === 'undefined' || !window.localStorage) return;
  for (const key of LEGACY_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore storage errors
    }
  }
}

function mapDbUser(row: any): SystemUser {
  return {
    id: String(row.user_id ?? row.id ?? row.auth_uid ?? ''),
    email: String(row.email || '').trim().toLowerCase(),
    displayName: String(row.displayName || row.displayname || row.email || 'Usuario'),
    role: (row.role || 'visitante') as UserRole,
    active: row.active !== false,
    createdAt: row.createdAt || row.createdat || new Date().toISOString(),
    lastLogin: row.lastLogin || row.lastlogin || undefined,
  };
}

class AuthService {
  private currentUser: SystemUser | null = null;
  private users: SystemUser[] = [];
  private listeners: Set<() => void> = new Set();
  private initPromise: Promise<SystemUser | null> | null = null;
  private authSubscriptionInitialized = false;

  constructor() {
    cleanLegacyLocalStorage();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    this.listeners.forEach((l) => {
      try {
        l();
      } catch (err) {
        console.warn('Auth listener error:', err);
      }
    });
  }

  private attachAuthListener() {
    if (this.authSubscriptionInitialized) return;
    this.authSubscriptionInitialized = true;

    supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        this.currentUser = null;
        this.notifyListeners();
        return;
      }

      // Synchronize profile in background when auth session updates
      this.resolveSessionUser(session.user.id, session.user.email || '').then((resolved) => {
        this.currentUser = resolved;
        if (resolved?.role === 'superadmin') {
          this.refreshUsersFromSupabase().catch(() => {});
        }
        this.notifyListeners();
      });
    });
  }

  private async resolveSessionUser(authUid: string, email: string): Promise<SystemUser | null> {
    if (!authUid && !email) return null;

    // 1. Prefer SECURITY DEFINER RPC that links auth_uid and returns profile atomically
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc('get_my_user_profile');
      if (!rpcError && rpcData) {
        const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
        if (row) {
          const mapped = mapDbUser(row);
          if (!mapped.active) return null;
          return mapped;
        }
      }
    } catch {
      // Fallback to direct query if RPC isn't deployed yet
    }

    // 2. Direct table lookup (by auth_uid first, then email)
    if (authUid) {
      const { data: byUid } = await supabase
        .from('users')
        .select('*')
        .eq('auth_uid', authUid)
        .maybeSingle();
      if (byUid) {
        const mapped = mapDbUser(byUid);
        return mapped.active ? mapped : null;
      }
    }

    if (email) {
      const { data: byEmail } = await supabase
        .from('users')
        .select('*')
        .ilike('email', email.trim())
        .maybeSingle();
      if (byEmail) {
        const mapped = mapDbUser(byEmail);
        return mapped.active ? mapped : null;
      }
    }

    return null;
  }

  public async initialize(): Promise<SystemUser | null> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      this.attachAuthListener();
      try {
        const { data } = await supabase.auth.getSession();
        const sessionUser = data?.session?.user;
        if (sessionUser) {
          const resolved = await this.resolveSessionUser(
            sessionUser.id,
            sessionUser.email || ''
          );
          this.currentUser = resolved;
          if (!resolved) {
            await supabase.auth.signOut().catch(() => {});
          } else if (resolved.role === 'superadmin') {
            await this.refreshUsersFromSupabase();
          }
        } else {
          this.currentUser = null;
        }
      } catch (err) {
        console.warn('Error initializing Supabase Auth session:', err);
        this.currentUser = null;
      }
      this.notifyListeners();
      return this.currentUser;
    })();

    return this.initPromise;
  }

  public getCurrentUser(): SystemUser | null {
    return this.currentUser;
  }

  public isAuthenticated(): boolean {
    return this.currentUser !== null && this.currentUser.active;
  }

  public isSuperadmin(): boolean {
    return this.currentUser?.role === 'superadmin' && this.currentUser.active;
  }

  public isAdminOrSuperadmin(): boolean {
    if (!this.currentUser || !this.currentUser.active) return false;
    return this.currentUser.role === 'admin' || this.currentUser.role === 'superadmin';
  }

  public isVisitante(): boolean {
    return this.currentUser?.role === 'visitante' && this.currentUser.active;
  }

  public canManageUsers(): boolean {
    return this.isSuperadmin();
  }

  public async getAccessToken(): Promise<string | null> {
    try {
      const { data } = await supabase.auth.getSession();
      return data?.session?.access_token || null;
    } catch {
      return null;
    }
  }

  public async login(
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string; user?: SystemUser }> {
    const trimmedEmail = (email || '').trim().toLowerCase();
    const trimmedPass = password || '';

    if (!trimmedEmail || !trimmedPass.trim()) {
      return { success: false, error: 'Por favor ingrese su correo electrónico y contraseña.' };
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: trimmedPass,
      });

      if (error || !data?.user) {
        return {
          success: false,
          error:
            error?.message === 'Invalid login credentials'
              ? 'Credenciales inválidas. Verifique su email y contraseña.'
              : error?.message || 'No se pudo iniciar sesión en el sistema.',
        };
      }

      const resolved = await this.resolveSessionUser(data.user.id, data.user.email || trimmedEmail);
      if (!resolved) {
        await supabase.auth.signOut().catch(() => {});
        this.currentUser = null;
        this.notifyListeners();
        return {
          success: false,
          error:
            'Su cuenta no tiene un perfil administrativo habilitado o se encuentra desactivada en el sistema.',
        };
      }

      this.currentUser = {
        ...resolved,
        lastLogin: new Date().toISOString(),
      };
      if (resolved.role === 'superadmin') {
        await this.refreshUsersFromSupabase();
      }
      this.notifyListeners();

      return { success: true, user: this.currentUser };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Error inesperado al validar credenciales.',
      };
    }
  }

  public async logout(): Promise<void> {
    this.currentUser = null;
    this.users = [];
    cleanLegacyLocalStorage();
    try {
      await supabase.auth.signOut();
    } catch (e) {
      console.warn('Supabase signOut error:', e);
    }
    this.notifyListeners();
  }

  // Users management (Superadmin only via public.users + RLS)
  public getUsers(): SystemUser[] {
    return this.users;
  }

  public async refreshUsersFromSupabase(): Promise<SystemUser[]> {
    if (!this.isSuperadmin()) {
      return [];
    }
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .order('user_id', { ascending: true });
      if (!error && Array.isArray(data)) {
        this.users = data.map(mapDbUser);
        this.notifyListeners();
      }
    } catch (err) {
      console.warn('Could not refresh users from Supabase:', err);
    }
    return this.users;
  }

  public async createUser(userData: {
    email: string;
    displayName: string;
    role: UserRole;
  }): Promise<SystemUser> {
    if (!this.isSuperadmin()) {
      throw new Error('Solo el rol Superadmin tiene permisos para crear usuarios.');
    }

    const cleanEmail = userData.email.trim().toLowerCase();
    const cleanName = userData.displayName.trim();
    if (!cleanEmail || !cleanName) {
      throw new Error('El email y el nombre son obligatorios.');
    }

    if (this.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('Ya existe un usuario registrado con ese email.');
    }

    const { data, error } = await supabase
      .from('users')
      .insert({
        email: cleanEmail,
        displayname: cleanName,
        role: userData.role,
        active: true,
      })
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'No se pudo registrar el usuario en la base de datos.');
    }

    const created = mapDbUser(data);
    this.users = [...this.users, created];
    this.notifyListeners();
    return created;
  }

  public async updateUser(userId: string, updates: Partial<SystemUser>): Promise<SystemUser> {
    if (!this.isSuperadmin()) {
      throw new Error('Solo el rol Superadmin tiene permisos para editar usuarios.');
    }

    const index = this.users.findIndex((u) => u.id === userId);
    if (index === -1) {
      throw new Error('Usuario no encontrado.');
    }

    const payload: Record<string, any> = {};
    if (updates.displayName !== undefined) payload.displayname = updates.displayName.trim();
    if (updates.role !== undefined) payload.role = updates.role;
    if (updates.active !== undefined) payload.active = updates.active;

    const numericId = Number(userId);
    let query = supabase.from('users').update(payload);
    query = Number.isFinite(numericId) ? query.eq('user_id', numericId) : query.eq('email', this.users[index].email);

    const { data, error } = await query.select('*').single();
    if (error || !data) {
      throw new Error(error?.message || 'No se pudo actualizar el usuario en la base de datos.');
    }

    const updated = mapDbUser(data);
    this.users[index] = updated;
    if (this.currentUser?.id === userId) {
      this.currentUser = updated;
    }
    this.notifyListeners();
    return updated;
  }

  public async deleteUser(userId: string): Promise<void> {
    if (!this.isSuperadmin()) {
      throw new Error('Solo el rol Superadmin tiene permisos para eliminar usuarios.');
    }

    if (userId === this.currentUser?.id) {
      throw new Error('No es posible eliminar su propio usuario activo.');
    }

    const target = this.users.find((u) => u.id === userId);
    if (!target) {
      throw new Error('Usuario no encontrado.');
    }

    const numericId = Number(userId);
    let query = supabase.from('users').delete();
    query = Number.isFinite(numericId) ? query.eq('user_id', numericId) : query.eq('email', target.email);

    const { error } = await query;
    if (error) {
      throw new Error(error.message || 'No se pudo eliminar el usuario en la base de datos.');
    }

    this.users = this.users.filter((u) => u.id !== userId);
    this.notifyListeners();
  }
}

export const authService = new AuthService();
