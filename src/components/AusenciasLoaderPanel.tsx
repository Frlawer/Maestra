import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  ClipboardCheck,
  Plus,
  Search,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Agent,
  AusenciaActor,
  AusenciaModulo,
  AusenciaSlotTipo,
  Cargo,
  DiaSemana,
  Puesto,
  SituacionRevista,
} from '../types';
import { dataService, formatDMY } from '../services/dataService';
import {
  CargoDaySlot,
  MODULOS_MANANA,
  MODULOS_TARDE,
  MODULOS_VESPERTINO,
  cleanCursoCode,
  cleanSeccionCode,
  formatAgentNameTitleCase,
  formatCargoCompactCode,
  getCargoSlotsForDay,
  getDiaSemanaFromYMD,
  getTurnoShortCode,
  timeToMinutes,
} from '../utils/horariosUtils';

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

export interface AusenciasLoaderPanelProps {
  fecha: string;
  turnoFilter: string;
  actor: AusenciaActor;
  agents: Agent[];
  cargos: Cargo[];
  puestos: Puesto[];
  ausenciasAll: AusenciaModulo[];
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  accentVariant?: 'preceptoria' | 'admin';
}

export const AusenciasLoaderPanel: React.FC<AusenciasLoaderPanelProps> = ({
  fecha,
  turnoFilter,
  actor,
  agents,
  cargos,
  puestos,
  ausenciasAll,
  onToast,
  accentVariant = 'preceptoria',
}) => {
  const isAdminTheme = accentVariant === 'admin';
  const primaryBtnCls = isAdminTheme
    ? 'bg-blue-600 hover:bg-blue-700 text-white'
    : 'bg-[#2B3E4C] hover:bg-[#1e2d38] text-white';
  const selectedItemCls = isAdminTheme
    ? 'bg-blue-600 text-white border-blue-600'
    : 'bg-[#2B3E4C] text-white border-[#2B3E4C]';
  const tabActiveCls = isAdminTheme
    ? 'border-blue-600 text-blue-700 bg-white'
    : 'border-[#2B3E4C] text-[#2B3E4C] bg-white';
  const focusBorderCls = isAdminTheme ? 'focus:border-blue-500' : 'focus:border-[#2B3E4C]';

  const [loaderTab, setLoaderTab] = useState<LoaderTab>('curso');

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

  const diaSemana: DiaSemana | null = useMemo(() => getDiaSemanaFromYMD(fecha), [fecha]);

  const activeAgents = useMemo(
    () =>
      agents
        .filter((a) => a.activo)
        .sort((a, b) => a.fullName.localeCompare(b.fullName)),
    [agents]
  );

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

  const activeAusenciasDelDia = useMemo(
    () => ausenciasAll.filter((a) => a.fecha === fecha && a.estado === 'activa'),
    [ausenciasAll, fecha]
  );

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

  const getAgentLicenseHint = (ag: Agent, cargo?: Cargo | null) => {
    const puesto = cargo ? puestoByCargoId.get(cargo.id) : undefined;
    return dataService.getActiveLicenseForAgent(activeLicensesMap, ag, cargo, puesto);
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
        formatCargoCompactCode(slot.cargo).toLowerCase().includes(q) ||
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
    if (!registerModalSlot) return;
    if (!registerAgenteId) {
      onToast('error', 'Debe seleccionar el docente o agente ausente.');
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
        actor
      );

      if (res.createdCount > 0) {
        onToast(
          'success',
          `Ausencia registrada en ${registerModalSlot.cargo.descripcion} (${registerModalSlot.moduloLabel}).`
        );
        setRegisterModalSlot(null);
      } else if (res.skippedDuplicates > 0) {
        onToast(
          'info',
          'Esa ausencia ya se encontraba registrada para ese horario y docente.'
        );
      }
    } catch (err: any) {
      onToast('error', err?.message || 'No se pudo registrar la ausencia.');
    } finally {
      setIsSubmittingSingle(false);
    }
  };

  const handleRegisterAgentBatch = async () => {
    if (!selectedAgent || selectedAgentSlotKeys.length === 0) return;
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
        actor
      );

      setSelectedAgentSlotKeys([]);
      setAgentBatchObservacion('');
      if (res.createdCount > 0) {
        onToast(
          'success',
          `Se registraron ${res.createdCount} ausencia(s) para ${formatAgentNameTitleCase(selectedAgent.fullName)}.`
        );
      } else if (res.skippedDuplicates > 0) {
        onToast('info', 'Los horarios seleccionados ya estaban registrados como ausentes.');
      }
    } catch (err: any) {
      onToast('error', err?.message || 'Error al registrar las ausencias seleccionadas.');
    } finally {
      setIsSavingBatch(false);
    }
  };

  if (!diaSemana) {
    return (
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
        <span>
          La fecha seleccionada ({formatDMY(fecha)}) corresponde a <strong>Domingo</strong>. No hay horarios regulares programados; seleccione un día hábil o sábado para marcar ausencias.
        </span>
      </div>
    );
  }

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

  return (
    <>
      <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="border-b border-slate-200 px-4 sm:px-5 pt-3 flex flex-wrap gap-2 bg-slate-50/70">
          <button
            type="button"
            onClick={() => setLoaderTab('curso')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              loaderTab === 'curso'
                ? tabActiveCls
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Por Curso y Módulos</span>
          </button>

          <button
            type="button"
            onClick={() => setLoaderTab('agente')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              loaderTab === 'agente'
                ? tabActiveCls
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserCheck className="w-4 h-4" />
            <span>Por Agente / Docente</span>
          </button>

          <button
            type="button"
            onClick={() => setLoaderTab('todos')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              loaderTab === 'todos'
                ? tabActiveCls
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
                      {cleanCursoCode(c)}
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
                      {cleanSeccionCode(s)}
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
                No se encontraron horarios cargados para {cleanCursoCode(selectedCurso)}{cleanSeccionCode(selectedSeccion)} el día {diaSemana} en el turno seleccionado. Revise en &quot;Todos los Cargos del Día&quot; si corresponde a otro turno o cargo institucional.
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
                                              Sec. {slot.cargo.secuencia} • {formatCargoCompactCode(slot.cargo)} • {slot.horario.horaIngreso}–{slot.horario.horaSalida}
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
                                              const lic = getAgentLicenseHint(agente, slot.cargo);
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
                                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${primaryBtnCls}`}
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
                      <span className="text-[11px] text-slate-500 tabular-nums">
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
                                {slot.moduloLabel} • Sec. {slot.cargo.secuencia} • {formatCargoCompactCode(slot.cargo)}
                              </div>
                              {assigned.length === 0 ? (
                                <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-1">
                                  Sin docente activo asignado
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  {assigned.map(({ agente, situacionRevista }) => {
                                    const lic = getAgentLicenseHint(agente, slot.cargo);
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
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${primaryBtnCls}`}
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
            <div className="lg:col-span-5 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Buscar por apellido, nombre, DNI o legajo..."
                  value={agentQuery}
                  onChange={(e) => setAgentQuery(e.target.value)}
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none ${focusBorderCls}`}
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyAgentsWithDaySlots}
                  onChange={(e) => setOnlyAgentsWithDaySlots(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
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
                            ? selectedItemCls
                            : 'bg-white hover:bg-slate-50 text-slate-800'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-xs sm:text-sm truncate">
                            {formatAgentNameTitleCase(ag.fullName)}
                          </div>
                          <div
                            className={`text-[11px] font-mono tabular-nums ${
                              isSelected ? 'text-white/80' : 'text-slate-500'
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

            <div className="lg:col-span-7 space-y-3">
              {!selectedAgent ? (
                <div className="h-full min-h-[260px] flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center space-y-2">
                  <UserCheck className="w-8 h-8 text-slate-300" />
                  <p className="text-xs sm:text-sm font-medium text-slate-600">
                    Seleccione un agente del listado para ver todos sus horarios del día {diaSemana}.
                  </p>
                  <p className="text-[11px] text-slate-400 max-w-md">
                    Podrá marcar uno, varios o todos los módulos y horarios de cargos asignados en un solo paso. Si el cargo está vacante o cubre otro docente, use la pestaña &quot;Todos los Cargos del Día&quot;.
                  </p>
                </div>
              ) : (
                <div className="border border-slate-200 rounded-xl p-4 space-y-4 bg-white">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="font-bold text-sm sm:text-base text-slate-900">
                        {formatAgentNameTitleCase(selectedAgent.fullName)}
                      </h3>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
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
                        className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap shrink-0"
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
                          const cursoDiv = formatCargoCompactCode(slot.cargo);
                          return (
                            <label
                              key={slot.slotKey}
                              className={`flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                                alreadyRecorded
                                  ? 'bg-slate-50 border-slate-200 opacity-75 cursor-not-allowed'
                                  : checked
                                  ? 'bg-slate-100 border-slate-400 cursor-pointer'
                                  : 'bg-white border-slate-200 hover:bg-slate-50 cursor-pointer'
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={alreadyRecorded}
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedAgentSlotKeys((prev) => [...prev, slot.slotKey]);
                                  } else {
                                    setSelectedAgentSlotKeys((prev) =>
                                      prev.filter((k) => k !== slot.slotKey)
                                    );
                                  }
                                }}
                                className="mt-1 rounded border-slate-300 text-blue-600"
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
                                  <span className="font-semibold text-slate-700">
                                    {cursoDiv || 'Institucional'}
                                  </span>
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
                            className={`w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none ${focusBorderCls}`}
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
                            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl disabled:opacity-50 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0 ${primaryBtnCls}`}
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
                  className={`w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none ${focusBorderCls}`}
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
                      const cursoDiv = formatCargoCompactCode(slot.cargo);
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
                            <div className="font-semibold text-slate-800">
                              {cursoDiv ||
                                `Institucional • ${getTurnoShortCode(
                                  slot.cargo.turno,
                                  slot.cargo.turno_codigo
                                )}`}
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
                                          ({getSitCode(situacionRevista)}) Leg.{' '}
                                          {agente.employeeNumber}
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
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${primaryBtnCls}`}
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

      {/* MODAL: REGISTRAR AUSENCIA EN HORARIO */}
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
                <h3 className="font-bold text-base text-slate-900">
                  Registrar Ausencia
                </h3>
                <p className="text-xs text-slate-500">
                  {registerModalSlot.cargo.descripcion} •{' '}
                  {formatCargoCompactCode(registerModalSlot.cargo) ||
                    getTurnoShortCode(registerModalSlot.cargo.turno)}{' '}
                  • {registerModalSlot.moduloLabel}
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
                      const lic = getAgentLicenseHint(agente, registerModalSlot.cargo);
                      return (
                        <button
                          key={agente.id}
                          type="button"
                          onClick={() => setRegisterAgenteId(agente.id)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            selected
                              ? selectedItemCls
                              : 'bg-slate-50 hover:bg-slate-100 text-slate-900 border-slate-200'
                          }`}
                        >
                          <div>
                            <div className="font-semibold">
                              {formatAgentNameTitleCase(agente.fullName)} ({getSitCode(situacionRevista)})
                            </div>
                            <div
                              className={`text-[11px] font-mono tabular-nums ${
                                selected ? 'text-white/80' : 'text-slate-500'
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
                    className={`w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs outline-none ${focusBorderCls}`}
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
                            selected ? selectedItemCls : 'hover:bg-slate-50 text-slate-800'
                          }`}
                        >
                          <span className="font-medium">
                            {formatAgentNameTitleCase(ag.fullName)}
                          </span>
                          <span
                            className={`font-mono text-[11px] tabular-nums ${
                              selected ? 'text-white/80' : 'text-slate-500'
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

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observación (opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Detalle de cobertura, aviso telefónico o motivo observado..."
                  value={registerObservacion}
                  onChange={(e) => setRegisterObservacion(e.target.value)}
                  className={`w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none ${focusBorderCls}`}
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
                  className={`px-4 py-2 rounded-xl disabled:opacity-50 text-xs font-semibold cursor-pointer ${primaryBtnCls}`}
                >
                  {isSubmittingSingle ? 'Guardando...' : 'Confirmar Ausencia'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
