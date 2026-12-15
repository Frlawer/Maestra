import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Edit3,
  FileCheck2,
  History,
  LogOut,
  RotateCcw,
  School,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  Agent,
  AusenciaModulo,
  Cargo,
  DiaSemana,
  PreceptoriaSession,
  Puesto,
  SituacionRevista,
} from '../types';
import {
  dataService,
  formatDMY,
  formatDateTimeDMY,
  formatYMD,
} from '../services/dataService';
import {
  formatAgentNameTitleCase,
  formatCargoCompactCode,
  getDiaSemanaFromYMD,
  getTurnoShortCode,
} from '../utils/horariosUtils';
import { AusenciasLoaderPanel } from './AusenciasLoaderPanel';

const PRECEPTORIA_SESSION_KEY = 'cpem_preceptoria_session_v1';

const SITUACION_CODE: Record<string, string> = {
  Titular: 'T',
  Interino: 'I',
  Suplente: 'S',
  Permanente: 'P',
  Temporario: 'M',
};

function getSitCode(sit?: SituacionRevista | string): string {
  if (!sit) return 'T';
  return SITUACION_CODE[sit] || sit.charAt(0).toUpperCase();
}

function addDaysYMD(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return formatYMD(dt);
}

interface PreceptoriaAusenciasProps {
  onNavigateToPublic: () => void;
}

export const PreceptoriaAusencias: React.FC<PreceptoriaAusenciasProps> = ({
  onNavigateToPublic,
}) => {
  const [session, setSession] = useState<PreceptoriaSession | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.sessionStorage.getItem(PRECEPTORIA_SESSION_KEY);
      return raw ? (JSON.parse(raw) as PreceptoriaSession) : null;
    } catch {
      return null;
    }
  });

  // Login gate state
  const [dniInput, setDniInput] = useState('');
  const [legajoInput, setLegajoInput] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Live store snapshots
  const [isLoaded, setIsLoaded] = useState(() => dataService.getIsLoaded());
  const [agents, setAgents] = useState<Agent[]>(() => dataService.getAgents());
  const [cargos, setCargos] = useState<Cargo[]>(() => dataService.getCargos());
  const [puestos, setPuestos] = useState<Puesto[]>(() => dataService.getPuestos());
  const [ausenciasAll, setAusenciasAll] = useState<AusenciaModulo[]>(() =>
    dataService.getAusenciasModulos(true)
  );
  const [, setSyncTick] = useState(0);

  // Workspace controls
  const [fecha, setFecha] = useState<string>(() => formatYMD(new Date()));
  const [turnoFilter, setTurnoFilter] = useState<string>(
    () => session?.turnoHabitual || 'TODOS'
  );
  const [showAnuladas, setShowAnuladas] = useState(false);
  const [toastMsg, setToastMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Edit modal
  const [editingAusencia, setEditingAusencia] = useState<AusenciaModulo | null>(null);
  const [editAgenteId, setEditAgenteId] = useState<string>('');
  const [editAgentSearch, setEditAgentSearch] = useState<string>('');
  const [editObservacion, setEditObservacion] = useState<string>('');
  const [editEstado, setEditEstado] = useState<'activa' | 'anulada'>('activa');
  const [isSubmittingEdit, setIsSubmittingEdit] = useState(false);

  // History modal
  const [historyAusencia, setHistoryAusencia] = useState<AusenciaModulo | null>(null);

  useEffect(() => {
    dataService.initialize().then(() => {
      setIsLoaded(true);
      if (dataService.getSisoLicenses().length === 0) {
        dataService.refreshSisoFromSupabase();
      }
    });

    const unsub = dataService.subscribe(() => {
      setIsLoaded(dataService.getIsLoaded());
      setAgents(dataService.getAgents());
      setCargos(dataService.getCargos());
      setPuestos(dataService.getPuestos());
      setAusenciasAll(dataService.getAusenciasModulos(true));
      setSyncTick((n) => n + 1);
    });

    return () => unsub();
  }, []);

  // Revalidate cached sessionStorage PreceptoriaSession once padrón/cargos load
  useEffect(() => {
    if (!isLoaded || !session || agents.length === 0) return;
    let cancelled = false;
    dataService.verifyPreceptoriaAccess(session.dni, session.legajo).then((res) => {
      if (cancelled) return;
      if (!res.success) {
        setSession(null);
        setLoginError(res.error || 'Su sesión de Preceptoría ya no está vigente.');
        try {
          window.sessionStorage.removeItem(PRECEPTORIA_SESSION_KEY);
        } catch {
          // Ignore storage error
        }
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isLoaded, session?.dni, session?.legajo, agents.length, puestos.length]);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 5000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const showToast = (type: 'success' | 'error' | 'info', text: string) => {
    setToastMsg({ type, text });
  };

  const diaSemana: DiaSemana | null = useMemo(() => getDiaSemanaFromYMD(fecha), [fecha]);

  const activeAgents = useMemo(
    () =>
      agents
        .filter((a) => a.activo)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [agents]
  );

  const cargoMap = useMemo(() => {
    const map = new Map<string, Cargo>();
    cargos.forEach((c) => {
      map.set(c.id, c);
      if (c.cargo_id !== undefined) map.set(`cargo-${c.cargo_id}`, c);
    });
    return map;
  }, [cargos]);

  const puestoByCargoId = useMemo(() => {
    const map = new Map<string, Puesto>();
    puestos.forEach((p) => {
      map.set(p.cargoId, p);
      if (p.cargo_id !== undefined) map.set(`cargo-${p.cargo_id}`, p);
    });
    return map;
  }, [puestos]);

  const agentById = useMemo(() => {
    const map = new Map<string, Agent>();
    agents.forEach((a) => {
      map.set(a.id, a);
      if (a.agente_id !== undefined) {
        map.set(`ag-${a.agente_id}`, a);
        map.set(String(a.agente_id), a);
      }
    });
    return map;
  }, [agents]);

  const activeLicensesMap = useMemo(
    () => dataService.getActiveLicensesListMap(fecha),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fecha, ausenciasAll, agents]
  );

  const ausenciasDelDia = useMemo(() => {
    return ausenciasAll
      .filter((a) => a.fecha === fecha && (showAnuladas || a.estado === 'activa'))
      .sort(
        (a, b) =>
          a.horaIngreso.localeCompare(b.horaIngreso) ||
          b.createdAt.localeCompare(a.createdAt)
      );
  }, [ausenciasAll, fecha, showAnuladas]);

  const activeAusenciasDelDia = useMemo(
    () => ausenciasAll.filter((a) => a.fecha === fecha && a.estado === 'activa'),
    [ausenciasAll, fecha]
  );

  const respaldoByAusenciaId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof dataService.checkRespaldoAusencia>>();
    for (const aus of ausenciasDelDia) {
      map.set(
        aus.id,
        dataService.checkRespaldoAusencia({
          fecha: aus.fecha,
          cargoId: aus.cargoId,
          agenteAusenteId: aus.agenteAusenteId,
          agenteAusenteLegajo: aus.agenteAusenteLegajo,
        })
      );
    }
    return map;
  }, [ausenciasDelDia]);

  const getAssignedAgentsForCargo = (cargoId: string) => {
    const p = puestoByCargoId.get(cargoId);
    if (!p) return [];
    return p.agentesAsignados
      .map((asig) => {
        const ag = agentById.get(asig.agenteId);
        return ag
          ? {
              agente: ag,
              situacionRevista: asig.situacionRevista || 'Titular',
              orden: asig.orden,
            }
          : null;
      })
      .filter(
        (
          item
        ): item is {
          agente: Agent;
          situacionRevista: SituacionRevista;
          orden: number;
        } => Boolean(item)
      )
      .sort((a, b) => a.orden - b.orden);
  };

  // Handlers
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await dataService.verifyPreceptoriaAccess(dniInput, legajoInput);
      if (res.success && res.session) {
        setSession(res.session);
        setTurnoFilter(res.session.turnoHabitual || 'TODOS');
        try {
          window.sessionStorage.setItem(
            PRECEPTORIA_SESSION_KEY,
            JSON.stringify(res.session)
          );
        } catch {
          // Ignore storage quota issues
        }
      } else {
        setLoginError(res.error || 'No se pudo validar el acceso.');
      }
    } catch (err: any) {
      setLoginError(err?.message || 'Error verificando credenciales.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = () => {
    setSession(null);
    setDniInput('');
    setLegajoInput('');
    setLoginError(null);
    try {
      window.sessionStorage.removeItem(PRECEPTORIA_SESSION_KEY);
    } catch {
      // Ignore
    }
  };

  const openEditModal = (aus: AusenciaModulo) => {
    setEditingAusencia(aus);
    setEditAgenteId(aus.agenteAusenteId);
    setEditAgentSearch('');
    setEditObservacion(aus.observacion || '');
    setEditEstado(aus.estado);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !editingAusencia) return;
    if (!editAgenteId) {
      showToast('error', 'Debe seleccionar un agente válido.');
      return;
    }

    setIsSubmittingEdit(true);
    try {
      await dataService.editarAusenciaModulo(
        editingAusencia.id,
        {
          agenteAusenteId: editAgenteId,
          observacion: editObservacion,
          estado: editEstado,
        },
        { legajo: session.legajo, nombre: session.fullName }
      );
      setEditingAusencia(null);
      showToast(
        'success',
        `Cambios guardados y auditados bajo Legajo ${session.legajo}.`
      );
    } catch (err: any) {
      showToast('error', err?.message || 'No se pudo actualizar el registro.');
    } finally {
      setIsSubmittingEdit(false);
    }
  };

  // =========================================================================
  // 1. ACCESS GATE (DNI + Legajo validation)
  // =========================================================================
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 selection:bg-[#2B3E4C] selection:text-white">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-lg p-6 sm:p-8 space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-12 h-12 rounded-xl bg-[#2B3E4C] text-white flex items-center justify-center mx-auto">
              <ClipboardCheck className="w-6 h-6" />
            </div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              CPEM Nº 25 • Control de Preceptoría
            </p>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Parte Diario de Ausencias
            </h1>
            <p className="text-xs text-slate-500">
              Acceso exclusivo para <strong className="text-slate-700">Jefe de Preceptores</strong> y{' '}
              <strong className="text-slate-700">Subjefe de Preceptores</strong> activos.
            </p>
          </div>

          {loginError && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-800 text-xs rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Número de DNI (sin puntos)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="Ej. 36433877"
                value={dniInput}
                onChange={(e) => setDniInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#2B3E4C] focus:ring-2 focus:ring-[#2B3E4C]/20 text-sm font-mono tabular-nums outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Número de Legajo
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="Ej. 14745"
                value={legajoInput}
                onChange={(e) => setLegajoInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-[#2B3E4C] focus:ring-2 focus:ring-[#2B3E4C]/20 text-sm font-mono tabular-nums outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn || !isLoaded}
              className="w-full py-3 px-4 rounded-xl bg-[#2B3E4C] hover:bg-[#1e2d38] disabled:opacity-50 text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>
                {!isLoaded
                  ? 'Sincronizando padrón...'
                  : isLoggingIn
                  ? 'Verificando identidad y cargo...'
                  : 'Ingresar a Preceptoría'}
              </span>
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={onNavigateToPublic}
              className="inline-flex items-center gap-1.5 font-medium text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Volver al Portal Público</span>
            </button>
            <span className="text-[11px] font-mono text-slate-400">/preceptoria</span>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // 2. AUTHENTICATED PRECEPTORÍA WORKSPACE
  // =========================================================================
  const editAssignedAgents = editingAusencia
    ? getAssignedAgentsForCargo(editingAusencia.cargoId)
    : [];
  const editSearchClean = editAgentSearch.trim().toLowerCase();
  const editFilteredAgents = activeAgents.filter((ag) => {
    if (!editSearchClean) return true;
    return (
      ag.fullName.toLowerCase().includes(editSearchClean) ||
      String(ag.employeeNumber || '').toLowerCase().includes(editSearchClean) ||
      String(ag.dni || '').includes(editSearchClean)
    );
  });

  const todayYMD = formatYMD(new Date());

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col antialiased selection:bg-[#2B3E4C] selection:text-white">
      {/* Top institutional bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#2B3E4C] text-white flex items-center justify-center shrink-0">
              <School className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  Control de Ausencias — Preceptoría
                </h1>
                <span className="hidden sm:inline-block text-[11px] font-mono text-slate-400">
                  CPEM Nº 25
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                Operador:{' '}
                <strong className="text-slate-800">
                  {formatAgentNameTitleCase(session.fullName)}
                </strong>{' '}
                • <span className="font-mono">Leg. {session.legajo}</span> •{' '}
                <span>{session.cargoDescripcion}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateToPublic}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Portal Público</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cambiar / Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {toastMsg && (
          <div
            className={`p-3.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
              toastMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : toastMsg.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-blue-50 border-blue-200 text-blue-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {toastMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : toastMsg.type === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
              )}
              <span>{toastMsg.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="p-1 rounded hover:bg-black/5 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Date & Turno Controls */}
        <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Date Picker + Quick Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 mr-1">
                <Calendar className="w-4 h-4 text-[#2B3E4C]" />
                <span>Fecha del Parte:</span>
              </div>

              <button
                type="button"
                onClick={() => setFecha((f) => addDaysYMD(f, -1))}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                title="Día anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <input
                type="date"
                value={fecha}
                onChange={(e) => e.target.value && setFecha(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:border-[#2B3E4C] outline-none"
              />

              <button
                type="button"
                onClick={() => setFecha((f) => addDaysYMD(f, 1))}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                title="Día siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setFecha(addDaysYMD(todayYMD, -1))}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Ayer
              </button>
              <button
                type="button"
                onClick={() => setFecha(todayYMD)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  fecha === todayYMD
                    ? 'bg-[#2B3E4C] text-white border-[#2B3E4C]'
                    : 'border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
              >
                Hoy
              </button>

              <span className="ml-1 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-800">
                {diaSemana ? `${diaSemana} • ${formatDMY(fecha)}` : `Domingo • ${formatDMY(fecha)}`}
              </span>
            </div>

            {/* Turno Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">Turno:</span>
              <select
                value={turnoFilter}
                onChange={(e) => setTurnoFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs sm:text-sm font-medium text-slate-800 outline-none focus:border-[#2B3E4C]"
              >
                <option value="TODOS">Todos los Turnos</option>
                <option value="Mañana">Turno Mañana</option>
                <option value="Tarde">Turno Tarde</option>
                <option value="Vespertino">Vespertino</option>
                <option value="Central">Central</option>
                <option value="Extendido">Extendido</option>
                <option value="Intermedio">Intermedio</option>
              </select>

              <div className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs text-slate-700 font-medium tabular-nums">
                Ausencias activas el día:{' '}
                <strong className="text-slate-900">{activeAusenciasDelDia.length}</strong>
              </div>
            </div>
          </div>

          {!diaSemana && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                La fecha seleccionada corresponde a <strong>Domingo</strong>. No hay horarios regulares programados; igualmente puede consultar o editar registros existentes debajo.
              </span>
            </div>
          )}
        </section>

        {/* Loading Mode Tabs */}
        {diaSemana && (
          <AusenciasLoaderPanel
            fecha={fecha}
            turnoFilter={turnoFilter}
            actor={session}
            agents={agents}
            cargos={cargos}
            puestos={puestos}
            ausenciasAll={ausenciasAll}
            onToast={showToast}
            accentVariant="preceptoria"
          />
        )}

        {/* REGISTERED ABSENCES FOR SELECTED DATE */}
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#2B3E4C]" />
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Ausencias Registradas el {formatDMY(fecha)}
              </h2>
              <span className="px-2 py-0.5 rounded bg-slate-200/80 text-slate-800 text-xs font-bold tabular-nums">
                {ausenciasDelDia.length}
              </span>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showAnuladas}
                onChange={(e) => setShowAnuladas(e.target.checked)}
                className="rounded border-slate-300 text-[#2B3E4C]"
              />
              <span>Incluir registros anulados</span>
            </label>
          </div>

          {ausenciasDelDia.length === 0 ? (
            <div className="p-8 text-center text-xs sm:text-sm text-slate-400">
              No hay ausencias registradas para el {formatDMY(fecha)}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[880px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="py-2.5 px-3">Horario / Módulo</th>
                    <th className="py-2.5 px-3">Cargo / Curso</th>
                    <th className="py-2.5 px-3">Agente Ausente</th>
                    <th className="py-2.5 px-3">Cruce SISO / Solicitud</th>
                    <th className="py-2.5 px-3">Observación / Auditoría</th>
                    <th className="py-2.5 px-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {ausenciasDelDia.map((aus) => {
                    const cargo = cargoMap.get(aus.cargoId);
                    const respaldo =
                      respaldoByAusenciaId.get(aus.id) ||
                      dataService.checkRespaldoAusencia({
                        fecha: aus.fecha,
                        cargoId: aus.cargoId,
                        agenteAusenteId: aus.agenteAusenteId,
                        agenteAusenteLegajo: aus.agenteAusenteLegajo,
                      });
                    const isAnulada = aus.estado === 'anulada';
                    const cursoDiv = cargo ? formatCargoCompactCode(cargo) : '';
                    const editsCount = Math.max(0, (aus.historialEdiciones?.length || 1) - 1);

                    return (
                      <tr
                        key={aus.id}
                        className={isAnulada ? 'bg-slate-50/70 opacity-65' : 'hover:bg-slate-50/60'}
                      >
                        <td className="py-3 px-3 align-top whitespace-nowrap">
                          <div className="font-mono tabular-nums font-bold text-slate-900">
                            {aus.horaIngreso} – {aus.horaSalida}
                          </div>
                          <div className="text-[11px] text-slate-500">{aus.moduloLabel}</div>
                          {isAnulada && (
                            <span className="inline-block mt-1 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                              Anulada
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 align-top">
                          <div className="font-bold text-slate-900">
                            {cargo?.descripcion || `Cargo ${aus.cargoId}`}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {cursoDiv || `Institucional • ${getTurnoShortCode(aus.turno)}`}
                            {cargo?.secuencia ? ` • Sec. ${cargo.secuencia}` : ''}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top">
                          <div className="font-semibold text-slate-900">
                            {formatAgentNameTitleCase(aus.agenteAusenteNombre)}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500">
                            Leg. {aus.agenteAusenteLegajo || '-'}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top">
                          <div
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                              respaldo.estado === 'SISO'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : respaldo.estado === 'SOLICITUD_CUBIERTA'
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : respaldo.estado === 'SOLICITUD_PENDIENTE'
                                ? 'bg-sky-50 text-sky-800 border-sky-200'
                                : respaldo.estado === 'SOLICITUD_OTRO_CARGO'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-red-50 text-red-800 border-red-200'
                            }`}
                            title={respaldo.detalle}
                          >
                            <span>{respaldo.titulo}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5 max-w-xs line-clamp-2">
                            {respaldo.detalle}
                          </div>
                        </td>

                        <td className="py-3 px-3 align-top">
                          {aus.observacion && (
                            <p className="text-slate-700 mb-1">{aus.observacion}</p>
                          )}
                          <div className="text-[11px] text-slate-500">
                            Carga:{' '}
                            {aus.registradoPorLegajo &&
                            !aus.registradoPorLegajo.includes('@') &&
                            aus.registradoPorLegajo !== 'ADMIN' ? (
                              <>
                                Leg. <span className="font-mono">{aus.registradoPorLegajo}</span>
                              </>
                            ) : (
                              <span>
                                {aus.registradoPorCargo || 'Administración'} (
                                {formatAgentNameTitleCase(aus.registradoPorNombre)})
                              </span>
                            )}{' '}
                            ({formatDateTimeDMY(aus.createdAt)})
                          </div>
                          {editsCount > 0 && aus.actualizadoPorLegajo && (
                            <div className="text-[11px] text-amber-700 font-medium">
                              Editado {editsCount}x • Últ:{' '}
                              <span className="font-mono">{aus.actualizadoPorLegajo}</span> (
                              {formatDateTimeDMY(aus.updatedAt)})
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3 align-top text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(aus)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                              title="Editar agente, observación o anular"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryAusencia(aus)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-medium text-slate-700 cursor-pointer"
                              title="Ver historial de cambios"
                            >
                              <History className="w-3.5 h-3.5" />
                              <span>{aus.historialEdiciones?.length || 1}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {/* MODAL: EDITAR / ANULAR AUSENCIA */}
      {editingAusencia && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setEditingAusencia(null)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900">
                  Editar Registro de Ausencia
                </h3>
                <p className="text-xs text-slate-500">
                  Se registrará su legajo ({session.legajo}) y fecha/hora exacta en el historial.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAusencia(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveEdit}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-0.5">
                <div className="font-bold text-slate-900">
                  {cargoMap.get(editingAusencia.cargoId)?.descripcion || editingAusencia.cargoId}
                </div>
                <div className="text-slate-600 font-mono">
                  {formatDMY(editingAusencia.fecha)} • {editingAusencia.horaIngreso}–
                  {editingAusencia.horaSalida} ({editingAusencia.moduloLabel})
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Agente Ausente
                </label>
                {editAssignedAgents.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {editAssignedAgents.map(({ agente, situacionRevista }) => (
                      <button
                        key={agente.id}
                        type="button"
                        onClick={() => setEditAgenteId(agente.id)}
                        className={`px-2.5 py-1 rounded-lg border text-xs cursor-pointer ${
                          editAgenteId === agente.id
                            ? 'bg-[#2B3E4C] text-white border-[#2B3E4C]'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {formatAgentNameTitleCase(agente.fullName)} ({getSitCode(situacionRevista)})
                      </button>
                    ))}
                  </div>
                )}

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Filtrar agente por nombre, DNI o legajo..."
                    value={editAgentSearch}
                    onChange={(e) => setEditAgentSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:border-[#2B3E4C]"
                  />
                </div>

                <select
                  value={editAgenteId}
                  onChange={(e) => setEditAgenteId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm"
                >
                  {editFilteredAgents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {formatAgentNameTitleCase(ag.fullName)} — Leg. {ag.employeeNumber}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observación
                </label>
                <textarea
                  rows={2}
                  value={editObservacion}
                  onChange={(e) => setEditObservacion(e.target.value)}
                  placeholder="Motivo de corrección o detalle adicional..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none focus:border-[#2B3E4C]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
                  Estado del registro
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditEstado('activa')}
                    className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                      editEstado === 'activa'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    Activa
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditEstado('anulada')}
                    className={`flex-1 py-2 px-3 rounded-xl border text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1 ${
                      editEstado === 'anulada'
                        ? 'bg-red-600 text-white border-red-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Anulada (Error de carga)</span>
                  </button>
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAusencia(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingEdit}
                  className="px-4 py-2 rounded-xl bg-[#2B3E4C] hover:bg-[#1e2d38] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {isSubmittingEdit ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: HISTORIAL DE EDICIONES */}
      {historyAusencia && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setHistoryAusencia(null)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 max-h-[88vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#2B3E4C]" />
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Historial de Auditoría de la Ausencia
                  </h3>
                  <p className="text-xs text-slate-500">
                    {formatAgentNameTitleCase(historyAusencia.agenteAusenteNombre)} •{' '}
                    {formatDMY(historyAusencia.fecha)} ({historyAusencia.horaIngreso}–
                    {historyAusencia.horaSalida})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHistoryAusencia(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                    <th className="py-2 px-3">Acción</th>
                    <th className="py-2 px-3">Legajo</th>
                    <th className="py-2 px-3">Usuario</th>
                    <th className="py-2 px-3">Fecha y Hora</th>
                    <th className="py-2 px-3">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {(historyAusencia.historialEdiciones || []).map((item, idx) => (
                    <tr key={`${item.id}-${idx}`}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {item.accion}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {item.legajo}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">
                        {formatAgentNameTitleCase(item.nombre)}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {formatDateTimeDMY(item.fechaHora)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{item.detalle}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
