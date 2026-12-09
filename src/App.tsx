import React, { useState, useEffect } from 'react';
import { Navbar, ActiveTab } from './components/Navbar';
import { SolicitarLicencia } from './components/SolicitarLicencia';
import { MisSolicitudes } from './components/MisSolicitudes';
import { NuevoAgente } from './components/NuevoAgente';
import { PreceptoriaAusencias } from './components/PreceptoriaAusencias';
import { AdminLayout } from './components/admin/AdminLayout';
import { dataService } from './services/dataService';
import { authService } from './services/authService';
import { SystemUser } from './types';
import { Lock, Mail, School, ShieldCheck, ArrowLeft, AlertCircle, ClipboardCheck } from 'lucide-react';

const isAdminPath = (pathname: string, hash: string): boolean => {
  const p = (pathname || '').toLowerCase();
  const h = (hash || '').toLowerCase();
  return (
    p === '/admin' ||
    p === '/dashboard' ||
    p.startsWith('/admin/') ||
    p.startsWith('/dashboard/') ||
    h === '#admin' ||
    h === '#/admin' ||
    h === '#dashboard' ||
    h === '#/dashboard'
  );
};

const isNuevoAgentePath = (pathname: string, hash: string): boolean => {
  const p = (pathname || '').toLowerCase().replace(/\/+$/, '');
  const h = (hash || '').toLowerCase();
  return (
    p === '/nuevoagente' ||
    h === '#nuevoagente' ||
    h === '#/nuevoagente'
  );
};

const isPreceptoriaPath = (pathname: string, hash: string): boolean => {
  const p = (pathname || '').toLowerCase().replace(/\/+$/, '');
  const h = (hash || '').toLowerCase();
  return (
    p === '/preceptoria' ||
    p.startsWith('/preceptoria/') ||
    h === '#preceptoria' ||
    h === '#/preceptoria'
  );
};

export default function App() {
  const [viewMode, setViewMode] = useState<'public' | 'admin' | 'preceptoria'>(() => {
    if (typeof window === 'undefined') return 'public';
    if (isAdminPath(window.location.pathname, window.location.hash)) return 'admin';
    if (isPreceptoriaPath(window.location.pathname, window.location.hash)) return 'preceptoria';
    return 'public';
  });
  const [publicTab, setPublicTab] = useState<ActiveTab>(() =>
    typeof window !== 'undefined' && isNuevoAgentePath(window.location.pathname, window.location.hash)
      ? 'nuevo-agente'
      : 'solicitar'
  );
  const [currentEmployeeNumber, setCurrentEmployeeNumber] = useState<string>('');
  const [prefillNewAgentQuery, setPrefillNewAgentQuery] = useState<string>('');
  const [currentUser, setCurrentUser] = useState<SystemUser | null>(() => authService.getCurrentUser());
  const [isDbConnected, setIsDbConnected] = useState<boolean>(() => dataService.getIsLoaded());

  // Private login form state for /admin or /dashboard
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminLoginError, setAdminLoginError] = useState<string | null>(null);
  const [isAdminLoggingIn, setIsAdminLoggingIn] = useState(false);

  useEffect(() => {
    // Initialize data service & Supabase Auth session
    dataService.initialize().then(() => setIsDbConnected(true));
    authService.initialize().then((u) => setCurrentUser(u));

    const unsubData = dataService.subscribe(() => {
      setIsDbConnected(true);
    });
    const unsubAuth = authService.subscribe(() => {
      setCurrentUser(authService.getCurrentUser());
    });

    // Listen to browser URL changes (back/forward and hash changes)
    const handleLocationChange = () => {
      const path = window.location.pathname;
      const hash = window.location.hash;
      const isAdm = isAdminPath(path, hash);
      const isPrec = isPreceptoriaPath(path, hash);
      setViewMode(isAdm ? 'admin' : isPrec ? 'preceptoria' : 'public');
      if (!isAdm && !isPrec) {
        if (isNuevoAgentePath(path, hash)) {
          setPublicTab('nuevo-agente');
        } else {
          setPublicTab((prev) => (prev === 'nuevo-agente' ? 'solicitar' : prev));
        }
      }
    };

    window.addEventListener('popstate', handleLocationChange);
    window.addEventListener('hashchange', handleLocationChange);
    return () => {
      unsubData();
      unsubAuth();
      window.removeEventListener('popstate', handleLocationChange);
      window.removeEventListener('hashchange', handleLocationChange);
    };
  }, []);

  const navigateToAdmin = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/admin');
    }
    setViewMode('admin');
  };

  const navigateToPreceptoria = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/preceptoria');
    }
    setViewMode('preceptoria');
  };

  const navigateToPublic = () => {
    if (typeof window !== 'undefined') {
      window.history.pushState(null, '', '/');
    }
    setViewMode('public');
    setPublicTab((prev) => (prev === 'nuevo-agente' ? 'solicitar' : prev));
  };

  const handleSelectPublicTab = (tab: ActiveTab) => {
    setPublicTab(tab);
    if (typeof window !== 'undefined') {
      const targetUrl = tab === 'nuevo-agente' ? '/nuevoAgente' : '/';
      if (window.location.pathname !== targetUrl) {
        window.history.pushState(null, '', targetUrl);
      }
    }
    if (tab !== 'nuevo-agente') {
      setPrefillNewAgentQuery('');
    }
  };

  const handleNavigateToMisSolicitudes = (empNum: string) => {
    setCurrentEmployeeNumber(empNum);
    handleSelectPublicTab('mis-solicitudes');
  };

  const handleNavigateToSolicitar = (empNum?: string) => {
    if (empNum) setCurrentEmployeeNumber(empNum);
    handleSelectPublicTab('solicitar');
  };

  const handleNavigateToNuevoAgente = (prefillQuery?: string) => {
    setPrefillNewAgentQuery(prefillQuery || '');
    handleSelectPublicTab('nuevo-agente');
  };

  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAdminLoggingIn(true);
    setAdminLoginError(null);

    try {
      const res = await authService.login(adminEmail, adminPassword);
      if (res.success && res.user) {
        setCurrentUser(res.user);
        setAdminPassword('');
        if (res.user.role === 'visitante') {
          setAdminLoginError(
            'Rol Visitante: su cuenta solo posee permisos para el Portal Público de Agentes.'
          );
          await authService.logout();
          setCurrentUser(null);
        } else {
          setViewMode('admin');
        }
      } else {
        setAdminLoginError(res.error || 'Credenciales administrativas inválidas.');
      }
    } finally {
      setIsAdminLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await authService.logout();
    setCurrentUser(null);
    setAdminPassword('');
    navigateToPublic();
  };

  // 0. PRECEPTORÍA DEDICATED PORTAL (/preceptoria)
  if (viewMode === 'preceptoria') {
    return <PreceptoriaAusencias onNavigateToPublic={navigateToPublic} />;
  }

  // 1. PRIVATE ADMIN / DASHBOARD VIEW (/admin o /dashboard)
  if (viewMode === 'admin') {
    // If authenticated as admin or superadmin, render AdminLayout
    if (authService.isAdminOrSuperadmin()) {
      return (
        <AdminLayout
          onSwitchToPublicPortal={navigateToPublic}
          onLogout={handleLogout}
        />
      );
    }

    // Otherwise, render dedicated private login screen for /admin or /dashboard
    return (
      <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 selection:bg-blue-600 selection:text-white">
        <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-200 p-6 sm:p-8 space-y-6 animate-scale-up">
          {/* Institution Brand */}
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-md">
              <School className="w-8 h-8" />
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              <span>Acceso Privado al Dashboard</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Secretaría y Dirección CPEM 25
            </h1>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Ingrese sus credenciales administrativas para acceder a la gestión escolar y auditoría documental.
            </p>
          </div>

          {adminLoginError && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm rounded-xl flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
              <span>{adminLoginError}</span>
            </div>
          )}

          <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Correo Electrónico / Usuario
              </label>
              <div className="relative">
                <input
                  type="email"
                  required
                  placeholder="cpem25oficial@gmail.com"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 text-sm font-mono transition-all"
                />
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Contraseña
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 text-sm font-mono transition-all"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isAdminLoggingIn}
              className="w-full py-3.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {isAdminLoggingIn ? (
                <span>Verificando credenciales...</span>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Ingresar al Dashboard Privado</span>
                </>
              )}
            </button>
          </form>

          {/* Return to public portal button */}
          <div className="pt-2 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={navigateToPublic}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors py-1 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver al Portal Público de Agentes</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. PUBLIC FRONTEND FOR AGENTS ("Solicitar Licencia", "Consultar Licencias", "Nuevo Agente")
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased selection:bg-blue-600 selection:text-white">
      {/* Institutional Top Navbar */}
      <Navbar
        activeTab={publicTab}
        onSelectTab={handleSelectPublicTab}
        onNavigateToAdmin={navigateToAdmin}
      />

      {/* Main Container */}
      <main className="flex-1 pb-24 sm:pb-12">
        {publicTab === 'solicitar' && (
          <SolicitarLicencia
            initialEmployeeNumber={currentEmployeeNumber}
            onGoToMisSolicitudes={handleNavigateToMisSolicitudes}
            onGoToNuevoAgente={handleNavigateToNuevoAgente}
          />
        )}

        {publicTab === 'mis-solicitudes' && (
          <MisSolicitudes
            initialEmployeeNumber={currentEmployeeNumber}
            onGoToSolicitar={handleNavigateToSolicitar}
          />
        )}

        {publicTab === 'nuevo-agente' && (
          <NuevoAgente
            initialQuery={prefillNewAgentQuery}
            onGoToSolicitar={handleNavigateToSolicitar}
          />
        )}
      </main>

      {/* Institutional Footer as shown in Image 2 */}
      <footer className="py-8 sm:py-10 text-center text-xs sm:text-sm border-t border-slate-200/80 bg-white/40 mt-auto">
        <div className="max-w-4xl mx-auto px-4 space-y-1.5 font-medium text-slate-600">
          <p className="font-semibold text-slate-700 sm:text-base">
            Centro Provincial de Enseñanza Media Nº 25
          </p>
          <p className="text-slate-500">
            Ramos de Espejo 2550 | Neuquén Capital
          </p>
          <p className="text-slate-500 flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            <a href="tel:02994331684" className="hover:text-[#87b867] transition-colors">
              (0299) 4331684
            </a>
            <span>|</span>
            <a href="mailto:cpem025@neuquen.edu.ar" className="hover:text-[#87b867] transition-colors">
              cpem025@neuquen.edu.ar
            </a>
            <span>|</span>
            <a
              href="https://cpem25.wordpress.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#87b867] transition-colors"
            >
              cpem25.wordpress.com
            </a>
          </p>

          {/* Acceso discreto para Preceptoría y Administración */}
          <div className="pt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
            <a
              href="/preceptoria"
              onClick={(e) => {
                e.preventDefault();
                navigateToPreceptoria();
              }}
              className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-[#2B3E4C] transition-colors"
              title="Acceso exclusivo para Jefe y Subjefe de Preceptores"
            >
              <ClipboardCheck className="w-3 h-3 text-slate-400" />
              <span>Preceptoría — Parte de Ausencias (/preceptoria)</span>
            </a>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                navigateToAdmin();
              }}
              className="inline-flex items-center gap-1.5 text-[11px] text-slate-400 hover:text-[#2B3E4C] transition-colors"
              title="Acceso restringido para Secretaría y Dirección"
            >
              <Lock className="w-3 h-3 text-slate-400" />
              <span>Acceso Administrativo (/admin)</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
