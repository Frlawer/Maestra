import React, { useState, useMemo, useEffect } from 'react';
import { 
  Briefcase, 
  Plus, 
  Edit3, 
  Trash2, 
  Clock, 
  Calendar, 
  Layers, 
  X, 
  AlertCircle, 
  AlertTriangle,
  ChevronRight, 
  Info,
  UserPlus,
  Users,
  Search,
  Sparkles,
  Filter,
  CheckCheck,
  GripVertical,
  RefreshCw,
  Tag,
  Save,
  Check,
  Copy,
  Database
} from 'lucide-react';
import { AreaDisciplinar, Cargo, Puesto, Agent, Horario, DiaSemana, SituacionRevista } from '../../types';
import { dataService, formatDMY } from '../../services/dataService';
import {
  cleanCursoCode,
  cleanSeccionCode,
  formatCargoCompactCode,
  getTurnoShortCode,
} from '../../utils/horariosUtils';
import { AgentProfileModal } from './AgentProfileModal';

const formatAgentName = (name?: string): string => {
  if (!name) return '';
  return name
    .toLowerCase()
    .replace(/(^|[\s,.\-'])(\p{L})/gu, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
};

const SITUACION_REVISTA_OPTIONS: SituacionRevista[] = [
  'Titular',
  'Interino',
  'Suplente',
  'Permanente',
  'Temporario',
];

const normalizeSituacionRevista = (sit?: string, fallback: SituacionRevista = 'Titular'): SituacionRevista => {
  if (!sit) return fallback;
  const s = sit.trim().toLowerCase();
  if (s === 'titular' || s === 't') return 'Titular';
  if (s === 'interino' || s === 'i') return 'Interino';
  if (s === 'suplente' || s === 's') return 'Suplente';
  if (s === 'permanente' || s === 'p') return 'Permanente';
  if (s === 'temporario' || s === 'm') return 'Temporario';
  return fallback;
};

const getSituacionRevistaCode = (sit?: string): string => {
  const s = (sit || '').trim().toLowerCase();
  if (s === 'titular' || s === 't') return '(T)';
  if (s === 'interino' || s === 'i') return '(I)';
  if (s === 'suplente' || s === 's') return '(S)';
  if (s === 'permanente' || s === 'p') return '(P)';
  if (s === 'temporario' || s === 'm') return '(M)';
  return s ? `(${s.charAt(0).toUpperCase()})` : '(T)';
};

const getAgentStatusDisplay = (
  activeLic?: {
    source: 'Solicitud' | 'SISO';
    licenseType: string;
    dateFrom: string;
    dateTo: string;
    status: string;
  } | null
) => {
  if (!activeLic) {
    return {
      dotClass: 'bg-emerald-500',
      chipClass: 'bg-slate-50 border-slate-200 text-slate-800',
      strikeName: false,
      tooltip: 'Activo',
    };
  }

  const period = `${formatDMY(activeLic.dateFrom)} al ${formatDMY(activeLic.dateTo)}`;

  if (activeLic.source === 'SISO') {
    return {
      dotClass: 'bg-rose-600',
      chipClass: 'bg-rose-50 border-rose-200 text-rose-900',
      strikeName: true,
      tooltip: `Licencia SISO (${activeLic.status}): ${activeLic.licenseType} (${period})`,
    };
  }

  if (activeLic.status === 'Pendiente') {
    return {
      dotClass: 'bg-sky-500',
      chipClass: 'bg-sky-50 border-sky-200 text-sky-900',
      strikeName: false,
      tooltip: `Licencia por solicitud (Pendiente): ${activeLic.licenseType} (${period})`,
    };
  }

  return {
    dotClass: 'bg-amber-500',
    chipClass: 'bg-amber-50 border-amber-200 text-amber-900',
    strikeName: true,
    tooltip: `Licencia por solicitud (${activeLic.status}): ${activeLic.licenseType} (${period})`,
  };
};

export const CargosPuestosModule: React.FC = () => {
  const [cargos, setCargos] = useState<Cargo[]>(() => dataService.getCargos());
  const [areas, setAreas] = useState<AreaDisciplinar[]>(() => dataService.getAreas());
  const [hasNativeSiglasCol, setHasNativeSiglasCol] = useState<boolean>(() =>
    dataService.hasNativeAreasSiglasColumn()
  );
  const [puestos, setPuestos] = useState<Puesto[]>(() => dataService.getPuestos());
  const [agents, setAgents] = useState<Agent[]>(() => dataService.getAgents());
  const [activeLicensesMap, setActiveLicensesMap] = useState(() =>
    dataService.getActiveLicensesListMap()
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSectionTab, setActiveSectionTab] = useState<'cargos' | 'areas'>('cargos');

  // Drag-and-drop reordering state
  const [draggedCargoId, setDraggedCargoId] = useState<string | null>(null);
  const [dragOverCargoId, setDragOverCargoId] = useState<string | null>(null);

  // Filtering & Pagination State
  const [cursoFilter, setCursoFilter] = useState<string>('TODOS');
  const [turnoFilter, setTurnoFilter] = useState<string>('TODOS');
  const [areaFilter, setAreaFilter] = useState<string>('TODAS');
  const [pageSize, setPageSize] = useState<number>(50);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Áreas table editing state
  const [areaDrafts, setAreaDrafts] = useState<
    Record<number, { descripcion: string; siglas: string }>
  >({});
  const [savingAreaId, setSavingAreaId] = useState<number | null>(null);
  const [areasNotice, setAreasNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [newAreaDesc, setNewAreaDesc] = useState('');
  const [newAreaSiglas, setNewAreaSiglas] = useState('');
  const [isCreatingArea, setIsCreatingArea] = useState(false);
  const [showAreaSqlModal, setShowAreaSqlModal] = useState(false);

  // Bulk assign area modal state
  const [showBulkAreaModal, setShowBulkAreaModal] = useState(false);
  const [bulkSearch, setBulkSearch] = useState('');
  const [bulkOnlyUnassigned, setBulkOnlyUnassigned] = useState(true);
  const [bulkSelectedCargoIds, setBulkSelectedCargoIds] = useState<string[]>([]);
  const [bulkTargetAreaId, setBulkTargetAreaId] = useState<string>('');
  const [isBulkSaving, setIsBulkSaving] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Modals state
  const [selectedCargoDetail, setSelectedCargoDetail] = useState<Cargo | null>(null);
  const [showCargoFormModal, setShowCargoFormModal] = useState(false);
  const [editingCargo, setEditingCargo] = useState<Cargo | null>(null);

  // Assign agent modal state (Section 6 & 14: Botón "+")
  const [assigningPuesto, setAssigningPuesto] = useState<Puesto | null>(null);
  const [assignAgentId, setAssignAgentId] = useState('');
  const [assignAgentSearch, setAssignAgentSearch] = useState('');
  const [assignSituacion, setAssignSituacion] = useState<SituacionRevista>('Titular');
  const [assignError, setAssignError] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);
  const [isSavingCargo, setIsSavingCargo] = useState(false);
  const [cargoFormError, setCargoFormError] = useState<string | null>(null);

  // Agent Profile Modal state
  const [viewingAgent, setViewingAgent] = useState<Agent | null>(null);

  // Edit assignment modal state
  const [editingAssignment, setEditingAssignment] = useState<{
    puesto: Puesto;
    cargo: Cargo;
    originalAgentId: string;
    orden: number;
  } | null>(null);
  const [editAssignAgentId, setEditAssignAgentId] = useState('');
  const [editAssignAgentSearch, setEditAssignAgentSearch] = useState('');
  const [editAssignSituacion, setEditAssignSituacion] = useState<SituacionRevista>('Titular');
  const [editAssignError, setEditAssignError] = useState<string | null>(null);
  const [isUpdatingAssignment, setIsUpdatingAssignment] = useState(false);

  // Delete assignment confirmation modal state
  const [removingAssignment, setRemovingAssignment] = useState<{
    puesto: Puesto;
    cargo: Cargo;
    agent: Agent;
    situacionRevista: SituacionRevista;
  } | null>(null);
  const [removeAssignError, setRemoveAssignError] = useState<string | null>(null);
  const [isRemovingAssignment, setIsRemovingAssignment] = useState(false);

  // Cargo Form fields
  const [cargoForm, setCargoForm] = useState<{
    secuencia: string;
    turno: Cargo['turno'];
    curso: string;
    seccion: string;
    descripcion: string;
    categoria: string;
    materia_cod: string;
    obligaciones: string;
    area: string;
    area_id: number | null;
    horarios: Horario[];
    tieneArticulacion: boolean;
    horarioArticulacion?: Horario;
    horariosArticulacion?: Horario[];
  }>({
    secuencia: '',
    turno: 'Mañana',
    curso: '1',
    seccion: 'A',
    descripcion: '',
    categoria: '',
    materia_cod: '',
    obligaciones: '',
    area: '',
    area_id: null,
    horarios: [],
    tieneArticulacion: false,
  });

  const refreshData = () => {
    const nextAreas = dataService.getAreas();
    setCargos(dataService.getCargos());
    setAreas(nextAreas);
    setHasNativeSiglasCol(dataService.hasNativeAreasSiglasColumn());
    setPuestos(dataService.getPuestos());
    setAgents(dataService.getAgents());
    setActiveLicensesMap(dataService.getActiveLicensesListMap());
  };

  useEffect(() => {
    refreshData();
    if (dataService.getSisoLicenses().length === 0) {
      dataService.refreshSisoFromSupabase();
    }
    const unsub = dataService.subscribe(() => {
      refreshData();
    });
    return unsub;
  }, []);

  useEffect(() => {
    setAreaDrafts((prev) => {
      const next: Record<number, { descripcion: string; siglas: string }> = {};
      for (const a of areas) {
        next[a.area_id] = prev[a.area_id]
          ? prev[a.area_id]
          : { descripcion: a.descripcion, siglas: a.siglas || '' };
      }
      return next;
    });
  }, [areas]);

  useEffect(() => {
    if (!areasNotice) return;
    const t = setTimeout(() => setAreasNotice(null), 4000);
    return () => clearTimeout(t);
  }, [areasNotice]);

  // Open Assign Agent to Post Modal
  const handleOpenAssign = async (e: React.MouseEvent, cargo: Cargo, existingPuesto?: Puesto) => {
    e.stopPropagation();
    setAssignError(null);
    setAssignAgentId('');
    setAssignAgentSearch('');
    setAssignSituacion('Titular');
    try {
      const targetPuesto = existingPuesto || (await dataService.getOrCreatePuestoForCargo(cargo.id));
      setAssigningPuesto(targetPuesto);
    } catch (err: any) {
      setAssignError(err.message || 'No se pudo obtener el puesto en Supabase.');
    }
  };

  const assigningCargo = useMemo(
    () => (assigningPuesto ? cargos.find((c) => c.id === assigningPuesto.cargoId) : null),
    [assigningPuesto, cargos]
  );

  const selectedAssignAgent = useMemo(
    () => agents.find((a) => a.id === assignAgentId),
    [agents, assignAgentId]
  );

  const filteredAgentsToAssign = useMemo(() => {
    const activeAgents = agents.filter((a) => a.activo);
    if (!assignAgentSearch.trim()) {
      return activeAgents.slice(0, 15);
    }
    const q = assignAgentSearch.toLowerCase().trim();
    return activeAgents.filter((a) => {
      const fullName = (a.fullName || `${a.apellidos} ${a.nombres}`).toLowerCase();
      const legajo = String(a.legajo || a.employeeNumber || '').toLowerCase();
      const dni = String(a.dni || '').toLowerCase();
      const email = (a.email || '').toLowerCase();
      return fullName.includes(q) || legajo.includes(q) || dni.includes(q) || email.includes(q);
    }).slice(0, 30);
  }, [agents, assignAgentSearch]);

  const selectedEditAssignAgent = useMemo(
    () => agents.find((a) => a.id === editAssignAgentId),
    [agents, editAssignAgentId]
  );

  const filteredAgentsToEdit = useMemo(() => {
    const activeAgents = agents.filter((a) => a.activo);
    if (!editAssignAgentSearch.trim()) {
      return activeAgents.slice(0, 15);
    }
    const q = editAssignAgentSearch.toLowerCase().trim();
    return activeAgents.filter((a) => {
      const fullName = (a.fullName || `${a.apellidos} ${a.nombres}`).toLowerCase();
      const legajo = String(a.legajo || a.employeeNumber || '').toLowerCase();
      const dni = String(a.dni || '').toLowerCase();
      const email = (a.email || '').toLowerCase();
      return fullName.includes(q) || legajo.includes(q) || dni.includes(q) || email.includes(q);
    }).slice(0, 30);
  }, [agents, editAssignAgentSearch]);

  const handleConfirmAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningPuesto || !assignAgentId) {
      setAssignError('Por favor seleccione un agente de la lista.');
      return;
    }

    setIsAssigning(true);
    setAssignError(null);
    try {
      await dataService.assignAgentToPuesto(assigningPuesto.id, assignAgentId, assignSituacion);
      setAssigningPuesto(null);
      refreshData();
    } catch (err: any) {
      setAssignError(err.message || 'Error al asignar el agente en Supabase.');
    } finally {
      setIsAssigning(false);
    }
  };

  const handleOpenEditAssignment = (
    e: React.MouseEvent,
    puesto: Puesto,
    cargo: Cargo,
    asig: { agenteId: string; orden: number; situacionRevista?: string },
    idx: number
  ) => {
    e.stopPropagation();
    const fallbackSit: SituacionRevista = idx === 0 ? 'Titular' : 'Suplente';
    setEditingAssignment({
      puesto,
      cargo,
      originalAgentId: asig.agenteId,
      orden: asig.orden,
    });
    setEditAssignAgentId(asig.agenteId);
    setEditAssignAgentSearch('');
    setEditAssignSituacion(normalizeSituacionRevista(asig.situacionRevista, fallbackSit));
    setEditAssignError(null);
  };

  const handleConfirmEditAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAssignment || !editAssignAgentId) {
      setEditAssignError('Por favor seleccione un agente.');
      return;
    }

    setIsUpdatingAssignment(true);
    setEditAssignError(null);
    try {
      await dataService.updatePuestoAssignment(
        editingAssignment.puesto.id,
        editingAssignment.originalAgentId,
        editAssignAgentId,
        editAssignSituacion,
        editingAssignment.orden
      );
      setEditingAssignment(null);
      refreshData();
    } catch (err: any) {
      setEditAssignError(err.message || 'Error al actualizar la asignación en Supabase.');
    } finally {
      setIsUpdatingAssignment(false);
    }
  };

  const handleRequestRemoveAgent = (
    e: React.MouseEvent,
    puesto: Puesto,
    cargo: Cargo,
    agent: Agent,
    situacionRevista: SituacionRevista
  ) => {
    e.stopPropagation();
    setRemoveAssignError(null);
    setRemovingAssignment({
      puesto,
      cargo,
      agent,
      situacionRevista,
    });
  };

  const handleConfirmRemoveAgent = async () => {
    if (!removingAssignment) return;
    setIsRemovingAssignment(true);
    setRemoveAssignError(null);
    try {
      await dataService.removeAgentFromPuesto(
        removingAssignment.puesto.id,
        removingAssignment.agent.id
      );
      setRemovingAssignment(null);
      refreshData();
    } catch (err: any) {
      setRemoveAssignError(err.message || 'Error al desasignar agente en Supabase.');
    } finally {
      setIsRemovingAssignment(false);
    }
  };

  // Cargo Create / Edit
  const handleOpenCreateCargo = () => {
    setEditingCargo(null);
    setCargoFormError(null);
    setCargoForm({
      secuencia: `${Math.floor(100 + Math.random() * 900)}`,
      turno: 'Mañana',
      curso: '1',
      seccion: 'A',
      descripcion: '',
      categoria: '',
      materia_cod: '',
      obligaciones: '1',
      area: '',
      area_id: null,
      horarios: [
        { id: 'h-' + Date.now(), dia: 'Lunes', horaIngreso: '08:00', horaSalida: '09:20' },
      ],
      tieneArticulacion: false,
      horarioArticulacion: undefined,
      horariosArticulacion: undefined,
    });
    setShowCargoFormModal(true);
  };

  const handleOpenEditCargo = (cargo: Cargo) => {
    setEditingCargo(cargo);
    setCargoFormError(null);
    setCargoForm({
      secuencia: cargo.secuencia,
      turno: cargo.turno,
      curso: cleanCursoCode(cargo.curso_raw || cargo.curso),
      seccion: cleanSeccionCode(cargo.seccion_raw || cargo.seccion),
      descripcion: cargo.descripcion,
      categoria: cargo.categoria || '',
      materia_cod: cargo.materia_cod || '',
      obligaciones: cargo.obligaciones || '',
      area: cargo.area || '',
      area_id: cargo.area_id ?? null,
      horarios: cargo.horarios ? [...cargo.horarios] : [],
      tieneArticulacion: cargo.tieneArticulacion,
      horarioArticulacion: cargo.horarioArticulacion,
      horariosArticulacion: cargo.horariosArticulacion,
    });
    setShowCargoFormModal(true);
  };

  const handleSaveAreaRow = async (areaId: number) => {
    const draft = areaDrafts[areaId];
    if (!draft) return;
    setSavingAreaId(areaId);
    setAreasNotice(null);
    try {
      const updated = await dataService.updateArea(areaId, {
        descripcion: draft.descripcion,
        siglas: draft.siglas,
      });
      setAreaDrafts((prev) => ({
        ...prev,
        [areaId]: { descripcion: updated.descripcion, siglas: updated.siglas },
      }));
      setAreasNotice({
        type: 'success',
        text: `Área "${updated.descripcion}" (${updated.siglas || 'sin siglas'}) guardada correctamente.`,
      });
      refreshData();
    } catch (err: any) {
      setAreasNotice({
        type: 'error',
        text: err?.message || 'Error al actualizar el área.',
      });
    } finally {
      setSavingAreaId(null);
    }
  };

  const handleCreateAreaSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAreaDesc.trim()) return;
    setIsCreatingArea(true);
    setAreasNotice(null);
    try {
      const created = await dataService.createArea({
        descripcion: newAreaDesc,
        siglas: newAreaSiglas,
      });
      setNewAreaDesc('');
      setNewAreaSiglas('');
      setAreasNotice({
        type: 'success',
        text: `Área "${created.descripcion}" agregada con ID ${created.area_id}.`,
      });
      refreshData();
    } catch (err: any) {
      setAreasNotice({
        type: 'error',
        text: err?.message || 'Error al crear el área.',
      });
    } finally {
      setIsCreatingArea(false);
    }
  };

  const bulkFilteredCargos = useMemo(() => {
    const q = bulkSearch.trim().toLowerCase();
    return cargos.filter((c) => {
      if (bulkOnlyUnassigned && c.area_id) return false;
      if (!q) return true;
      return (
        c.descripcion.toLowerCase().includes(q) ||
        c.secuencia.toLowerCase().includes(q) ||
        c.curso.toLowerCase().includes(q) ||
        c.seccion.toLowerCase().includes(q) ||
        (c.area || '').toLowerCase().includes(q) ||
        (c.areaSigla || '').toLowerCase().includes(q)
      );
    });
  }, [cargos, bulkSearch, bulkOnlyUnassigned]);

  const handleBulkAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (bulkSelectedCargoIds.length === 0) {
      setBulkFeedback({ type: 'error', text: 'Seleccione al menos un cargo de la lista.' });
      return;
    }
    setIsBulkSaving(true);
    setBulkFeedback(null);
    try {
      const areaIdNum = bulkTargetAreaId ? Number(bulkTargetAreaId) : null;
      const count = await dataService.bulkAssignAreaToCargos(bulkSelectedCargoIds, areaIdNum);
      setBulkSelectedCargoIds([]);
      setBulkFeedback({
        type: 'success',
        text: `Se actualizó el área en ${count} cargo(s) correctamente.`,
      });
      refreshData();
    } catch (err: any) {
      setBulkFeedback({
        type: 'error',
        text: err?.message || 'Error al asignar área masivamente.',
      });
    } finally {
      setIsBulkSaving(false);
    }
  };

  const handleAddHorario = () => {
    const newH: Horario = {
      id: 'h-' + Date.now(),
      dia: 'Martes',
      horaIngreso: '09:30',
      horaSalida: '10:50',
    };
    setCargoForm({
      ...cargoForm,
      horarios: [...cargoForm.horarios, newH],
    });
  };

  const handleRemoveHorario = (id: string) => {
    setCargoForm({
      ...cargoForm,
      horarios: cargoForm.horarios.filter((h) => h.id !== id),
    });
  };

  const handleSaveCargo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cargoForm.descripcion.trim()) {
      setCargoFormError('La descripción del cargo es obligatoria.');
      return;
    }

    setIsSavingCargo(true);
    setCargoFormError(null);
    try {
      if (editingCargo) {
        await dataService.updateCargo(editingCargo.id, cargoForm);
      } else {
        await dataService.createCargo({ ...cargoForm, activo: true });
      }
      setShowCargoFormModal(false);
      refreshData();
    } catch (err: any) {
      setCargoFormError(err.message || 'Error al guardar el cargo en Supabase.');
    } finally {
      setIsSavingCargo(false);
    }
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, cargoId: string) => {
    e.dataTransfer.setData('text/plain', cargoId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedCargoId(cargoId);
  };

  const handleDragOver = (e: React.DragEvent, cargoId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCargoId !== cargoId) {
      setDragOverCargoId(cargoId);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetCargoId: string) => {
    e.preventDefault();
    const sourceId = e.dataTransfer.getData('text/plain') || draggedCargoId;
    if (sourceId && sourceId !== targetCargoId) {
      const targetIndex = cargos.findIndex((c) => c.id === targetCargoId);
      if (targetIndex !== -1) {
        const targetPos = targetIndex + 1;
        const updated = await dataService.moveCargoToPosition(sourceId, targetPos);
        setCargos(updated);
      }
    }
    setDraggedCargoId(null);
    setDragOverCargoId(null);
  };

  const handleDragEnd = () => {
    setDraggedCargoId(null);
    setDragOverCargoId(null);
  };

  // Filtered cargos
  const filteredCargos = useMemo(() => {
    return cargos.filter((c) => {
      if (turnoFilter !== 'TODOS' && c.turno !== turnoFilter) return false;
      if (cursoFilter !== 'TODOS' && !c.curso.includes(cursoFilter)) return false;
      if (areaFilter === 'SIN_AREA' && c.area_id) return false;
      if (areaFilter !== 'TODAS' && areaFilter !== 'SIN_AREA' && String(c.area_id || '') !== areaFilter) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.descripcion.toLowerCase().includes(q) ||
        c.secuencia.toLowerCase().includes(q) ||
        c.curso.toLowerCase().includes(q) ||
        c.seccion.toLowerCase().includes(q) ||
        formatCargoCompactCode(c).toLowerCase().includes(q) ||
        (c.area || '').toLowerCase().includes(q) ||
        (c.areaSigla || '').toLowerCase().includes(q) ||
        (c.categoria || '').toLowerCase().includes(q) ||
        (c.materia_cod || '').toLowerCase().includes(q)
      );
    });
  }, [cargos, turnoFilter, cursoFilter, areaFilter, searchQuery]);

  const totalPages = pageSize === 9999 ? 1 : Math.ceil(filteredCargos.length / pageSize) || 1;
  const paginatedCargos = useMemo(() => {
    if (pageSize === 9999) return filteredCargos;
    const start = (currentPage - 1) * pageSize;
    return filteredCargos.slice(start, start + pageSize);
  }, [filteredCargos, currentPage, pageSize]);

  const getTurnoShort = (turno: string, turnoCodigo?: string): string => {
    return getTurnoShortCode(turno, turnoCodigo);
  };

  const cargoCountByAreaId = useMemo(() => {
    const map = new Map<number, number>();
    cargos.forEach((c) => {
      if (c.area_id) {
        map.set(Number(c.area_id), (map.get(Number(c.area_id)) || 0) + 1);
      }
    });
    return map;
  }, [cargos]);

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Briefcase className="w-6 h-6 text-blue-600" />
            <span>Cargos, Puestos y Áreas</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            onClick={async () => {
              await Promise.all([
                dataService.refreshFromSupabase(),
                dataService.refreshSisoFromSupabase(),
              ]);
              refreshData();
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm border border-slate-200 transition-all cursor-pointer"
            title="Sincronizar directamente con Supabase"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sincronizar BD</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setBulkFeedback(null);
              setBulkSelectedCargoIds([]);
              setShowBulkAreaModal(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-semibold text-xs sm:text-sm border border-slate-300 transition-all cursor-pointer"
            title="Asignar un Área a varios cargos a la vez"
          >
            <Tag className="w-3.5 h-3.5 text-indigo-600" />
            <span>Asignar Áreas en Lote</span>
          </button>
          <button
            onClick={handleOpenCreateCargo}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Crear Cargo</span>
          </button>
        </div>
      </div>

      {/* Sub-tabs Switcher: Cargos y Puestos vs Áreas Disciplinares */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveSectionTab('cargos')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            activeSectionTab === 'cargos'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Briefcase className="w-4 h-4" />
          <span>Cargos y Puestos</span>
          <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 text-[11px] font-mono tabular-nums">
            {cargos.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveSectionTab('areas')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer ${
            activeSectionTab === 'areas'
              ? 'border-blue-600 text-blue-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Tag className="w-4 h-4" />
          <span>Áreas y Siglas</span>
          <span className="px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 text-[11px] font-mono tabular-nums">
            {areas.length}
          </span>
        </button>
      </div>

      {activeSectionTab === 'cargos' && (
        <>
      {/* Search and Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
          {/* Real-time search */}
          <div className="md:col-span-2 relative">
            <input
              type="text"
              placeholder="Buscar por nombre, secuencia, curso, sección o área..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-9 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            )}
          </div>

          {/* Filter by Curso */}
          <div>
            <select
              value={cursoFilter}
              onChange={(e) => {
                setCursoFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white font-medium text-slate-700 focus:border-blue-500 transition-all"
            >
              <option value="TODOS">Todos los Cursos</option>
              <option value="1°">1° Año</option>
              <option value="2°">2° Año</option>
              <option value="3°">3° Año</option>
              <option value="4°">4° Año</option>
              <option value="5°">5° Año</option>
              <option value="Institucional">Institucionales / No áulicos</option>
            </select>
          </div>

          {/* Filter by Turno */}
          <div>
            <select
              value={turnoFilter}
              onChange={(e) => {
                setTurnoFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white font-medium text-slate-700 focus:border-blue-500 transition-all"
            >
              <option value="TODOS">Todos los Turnos</option>
              <option value="Mañana">Turno Mañana (TM)</option>
              <option value="Tarde">Turno Tarde (TT)</option>
              <option value="Central">Turno Central (TC)</option>
              <option value="Extendido">Turno Extendido (TE)</option>
              <option value="Intermedio">Turno Intermedio (TI)</option>
              <option value="Vespertino">Disponibilidad / Vespertino (TV)</option>
            </select>
          </div>

          {/* Filter by Área Disciplinar */}
          <div>
            <select
              value={areaFilter}
              onChange={(e) => {
                setAreaFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white font-medium text-slate-700 focus:border-blue-500 transition-all"
            >
              <option value="TODAS">Todas las Áreas</option>
              <option value="SIN_AREA">Sin área asignada</option>
              {areas.map((a) => (
                <option key={a.id} value={String(a.area_id)}>
                  {a.siglas ? `[${a.siglas}] ` : ''}
                  {a.descripcion}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
          <div>
            <span>Total: <strong>{filteredCargos.length}</strong> de {cargos.length} cargos</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span>Por pág:</span>
            {[25, 50, 100, 9999].map((size) => (
              <button
                key={size}
                onClick={() => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
                className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all ${
                  pageSize === size
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {size === 9999 ? 'Todos' : size}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* LISTADO PRINCIPAL DE CARGOS Y PUESTOS */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[750px]">
            <thead>
              <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] tracking-wider border-b border-slate-200 select-none">
                <th className="py-2.5 px-2.5 w-9 text-center">
                  <GripVertical className="w-3.5 h-3.5 mx-auto text-slate-400" />
                </th>
                <th className="py-2.5 px-3">CARGO</th>
                <th className="py-2.5 px-3">AGENTES ASIGNADOS</th>
                <th className="py-2.5 px-3 text-right w-12">+</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {paginatedCargos.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    No se encontraron cargos coincidentes con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                paginatedCargos.map((cargo) => {
                  const puesto = puestos.find((p) => p.cargoId === cargo.id);
                  const assignedList = puesto?.agentesAsignados || [];

                  const cargoCompact = formatCargoCompactCode(cargo);
                  const obligShort = cargo.obligaciones ? cargo.obligaciones.replace(/horas?|cátedras?/gi, '').trim() : '';

                  return (
                    <tr
                      key={cargo.id}
                      onDragOver={(e) => handleDragOver(e, cargo.id)}
                      onDrop={(e) => handleDrop(e, cargo.id)}
                      onClick={() => setSelectedCargoDetail(cargo)}
                      className={`transition-all cursor-pointer group ${
                        dragOverCargoId === cargo.id
                          ? 'bg-blue-100/90 ring-2 ring-inset ring-blue-500 shadow-md'
                          : draggedCargoId === cargo.id
                          ? 'opacity-40 bg-slate-100'
                          : 'hover:bg-blue-50/40 border-slate-500'
                      }`}
                    >
                      {/* Column 1: Order only (6 dots drag handle) */}
                      <td
                        draggable
                        onDragStart={(e) => handleDragStart(e, cargo.id)}
                        onDragEnd={handleDragEnd}
                        className="py-2 px-2.5 align-middle text-center w-9 shrink-0 select-none"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div
                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-grab active:cursor-grabbing inline-flex items-center justify-center transition-colors"
                          title="Arrastrar para ordenar"
                        >
                          <GripVertical className="w-4 h-4" />
                        </div>
                      </td>

                      {/* Column 2: Minimal Cargo Details e.g. 220 Artes Visuales | 2A TM | 4 */}
                      <td className="py-2 px-3 align-middle whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="font-mono text-slate-600">{cargo.secuencia || '-'}</span>
                          <span className="font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                            {cargo.descripcion}
                          </span>
                          <span className="text-slate-300 font-bold select-none">|</span>
                          <span className="font-bold text-blue-700">{cargoCompact || '-'}</span>
                          {obligShort && (
                            <>
                              <span className="text-slate-300 font-bold select-none">|</span>
                              <span className="text-slate-600">{obligShort}</span>
                            </>
                          )}
                          {(cargo.areaSigla || cargo.area) && (
                            <>
                              <span className="text-slate-300 font-bold select-none">|</span>
                              <span
                                className="font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 rounded text-[11px]"
                                title={cargo.area}
                              >
                                {cargo.areaSigla || cargo.area}
                              </span>
                            </>
                          )}
                          {cargo.categoria && (
                            <>
                              <span className="text-slate-300 font-bold select-none">|</span>
                              <span
                                className="font-mono font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 py-0.2 rounded text-[11px]"
                                title={
                                  cargo.materia_cod
                                    ? `Categoría PF: ${cargo.categoria} · Materia: ${cargo.materia_cod}`
                                    : `Categoría PF: ${cargo.categoria}`
                                }
                              >
                                {cargo.categoria}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Column 3: Agentes asignados con indicación clara de licencias activas */}
                      <td className="py-2 px-3 align-middle">
                        {assignedList.length === 0 ? (
                          <span className="text-slate-400 italic text-xs">
                            (Vacante)
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            {assignedList.map((asig, idx) => {
                              const ag = agents.find((a) => a.id === asig.agenteId);
                              const isSpecialNote = asig.notaEspecial || (!ag && asig.observacion);
                              const noteText = asig.notaEspecial || asig.observacion || '';

                              // Check if agent has active license covering THIS specific cargo/puesto
                              const activeLic = ag
                                ? dataService.getActiveLicenseForAgent(
                                    activeLicensesMap,
                                    ag,
                                    cargo,
                                    puesto
                                  )
                                : null;

                              const sitLabel = normalizeSituacionRevista(
                                asig.situacionRevista,
                                idx === 0 ? 'Titular' : 'Suplente'
                              );
                              const sitCode = getSituacionRevistaCode(sitLabel);
                              const statusDisplay = getAgentStatusDisplay(activeLic);

                              return (
                                <React.Fragment key={`asig-${cargo.id}-${asig.agenteId || idx}-${idx}`}>
                                  {idx > 0 && (
                                    <span className="text-slate-300 font-bold select-none">/</span>
                                  )}

                                  {ag ? (
                                    <div
                                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border transition-all ${statusDisplay.chipClass}`}
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      {/* Selectable Legajo */}
                                      <span
                                        className="font-mono text-[10px] text-slate-500 font-semibold select-text cursor-text"
                                        title="Legajo (seleccionable para copiar)"
                                        onMouseDown={(e) => e.stopPropagation()}
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        {ag.employeeNumber}
                                      </span>

                                      {/* Clickable Title-Case Agent Name -> Opens Full Agent Profile Modal */}
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setViewingAgent(ag);
                                        }}
                                        className={`font-semibold text-left hover:underline hover:text-blue-700 transition-colors cursor-pointer ${
                                          statusDisplay.strikeName ? 'line-through text-slate-500' : 'text-slate-900'
                                        }`}
                                        title="Ver ficha y horarios del agente"
                                      >
                                        {formatAgentName(ag.fullName)}
                                      </button>

                                      {/* Situación de revista shorthand: (T), (I), (S), (P), (M) */}
                                      <span
                                        className="text-[10px] font-bold text-slate-500"
                                        title={sitLabel}
                                      >
                                        {sitCode}
                                      </span>

                                      {/* Color-only Status Dot with Tooltip */}
                                      <span
                                        className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 cursor-help ${statusDisplay.dotClass}`}
                                        title={statusDisplay.tooltip}
                                        aria-label={statusDisplay.tooltip}
                                      />

                                      {/* Edit agent or situación de revista button */}
                                      {puesto && (
                                        <button
                                          type="button"
                                          onClick={(e) => handleOpenEditAssignment(e, puesto, cargo, asig, idx)}
                                          className="text-slate-400 hover:text-blue-600 p-0.5 rounded transition-colors cursor-pointer"
                                          title="Editar agente o situación de revista"
                                        >
                                          <Edit3 className="w-3 h-3" />
                                        </button>
                                      )}

                                      {/* Remove agent from post button (with in-app confirmation) */}
                                      {puesto && (
                                        <button
                                          type="button"
                                          onClick={(e) => handleRequestRemoveAgent(e, puesto, cargo, ag, sitLabel)}
                                          className="text-slate-400 hover:text-red-600 p-0.5 rounded transition-colors cursor-pointer"
                                          title="Desasignar del puesto"
                                        >
                                          <X className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  ) : isSpecialNote ? (
                                    <span
                                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold border ${
                                        noteText.includes('ASAMBLEA')
                                          ? 'bg-amber-50 text-amber-900 border-amber-300'
                                          : noteText.includes('SP')
                                          ? 'bg-slate-100 text-slate-600 border-slate-300'
                                          : 'bg-rose-50 text-rose-800 border-rose-200'
                                      }`}
                                    >
                                      {noteText.includes('ASAMBLEA')
                                        ? 'En Asamblea'
                                        : noteText.includes('SP')
                                        ? 'Sin Proveer'
                                        : noteText}
                                    </span>
                                  ) : null}
                                </React.Fragment>
                              );
                            })}
                          </div>
                        )}
                      </td>

                      {/* Column 4: Assign button */}
                      <td className="py-2 px-3 text-right align-middle w-12">
                        <button
                          type="button"
                          onClick={(e) => handleOpenAssign(e, cargo, puesto)}
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white border border-blue-200 transition-colors font-bold text-sm cursor-pointer"
                          title="Asignar agente al puesto"
                        >
                          +
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination controls */}
        {pageSize !== 9999 && totalPages > 1 && (
          <div className="p-2 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-slate-500">
              Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> (Total: {filteredCargos.length} cargos)
            </div>

            <div className="flex items-center gap-1 self-center">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(1)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 disabled:opacity-40 hover:bg-slate-50 font-bold"
              >
                « Primera
              </button>
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 disabled:opacity-40 hover:bg-slate-50 font-bold"
              >
                ‹ Anterior
              </button>

              <span className="px-3 py-1.5 font-bold text-blue-700 bg-blue-50 rounded-lg border border-blue-200">
                {currentPage}
              </span>

              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 disabled:opacity-40 hover:bg-slate-50 font-bold"
              >
                Siguiente ›
              </button>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(totalPages)}
                className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 disabled:opacity-40 hover:bg-slate-50 font-bold"
              >
                Última »
              </button>
            </div>
          </div>
        )}
      </div>
        </>
      )}

      {/* TAB 2: ÁREAS DISCIPLINARES Y SIGLAS EDITABLES */}
      {activeSectionTab === 'areas' && (
        <div className="space-y-4">
          {areasNotice && (
            <div
              className={`p-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 ${
                areasNotice.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span>{areasNotice.text}</span>
              <button type="button" onClick={() => setAreasNotice(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!hasNativeSiglasCol && (
            <div className="p-3 rounded-xl bg-slate-100 border border-slate-200 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-slate-500 shrink-0" />
                <span>
                  Las siglas/acrónimos editados ya se guardan y sincronizan en la nube. Si deseás agregar la columna nativa <code className="font-mono bg-white px-1 rounded">siglas</code> en Supabase, ejecutá la migración SQL.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowAreaSqlModal(true)}
                className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                Ver SQL Supabase
              </button>
            </div>
          )}

          {/* Crear Nueva Área */}
          <form
            onSubmit={handleCreateAreaSubmit}
            className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="flex-1">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nueva Área
              </label>
              <input
                type="text"
                placeholder="Ej: Educación Tecnológica"
                value={newAreaDesc}
                onChange={(e) => setNewAreaDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none focus:border-blue-500"
              />
            </div>
            <div className="w-full sm:w-44">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Sigla / Acrónimo
              </label>
              <input
                type="text"
                maxLength={30}
                placeholder="Ej: ET"
                value={newAreaSiglas}
                onChange={(e) => setNewAreaSiglas(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-mono uppercase outline-none focus:border-blue-500"
              />
            </div>
            <button
              type="submit"
              disabled={!newAreaDesc.trim() || isCreatingArea}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isCreatingArea ? 'Creando...' : 'Agregar Área'}</span>
            </button>
          </form>

          {/* Tabla de Áreas */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm min-w-[680px]">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] tracking-wider border-b border-slate-200">
                    <th className="py-3 px-3.5 w-16">ID</th>
                    <th className="py-3 px-3.5">Áreas (Editable)</th>
                    <th className="py-3 px-3.5 w-48">Siglas / Acrónimo (Editable)</th>
                    <th className="py-3 px-3.5 w-36 text-center">Cargos</th>
                    <th className="py-3 px-3.5 w-32 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {areas.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-slate-400">
                        No hay áreas cargadas en la base de datos.
                      </td>
                    </tr>
                  ) : (
                    areas.map((area) => {
                      const draft = areaDrafts[area.area_id] || {
                        descripcion: area.descripcion,
                        siglas: area.siglas || '',
                      };
                      const isDirty =
                        draft.descripcion.trim() !== area.descripcion.trim() ||
                        draft.siglas.trim().toUpperCase() !== (area.siglas || '').trim().toUpperCase();
                      const count = cargoCountByAreaId.get(area.area_id) || 0;
                      const isSavingRow = savingAreaId === area.area_id;

                      return (
                        <tr key={area.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3.5 font-mono text-xs text-slate-500 tabular-nums">
                            {area.area_id}
                          </td>
                          <td className="py-2.5 px-3.5">
                            <input
                              type="text"
                              value={draft.descripcion}
                              onChange={(e) =>
                                setAreaDrafts((prev) => ({
                                  ...prev,
                                  [area.area_id]: { ...draft, descripcion: e.target.value },
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && isDirty) {
                                  e.preventDefault();
                                  handleSaveAreaRow(area.area_id);
                                }
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 focus:border-blue-500 bg-white font-semibold text-slate-900 text-xs sm:text-sm outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-3.5">
                            <input
                              type="text"
                              maxLength={30}
                              placeholder="Sin sigla"
                              value={draft.siglas}
                              onChange={(e) =>
                                setAreaDrafts((prev) => ({
                                  ...prev,
                                  [area.area_id]: {
                                    ...draft,
                                    siglas: e.target.value.toUpperCase(),
                                  },
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && isDirty) {
                                  e.preventDefault();
                                  handleSaveAreaRow(area.area_id);
                                }
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 focus:border-blue-500 bg-white font-mono uppercase font-bold text-indigo-700 text-xs sm:text-sm outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-3.5 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                setAreaFilter(String(area.area_id));
                                setCurrentPage(1);
                                setActiveSectionTab('cargos');
                              }}
                              className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 font-semibold text-xs tabular-nums cursor-pointer"
                              title="Ver cargos asignados a esta área"
                            >
                              {count} cargo{count === 1 ? '' : 's'}
                            </button>
                          </td>
                          <td className="py-2.5 px-3.5 text-right">
                            <button
                              type="button"
                              disabled={!isDirty || isSavingRow}
                              onClick={() => handleSaveAreaRow(area.area_id)}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                isDirty
                                  ? 'bg-blue-600 hover:bg-blue-700 text-white cursor-pointer'
                                  : 'bg-slate-100 text-slate-400 cursor-default'
                              }`}
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{isSavingRow ? 'Guardando...' : 'Guardar'}</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE PERFIL COMPLETO DE AGENTE */}
      {viewingAgent && (
        <AgentProfileModal
          agent={viewingAgent}
          cargos={cargos}
          puestos={puestos}
          onClose={() => setViewingAgent(null)}
        />
      )}

      {/* ASSIGN AGENT MODAL (Section 6 & 14) - Dynamic Combobox Selector */}
      {assigningPuesto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 animate-scale-up my-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2 text-slate-900">
                  <UserPlus className="w-5 h-5 text-blue-600" />
                  <h3 className="font-bold text-base">Asignar Agente al Cargo</h3>
                </div>
                {assigningCargo && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-1">
                    <span className="px-1.5 py-0.2 rounded font-mono font-bold text-[10px] bg-slate-900 text-white">
                      SEC. {assigningCargo.secuencia}
                    </span>
                    <span className="text-xs font-bold text-slate-700">
                      {assigningCargo.descripcion}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-600">
                      ({formatCargoCompactCode(assigningCargo)})
                    </span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setAssigningPuesto(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {assignError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{assignError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmAssign} className="space-y-4 text-xs sm:text-sm">
              {/* SELECTOR DINÁMICO DE AGENTES */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Seleccionar Agente <span className="text-red-500">*</span>
                </label>

                {selectedAssignAgent ? (
                  /* Agente seleccionado: Tarjeta de confirmación */
                  <div className="p-3 bg-blue-50/80 border-2 border-blue-200 rounded-xl flex items-center justify-between gap-3 animate-fade-in">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                        {selectedAssignAgent.apellidos.charAt(0) || selectedAssignAgent.fullName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm truncate">
                            {formatAgentName(selectedAssignAgent.fullName)}
                          </span>
                          <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                            Activo
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600 font-mono mt-0.5">
                          <span>Legajo: <strong className="text-slate-800">{selectedAssignAgent.employeeNumber || selectedAssignAgent.legajo}</strong></span>
                          <span>•</span>
                          <span>DNI: <strong className="text-slate-800">{selectedAssignAgent.dni}</strong></span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setAssignAgentId('');
                        setAssignAgentSearch('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors shrink-0 flex items-center gap-1 shadow-2xs"
                      title="Cambiar agente seleccionado"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cambiar</span>
                    </button>
                  </div>
                ) : (
                  /* Selector dinámico con buscador interactivo en vivo */
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        autoFocus
                        value={assignAgentSearch}
                        onChange={(e) => setAssignAgentSearch(e.target.value)}
                        placeholder="Escriba apellido, nombre, DNI o legajo..."
                        className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                      />
                      {assignAgentSearch && (
                        <button
                          type="button"
                          onClick={() => setAssignAgentSearch('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                      <span>
                        {assignAgentSearch.trim()
                          ? `Coincidencias encontradas (${filteredAgentsToAssign.length}):`
                          : 'Sugerencias rápidas (o escriba para filtrar):'}
                      </span>
                      <span className="font-mono text-slate-400">{agents.length} agentes registrados</span>
                    </div>

                    {/* Lista scrollable con resultados inmediatos */}
                    <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white shadow-2xs">
                      {filteredAgentsToAssign.length === 0 ? (
                        <div className="p-4 text-center text-slate-400 text-xs">
                          No se encontraron agentes que coincidan con "{assignAgentSearch}".
                        </div>
                      ) : (
                        filteredAgentsToAssign.map((ag) => (
                          <button
                            key={ag.id}
                            type="button"
                            onClick={() => {
                              setAssignAgentId(ag.id);
                              setAssignError(null);
                            }}
                            className="w-full px-3 py-2.5 text-left hover:bg-blue-50/70 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-slate-900 group-hover:text-blue-700 truncate">
                                {formatAgentName(ag.fullName)}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2 mt-0.5">
                                <span>Leg. {ag.employeeNumber || ag.legajo}</span>
                                <span>•</span>
                                <span>DNI {ag.dni}</span>
                              </div>
                            </div>
                            <span className="text-[11px] font-bold text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 flex items-center gap-0.5">
                              Seleccionar →
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Situación de Revista
                </label>
                <select
                  value={assignSituacion}
                  onChange={(e) => setAssignSituacion(e.target.value as SituacionRevista)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-100 font-medium"
                >
                  {SITUACION_REVISTA_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt} {getSituacionRevistaCode(opt)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAssigningPuesto(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!assignAgentId || isAssigning}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold shadow-md transition-all cursor-pointer"
                >
                  {isAssigning ? 'Guardando...' : 'Asignar Agente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT ASSIGNMENT MODAL (Cambiar agente actual o situación de revista) */}
      {editingAssignment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={() => !isUpdatingAssignment && setEditingAssignment(null)}
        >
          <div
            className="bg-white w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-auto max-h-[92vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2 text-slate-900">
                  <Edit3 className="w-5 h-5 text-blue-600" />
                  <h3 className="font-bold text-base">Editar Asignación del Cargo</h3>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                  <span className="px-1.5 py-0.2 rounded font-mono font-bold text-[10px] bg-slate-900 text-white">
                    SEC. {editingAssignment.cargo.secuencia}
                  </span>
                  <span className="text-xs font-bold text-slate-700">
                    {editingAssignment.cargo.descripcion}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-600">
                    ({formatCargoCompactCode(editingAssignment.cargo)})
                  </span>
                </div>
              </div>
              <button
                type="button"
                disabled={isUpdatingAssignment}
                onClick={() => setEditingAssignment(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editAssignError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{editAssignError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmEditAssignment} className="space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Agente Asignado <span className="text-red-500">*</span>
                </label>

                {selectedEditAssignAgent ? (
                  <div className="p-3 bg-blue-50/80 border-2 border-blue-200 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                        {formatAgentName(selectedEditAssignAgent.apellidos || selectedEditAssignAgent.fullName).charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 text-sm truncate">
                          {formatAgentName(selectedEditAssignAgent.fullName)}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600 font-mono mt-0.5">
                          <span>Legajo: <strong className="text-slate-800">{selectedEditAssignAgent.employeeNumber || selectedEditAssignAgent.legajo}</strong></span>
                          <span>•</span>
                          <span>DNI: <strong className="text-slate-800">{selectedEditAssignAgent.dni}</strong></span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setEditAssignAgentId('');
                        setEditAssignAgentSearch('');
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors shrink-0 flex items-center gap-1 shadow-2xs"
                      title="Cambiar agente seleccionado"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Cambiar</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        autoFocus
                        value={editAssignAgentSearch}
                        onChange={(e) => setEditAssignAgentSearch(e.target.value)}
                        placeholder="Escriba apellido, nombre, DNI o legajo..."
                        className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                      />
                      {editAssignAgentSearch && (
                        <button
                          type="button"
                          onClick={() => setEditAssignAgentSearch('')}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white shadow-2xs">
                      {filteredAgentsToEdit.length === 0 ? (
                        <div className="p-4 text-center text-slate-400 text-xs">
                          No se encontraron agentes que coincidan con "{editAssignAgentSearch}".
                        </div>
                      ) : (
                        filteredAgentsToEdit.map((ag) => (
                          <button
                            key={ag.id}
                            type="button"
                            onClick={() => {
                              setEditAssignAgentId(ag.id);
                              setEditAssignError(null);
                            }}
                            className="w-full px-3 py-2.5 text-left hover:bg-blue-50/70 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-slate-900 group-hover:text-blue-700 truncate">
                                {formatAgentName(ag.fullName)}
                              </div>
                              <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2 mt-0.5">
                                <span>Leg. {ag.employeeNumber || ag.legajo}</span>
                                <span>•</span>
                                <span>DNI {ag.dni}</span>
                              </div>
                            </div>
                            <span className="text-[11px] font-bold text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 flex items-center gap-0.5">
                              Seleccionar →
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Situación de Revista
                </label>
                <select
                  value={editAssignSituacion}
                  onChange={(e) => setEditAssignSituacion(e.target.value as SituacionRevista)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-100 font-medium"
                >
                  {SITUACION_REVISTA_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt} {getSituacionRevistaCode(opt)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={isUpdatingAssignment}
                  onClick={() => setEditingAssignment(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!editAssignAgentId || isUpdatingAssignment}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold shadow-md transition-all cursor-pointer"
                >
                  {isUpdatingAssignment ? 'Guardando...' : 'Guardar Cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM REMOVE AGENT MODAL */}
      {removingAssignment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto"
          onClick={() => !isRemovingAssignment && setRemovingAssignment(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-base text-slate-900">
                  Desasignar agente del puesto
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  ¿Está seguro que desea desasignar a{' '}
                  <strong className="text-slate-900">
                    {formatAgentName(removingAssignment.agent.fullName)}
                  </strong>{' '}
                  (Leg. {removingAssignment.agent.employeeNumber} •{' '}
                  {removingAssignment.situacionRevista}) de{' '}
                  <strong className="text-slate-900">
                    {removingAssignment.cargo.descripcion}
                  </strong>
                  ?
                </p>
              </div>
            </div>

            {removeAssignError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{removeAssignError}</span>
              </div>
            )}

            <div className="flex gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={isRemovingAssignment}
                onClick={() => setRemovingAssignment(null)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs sm:text-sm hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isRemovingAssignment}
                onClick={handleConfirmRemoveAgent}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-md transition-colors cursor-pointer"
              >
                {isRemovingAssignment ? 'Desasignando...' : 'Desasignar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETALLE DEL CARGO MODAL (Section 15) */}
      {/* "Al hacer click sobre un cargo, mostrar un panel/modal con:
          - Información completa del cargo
          - Secuencia, Turno, Curso, Sección, Descripción, Obligaciones, Área
          - Todos sus horarios
          - Horario de articulación, si existe (separado)
          - Puestos
          - Agentes asignados" */}
      {selectedCargoDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 font-mono bg-blue-50 px-2 py-0.5 rounded">
                  {selectedCargoDetail.secuencia}
                </span>
                <h3 className="font-bold text-lg text-slate-900 mt-1 leading-tight">
                  {selectedCargoDetail.descripcion}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const c = selectedCargoDetail;
                    setSelectedCargoDetail(null);
                    handleOpenEditCargo(c);
                  }}
                  className="p-1.5 text-slate-500 hover:text-blue-600 rounded-lg hover:bg-blue-50"
                  title="Editar cargo"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSelectedCargoDetail(null)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Information Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs">
              <div>
                <span className="text-slate-400 block font-medium">Turno:</span>
                <span className="font-semibold text-slate-800">{getTurnoShort(selectedCargoDetail.turno, selectedCargoDetail.turno_codigo)}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Curso / Sección:</span>
                <span className="font-semibold text-slate-800">{formatCargoCompactCode(selectedCargoDetail)}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Área:</span>
                <span className="font-semibold text-slate-800">
                  {selectedCargoDetail.area
                    ? `${selectedCargoDetail.areaSigla ? `[${selectedCargoDetail.areaSigla}] ` : ''}${selectedCargoDetail.area}`
                    : 'Sin área asignada'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Estado:</span>
                <span className="font-semibold text-emerald-700">Activo</span>
              </div>
            </div>

            {/* Obligaciones */}
            {selectedCargoDetail.obligaciones && (
              <div className="text-xs bg-blue-50/50 p-3.5 rounded-xl border border-blue-100">
                <span className="font-bold text-blue-900 block mb-0.5">Obligaciones asignadas:</span>
                <p className="text-blue-800">{selectedCargoDetail.obligaciones}</p>
              </div>
            )}

            {/* Structured Horarios (Section 7 & 15: ordenados y claros) */}
            <div className="space-y-2">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" />
                <span>Horarios de Clase</span>
              </h4>

              {(!selectedCargoDetail.horarios || selectedCargoDetail.horarios.length === 0) ? (
                <p className="text-xs text-slate-400 italic">No hay horarios regulares cargados.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {selectedCargoDetail.horarios.map((h, i) => (
                    <div key={`cargo-detail-h-${selectedCargoDetail.id}-${i}`} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between font-mono">
                      <span className="font-bold text-slate-800">{h.dia}</span>
                      <span className="text-blue-700 font-semibold">{h.horaIngreso} a {h.horaSalida}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Horario de Articulación (Section 7 & 15: visualizado separado) */}
            {(selectedCargoDetail.tieneArticulacion || selectedCargoDetail.tiene_art) && (
              <div className="p-3.5 bg-indigo-50 border border-indigo-200 rounded-xl text-xs space-y-1">
                <span className="font-bold text-indigo-950 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-indigo-600" />
                  Horario de Articulación:
                </span>
                {selectedCargoDetail.horarioArticulacion ? (
                  <p className="font-mono text-indigo-900 pl-5">
                    {selectedCargoDetail.horarioArticulacion.dia} de {selectedCargoDetail.horarioArticulacion.horaIngreso} a {selectedCargoDetail.horarioArticulacion.horaSalida}
                  </p>
                ) : (
                  <p className="text-indigo-700 pl-5 italic">Posee articulación (horario a convenir).</p>
                )}
              </div>
            )}

            {/* Puestos y Agentes asignados (Section 15) */}
            <div className="space-y-2 pt-1 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span>Agentes Asignados al Puesto</span>
                </h4>
              </div>

              {(() => {
                const puesto = puestos.find((p) => p.cargoId === selectedCargoDetail.id);
                if (!puesto || puesto.agentesAsignados.length === 0) {
                  return (
                    <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                      Puesto actualmente sin agentes designados.
                    </p>
                  );
                }

                return (
                  <div className="space-y-2">
                    {puesto.agentesAsignados.map((asig, idx) => {
                      const ag = agents.find((a) => a.id === asig.agenteId);
                      if (!ag) return null;

                      return (
                        <div key={`puesto-asig-${asig.agenteId}-${idx}`} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs sm:text-sm">
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center font-mono">
                              {asig.orden}
                            </span>
                            <div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCargoDetail(null);
                                  setViewingAgent(ag);
                                }}
                                className="font-bold text-slate-900 hover:text-blue-700 hover:underline block text-left cursor-pointer"
                              >
                                {formatAgentName(ag.fullName)}
                              </button>
                              <span className="text-xs text-slate-500 font-mono select-text">
                                Legajo: {ag.employeeNumber} • DNI: {ag.dni} • {ag.email}
                              </span>
                            </div>
                          </div>
                          <span
                            className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-white border border-slate-200 text-slate-700"
                            title={asig.situacionRevista || 'Titular'}
                          >
                            {getSituacionRevistaCode(asig.situacionRevista || 'Titular')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedCargoDetail(null)}
                className="py-2 px-5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs sm:text-sm transition-colors"
              >
                Cerrar Detalle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT CARGO MODAL (Section 5, 7) */}
      {showCargoFormModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-900">
                <Briefcase className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-lg">
                  {editingCargo ? 'Editar Cargo Institucional' : 'Crear Nuevo Cargo'}
                </h3>
              </div>
              <button
                onClick={() => setShowCargoFormModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cargoFormError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                <span>{cargoFormError}</span>
              </div>
            )}

            <form onSubmit={handleSaveCargo} className="space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Secuencia <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="220"
                    value={cargoForm.secuencia}
                    onChange={(e) => setCargoForm({ ...cargoForm, secuencia: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Turno <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={cargoForm.turno}
                    onChange={(e) => setCargoForm({ ...cargoForm, turno: e.target.value as any })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
                  >
                    <option value="Mañana">Mañana</option>
                    <option value="Tarde">Tarde</option>
                    <option value="Central">Central</option>
                    <option value="Extendido">Extendido</option>
                    <option value="Intermedio">Intermedio</option>
                    <option value="Vespertino">Vespertino</option>
                    <option value="Noche">Noche</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Curso y Sección <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Curso (ej: 2)"
                      value={cargoForm.curso}
                      onChange={(e) => setCargoForm({ ...cargoForm, curso: e.target.value })}
                      className="w-1/2 px-2.5 py-2.5 rounded-xl border border-slate-300"
                    />
                    <input
                      type="text"
                      placeholder="Div. (ej: A)"
                      value={cargoForm.seccion}
                      onChange={(e) => setCargoForm({ ...cargoForm, seccion: e.target.value })}
                      className="w-1/2 px-2.5 py-2.5 rounded-xl border border-slate-300"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Descripción del Cargo <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Profesor de Matemática"
                  value={cargoForm.descripcion}
                  onChange={(e) => setCargoForm({ ...cargoForm, descripcion: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Área
                  </label>
                  <select
                    value={cargoForm.area_id !== null && cargoForm.area_id !== undefined ? String(cargoForm.area_id) : ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const numId = val ? Number(val) : null;
                      const areaObj = numId ? areas.find((a) => a.area_id === numId) : undefined;
                      setCargoForm({
                        ...cargoForm,
                        area_id: numId,
                        area: areaObj?.descripcion || '',
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-medium text-slate-800 focus:border-blue-500 outline-none"
                  >
                    <option value="">— Sin área asignada —</option>
                    {areas.map((a) => (
                      <option key={a.id} value={String(a.area_id)}>
                        {a.siglas ? `[${a.siglas}] ` : ''}
                        {a.descripcion}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Obligaciones
                  </label>
                  <input
                    type="text"
                    placeholder="Planificaciones, mesas..."
                    value={cargoForm.obligaciones}
                    onChange={(e) => setCargoForm({ ...cargoForm, obligaciones: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Categoría PF
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: DAA6, DAD6, DEF2, DAY2"
                    value={cargoForm.categoria}
                    onChange={(e) =>
                      setCargoForm({ ...cargoForm, categoria: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Materia Cód. PF (9 dígitos)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: 746060405 o 000004003"
                    value={cargoForm.materia_cod}
                    onChange={(e) => setCargoForm({ ...cargoForm, materia_cod: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 font-mono"
                  />
                </div>
              </div>

              {/* Horarios estructurados builder (Section 5 & 7) */}
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-blue-600" />
                    <span>Horarios estructurados del cargo</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddHorario}
                    className="text-xs text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar horario</span>
                  </button>
                </div>

                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {cargoForm.horarios.map((h, index) => (
                    <div key={h.id || index} className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <select
                        value={h.dia}
                        onChange={(e) => {
                          const updated = [...cargoForm.horarios];
                          updated[index].dia = e.target.value as DiaSemana;
                          setCargoForm({ ...cargoForm, horarios: updated });
                        }}
                        className="px-2 py-1.5 bg-white rounded-lg border border-slate-300 text-xs font-semibold"
                      >
                        {(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as DiaSemana[]).map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>

                      <input
                        type="time"
                        value={h.horaIngreso}
                        onChange={(e) => {
                          const updated = [...cargoForm.horarios];
                          updated[index].horaIngreso = e.target.value;
                          setCargoForm({ ...cargoForm, horarios: updated });
                        }}
                        className="px-2 py-1.5 bg-white rounded-lg border border-slate-300 font-mono text-xs"
                      />
                      <span className="text-slate-400">a</span>
                      <input
                        type="time"
                        value={h.horaSalida}
                        onChange={(e) => {
                          const updated = [...cargoForm.horarios];
                          updated[index].horaSalida = e.target.value;
                          setCargoForm({ ...cargoForm, horarios: updated });
                        }}
                        className="px-2 py-1.5 bg-white rounded-lg border border-slate-300 font-mono text-xs"
                      />

                      <button
                        type="button"
                        onClick={() => handleRemoveHorario(h.id)}
                        className="text-slate-400 hover:text-red-600 p-1 ml-auto"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Articulación toggle & Horario (Section 7) */}
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-bold text-slate-800 block">¿Tiene horario de articulación?</span>
                    <span className="text-slate-400 text-xs">Horario especial separado del horario normal</span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={cargoForm.tieneArticulacion}
                      onChange={(e) => setCargoForm({ ...cargoForm, tieneArticulacion: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>

                {cargoForm.tieneArticulacion && (
                  <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl space-y-2">
                    <span className="font-semibold text-indigo-900 text-xs block">Definir horario de articulación:</span>
                    <div className="flex items-center gap-2">
                      <select
                        value={cargoForm.horarioArticulacion?.dia || 'Miércoles'}
                        onChange={(e) =>
                          setCargoForm({
                            ...cargoForm,
                            horarioArticulacion: {
                              id: 'ha-' + Date.now(),
                              dia: e.target.value as DiaSemana,
                              horaIngreso: cargoForm.horarioArticulacion?.horaIngreso || '11:00',
                              horaSalida: cargoForm.horarioArticulacion?.horaSalida || '12:00',
                            },
                          })
                        }
                        className="px-2.5 py-1.5 bg-white rounded-lg border border-slate-300 text-xs font-semibold"
                      >
                        {(['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'] as DiaSemana[]).map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                      <input
                        type="time"
                        value={cargoForm.horarioArticulacion?.horaIngreso || '11:00'}
                        onChange={(e) =>
                          setCargoForm({
                            ...cargoForm,
                            horarioArticulacion: {
                              id: 'ha-' + Date.now(),
                              dia: cargoForm.horarioArticulacion?.dia || 'Miércoles',
                              horaIngreso: e.target.value,
                              horaSalida: cargoForm.horarioArticulacion?.horaSalida || '12:00',
                            },
                          })
                        }
                        className="px-2 py-1.5 bg-white rounded-lg border border-slate-300 font-mono text-xs"
                      />
                      <span className="text-slate-400 text-xs">a</span>
                      <input
                        type="time"
                        value={cargoForm.horarioArticulacion?.horaSalida || '12:00'}
                        onChange={(e) =>
                          setCargoForm({
                            ...cargoForm,
                            horarioArticulacion: {
                              id: 'ha-' + Date.now(),
                              dia: cargoForm.horarioArticulacion?.dia || 'Miércoles',
                              horaIngreso: cargoForm.horarioArticulacion?.horaIngreso || '11:00',
                              horaSalida: e.target.value,
                            },
                          })
                        }
                        className="px-2 py-1.5 bg-white rounded-lg border border-slate-300 font-mono text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowCargoFormModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingCargo}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold shadow-md transition-colors cursor-pointer"
                >
                  {isSavingCargo ? 'Guardando en Supabase...' : editingCargo ? 'Guardar Cambios' : 'Crear Cargo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ASIGNACIÓN MASIVA DE ÁREAS A CARGOS */}
      {showBulkAreaModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => !isBulkSaving && setShowBulkAreaModal(false)}
        >
          <div
            className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-5 h-5 text-indigo-600" />
                <div>
                  <h3 className="font-bold text-base text-slate-900">
                    Asignar Áreas en Lote
                  </h3>
                  <p className="text-xs text-slate-500">
                    Filtre los cargos (ej. por materia) y asígneles su Área en Supabase en un solo paso.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isBulkSaving}
                onClick={() => setShowBulkAreaModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleBulkAssignSubmit} className="flex-1 flex flex-col overflow-hidden">
              <div className="p-4 sm:p-5 space-y-3 border-b border-slate-100 bg-slate-50/70">
                {bulkFeedback && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-medium ${
                      bulkFeedback.type === 'success'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                    }`}
                  >
                    {bulkFeedback.text}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Filtrar cargos por materia / secuencia / curso
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        placeholder="Ej: Matemática, Preceptor, Biología..."
                        value={bulkSearch}
                        onChange={(e) => setBulkSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Área a asignar
                    </label>
                    <select
                      value={bulkTargetAreaId}
                      onChange={(e) => setBulkTargetAreaId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-medium outline-none focus:border-blue-500"
                    >
                      <option value="">— Quitar / Sin área asignada —</option>
                      {areas.map((a) => (
                        <option key={a.id} value={String(a.area_id)}>
                          {a.siglas ? `[${a.siglas}] ` : ''}
                          {a.descripcion}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={bulkOnlyUnassigned}
                      onChange={(e) => setBulkOnlyUnassigned(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Mostrar solo cargos sin área asignada</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setBulkSelectedCargoIds(bulkFilteredCargos.map((c) => c.id))
                      }
                      className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 font-semibold text-slate-700 cursor-pointer"
                    >
                      Seleccionar todos ({bulkFilteredCargos.length})
                    </button>
                    {bulkSelectedCargoIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setBulkSelectedCargoIds([])}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-600 cursor-pointer"
                      >
                        Limpiar selección
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2">
                {bulkFilteredCargos.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No hay cargos coincidentes con los filtros actuales.
                  </div>
                ) : (
                  bulkFilteredCargos.map((c) => {
                    const checked = bulkSelectedCargoIds.includes(c.id);
                    return (
                      <label
                        key={c.id}
                        className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-xs cursor-pointer ${
                          checked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setBulkSelectedCargoIds((prev) => [...prev, c.id]);
                              } else {
                                setBulkSelectedCargoIds((prev) =>
                                  prev.filter((id) => id !== c.id)
                                );
                              }
                            }}
                            className="rounded border-slate-300 text-blue-600"
                          />
                          <span className="font-mono text-slate-500">Sec. {c.secuencia}</span>
                          <span className="font-bold text-slate-900 truncate">{c.descripcion}</span>
                          <span className="text-slate-500 font-semibold">
                            {formatCargoCompactCode(c)}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-indigo-700 shrink-0">
                          {c.areaSigla || c.area || 'Sin área'}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>

              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
                <span className="text-xs text-slate-600 tabular-nums">
                  Seleccionados: <strong>{bulkSelectedCargoIds.length}</strong>
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={isBulkSaving}
                    onClick={() => setShowBulkAreaModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-white cursor-pointer"
                  >
                    Cerrar
                  </button>
                  <button
                    type="submit"
                    disabled={bulkSelectedCargoIds.length === 0 || isBulkSaving}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {isBulkSaving ? 'Aplicando...' : 'Aplicar Área'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MIGRACIÓN SQL COLUMNA SIGLAS EN SUPABASE */}
      {showAreaSqlModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
          onClick={() => setShowAreaSqlModal(false)}
        >
          <div
            className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-slate-700" />
                <h3 className="font-bold text-base text-slate-900">
                  Agregar columna siglas en tabla areas (Supabase)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAreaSqlModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Copiá y ejecutá este script en el SQL Editor de Supabase (también disponible en <code className="font-mono bg-slate-100 px-1 rounded">database/migration_areas_siglas.sql</code>):
            </p>
            <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
{`ALTER TABLE public.areas
  ADD COLUMN IF NOT EXISTS siglas VARCHAR(30);

GRANT ALL ON TABLE public.areas TO anon, authenticated, service_role;`}
            </pre>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(
                    `ALTER TABLE public.areas\n  ADD COLUMN IF NOT EXISTS siglas VARCHAR(30);\n\nGRANT ALL ON TABLE public.areas TO anon, authenticated, service_role;`
                  );
                  setAreasNotice({ type: 'success', text: 'Script SQL copiado al portapapeles.' });
                  setShowAreaSqlModal(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copiar SQL</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
