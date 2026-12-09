import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Edit3,
  Trash2,
  AlertCircle,
  X,
  Info,
  CheckCircle2,
} from 'lucide-react';
import { SystemUser, UserRole } from '../../types';
import { authService } from '../../services/authService';

export const UsuariosModule: React.FC = () => {
  const [users, setUsers] = useState<SystemUser[]>(() => authService.getUsers());
  const currentUser = authService.getCurrentUser();
  const [showModal, setShowModal] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    email: '',
    displayName: '',
    role: 'admin' as UserRole,
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<SystemUser | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const refreshList = () => {
    setUsers([...authService.getUsers()]);
  };

  useEffect(() => {
    authService.refreshUsersFromSupabase().then(refreshList);
    const unsub = authService.subscribe(refreshList);
    return unsub;
  }, []);

  const handleOpenCreate = () => {
    setEditingUserId(null);
    setFormData({
      email: '',
      displayName: '',
      role: 'admin',
    });
    setErrorMsg(null);
    setShowModal(true);
  };

  const handleOpenEdit = (user: SystemUser) => {
    setEditingUserId(user.id);
    setFormData({
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    });
    setErrorMsg(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setActionError(null);
    setActionSuccess(null);
    setIsSaving(true);

    try {
      if (editingUserId) {
        await authService.updateUser(editingUserId, {
          displayName: formData.displayName,
          role: formData.role,
        });
        setActionSuccess('Permisos del usuario actualizados correctamente.');
      } else {
        await authService.createUser({
          email: formData.email,
          displayName: formData.displayName,
          role: formData.role,
        });
        setActionSuccess(
          `Perfil autorizado registrado para ${formData.email.trim().toLowerCase()}. Recuerde habilitar o invitar ese correo en Supabase Auth para que pueda ingresar con su clave.`
        );
      }
      setShowModal(false);
      refreshList();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al guardar el usuario.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestDelete = (user: SystemUser) => {
    setActionError(null);
    setActionSuccess(null);
    if (user.id === currentUser?.id) {
      setActionError('No puede eliminar su propia cuenta activa.');
      return;
    }
    setUserToDelete(user);
  };

  const handleConfirmDelete = async () => {
    if (!userToDelete) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      await authService.deleteUser(userToDelete.id);
      setActionSuccess(`Usuario ${userToDelete.displayName} eliminado del registro de roles.`);
      setUserToDelete(null);
      refreshList();
    } catch (err: any) {
      setActionError(err.message || 'Error al eliminar el usuario.');
      setUserToDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleActive = async (user: SystemUser) => {
    setActionError(null);
    setActionSuccess(null);
    if (user.id === currentUser?.id) {
      setActionError('No puede desactivar su propia cuenta.');
      return;
    }
    try {
      await authService.updateUser(user.id, { active: !user.active });
      refreshList();
    } catch (err: any) {
      setActionError(err.message || 'No se pudo actualizar el estado del usuario.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-indigo-600" />
            <span>Usuarios y Permisos Administrativos</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Gestión de roles vinculados a Supabase Auth: Superadmin (acceso total), Admin (gestión institucional) y Visitante (portal público).
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs sm:text-sm shadow-md transition-all self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>Autorizar Usuario</span>
        </button>
      </div>

      <div className="p-3.5 bg-indigo-50/70 border border-indigo-200 rounded-xl text-xs text-indigo-900 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
        <span>
          Las contraseñas y sesiones se validan directamente en <strong>Supabase Auth</strong>. Este panel administra qué correos electrónicos están habilitados y qué rol institucional poseen al iniciar sesión.
        </span>
      </div>

      {actionError && (
        <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm rounded-xl flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
            <span>{actionError}</span>
          </span>
          <button onClick={() => setActionError(null)} className="text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm rounded-xl flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </span>
          <button onClick={() => setActionSuccess(null)} className="text-emerald-600 hover:text-emerald-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[650px]">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] tracking-wider border-b border-slate-200">
                <th className="py-3 px-4">NOMBRE / USUARIO</th>
                <th className="py-3 px-4">EMAIL</th>
                <th className="py-3 px-4">ROL ASIGNADO</th>
                <th className="py-3 px-4">ESTADO</th>
                <th className="py-3 px-4 text-right">ACCIONES</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400 text-xs">
                    No hay perfiles registrados en la tabla de usuarios.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id || u.email} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-xs">
                          {u.displayName.charAt(0)}
                        </div>
                        <span>{u.displayName}</span>
                        {u.id === currentUser?.id && (
                          <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                            (Su sesión)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-600">
                      {u.email}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                          u.role === 'superadmin'
                            ? 'bg-purple-100 text-purple-800 border border-purple-200'
                            : u.role === 'admin'
                            ? 'bg-blue-100 text-blue-800 border border-blue-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => handleToggleActive(u)}
                        disabled={u.id === currentUser?.id}
                        className={`text-xs px-2 py-0.5 rounded-md font-semibold transition-colors ${
                          u.active
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {u.active ? 'Activo' : 'Desactivado'}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleOpenEdit(u)}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 rounded-lg hover:bg-indigo-50"
                          title="Modificar permisos"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleRequestDelete(u)}
                          disabled={u.id === currentUser?.id}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed"
                          title="Eliminar usuario"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE / EDIT USER MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-900">
                <ShieldCheck className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-base">
                  {editingUserId ? 'Modificar Usuario / Permisos' : 'Autorizar Usuario'}
                </h3>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nombre Completo / Sector</label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Secretaría CPEM"
                  value={formData.displayName}
                  onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email / Usuario</label>
                <input
                  type="email"
                  required
                  disabled={!!editingUserId}
                  placeholder="usuario@cpem.edu.ar"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 disabled:bg-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Rol en el Sistema</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800"
                >
                  <option value="superadmin">Superadmin (Acceso Total y Configuración)</option>
                  <option value="admin">Admin (Gestión Escolar, Cargos y Solicitudes)</option>
                  <option value="visitante">Visitante (Solo Consulta de Frontend Público)</option>
                </select>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-600">
                La contraseña de acceso se configura o restablece desde el panel de{' '}
                <strong>Authentication</strong> en Supabase para este correo electrónico.
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-md disabled:opacity-60"
                >
                  {isSaving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {userToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => !isDeleting && setUserToDelete(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-red-100 p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900">Eliminar Usuario</h3>
                <p className="text-xs text-slate-500 font-mono">{userToDelete.email}</p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-600">
              ¿Está seguro de que desea revocar y eliminar el perfil de{' '}
              <strong>{userToDelete.displayName}</strong>?
            </p>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setUserToDelete(null)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 text-xs sm:text-sm font-semibold hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-bold shadow-md"
              >
                {isDeleting ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
