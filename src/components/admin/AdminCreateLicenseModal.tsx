import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Briefcase,
  Calendar,
  CheckCircle2,
  FileCheck2,
  FilePlus2,
  FileText,
  Info,
  Layers,
  Paperclip,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { Agent, AssignedPost, LicenseRequest, LicenseStatus, LicenseType } from '../../types';
import {
  calculateDaysBetween,
  dataService,
  formatYMD,
  generateLicenseRequestCode,
} from '../../services/dataService';
import {
  FOLDER_CONSTANCIAS_ID,
  processFileForUpload,
  uploadFileToDrive,
} from '../../services/googleDriveService';
import { evaluateLicenseRules } from '../../utils/licenseValidation';
import { getAdminLicenseCode, getAdminLicensePrimaryLabel } from '../../utils/licenseDisplay';

interface AdminCreateLicenseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (created: LicenseRequest) => void;
  adminEmail: string;
  initialAgent?: Agent | null;
}

const ADMIN_INITIAL_STATUS_OPTIONS: LicenseStatus[] = [
  'Autorizada',
  'Justificada',
  'Pendiente',
  'Completada',
  'Injustificada',
  'Descuento',
  'Rechazada',
];

export const AdminCreateLicenseModal: React.FC<AdminCreateLicenseModalProps> = ({
  isOpen,
  onClose,
  onCreated,
  adminEmail,
  initialAgent = null,
}) => {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [licenseTypes, setLicenseTypes] = useState<LicenseType[]>([]);

  const [agentSearch, setAgentSearch] = useState('');
  const [includeInactiveAgents, setIncludeInactiveAgents] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);

  const [assignedPosts, setAssignedPosts] = useState<AssignedPost[]>([]);
  const [postSelectionType, setPostSelectionType] = useState<'ALL' | 'SPECIFIC'>('SPECIFIC');
  const [selectedPostIds, setSelectedPostIds] = useState<string[]>([]);

  const todayStr = formatYMD(new Date());
  const [dateFrom, setDateFrom] = useState(todayStr);
  const [dateTo, setDateTo] = useState(todayStr);
  const [selectedTypeId, setSelectedTypeId] = useState('');
  const [isArticulation, setIsArticulation] = useState(false);

  const [obligacionesCantidad, setObligacionesCantidad] = useState<number>(1);
  const [obligacionesDetalle, setObligacionesDetalle] = useState('');
  const [motivo, setMotivo] = useState('');

  const [initialStatus, setInitialStatus] = useState<LicenseStatus>('Autorizada');
  const [statusObservation, setStatusObservation] = useState('');

  const [justificationFile, setJustificationFile] = useState<{
    name: string;
    size: string;
    dataUrl: string;
  } | null>(null);

  const [allowRuleOverride, setAllowRuleOverride] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const allAgents = dataService.getAgents();
    setAgents(allAgents);

    const allTypes = dataService.getAllLicenseTypes();
    const activeTypes = allTypes.filter((t) => t.active !== false);
    const availableTypes = [...(activeTypes.length > 0 ? activeTypes : allTypes)].sort((a, b) => {
      if (Boolean(a.habilitadoAgente) !== Boolean(b.habilitadoAgente)) {
        return a.habilitadoAgente ? -1 : 1;
      }
      return getAdminLicenseCode(a).localeCompare(getAdminLicenseCode(b), 'es');
    });
    setLicenseTypes(availableTypes);

    setAgentSearch('');
    setIncludeInactiveAgents(false);

    if (initialAgent) {
      const matched =
        allAgents.find(
          (a) =>
            a.id === initialAgent.id ||
            (initialAgent.agente_id && a.agente_id === initialAgent.agente_id) ||
            (initialAgent.employeeNumber &&
              a.employeeNumber.trim().toLowerCase() ===
                initialAgent.employeeNumber.trim().toLowerCase())
        ) || initialAgent;
      setSelectedAgent(matched);
      const posts = matched.posts || [];
      setAssignedPosts(posts);
      if (posts.length > 0) {
        setPostSelectionType('SPECIFIC');
        setSelectedPostIds([posts[0].id]);
      } else {
        setPostSelectionType('ALL');
        setSelectedPostIds([]);
      }
      if (matched.activo === false) {
        setIncludeInactiveAgents(true);
      }
    } else {
      setSelectedAgent(null);
      setAssignedPosts([]);
      setPostSelectionType('SPECIFIC');
      setSelectedPostIds([]);
    }

    setDateFrom(todayStr);
    setDateTo(todayStr);
    setSelectedTypeId(availableTypes[0]?.id || '');
    setIsArticulation(false);
    setObligacionesCantidad(1);
    setObligacionesDetalle('');
    setMotivo('');
    setInitialStatus('Autorizada');
    setStatusObservation('');
    setJustificationFile(null);
    setAllowRuleOverride(false);
    setFormError(null);
    setIsSubmitting(false);
    setUploadProgressText(null);
  }, [isOpen, todayStr, initialAgent]);

  const filteredAgents = useMemo(() => {
    const q = agentSearch.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    return agents
      .filter((a) => includeInactiveAgents || a.activo !== false)
      .filter((a) => {
        if (!q) return true;
        const nameMatch = (a.fullName || '').toLowerCase().includes(q);
        const empMatch = (a.employeeNumber || '').toLowerCase().includes(q);
        const dniMatch = qDigits ? (a.dni || '').replace(/\D/g, '').includes(qDigits) : false;
        return nameMatch || empMatch || dniMatch;
      })
      .sort((a, b) => (a.fullName || '').localeCompare(b.fullName || '', 'es'))
      .slice(0, 30);
  }, [agents, agentSearch, includeInactiveAgents]);

  const selectedType = useMemo(
    () => licenseTypes.find((t) => t.id === selectedTypeId) || null,
    [licenseTypes, selectedTypeId]
  );

  const ruleEval = useMemo(
    () =>
      evaluateLicenseRules({
        agent: selectedAgent,
        licenseType: selectedType,
        dateFrom,
        dateTo,
        existingRequests: dataService.getRequests(),
        sisoLicenses: dataService.getSisoLicenses(),
      }),
    [selectedAgent, selectedType, dateFrom, dateTo]
  );

  useEffect(() => {
    setAllowRuleOverride(false);
  }, [selectedAgent?.id, selectedTypeId, dateFrom, dateTo]);

  if (!isOpen) return null;

  const handleSelectAgent = (ag: Agent) => {
    setSelectedAgent(ag);
    const posts = ag.posts || [];
    setAssignedPosts(posts);
    if (posts.length > 0) {
      setPostSelectionType('SPECIFIC');
      setSelectedPostIds([posts[0].id]);
    } else {
      setPostSelectionType('ALL');
      setSelectedPostIds([]);
    }
    setFormError(null);
  };

  const handleTogglePost = (postId: string) => {
    setSelectedPostIds((prev) =>
      prev.includes(postId) ? prev.filter((id) => id !== postId) : [...prev, postId]
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError('El comprobante adjunto excede el tamaño máximo de 5 MB.');
      return;
    }

    try {
      const processed = await processFileForUpload(file);
      setJustificationFile({
        name: processed.name,
        size: `${(file.size / 1024).toFixed(1)} KB`,
        dataUrl: processed.dataUrl,
      });
      setFormError(null);
    } catch {
      setFormError('No se pudo procesar el archivo seleccionado.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!selectedAgent) {
      setFormError('Debe seleccionar un agente del padrón.');
      return;
    }

    if (assignedPosts.length > 0 && postSelectionType === 'SPECIFIC' && selectedPostIds.length === 0) {
      setFormError('Debe seleccionar al menos un cargo asignado o elegir todos sus cargos.');
      return;
    }

    if (!dateFrom || !dateTo) {
      setFormError('Las fechas Desde y Hasta son obligatorias.');
      return;
    }

    if (dateTo < dateFrom) {
      setFormError('La fecha Hasta no puede ser anterior a la fecha Desde.');
      return;
    }

    if (!selectedType) {
      setFormError('Debe seleccionar un tipo de licencia.');
      return;
    }

    if (ruleEval.ruleWarnings.length > 0 && !allowRuleOverride) {
      setFormError(
        'La solicitud supera un tope o límite normativo. Revise la advertencia y marque la confirmación de excepción si corresponde autorizarla.'
      );
      return;
    }

    if (ruleEval.ruleWarnings.length > 0 && allowRuleOverride && !statusObservation.trim()) {
      setFormError('Para registrar una excepción normativa debe indicar el motivo en la observación administrativa.');
      return;
    }

    setIsSubmitting(true);

    try {
      const reqId = generateLicenseRequestCode();

      let postDescription = 'Sin cargos asignados en el padrón';
      let postsSelection: 'ALL' | string = 'ALL';

      if (assignedPosts.length > 0) {
        const isAllSelected =
          postSelectionType === 'ALL' || selectedPostIds.length === assignedPosts.length;
        if (isAllSelected) {
          postsSelection = 'ALL';
          postDescription = `Todos sus puestos asignados (${assignedPosts.length} cargo${
            assignedPosts.length > 1 ? 's' : ''
          })`;
        } else {
          postsSelection = selectedPostIds.join(',');
          const selectedPosts = assignedPosts.filter((p) => selectedPostIds.includes(p.id));
          postDescription = selectedPosts
            .map((p) => `${p.cargo} - ${p.curso}${p.materia ? ` (${p.materia})` : ''}`)
            .join('; ');
        }
      }

      const obligationsFormatted = `${obligacionesCantidad} obligación${
        obligacionesCantidad > 1 ? 'es' : ''
      }${obligacionesDetalle.trim() ? ` (${obligacionesDetalle.trim()})` : ''}`;

      let justDriveRes: { fileId: string; webViewLink: string; name: string } | null = null;
      if (justificationFile?.dataUrl) {
        const justFileName = `${selectedAgent.dni}_${reqId}_${justificationFile.name}`;
        setUploadProgressText(`Subiendo comprobante a Google Drive (${justificationFile.name})...`);
        justDriveRes = await uploadFileToDrive({
          name: justFileName,
          dataUrl: justificationFile.dataUrl,
          folderId: FOLDER_CONSTANCIAS_ID,
        });
      }

      setUploadProgressText('Registrando licencia administrativa...');
      const defaultObs =
        statusObservation.trim() ||
        `Carga administrativa directa desde secretaría (${initialStatus}).`;

      const created = await dataService.createLicenseRequest({
        id: reqId,
        employeeNumber: selectedAgent.employeeNumber,
        agentName: selectedAgent.fullName,
        agentDni: selectedAgent.dni,
        postsSelection,
        postDescription,
        dateFrom,
        dateTo,
        isArticulation,
        licenseTypeId: selectedType.id,
        licenseTypeCode: selectedType.pfTramiteCod || selectedType.code,
        licenseTypeName: selectedType.pfLeyenda || selectedType.name,
        note: motivo.trim() || undefined,
        detail: motivo.trim() || undefined,
        obligations: obligationsFormatted,
        cantidadObligaciones: obligacionesCantidad,
        justificationName: justificationFile?.name,
        justificationDataUrl: justDriveRes?.webViewLink || justificationFile?.dataUrl,
        justificationDriveUrl: justDriveRes?.webViewLink,
        justificationDriveFileId: justDriveRes?.fileId,
        initialStatus,
        adminEmail,
        statusDetail: defaultObs,
        createdByAdmin: true,
      });

      onCreated(created);
      onClose();
    } catch (err: any) {
      setFormError(
        err?.message || 'No se pudo registrar la licencia administrativa. Verifique la conexión.'
      );
    } finally {
      setIsSubmitting(false);
      setUploadProgressText(null);
    }
  };

  const totalCalculatedDays = calculateDaysBetween(dateFrom, dateTo);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-scale-up my-6 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5 text-slate-900">
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <FilePlus2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg leading-tight">
                Cargar Licencia a Agente
              </h3>
              <p className="text-xs text-slate-500">
                Registro administrativo directo por secretaría (sin firma manuscrita obligatoria)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200/60 transition-colors"
            title="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto text-xs sm:text-sm">
          {/* 1. SELECCIÓN DE AGENTE */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-slate-900 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-blue-600" />
                <span>Agente <span className="text-red-500">*</span></span>
              </label>
              {!selectedAgent && (
                <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeInactiveAgents}
                    onChange={(e) => setIncludeInactiveAgents(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600"
                  />
                  <span>Incluir inactivos</span>
                </label>
              )}
            </div>

            {!selectedAgent ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={agentSearch}
                    onChange={(e) => setAgentSearch(e.target.value)}
                    placeholder="Buscar por apellido, nombre, DNI o legajo..."
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 text-sm"
                    autoFocus
                  />
                </div>

                <div className="max-h-44 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 bg-slate-50/40">
                  {filteredAgents.length === 0 ? (
                    <div className="p-3 text-center text-xs text-slate-500">
                      No se encontraron agentes con ese criterio.
                    </div>
                  ) : (
                    filteredAgents.map((ag) => (
                      <button
                        key={ag.id}
                        type="button"
                        onClick={() => handleSelectAgent(ag)}
                        className="w-full text-left px-3.5 py-2 hover:bg-blue-50 transition-colors flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-semibold text-slate-800 text-xs sm:text-sm">
                            {ag.fullName}
                            {ag.activo === false && (
                              <span className="ml-2 text-[10px] px-1.5 py-0.5 bg-slate-200 text-slate-600 rounded">
                                Inactivo
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            Legajo: {ag.employeeNumber} • DNI: {ag.dni}
                          </div>
                        </div>
                        <span className="text-[11px] font-semibold text-blue-600 shrink-0">
                          {ag.posts?.length || 0} cargo{(ag.posts?.length || 0) === 1 ? '' : 's'}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between p-3 bg-slate-800 text-white rounded-xl">
                <div>
                  <div className="font-bold text-sm">{selectedAgent.fullName}</div>
                  <div className="text-xs text-slate-300 font-mono">
                    Legajo: {selectedAgent.employeeNumber} • DNI: {selectedAgent.dni}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedAgent(null);
                    setAssignedPosts([]);
                    setSelectedPostIds([]);
                  }}
                  className="text-xs text-blue-200 hover:text-white underline px-2 py-1"
                >
                  Cambiar
                </button>
              </div>
            )}
          </div>

          {/* 2. CARGOS ALCANZADOS */}
          {selectedAgent && (
            <div className="space-y-2.5 border-t border-slate-100 pt-4">
              <label className="font-bold text-slate-900 flex items-center gap-1.5">
                <Briefcase className="w-4 h-4 text-blue-600" />
                <span>Cargos alcanzados</span>
              </label>

              {assignedPosts.length === 0 ? (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  El agente no posee cargos activos asignados en el padrón; se registrará la licencia sin cargo específico.
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPostSelectionType('SPECIFIC')}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                        postSelectionType === 'SPECIFIC'
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Cargos puntuales ({selectedPostIds.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPostSelectionType('ALL');
                        setSelectedPostIds(assignedPosts.map((p) => p.id));
                      }}
                      className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                        postSelectionType === 'ALL'
                          ? 'bg-white text-blue-700 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Todos sus cargos ({assignedPosts.length})
                    </button>
                  </div>

                  {postSelectionType === 'SPECIFIC' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto">
                      {assignedPosts.map((post) => {
                        const checked = selectedPostIds.includes(post.id);
                        return (
                          <label
                            key={post.id}
                            className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer text-xs transition-all ${
                              checked
                                ? 'border-blue-500 bg-blue-50/50'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleTogglePost(post.id)}
                              className="mt-0.5 rounded border-slate-300 text-blue-600"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-slate-800 truncate">{post.cargo}</div>
                              <div className="text-[11px] text-slate-600 truncate">
                                {post.curso} • {post.situacionRevista}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. TIPO DE LICENCIA Y PERÍODO */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="font-bold text-slate-900 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>Tipo de licencia <span className="text-red-500">*</span></span>
              </label>
              <select
                value={selectedTypeId}
                onChange={(e) => setSelectedTypeId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-medium focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              >
                {licenseTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {getAdminLicensePrimaryLabel(type)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1 text-xs">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>Desde <span className="text-red-500">*</span></span>
              </label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </div>

            <div>
              <label className="font-bold text-slate-700 flex items-center gap-1.5 mb-1 text-xs">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>Hasta <span className="text-red-500">*</span></span>
              </label>
              <input
                type="date"
                value={dateTo}
                min={dateFrom}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
            </div>
          </div>

          {/* RESUMEN DE DÍAS Y CUPOS */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600">
                Duración calculada:{' '}
                <strong className="text-slate-900 font-mono">
                  {totalCalculatedDays} día{totalCalculatedDays === 1 ? '' : 's'}
                </strong>
              </span>
              {selectedAgent && selectedType && !selectedType.sinLimite && (
                <div className="flex flex-wrap gap-2 text-[11px]">
                  {ruleEval.monthlyLimit ? (
                    <span className="bg-white px-2 py-0.5 rounded border border-slate-200">
                      Mes: <strong>{ruleEval.usedMonthDays}/{ruleEval.monthlyLimit}d</strong>
                    </span>
                  ) : null}
                  {ruleEval.annualLimit ? (
                    <span className="bg-white px-2 py-0.5 rounded border border-slate-200">
                      Año (Sist.+SISO):{' '}
                      <strong>
                        {ruleEval.usedYearDays}/{ruleEval.annualLimit}d
                      </strong>
                    </span>
                  ) : null}
                  {ruleEval.maxUsagePerYear ? (
                    <span className="bg-white px-2 py-0.5 rounded border border-slate-200">
                      Usos año:{' '}
                      <strong>
                        {ruleEval.usedCountYear}/{ruleEval.maxUsagePerYear}
                      </strong>
                    </span>
                  ) : null}
                </div>
              )}
            </div>
          </div>

          {/* ADVERTENCIA DE REGLAS Y EXCEPCIÓN */}
          {ruleEval.ruleWarnings.length > 0 && (
            <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-xl space-y-2.5 text-xs text-amber-950">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">Alerta normativa / Tope superado</div>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {ruleEval.ruleWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <label className="flex items-center gap-2 pt-2 border-t border-amber-200 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowRuleOverride}
                  onChange={(e) => setAllowRuleOverride(e.target.checked)}
                  className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                />
                <span>Autorizar carga como excepción normativa de secretaría</span>
              </label>
            </div>
          )}

          {/* 4. OBLIGACIONES Y ARTICULACIÓN */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-100 pt-4">
            <div className="space-y-2">
              <label className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
                <Info className="w-3.5 h-3.5 text-indigo-600" />
                <span>Obligaciones afectadas (1 a 6)</span>
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5, 6].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setObligacionesCantidad(num)}
                    className={`w-8 h-8 rounded-lg text-xs font-bold transition-all ${
                      obligacionesCantidad === num
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={obligacionesDetalle}
                onChange={(e) => setObligacionesDetalle(e.target.value)}
                placeholder="Detalle de obligaciones (opcional)"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs"
              />
            </div>

            <div className="space-y-2">
              <label className="font-bold text-slate-900 text-xs block">
                Estado inicial en el sistema <span className="text-red-500">*</span>
              </label>
              <select
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as LicenseStatus)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-bold text-xs sm:text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              >
                {ADMIN_INITIAL_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>

              <label className="flex items-center gap-2 pt-1 cursor-pointer text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={isArticulation}
                  onChange={(e) => setIsArticulation(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600"
                />
                <span className="font-medium">Corresponde a articulación institucional</span>
              </label>
            </div>
          </div>

          {/* 5. MOTIVO, OBSERVACIÓN Y ADJUNTO */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 text-xs flex items-center gap-1 mb-1">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  <span>Motivo del agente (opcional)</span>
                </label>
                <textarea
                  rows={2}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Detalle presentado por el agente..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 text-xs mb-1 block">
                  Observación / Dictamen de secretaría
                  {ruleEval.ruleWarnings.length > 0 && allowRuleOverride && (
                    <span className="text-red-500"> *</span>
                  )}
                </label>
                <textarea
                  rows={2}
                  value={statusObservation}
                  onChange={(e) => setStatusObservation(e.target.value)}
                  placeholder="Ej: Certificado entregado en mesa de entradas, resolución..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>
            </div>

            {/* Adjunto opcional */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
              {justificationFile ? (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <FileCheck2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold text-slate-800 truncate">
                      {justificationFile.name}
                    </span>
                    <span className="text-slate-500 font-mono">({justificationFile.size})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setJustificationFile(null)}
                    className="text-slate-400 hover:text-red-600 p-1"
                    title="Quitar archivo"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="inline-flex items-center gap-2 text-xs text-blue-700 font-semibold cursor-pointer hover:text-blue-900">
                  <Paperclip className="w-3.5 h-3.5" />
                  <span>Adjuntar certificado / comprobante a Drive (opcional, máx. 5 MB)</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>
          </div>

          {uploadProgressText && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center gap-2 text-xs text-blue-900">
              <span className="animate-spin inline-block w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full shrink-0" />
              <span className="font-semibold">{uploadProgressText}</span>
            </div>
          )}

          {formError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-bold shadow-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <span className="animate-spin inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Registrar Licencia</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
