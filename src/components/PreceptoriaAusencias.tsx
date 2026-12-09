import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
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
  Plus,
  RotateCcw,
  School,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Agent,
  AusenciaModulo,
  AusenciaSlotTipo,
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
  CargoDaySlot,
  MODULOS_MANANA,
  MODULOS_TARDE,
  MODULOS_VESPERTINO,
  formatAgentNameTitleCase,
  getCargoSlotsForDay,
  getDiaSemanaFromYMD,
  timeToMinutes,
} from '../utils/horariosUtils';

const PRECEPTORIA_SESSION_KEY = 'cpem_preceptoria_session_v1';

type LoaderTab = 'curso' | 'agente' | 'todos';
type SlotTypeFilter = 'TODOS' | AusenciaSlotTipo;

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

function formatSlotTypeLabel(tipo: AusenciaSlotTipo): string {
  switch (tipo) {
    case 'EFI_CONTRATURNO':
      return 'EFI Contraturno';
    case 'ARTICULACION':
      return 'Articulación';
    case 'CARGO_INSTITUCIONAL':
      return 'Cargo Institucional';
    default:
      return 'Clase Áulica';
  }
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
  const [loaderTab, setLoaderTab] = useState<LoaderTab>('curso');
  const [showAnuladas, setShowAnuladas] = useState(false);
  const [toastMsg, setToastMsg] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Tab 1: Por Curso y Módulos
  const [selectedCurso, setSelectedCurso] = useState<string>('');
  const [selectedSeccion, setSelectedSeccion] = useState<string>('');

  // Tab 2: Por Agente / Docente
  const [agentQuery, setAgentQuery] = useState('');
  const [onlyAgentsWithDaySlots, setOnlyAgentsWithDaySlots] = useState(true);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [selectedAgentSlotKeys, setSelectedAgentSlotKeys] = useState<string[]>([]);
  const [agentBatchObservacion, setAgentBatchObservacion] = useState('');
  const [isSavingBatch, setIsSavingBatch] = useState(false);

  // Tab 3: Todos los Cargos del Día
  const [allCargosSearch, setAllCargosSearch] = useState('');
  const [slotTypeFilter, setSlotTypeFilter] = useState<SlotTypeFilter>('TODOS');

  // Register modal (1-slot confirm / pick absent teacher)
  const [registerModalSlot, setRegisterModalSlot] = useState<CargoDaySlot | null>(null);
  const [registerAgenteId, setRegisterAgenteId] = useState<string>('');
  const [registerAgentSearch, setRegisterAgentSearch] = useState<string>('');
  const [registerObservacion, setRegisterObservacion] = useState<string>('');
  const [isSubmittingSingle, setIsSubmittingSingle] = useState(false);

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
    () => dataService.getActiveLicensesMap(fecha),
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

  const getAgentLicenseHint = (ag: Agent) => {
    const legKey = String(ag.employeeNumber || ag.legajo || '').trim().toLowerCase();
    const dniKey = String(ag.dni || '').replace(/\D/g, '');
    return (legKey && activeLicensesMap.get(legKey)) || (dniKey && activeLicensesMap.get(dniKey)) || null;
  };

  // All scheduled slots on chosen weekday
  const allDaySlots = useMemo(() => {
    if (!diaSemana) return [];
    const slots: CargoDaySlot[] = [];
    cargos
      .filter((c) => c.activo !== false)
      .forEach((c) => {
        slots.push(...getCargoSlotsForDay(c, diaSemana));
      });
    return slots.sort(
      (a, b) =>
        a.startMin - b.startMin ||
        a.endMin - b.endMin ||
        a.cargo.descripcion.localeCompare(b.cargo.descripcion)
    );
  }, [cargos, diaSemana]);

  const turnoFilteredDaySlots = useMemo(() => {
    if (turnoFilter === 'TODOS') return allDaySlots;
    return allDaySlots.filter((s) => s.cargo.turno === turnoFilter);
  }, [allDaySlots, turnoFilter]);

  // Available Cursos & Secciones for Tab 1
  const cursoOptions = useMemo(() => {
    const relevantCargos = cargos.filter(
      (c) =>
        c.activo !== false &&
        Boolean(c.curso) &&
        !c.curso.toLowerCase().includes('institucional') &&
        (turnoFilter === 'TODOS' || c.turno === turnoFilter)
    );
    const set = new Set<string>();
    relevantCargos.forEach((c) => {
      if (c.curso) set.add(c.curso);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [cargos, turnoFilter]);

  useEffect(() => {
    if (cursoOptions.length > 0 && !cursoOptions.includes(selectedCurso)) {
      setSelectedCurso(cursoOptions[0]);
    } else if (cursoOptions.length === 0) {
      setSelectedCurso('');
    }
  }, [cursoOptions, selectedCurso]);

  const seccionOptions = useMemo(() => {
    if (!selectedCurso) return [];
    const relevantCargos = cargos.filter(
      (c) =>
        c.activo !== false &&
        c.curso === selectedCurso &&
        (turnoFilter === 'TODOS' || c.turno === turnoFilter)
    );
    const set = new Set<string>();
    relevantCargos.forEach((c) => {
      if (c.seccion) set.add(c.seccion);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [cargos, selectedCurso, turnoFilter]);

  useEffect(() => {
    if (seccionOptions.length > 0 && !seccionOptions.includes(selectedSeccion)) {
      setSelectedSeccion(seccionOptions[0]);
    } else if (seccionOptions.length === 0) {
      setSelectedSeccion('');
    }
  }, [seccionOptions, selectedSeccion]);

  // Slots for selected Curso + Seccion on chosen weekday
  const courseDaySlots = useMemo(() => {
    if (!diaSemana || !selectedCurso) return [];
    return allDaySlots.filter(
      (s) =>
        s.cargo.curso === selectedCurso &&
        (!selectedSeccion || s.cargo.seccion === selectedSeccion) &&
        (turnoFilter === 'TODOS' || s.cargo.turno === turnoFilter)
    );
  }, [allDaySlots, diaSemana, selectedCurso, selectedSeccion, turnoFilter]);

  const courseModulePresets = useMemo(() => {
    const sampleCargo = courseDaySlots[0]?.cargo;
    const effectiveTurno =
      turnoFilter !== 'TODOS' ? turnoFilter : sampleCargo?.turno || 'Mañana';
    if (effectiveTurno === 'Tarde') return MODULOS_TARDE;
    if (effectiveTurno === 'Vespertino') return MODULOS_VESPERTINO;
    return MODULOS_MANANA;
  }, [courseDaySlots, turnoFilter]);

  const courseSlotsByModule = useMemo(() => {
    const usedExtraKeys = new Set<string>();
    const rows = courseModulePresets.map((mod) => {
      const modStart = timeToMinutes(mod.horaIngreso);
      const modEnd = timeToMinutes(mod.horaSalida);
      const matched = courseDaySlots.filter(
        (s) =>
          s.tipoSlot === 'CLASE' &&
          s.startMin < modEnd &&
          modStart < s.endMin
      );
      matched.forEach((m) => usedExtraKeys.add(m.slotKey));
      return { mod, slots: matched };
    });

    const extraSlots = courseDaySlots.filter((s) => !usedExtraKeys.has(s.slotKey));
    return { rows, extraSlots };
  }, [courseDaySlots, courseModulePresets]);

  // Agents with slots on chosen day (for Tab 2)
  const agentDaySlotsMap = useMemo(() => {
    const map = new Map<string, CargoDaySlot[]>();
    allDaySlots.forEach((slot) => {
      const assigned = getAssignedAgentsForCargo(slot.cargo.id);
      assigned.forEach(({ agente }) => {
        const list = map.get(agente.id) || [];
        list.push(slot);
        map.set(agente.id, list);
      });
    });
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allDaySlots, puestos, agents]);

  const filteredAgentsForTab2 = useMemo(() => {
    const q = agentQuery.trim().toLowerCase();
    return activeAgents.filter((ag) => {
      if (onlyAgentsWithDaySlots && !(agentDaySlotsMap.get(ag.id)?.length)) {
        return false;
      }
      if (!q) return true;
      return (
        ag.fullName.toLowerCase().includes(q) ||
        String(ag.employeeNumber || '').toLowerCase().includes(q) ||
        String(ag.dni || '').includes(q)
      );
    });
  }, [activeAgents, agentQuery, onlyAgentsWithDaySlots, agentDaySlotsMap]);

  const selectedAgent = useMemo(
    () => activeAgents.find((a) => a.id === selectedAgentId) || null,
    [activeAgents, selectedAgentId]
  );

  const selectedAgentSlots = useMemo(() => {
    if (!selectedAgentId) return [];
    return agentDaySlotsMap.get(selectedAgentId) || [];
  }, [agentDaySlotsMap, selectedAgentId]);

  useEffect(() => {
    setSelectedAgentSlotKeys([]);
  }, [selectedAgentId, fecha]);

  // Filtered list for Tab 3 (Todos los cargos del día)
  const filteredAllDaySlots = useMemo(() => {
    const q = allCargosSearch.trim().toLowerCase();
    return turnoFilteredDaySlots.filter((slot) => {
      if (slotTypeFilter !== 'TODOS' && slot.tipoSlot !== slotTypeFilter) {
        return false;
      }
      if (!q) return true;
      const assignedNames = getAssignedAgentsForCargo(slot.cargo.id)
        .map((a) => `${a.agente.fullName} ${a.agente.employeeNumber}`)
        .join(' ')
        .toLowerCase();
      return (
        slot.cargo.descripcion.toLowerCase().includes(q) ||
        (slot.cargo.secuencia || '').toLowerCase().includes(q) ||
        (slot.cargo.curso || '').toLowerCase().includes(q) ||
        (slot.cargo.seccion || '').toLowerCase().includes(q) ||
        slot.moduloLabel.toLowerCase().includes(q) ||
        assignedNames.includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnoFilteredDaySlots, slotTypeFilter, allCargosSearch, puestos, agents]);

  const findSlotActiveAusencias = (slot: CargoDaySlot) =>
    activeAusenciasDelDia.filter(
      (a) =>
        a.cargoId === slot.cargo.id &&
        a.horaIngreso === slot.horario.horaIngreso &&
        a.horaSalida === slot.horario.horaSalida
    );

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

  const openRegisterModal = (slot: CargoDaySlot, preselectedAgentId?: string) => {
    const assigned = getAssignedAgentsForCargo(slot.cargo.id);
    const defaultAgentId =
      preselectedAgentId || (assigned.length === 1 ? assigned[0].agente.id : '');
    setRegisterModalSlot(slot);
    setRegisterAgenteId(defaultAgentId);
    setRegisterAgentSearch('');
    setRegisterObservacion('');
  };

  const handleConfirmSingleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !registerModalSlot) return;
    if (!registerAgenteId) {
      showToast('error', 'Debe seleccionar el docente o agente ausente.');
      return;
    }

    setIsSubmittingSingle(true);
    try {
      const res = await dataService.registrarAusenciasModulos(
        [
          {
            fecha,
            cargoId: registerModalSlot.cargo.id,
            horarioId: registerModalSlot.horario.id,
            horaIngreso: registerModalSlot.horario.horaIngreso,
            horaSalida: registerModalSlot.horario.horaSalida,
            moduloLabel: registerModalSlot.moduloLabel,
            tipoSlot: registerModalSlot.tipoSlot,
            turno: registerModalSlot.cargo.turno,
            agenteAusenteId: registerAgenteId,
            observacion: registerObservacion,
          },
        ],
        session
      );

      if (res.createdCount > 0) {
        showToast(
          'success',
          `Ausencia registrada en ${registerModalSlot.cargo.descripcion} (${registerModalSlot.moduloLabel}).`
        );
        setRegisterModalSlot(null);
      } else if (res.skippedDuplicates > 0) {
        showToast(
          'info',
          'Esa ausencia ya se encontraba registrada para ese horario y docente.'
        );
      }
    } catch (err: any) {
      showToast('error', err?.message || 'No se pudo registrar la ausencia.');
    } finally {
      setIsSubmittingSingle(false);
    }
  };

  const handleRegisterAgentBatch = async () => {
    if (!session || !selectedAgent || selectedAgentSlotKeys.length === 0) return;
    const chosenSlots = selectedAgentSlots.filter((s) =>
      selectedAgentSlotKeys.includes(s.slotKey)
    );
    if (chosenSlots.length === 0) return;

    setIsSavingBatch(true);
    try {
      const res = await dataService.registrarAusenciasModulos(
        chosenSlots.map((slot) => ({
          fecha,
          cargoId: slot.cargo.id,
          horarioId: slot.horario.id,
          horaIngreso: slot.horario.horaIngreso,
          horaSalida: slot.horario.horaSalida,
          moduloLabel: slot.moduloLabel,
          tipoSlot: slot.tipoSlot,
          turno: slot.cargo.turno,
          agenteAusenteId: selectedAgent.id,
          observacion: agentBatchObservacion,
        })),
        session
      );

      setSelectedAgentSlotKeys([]);
      setAgentBatchObservacion('');
      if (res.createdCount > 0) {
        showToast(
          'success',
          `Se registraron ${res.createdCount} ausencia(s) para ${formatAgentNameTitleCase(selectedAgent.fullName)}.`
        );
      } else if (res.skippedDuplicates > 0) {
        showToast('info', 'Los horarios seleccionados ya estaban registrados como ausentes.');
      }
    } catch (err: any) {
      showToast('error', err?.message || 'Error al registrar las ausencias seleccionadas.');
    } finally {
      setIsSavingBatch(false);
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
  const registerAssignedAgents = registerModalSlot
    ? getAssignedAgentsForCargo(registerModalSlot.cargo.id)
    : [];
  const registerAssignedIds = new Set(registerAssignedAgents.map((a) => a.agente.id));
  const registerSearchClean = registerAgentSearch.trim().toLowerCase();
  const registerFilteredOthers = activeAgents.filter((ag) => {
    if (registerAssignedIds.has(ag.id)) return false;
    if (!registerSearchClean) return true;
    return (
      ag.fullName.toLowerCase().includes(registerSearchClean) ||
      String(ag.employeeNumber || '').toLowerCase().includes(registerSearchClean) ||
      String(ag.dni || '').includes(registerSearchClean)
    );
  });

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
          <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="border-b border-slate-200 px-4 sm:px-5 pt-3 flex flex-wrap gap-2 bg-slate-50/70">
              <button
                type="button"
                onClick={() => setLoaderTab('curso')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
                  loaderTab === 'curso'
                    ? 'border-[#2B3E4C] text-[#2B3E4C] bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Por Curso y Módulos</span>
              </button>

              <button
                type="button"
                onClick={() => setLoaderTab('agente')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
                  loaderTab === 'agente'
                    ? 'border-[#2B3E4C] text-[#2B3E4C] bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <UserCheck className="w-4 h-4" />
                <span>Por Agente / Docente</span>
              </button>

              <button
                type="button"
                onClick={() => setLoaderTab('todos')}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
                  loaderTab === 'todos'
                    ? 'border-[#2B3E4C] text-[#2B3E4C] bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>Todos los Cargos del Día ({turnoFilteredDaySlots.length})</span>
              </button>
            </div>

            {/* TAB 1: POR CURSO Y MÓDULOS */}
            {loaderTab === 'curso' && (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                      Curso
                    </label>
                    <select
                      value={selectedCurso}
                      onChange={(e) => setSelectedCurso(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 min-w-[120px]"
                    >
                      {cursoOptions.length === 0 && <option value="">Sin cursos</option>}
                      {cursoOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 uppercase mb-1">
                      División / Sección
                    </label>
                    <select
                      value={selectedSeccion}
                      onChange={(e) => setSelectedSeccion(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-900 min-w-[140px]"
                    >
                      {seccionOptions.length === 0 && <option value="">Sin división</option>}
                      {seccionOptions.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ml-auto text-xs text-slate-500 max-w-md">
                    Se muestran los módulos del día <strong>{diaSemana}</strong>, incluyendo materias a contraturno (EFI) y espacios de articulación. Haga clic en <em>Pasar ausente</em> para elegir al docente que faltó.
                  </div>
                </div>

                {courseDaySlots.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
                    No se encontraron horarios cargados para {selectedCurso} {selectedSeccion} el día {diaSemana} en el turno seleccionado. Revise en "Todos los Cargos del Día" si corresponde a otro turno o cargo institucional.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="border border-slate-200 rounded-xl overflow-hidden">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                            <th className="py-2.5 px-3 w-44">Módulo / Horario</th>
                            <th className="py-2.5 px-3">Materia(s) y Docentes Asignados</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {courseSlotsByModule.rows.map(({ mod, slots }) => (
                            <tr key={mod.numero} className="hover:bg-slate-50/50">
                              <td className="py-3 px-3 align-top border-r border-slate-100">
                                <div className="font-semibold text-xs text-slate-900">
                                  {mod.corto}
                                </div>
                                <div className="text-[11px] font-mono tabular-nums text-slate-500">
                                  {mod.horaIngreso} - {mod.horaSalida}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                {slots.length === 0 ? (
                                  <span className="text-xs text-slate-400 italic">
                                    Sin clase programada en este módulo
                                  </span>
                                ) : (
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                    {slots.map((slot) => {
                                      const assigned = getAssignedAgentsForCargo(slot.cargo.id);
                                      const activeAbs = findSlotActiveAusencias(slot);
                                      return (
                                        <div
                                          key={slot.slotKey}
                                          className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                                            activeAbs.length > 0
                                              ? 'bg-amber-50/60 border-amber-300'
                                              : 'bg-white border-slate-200'
                                          }`}
                                        >
                                          <div className="space-y-1.5">
                                            <div className="flex items-start justify-between gap-2">
                                              <div>
                                                <div className="font-bold text-xs sm:text-sm text-slate-900">
                                                  {slot.cargo.descripcion}
                                                </div>
                                                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                                                  Sec. {slot.cargo.secuencia} • {slot.horario.horaIngreso}–{slot.horario.horaSalida} • {slot.cargo.turno}
                                                </div>
                                              </div>
                                            </div>

                                            {assigned.length === 0 ? (
                                              <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                                                Cargo sin docente activo asignado (vacante)
                                              </div>
                                            ) : (
                                              <div className="space-y-1">
                                                {assigned.map(({ agente, situacionRevista }) => {
                                                  const lic = getAgentLicenseHint(agente);
                                                  const alreadyAbsent = activeAbs.some(
                                                    (a) => a.agenteAusenteId === agente.id
                                                  );
                                                  return (
                                                    <div
                                                      key={agente.id}
                                                      className="flex flex-wrap items-center justify-between gap-1.5 text-xs bg-slate-50 rounded-lg px-2 py-1 border border-slate-100"
                                                    >
                                                      <span className="font-medium text-slate-800">
                                                        {formatAgentNameTitleCase(agente.fullName)}{' '}
                                                        <span className="font-mono text-[11px] text-slate-500">
                                                          ({getSitCode(situacionRevista)}) Leg. {agente.employeeNumber}
                                                        </span>
                                                      </span>
                                                      <div className="flex items-center gap-1.5">
                                                        {lic && (
                                                          <span
                                                            className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200"
                                                            title={`${lic.source}: ${lic.licenseType} (${formatDMY(lic.dateFrom)} - ${formatDMY(lic.dateTo)})`}
                                                          >
                                                            {lic.source}: {lic.status}
                                                          </span>
                                                        )}
                                                        {alreadyAbsent && (
                                                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-800 border border-red-200">
                                                            Ausente registrado
                                                          </span>
                                                        )}
                                                      </div>
                                                    </div>
                                                  );
                                                })}
                                              </div>
                                            )}

                                            {activeAbs
                                              .filter(
                                                (abs) =>
                                                  !assigned.some((a) => a.agente.id === abs.agenteAusenteId)
                                              )
                                              .map((abs) => (
                                                <div
                                                  key={abs.id}
                                                  className="text-[11px] font-semibold px-2 py-1 rounded bg-red-100 text-red-800 border border-red-200"
                                                >
                                                  Ausente: {formatAgentNameTitleCase(abs.agenteAusenteNombre)} (Leg. {abs.agenteAusenteLegajo})
                                                </div>
                                              ))}
                                          </div>

                                          <div className="flex justify-end pt-1">
                                            <button
                                              type="button"
                                              onClick={() => openRegisterModal(slot)}
                                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B3E4C] hover:bg-[#1e2d38] text-white text-xs font-semibold transition-colors cursor-pointer"
                                            >
                                              <Plus className="w-3.5 h-3.5" />
                                              <span>Pasar ausente</span>
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Contraturno (EFI) & Articulación row */}
                    {courseSlotsByModule.extraSlots.length > 0 && (
                      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            Educación Física Contraturno / Articulación / Horarios Especiales
                          </h3>
                          <span className="text-[11px] text-slate-500">
                            {courseSlotsByModule.extraSlots.length} horario(s)
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {courseSlotsByModule.extraSlots.map((slot) => {
                            const assigned = getAssignedAgentsForCargo(slot.cargo.id);
                            const activeAbs = findSlotActiveAusencias(slot);
                            return (
                              <div
                                key={slot.slotKey}
                                className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col justify-between gap-2"
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-bold text-xs sm:text-sm text-slate-900">
                                      {slot.cargo.descripcion}
                                    </span>
                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                                      {formatSlotTypeLabel(slot.tipoSlot)}
                                    </span>
                                  </div>
                                  <div className="text-[11px] font-mono tabular-nums text-slate-500">
                                    {slot.moduloLabel} • Sec. {slot.cargo.secuencia} • {slot.cargo.turno}
                                  </div>
                                  {assigned.length === 0 ? (
                                    <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                                      Sin docente activo asignado
                                    </div>
                                  ) : (
                                    <div className="space-y-1">
                                      {assigned.map(({ agente, situacionRevista }) => {
                                        const lic = getAgentLicenseHint(agente);
                                        const alreadyAbsent = activeAbs.some(
                                          (a) => a.agenteAusenteId === agente.id
                                        );
                                        return (
                                          <div
                                            key={agente.id}
                                            className="flex flex-wrap items-center justify-between gap-1 text-xs bg-slate-50 rounded-lg px-2 py-1"
                                          >
                                            <span>
                                              {formatAgentNameTitleCase(agente.fullName)} ({getSitCode(situacionRevista)}) • Leg. {agente.employeeNumber}
                                            </span>
                                            <div className="flex items-center gap-1">
                                              {lic && (
                                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                                                  {lic.source}: {lic.status}
                                                </span>
                                              )}
                                              {alreadyAbsent && (
                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-800">
                                                  Ausente
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => openRegisterModal(slot)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B3E4C] hover:bg-[#1e2d38] text-white text-xs font-semibold cursor-pointer"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Pasar ausente</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: POR AGENTE / DOCENTE */}
            {loaderTab === 'agente' && (
              <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Left: Agent Search List */}
                <div className="lg:col-span-5 space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Buscar por apellido, nombre, DNI o legajo..."
                      value={agentQuery}
                      onChange={(e) => setAgentQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none focus:border-[#2B3E4C]"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={onlyAgentsWithDaySlots}
                      onChange={(e) => setOnlyAgentsWithDaySlots(e.target.checked)}
                      className="rounded border-slate-300 text-[#2B3E4C]"
                    />
                    <span>Mostrar solo agentes con horarios cargados los {diaSemana}</span>
                  </label>

                  <div className="border border-slate-200 rounded-xl max-h-96 overflow-y-auto divide-y divide-slate-100">
                    {filteredAgentsForTab2.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">
                        No hay agentes coincidentes con el filtro.
                      </div>
                    ) : (
                      filteredAgentsForTab2.map((ag) => {
                        const dayCount = agentDaySlotsMap.get(ag.id)?.length || 0;
                        const lic = getAgentLicenseHint(ag);
                        const isSelected = ag.id === selectedAgentId;
                        return (
                          <button
                            key={ag.id}
                            type="button"
                            onClick={() => setSelectedAgentId(ag.id)}
                            className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#2B3E4C] text-white'
                                : 'bg-white hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-xs sm:text-sm truncate">
                                {formatAgentNameTitleCase(ag.fullName)}
                              </div>
                              <div
                                className={`text-[11px] font-mono tabular-nums ${
                                  isSelected ? 'text-slate-200' : 'text-slate-500'
                                }`}
                              >
                                Leg. {ag.employeeNumber} • DNI {ag.dni}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {lic && (
                                <span
                                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                    isSelected
                                      ? 'bg-white/20 text-white'
                                      : 'bg-blue-50 text-blue-800 border border-blue-200'
                                  }`}
                                >
                                  {lic.source}
                                </span>
                              )}
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded tabular-nums ${
                                  isSelected
                                    ? 'bg-white/15 text-white'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {dayCount} h.
                              </span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right: Selected Agent's Day Slots */}
                <div className="lg:col-span-7 space-y-3">
                  {!selectedAgent ? (
                    <div className="h-full min-h-[260px] flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center space-y-2">
                      <UserCheck className="w-8 h-8 text-slate-300" />
                      <p className="text-xs sm:text-sm font-medium text-slate-600">
                        Seleccione un agente del listado para ver todos sus horarios del día {diaSemana}.
                      </p>
                      <p className="text-[11px] text-slate-400 max-w-md">
                        Podrá marcar uno, varios o todos los módulos y horarios de cargos asignados en un solo paso. Si el cargo está vacante o cubre otro docente, use la pestaña "Todos los Cargos del Día".
                      </p>
                    </div>
                  ) : (
                    <div className="border border-slate-200 rounded-xl p-4 space-y-4 bg-white">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div>
                          <h3 className="font-bold text-sm sm:text-base text-slate-900">
                            {formatAgentNameTitleCase(selectedAgent.fullName)}
                          </h3>
                          <p className="text-xs text-slate-500 font-mono">
                            Legajo {selectedAgent.employeeNumber} • DNI {selectedAgent.dni} • {diaSemana} {formatDMY(fecha)}
                          </p>
                        </div>

                        {selectedAgentSlots.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const availableKeys = selectedAgentSlots
                                .filter(
                                  (slot) =>
                                    !activeAusenciasDelDia.some(
                                      (a) =>
                                        a.cargoId === slot.cargo.id &&
                                        a.horaIngreso === slot.horario.horaIngreso &&
                                        a.horaSalida === slot.horario.horaSalida &&
                                        a.agenteAusenteId === selectedAgent.id
                                    )
                                )
                                .map((s) => s.slotKey);
                              setSelectedAgentSlotKeys(
                                selectedAgentSlotKeys.length === availableKeys.length
                                  ? []
                                  : availableKeys
                              );
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            Seleccionar todos los del día
                          </button>
                        )}
                      </div>

                      {(() => {
                        const lic = getAgentLicenseHint(selectedAgent);
                        if (!lic) return null;
                        return (
                          <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
                            Aviso previo: posee <strong>{lic.source}</strong> ({lic.licenseType} — {lic.status}) vigente del {formatDMY(lic.dateFrom)} al {formatDMY(lic.dateTo)}.
                          </div>
                        );
                      })()}

                      {selectedAgentSlots.length === 0 ? (
                        <div className="p-6 text-center rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-500">
                          Este agente no posee horarios asignados para los días {diaSemana}. Si faltó a un cargo vacante o sin asignar, utilice la pestaña <strong>Todos los Cargos del Día</strong>.
                        </div>
                      ) : (
                        <>
                          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                            {selectedAgentSlots.map((slot) => {
                              const alreadyRecorded = activeAusenciasDelDia.some(
                                (a) =>
                                  a.cargoId === slot.cargo.id &&
                                  a.horaIngreso === slot.horario.horaIngreso &&
                                  a.horaSalida === slot.horario.horaSalida &&
                                  a.agenteAusenteId === selectedAgent.id
                              );
                              const checked = selectedAgentSlotKeys.includes(slot.slotKey);
                              const cursoDiv = [slot.cargo.curso, slot.cargo.seccion]
                                .filter(Boolean)
                                .join(' ');
                              return (
                                <label
                                  key={slot.slotKey}
                                  className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                                    alreadyRecorded
                                      ? 'bg-slate-50 border-slate-200 opacity-75 cursor-not-allowed'
                                      : checked
                                      ? 'bg-slate-100 border-[#2B3E4C] cursor-pointer'
                                      : 'bg-white border-slate-200 hover:bg-slate-50 cursor-pointer'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    disabled={alreadyRecorded}
                                    checked={checked}
                                    onChange={(e) => {
                                      if (e.target.checked) {
                                        setSelectedAgentSlotKeys((prev) => [
                                          ...prev,
                                          slot.slotKey,
                                        ]);
                                      } else {
                                        setSelectedAgentSlotKeys((prev) =>
                                          prev.filter((k) => k !== slot.slotKey)
                                        );
                                      }
                                    }}
                                    className="mt-1 rounded border-slate-300 text-[#2B3E4C]"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-bold text-xs sm:text-sm text-slate-900">
                                        {slot.cargo.descripcion}
                                      </span>
                                      <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-700">
                                        {slot.moduloLabel}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2">
                                      <span>{cursoDiv || 'Institucional'}</span>
                                      <span>•</span>
                                      <span>Turno {slot.cargo.turno}</span>
                                      <span>•</span>
                                      <span className="font-mono">Sec. {slot.cargo.secuencia}</span>
                                      <span>•</span>
                                      <span>{formatSlotTypeLabel(slot.tipoSlot)}</span>
                                    </div>
                                  </div>
                                  {alreadyRecorded && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-800 shrink-0">
                                      Ya registrado
                                    </span>
                                  )}
                                </label>
                              );
                            })}
                          </div>

                          <div className="pt-2 border-t border-slate-100 space-y-3">
                            <div>
                              <label className="block text-xs font-semibold text-slate-700 mb-1">
                                Observación (opcional, aplicada a los horarios marcados)
                              </label>
                              <input
                                type="text"
                                placeholder="Ej. Avisó por teléfono / Sin aviso previo / Cubrió preceptoría..."
                                value={agentBatchObservacion}
                                onChange={(e) => setAgentBatchObservacion(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none focus:border-[#2B3E4C]"
                              />
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-xs text-slate-500 tabular-nums">
                                Horarios seleccionados:{' '}
                                <strong className="text-slate-900">
                                  {selectedAgentSlotKeys.length}
                                </strong>
                              </span>
                              <button
                                type="button"
                                disabled={selectedAgentSlotKeys.length === 0 || isSavingBatch}
                                onClick={handleRegisterAgentBatch}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2B3E4C] hover:bg-[#1e2d38] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                              >
                                <ClipboardCheck className="w-4 h-4" />
                                <span>
                                  {isSavingBatch
                                    ? 'Registrando...'
                                    : 'Registrar Ausencias Seleccionadas'}
                                </span>
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: TODOS LOS CARGOS DEL DÍA */}
            {loaderTab === 'todos' && (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Buscar por materia, cargo, secuencia, curso o docente asignado..."
                      value={allCargosSearch}
                      onChange={(e) => setAllCargosSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none focus:border-[#2B3E4C]"
                    />
                  </div>

                  <select
                    value={slotTypeFilter}
                    onChange={(e) => setSlotTypeFilter(e.target.value as SlotTypeFilter)}
                    className="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-medium text-slate-800"
                  >
                    <option value="TODOS">Todos los tipos</option>
                    <option value="CLASE">Clases Áulicas</option>
                    <option value="EFI_CONTRATURNO">EFI Contraturno</option>
                    <option value="ARTICULACION">Articulación / Consultivo</option>
                    <option value="CARGO_INSTITUCIONAL">
                      Institucionales (Preceptor, Auxiliar, Jefatura...)
                    </option>
                  </select>
                </div>

                {filteredAllDaySlots.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-500">
                    No se encontraron horarios cargados para los filtros actuales.
                  </div>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[780px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          <th className="py-2.5 px-3">Horario / Tipo</th>
                          <th className="py-2.5 px-3">Cargo / Materia</th>
                          <th className="py-2.5 px-3">Curso / Turno</th>
                          <th className="py-2.5 px-3">Agente(s) Asignado(s)</th>
                          <th className="py-2.5 px-3 text-right">Acción</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-xs">
                        {filteredAllDaySlots.map((slot) => {
                          const assigned = getAssignedAgentsForCargo(slot.cargo.id);
                          const activeAbs = findSlotActiveAusencias(slot);
                          const cursoDiv = [slot.cargo.curso, slot.cargo.seccion]
                            .filter(Boolean)
                            .join(' ');
                          return (
                            <tr key={slot.slotKey} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3 align-top whitespace-nowrap">
                                <div className="font-mono tabular-nums font-semibold text-slate-900">
                                  {slot.horario.horaIngreso} – {slot.horario.horaSalida}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  {slot.moduloLabel}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                <div className="font-bold text-slate-900">
                                  {slot.cargo.descripcion}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Sec. <span className="font-mono">{slot.cargo.secuencia}</span> •{' '}
                                  {formatSlotTypeLabel(slot.tipoSlot)}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 align-top whitespace-nowrap">
                                <div className="font-medium text-slate-800">
                                  {cursoDiv || 'Institucional'}
                                </div>
                                <div className="text-[11px] text-slate-500">
                                  Turno {slot.cargo.turno}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 align-top">
                                {assigned.length === 0 ? (
                                  <span className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                                    Sin docente asignado
                                  </span>
                                ) : (
                                  <div className="space-y-1">
                                    {assigned.map(({ agente, situacionRevista }) => {
                                      const isAbs = activeAbs.some(
                                        (a) => a.agenteAusenteId === agente.id
                                      );
                                      return (
                                        <div
                                          key={agente.id}
                                          className="flex items-center gap-1.5 flex-wrap"
                                        >
                                          <span className="text-slate-800 font-medium">
                                            {formatAgentNameTitleCase(agente.fullName)}{' '}
                                            <span className="font-mono text-[11px] text-slate-500">
                                              ({getSitCode(situacionRevista)}) Leg. {agente.employeeNumber}
                                            </span>
                                          </span>
                                          {isAbs && (
                                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-100 text-red-800">
                                              Ausente
                                            </span>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </td>
                              <td className="py-2.5 px-3 align-top text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => openRegisterModal(slot)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#2B3E4C] hover:bg-[#1e2d38] text-white text-xs font-semibold cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Pasar ausente</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </section>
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
                    const cursoDiv = cargo
                      ? [cargo.curso, cargo.seccion].filter(Boolean).join(' ')
                      : '';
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
                            {cursoDiv || 'Institucional'} • Turno {aus.turno}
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
                            Carga: Leg. <span className="font-mono">{aus.registradoPorLegajo}</span> (
                            {formatDateTimeDMY(aus.createdAt)})
                          </div>
                          {editsCount > 0 && aus.actualizadoPorLegajo && (
                            <div className="text-[11px] text-amber-700 font-medium">
                              Editado {editsCount}x • Últ: Leg.{' '}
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

      {/* MODAL: REGISTRAR AUSENCIA INDIVIDUAL (ELEGIR DOCENTE) */}
      {registerModalSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setRegisterModalSlot(null)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-slate-900">Registrar Ausencia</h3>
                <p className="text-xs text-slate-500">
                  {registerModalSlot.cargo.descripcion} • {registerModalSlot.moduloLabel} •{' '}
                  {formatDMY(fecha)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRegisterModalSlot(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmSingleRegister}
              className="flex-1 overflow-y-auto p-5 space-y-4"
            >
              {/* Assigned teachers quick selection */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  1. Docente(s) asignado(s) al cargo
                </label>
                {registerAssignedAgents.length === 0 ? (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    Este cargo no tiene un docente activo asignado actualmente. Busque y seleccione abajo al docente que correspondía asistir.
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {registerAssignedAgents.map(({ agente, situacionRevista }) => {
                      const selected = registerAgenteId === agente.id;
                      const lic = getAgentLicenseHint(agente);
                      return (
                        <button
                          key={agente.id}
                          type="button"
                          onClick={() => setRegisterAgenteId(agente.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#2B3E4C] text-white border-[#2B3E4C]'
                              : 'bg-slate-50 hover:bg-slate-100 text-slate-900 border-slate-200'
                          }`}
                        >
                          <div>
                            <div className="font-semibold">
                              {formatAgentNameTitleCase(agente.fullName)} ({getSitCode(situacionRevista)})
                            </div>
                            <div
                              className={`text-[11px] font-mono ${
                                selected ? 'text-slate-200' : 'text-slate-500'
                              }`}
                            >
                              Leg. {agente.employeeNumber} • DNI {agente.dni}
                            </div>
                          </div>
                          {lic && (
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                                selected
                                  ? 'bg-white/20 text-white'
                                  : 'bg-blue-50 text-blue-800 border border-blue-200'
                              }`}
                            >
                              {lic.source}: {lic.status}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Search any active agent if vacant or suplencia */}
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600">
                  {registerAssignedAgents.length === 0
                    ? '2. Seleccionar docente del padrón activo'
                    : 'O elegir otro agente del padrón activo'}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    placeholder="Buscar por nombre, legajo o DNI..."
                    value={registerAgentSearch}
                    onChange={(e) => setRegisterAgentSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:border-[#2B3E4C]"
                  />
                </div>
                {(registerAssignedAgents.length === 0 || registerAgentSearch.trim().length > 0) && (
                  <div className="border border-slate-200 rounded-xl max-h-40 overflow-y-auto divide-y divide-slate-100">
                    {registerFilteredOthers.slice(0, 40).map((ag) => {
                      const selected = registerAgenteId === ag.id;
                      return (
                        <button
                          key={ag.id}
                          type="button"
                          onClick={() => setRegisterAgenteId(ag.id)}
                          className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between cursor-pointer ${
                            selected ? 'bg-[#2B3E4C] text-white' : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <span className="font-medium">
                            {formatAgentNameTitleCase(ag.fullName)}
                          </span>
                          <span
                            className={`font-mono text-[11px] ${
                              selected ? 'text-slate-200' : 'text-slate-500'
                            }`}
                          >
                            Leg. {ag.employeeNumber}
                          </span>
                        </button>
                      );
                    })}
                    {registerFilteredOthers.length === 0 && (
                      <div className="p-3 text-center text-xs text-slate-400">
                        Sin resultados.
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Observación */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observación (opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalle de cobertura, aviso telefónico o motivo observado..."
                  value={registerObservacion}
                  onChange={(e) => setRegisterObservacion(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none focus:border-[#2B3E4C]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRegisterModalSlot(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!registerAgenteId || isSubmittingSingle}
                  className="px-4 py-2 rounded-xl bg-[#2B3E4C] hover:bg-[#1e2d38] disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  {isSubmittingSingle ? 'Guardando...' : 'Confirmar Ausencia'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
