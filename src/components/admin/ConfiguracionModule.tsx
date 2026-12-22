import React, { useState, useMemo, useEffect } from 'react';
import {
  Settings,
  Plus,
  Edit3,
  X,
  AlertCircle,
  RotateCcw,
  Upload,
  Search,
  FileSpreadsheet,
  Eye,
  EyeOff,
  Sparkles,
  Link2,
  Database,
  Check,
} from 'lucide-react';
import { LicenseType } from '../../types';
import { dataService } from '../../services/dataService';
import {
  getAdminLicenseCode,
  getAdminLicenseLegend,
  getPfTipoShortLabel,
  isPfNomencladorCsv,
  suggestSimpleAgentName,
} from '../../utils/licenseDisplay';
import { PF_MOTIVOS_SEED_ROWS, findPfMotivoByCode } from '../../utils/pfMotivosSeedData';
import { PF_TIPO_NOVEDAD_OPTIONS } from '../../utils/plantaFuncionalUtils';

type NomencladorTab = 'TODAS' | 'HABILITADAS' | 'PF_OCULTAS' | 'LEGADO';

export const ConfiguracionModule: React.FC = () => {
  const [types, setTypes] = useState<LicenseType[]>(() => dataService.getAllLicenseTypes());
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('TODOS');
  const [tabFilter, setTabFilter] = useState<NomencladorTab>('HABILITADAS');
  const [dbColsReady, setDbColsReady] = useState<boolean>(() =>
    dataService.arePfLicenseColumnsAvailable()
  );

  // Modals state
  const [editingType, setEditingType] = useState<LicenseType | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [enablePromptType, setEnablePromptType] = useState<LicenseType | null>(null);
  const [enablePromptName, setEnablePromptName] = useState('');
  const [csvInput, setCsvInput] = useState('');
  const [csvMsg, setCsvMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const [isImportingCsv, setIsImportingCsv] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(60);

  // Form state
  const [formData, setFormData] = useState<{
    code: string;
    name: string;
    pfTramiteCod: string;
    pfTipotramnro: string;
    pfLeyenda: string;
    nombreAgente: string;
    habilitadoAgente: boolean;
    esOficialPf: boolean;
    sisoEquivalentesText: string;
    category: 'Corta duración' | 'Larga duración' | 'Especial' | string;
    sinLimite: boolean;
    diasTotales: number;
    diasMensuales: number;
    tipoDias: 'habiles' | 'continuos';
    maxDaysPerYear: number;
    maxConsecutiveDays: number;
    maxUsagePerYear: number;
    relacionadoConObligaciones: boolean;
    requiresJustification: boolean;
    justificationHelpText: string;
    requiresObligations: boolean;
    obligationsHelpText: string;
    description: string;
  }>({
    code: '',
    name: '',
    pfTramiteCod: '',
    pfTipotramnro: '3',
    pfLeyenda: '',
    nombreAgente: '',
    habilitadoAgente: false,
    esOficialPf: true,
    sisoEquivalentesText: '',
    category: 'Corta duración',
    sinLimite: true,
    diasTotales: 6,
    diasMensuales: 2,
    tipoDias: 'continuos',
    maxDaysPerYear: 6,
    maxConsecutiveDays: 2,
    maxUsagePerYear: 0,
    relacionadoConObligaciones: false,
    requiresJustification: true,
    justificationHelpText: '',
    requiresObligations: false,
    obligationsHelpText: '',
    description: '',
  });

  const refreshTypes = () => {
    setTypes([...dataService.getAllLicenseTypes()]);
    setDbColsReady(dataService.arePfLicenseColumnsAvailable());
  };

  useEffect(() => {
    refreshTypes();
    const unsub = dataService.subscribe(() => {
      refreshTypes();
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const counts = useMemo(() => {
    const habilitadas = types.filter((t) => t.active !== false && t.habilitadoAgente === true).length;
    const pfOcultas = types.filter((t) => t.esOficialPf && !t.habilitadoAgente).length;
    const legado = types.filter((t) => !t.esOficialPf).length;
    return { todas: types.length, habilitadas, pfOcultas, legado };
  }, [types]);

  const handleOpenCreate = () => {
    setEditingType(null);
    setModalError(null);
    setFormData({
      code: '',
      name: '',
      pfTramiteCod: '',
      pfTipotramnro: '3',
      pfLeyenda: '',
      nombreAgente: '',
      habilitadoAgente: false,
      esOficialPf: true,
      sisoEquivalentesText: '',
      category: 'Corta duración',
      sinLimite: true,
      diasTotales: 10,
      diasMensuales: 2,
      tipoDias: 'habiles',
      maxDaysPerYear: 10,
      maxConsecutiveDays: 2,
      maxUsagePerYear: 0,
      relacionadoConObligaciones: false,
      requiresJustification: true,
      justificationHelpText: '',
      requiresObligations: false,
      obligationsHelpText: '',
      description: '',
    });
    setShowModal(true);
  };

  const handleOpenEdit = (t: LicenseType) => {
    setEditingType(t);
    setModalError(null);
    const pfCod = t.pfTramiteCod || (t.esOficialPf ? t.code : '');
    const pfLey = t.pfLeyenda || (t.esOficialPf ? t.description || t.name : '');
    setFormData({
      code: t.code,
      name: t.name,
      pfTramiteCod: pfCod,
      pfTipotramnro: t.pfTipotramnro || '3',
      pfLeyenda: pfLey,
      nombreAgente: t.nombreAgente || '',
      habilitadoAgente: Boolean(t.habilitadoAgente),
      esOficialPf: Boolean(t.esOficialPf),
      sisoEquivalentesText: (t.sisoCodEquivalentes || []).join(', '),
      category: t.category,
      sinLimite: Boolean(t.sinLimite),
      diasTotales: t.diasTotales ?? t.maxDaysPerYear ?? 1,
      diasMensuales: t.diasMensuales ?? t.maxConsecutiveDays ?? 1,
      tipoDias: t.tipoDias || 'habiles',
      maxDaysPerYear: t.maxDaysPerYear ?? t.diasTotales ?? 1,
      maxConsecutiveDays: t.maxConsecutiveDays ?? t.diasMensuales ?? 1,
      maxUsagePerYear: t.maxUsagePerYear ?? 0,
      relacionadoConObligaciones: Boolean(t.relacionadoConObligaciones),
      requiresJustification: Boolean(t.requiresJustification),
      justificationHelpText: t.justificationHelpText || '',
      requiresObligations: Boolean(t.requiresObligations),
      obligationsHelpText: t.obligationsHelpText || '',
      description: t.description,
    });
    setShowModal(true);
  };

  const handlePfCodeChange = (rawCod: string) => {
    const matched = findPfMotivoByCode(rawCod);
    setFormData((prev) => ({
      ...prev,
      pfTramiteCod: rawCod,
      code: prev.code || rawCod,
      pfTipotramnro: matched ? matched.tipotramnro : prev.pfTipotramnro,
      pfLeyenda: matched ? matched.descripcion : prev.pfLeyenda,
      name: matched && !editingType ? matched.descripcion.slice(0, 150) : prev.name,
      esOficialPf: matched ? true : prev.esOficialPf,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const codeFinal = (formData.code.trim() || formData.pfTramiteCod.trim()).slice(0, 30);
    const nameFinal = (
      formData.name.trim() ||
      formData.pfLeyenda.trim() ||
      formData.nombreAgente.trim()
    ).slice(0, 150);

    if (!codeFinal || !nameFinal) {
      setModalError('El código y la leyenda o nombre de la licencia son requeridos.');
      return;
    }

    if (formData.habilitadoAgente && !formData.nombreAgente.trim()) {
      setModalError(
        'Para habilitar la licencia al agente, cargá un nombre sencillo para que no vea códigos técnicos.'
      );
      return;
    }

    const sisoList = formData.sisoEquivalentesText
      .split(/[,;|]/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      code: codeFinal,
      name: nameFinal,
      category: formData.category,
      sinLimite: formData.sinLimite,
      diasTotales: formData.sinLimite ? null : formData.diasTotales,
      maxDaysPerYear: formData.sinLimite ? null : formData.diasTotales,
      diasMensuales: formData.sinLimite ? null : formData.diasMensuales,
      maxConsecutiveDays: formData.sinLimite ? null : formData.maxConsecutiveDays,
      maxUsagePerYear:
        !formData.sinLimite && formData.maxUsagePerYear > 0 ? formData.maxUsagePerYear : null,
      tipoDias: formData.tipoDias,
      relacionadoConObligaciones: formData.relacionadoConObligaciones,
      requiresJustification: formData.requiresJustification,
      justificationHelpText: formData.justificationHelpText,
      requiresObligations: formData.requiresObligations,
      obligationsHelpText: formData.obligationsHelpText,
      description:
        formData.description.trim() ||
        formData.pfLeyenda.trim() ||
        (formData.sinLimite
          ? `Régimen especial sin tope fijo (${formData.tipoDias}).`
          : `Régimen: ${formData.diasTotales} días ${formData.tipoDias} anuales (máx. ${formData.diasMensuales} días/mes).`),
      pfTramiteCod: formData.pfTramiteCod.trim() || undefined,
      pfTipotramnro: formData.pfTipotramnro.trim() || '3',
      pfLeyenda: formData.pfLeyenda.trim() || undefined,
      nombreAgente: formData.nombreAgente.trim() || undefined,
      habilitadoAgente: formData.habilitadoAgente,
      esOficialPf: formData.esOficialPf || Boolean(formData.pfTramiteCod.trim()),
      sisoCodEquivalentes: sisoList,
    };

    try {
      if (editingType) {
        await dataService.updateLicenseType(editingType.id, payload);
        setToast(`Licencia "${codeFinal}" actualizada.`);
      } else {
        await dataService.createLicenseType({ ...payload, active: true });
        setToast(`Licencia "${codeFinal}" creada.`);
      }
      setShowModal(false);
      refreshTypes();
    } catch (err: any) {
      setModalError(err?.message || 'Error al guardar tipo de licencia.');
    }
  };

  const handleToggleAgentVisibility = async (t: LicenseType) => {
    setActionError(null);
    const nextVal = !t.habilitadoAgente;

    // Si intenta habilitar sin nombre sencillo, pedirlo primero para proteger el portal del agente
    if (nextVal && !String(t.nombreAgente || '').trim()) {
      setEnablePromptType(t);
      setEnablePromptName(suggestSimpleAgentName(getAdminLicenseLegend(t)));
      return;
    }

    try {
      await dataService.updateLicenseType(t.id, {
        habilitadoAgente: nextVal,
        active: nextVal ? true : t.active,
      });
      setToast(
        nextVal
          ? `"${t.nombreAgente || t.code}" habilitada para agentes.`
          : `"${getAdminLicenseCode(t)}" ocultada del formulario del agente.`
      );
      refreshTypes();
    } catch (err: any) {
      setActionError(err?.message || 'Error al cambiar visibilidad para agentes.');
    }
  };

  const handleConfirmEnableWithSimpleName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enablePromptType) return;
    const clean = enablePromptName.trim();
    if (!clean) return;
    try {
      await dataService.updateLicenseType(enablePromptType.id, {
        nombreAgente: clean,
        habilitadoAgente: true,
        active: true,
      });
      setToast(`Habilitada para agentes como "${clean}".`);
      setEnablePromptType(null);
      setEnablePromptName('');
      refreshTypes();
    } catch (err: any) {
      setActionError(err?.message || 'Error al habilitar la licencia.');
    }
  };

  const handleResetToDb = async () => {
    await dataService.resetLicenseTypesToCSVDefault();
    refreshTypes();
    setToast('Catálogo sincronizado con Supabase.');
  };

  const isPfCsvMode = useMemo(() => isPfNomencladorCsv(csvInput), [csvInput]);
  const pfCsvPreview = useMemo(() => {
    if (!csvInput.trim() || !isPfCsvMode) return null;
    return dataService.previewPfNomencladorCsv(csvInput);
  }, [csvInput, isPfCsvMode, types]);

  const handleProcessCsvImport = async () => {
    if (!csvInput.trim()) {
      setCsvMsg({ text: 'Por favor pegue o cargue las líneas del CSV.', error: true });
      return;
    }
    setIsImportingCsv(true);
    setCsvMsg(null);
    try {
      if (isPfCsvMode) {
        const res = await dataService.importPfNomencladorCsv(csvInput);
        setCsvMsg({
          text: `¡Nomenclador PF importado! Procesadas: ${res.total} (Nuevas: ${res.added}, Actualizadas conservando reglas: ${res.updated}, Legado preservado: ${res.legacyKept}).`,
        });
      } else {
        const res = await dataService.importLicenseTypesFromCSV(csvInput);
        setCsvMsg({
          text: `¡Importación exitosa! Total procesadas: ${res.total} (Agregadas: ${res.added}, Actualizadas: ${res.updated})`,
        });
      }
      refreshTypes();
      setTimeout(() => {
        setShowCsvModal(false);
        setCsvMsg(null);
        setCsvInput('');
      }, 2200);
    } catch (err: any) {
      setCsvMsg({ text: err.message || 'Error al procesar el CSV', error: true });
    } finally {
      setIsImportingCsv(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) setCsvInput(text);
    };
    reader.readAsText(file);
  };

  const filteredTypes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return types
      .filter((t) => {
        if (tabFilter === 'HABILITADAS' && !(t.active !== false && t.habilitadoAgente)) {
          return false;
        }
        if (tabFilter === 'PF_OCULTAS' && !(t.esOficialPf && !t.habilitadoAgente)) return false;
        if (tabFilter === 'LEGADO' && t.esOficialPf) return false;
        if (categoryFilter !== 'TODOS' && t.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          t.code.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          String(t.pfTramiteCod || '').toLowerCase().includes(q) ||
          String(t.pfLeyenda || '').toLowerCase().includes(q) ||
          String(t.nombreAgente || '').toLowerCase().includes(q) ||
          (t.sisoCodEquivalentes || []).some((s) => s.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (Boolean(a.habilitadoAgente) !== Boolean(b.habilitadoAgente)) {
          return a.habilitadoAgente ? -1 : 1;
        }
        return getAdminLicenseCode(a).localeCompare(getAdminLicenseCode(b), 'es');
      });
  }, [types, searchQuery, categoryFilter, tabFilter]);

  const displayedTypes = filteredTypes.slice(0, visibleLimit);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Settings className="w-6 h-6 text-blue-600" />
            <span>Nomenclador Unificado de Licencias</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Administración oficial de Planta Funcional: código y leyenda técnica para gestión, nombre sencillo para agentes.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
          <button
            onClick={handleResetToDb}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-xs transition-all cursor-pointer"
            title="Sincronizar catálogo desde Supabase"
          >
            <RotateCcw className="w-4 h-4 text-amber-600" />
            <span>Sincronizar BD</span>
          </button>

          <button
            onClick={() => {
              setCsvMsg(null);
              setShowCsvModal(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-xs transition-all cursor-pointer"
          >
            <Upload className="w-4 h-4 text-blue-600" />
            <span>Importar CSV PF</span>
          </button>

          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Licencia</span>
          </button>
        </div>
      </div>

      {!dbColsReady && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-2.5 text-xs text-amber-900">
          <Database className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <strong>Migración SQL pendiente en Supabase:</strong> Ejecutá{' '}
            <code className="font-mono font-semibold bg-amber-100 px-1 py-0.5 rounded">
              database/migration_nomenclador_licencias_pf.sql
            </code>{' '}
            para persistir las columnas PF, el nombre sencillo y la visibilidad en tu base de datos. Mientras tanto, tus cambios ya funcionan y se conservan en este navegador.
          </div>
        </div>
      )}

      {toast && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-emerald-800">
          <Check className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {actionError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between gap-2 text-xs text-red-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="text-red-500 hover:text-red-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Tabs + Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3">
          {(
            [
              { id: 'HABILITADAS', label: `Habilitadas para agentes (${counts.habilitadas})` },
              { id: 'PF_OCULTAS', label: `Solo PF ocultas (${counts.pfOcultas})` },
              { id: 'LEGADO', label: `Legado sin vincular (${counts.legado})` },
              { id: 'TODAS', label: `Todas (${counts.todas})` },
            ] as Array<{ id: NomencladorTab; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setTabFilter(tab.id);
                setVisibleLimit(60);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tabFilter === tab.id
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-3 relative">
            <input
              type="text"
              placeholder="Buscar por código PF (ej. 2404a), leyenda oficial, nombre sencillo o Cód. SISO..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleLimit(60);
              }}
              className="w-full pl-9 pr-9 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full py-2 px-3 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white font-medium text-slate-700 focus:border-blue-500 focus:ring-4 focus:ring-blue-100 transition-all"
            >
              <option value="TODOS">Todas las categorías</option>
              <option value="Corta duración">Corta duración</option>
              <option value="Larga duración">Larga duración</option>
              <option value="Especial">Especiales</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span>
            Mostrando <strong>{displayedTypes.length}</strong> de{' '}
            <strong>{filteredTypes.length}</strong> licencias
          </span>
          <span className="text-slate-600">
            El agente solo ve las <strong>habilitadas</strong> con su <strong>nombre sencillo</strong>.
          </span>
        </div>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {displayedTypes.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 bg-white rounded-2xl border border-slate-200 text-sm">
            No se encontraron licencias con los filtros aplicados.
          </div>
        ) : (
          displayedTypes.map((type) => {
            const pfCod = getAdminLicenseCode(type);
            const pfLegend = getAdminLicenseLegend(type);
            const tipoLabel = type.pfTipotramnro ? getPfTipoShortLabel(type.pfTipotramnro) : '';
            const diasTotalesVal = type.diasTotales ?? type.maxDaysPerYear ?? 0;
            const diasMensualesVal = type.diasMensuales ?? type.maxConsecutiveDays ?? 0;
            const tipoDiasVal = type.tipoDias || 'habiles';

            return (
              <div
                key={type.id}
                className={`bg-white rounded-2xl border p-4 flex flex-col justify-between space-y-3 shadow-xs transition-all ${
                  type.habilitadoAgente
                    ? 'border-emerald-200 hover:border-emerald-300'
                    : type.esOficialPf
                    ? 'border-slate-200 hover:border-blue-300'
                    : 'border-amber-200 bg-amber-50/20'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="text-[11px] font-mono font-bold bg-slate-900 text-white px-2 py-0.5 rounded">
                        {pfCod || 'S/C'}
                      </span>
                      {tipoLabel && type.esOficialPf && (
                        <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded border border-blue-200">
                          {tipoLabel}
                        </span>
                      )}
                      {!type.esOficialPf && (
                        <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded border border-amber-300">
                          Legado
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(type)}
                        className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                        title="Editar parámetros, nombre sencillo y vínculo PF"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleAgentVisibility(type)}
                        className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                          type.habilitadoAgente
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border border-emerald-300'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
                        }`}
                        title={
                          type.habilitadoAgente
                            ? 'Ocultar del formulario de solicitud del agente'
                            : 'Habilitar para que los agentes la soliciten'
                        }
                      >
                        {type.habilitadoAgente ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visible</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Oculta</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Leyenda Oficial PF (Admin) */}
                  <p className="text-xs font-bold text-slate-900 leading-snug">{pfLegend}</p>

                  {/* Nombre sencillo (Vista Agente) */}
                  <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px]">
                    <span className="text-slate-500 font-semibold block uppercase text-[10px]">
                      Vista del agente
                    </span>
                    {type.nombreAgente ? (
                      <span className="font-semibold text-blue-800">{type.nombreAgente}</span>
                    ) : (
                      <span className="text-amber-700 italic">
                        Sin nombre sencillo definido
                      </span>
                    )}
                  </div>

                  {type.sisoCodEquivalentes && type.sisoCodEquivalentes.length > 0 && (
                    <div className="text-[10px] text-slate-500 flex items-center gap-1 flex-wrap">
                      <Link2 className="w-3 h-3 shrink-0" />
                      <span>SISO: {type.sisoCodEquivalentes.join(', ')}</span>
                    </div>
                  )}
                </div>

                {/* Reglas */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[10px] text-slate-600 flex-wrap">
                  <span className="font-mono font-semibold">
                    {type.sinLimite
                      ? 'Sin tope fijo'
                      : `${diasTotalesVal} d/año · ${diasMensualesVal} d/mes · ${tipoDiasVal}`}
                  </span>
                  <span className={type.requiresJustification ? 'text-amber-800 font-semibold' : ''}>
                    {type.requiresJustification ? 'Con comprobante' : 'Sin comprobante'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      {filteredTypes.length > visibleLimit && (
        <div className="text-center">
          <button
            type="button"
            onClick={() => setVisibleLimit((v) => v + 80)}
            className="px-4 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Mostrar más ({filteredTypes.length - visibleLimit} restantes)
          </button>
        </div>
      )}

      {/* QUICK ENABLE WITH SIMPLE NAME MODAL */}
      {enablePromptType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleConfirmEnableWithSimpleName}
            className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-sm text-slate-900">
                Nombre sencillo para el agente
              </h3>
              <button
                type="button"
                onClick={() => setEnablePromptType(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
              <span className="font-mono font-bold text-slate-900">
                {getAdminLicenseCode(enablePromptType)}
              </span>
              <p className="text-slate-600">{getAdminLicenseLegend(enablePromptType)}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ¿Cómo querés que la vea el agente al solicitarla?
              </label>
              <input
                type="text"
                required
                autoFocus
                value={enablePromptName}
                onChange={(e) => setEnablePromptName(e.target.value)}
                placeholder="Ej. Enfermedad corto tratamiento (Docente)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                El agente verá únicamente este nombre. Administración seguirá viendo el código PF y la leyenda oficial.
              </p>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEnablePromptType(null)}
                className="flex-1 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-bold text-white cursor-pointer"
              >
                Guardar y habilitar
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT / CREATE MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-900">
                <Settings className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-base">
                  {editingType ? 'Configurar Licencia y Vínculo PF' : 'Nueva Licencia'}
                </h3>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs sm:text-sm">
              {/* Bloque Planta Funcional */}
              <div className="p-3.5 bg-blue-50/50 rounded-xl border border-blue-200/80 space-y-3">
                <span className="font-bold text-blue-950 text-xs block">
                  Vinculación con Planta Funcional (vista administración y envío editor24.html)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                      Código PF (tramitecod)
                    </label>
                    <input
                      type="text"
                      list="cfg-pf-motivos-list"
                      value={formData.pfTramiteCod}
                      onChange={(e) => handlePfCodeChange(e.target.value)}
                      placeholder="Ej. 2404a"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-xs bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                      Tipo novedad (tipotramnro)
                    </label>
                    <select
                      value={formData.pfTipotramnro}
                      onChange={(e) =>
                        setFormData({ ...formData, pfTipotramnro: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      {PF_TIPO_NOVEDAD_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                      Categoría interna
                    </label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                    >
                      <option value="Corta duración">Corta duración</option>
                      <option value="Larga duración">Larga duración</option>
                      <option value="Especial">Especial</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                    Leyenda oficial PF
                  </label>
                  <input
                    type="text"
                    value={formData.pfLeyenda}
                    onChange={(e) => setFormData({ ...formData, pfLeyenda: e.target.value })}
                    placeholder="Descripción normativa completa de Planta Funcional"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                    Equivalencias SISO (separadas por coma, opcional)
                  </label>
                  <input
                    type="text"
                    value={formData.sisoEquivalentesText}
                    onChange={(e) =>
                      setFormData({ ...formData, sisoEquivalentesText: e.target.value })
                    }
                    placeholder="Ej. 4A, 2404A"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                  />
                </div>
              </div>

              {/* Bloque Vista del Agente */}
              <div className="p-3.5 bg-emerald-50/50 rounded-xl border border-emerald-200/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-emerald-950 text-xs">
                    Vista del agente (portal de solicitudes)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        nombreAgente: suggestSimpleAgentName(prev.pfLeyenda || prev.name),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Sugerir nombre sencillo</span>
                  </button>
                </div>

                <input
                  type="text"
                  value={formData.nombreAgente}
                  onChange={(e) => setFormData({ ...formData, nombreAgente: e.target.value })}
                  placeholder="Ej. Enfermedad corto tratamiento (Docente)"
                  className="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-xs sm:text-sm"
                />

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.habilitadoAgente}
                    onChange={(e) =>
                      setFormData({ ...formData, habilitadoAgente: e.target.checked })
                    }
                    className="rounded text-emerald-600 cursor-pointer"
                  />
                  <span>Habilitada para que los agentes la soliciten</span>
                </label>
              </div>

              {/* Código/Nombre interno (solo si es legado o referencia) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                    Código interno
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-mono text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                    Nombre interno / histórico
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs"
                  />
                </div>
              </div>

              {/* Parámetros de días */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 block text-xs">
                    Reglas de días y comprobantes:
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.sinLimite}
                      onChange={(e) => setFormData({ ...formData, sinLimite: e.target.checked })}
                      className="rounded text-blue-600 cursor-pointer"
                    />
                    <span>Sin tope fijo</span>
                  </label>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      Tope Anual
                    </label>
                    <input
                      type="number"
                      required={!formData.sinLimite}
                      disabled={formData.sinLimite}
                      min={1}
                      value={formData.diasTotales}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          diasTotales: parseInt(e.target.value, 10) || 1,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      Tope Mensual
                    </label>
                    <input
                      type="number"
                      required={!formData.sinLimite}
                      disabled={formData.sinLimite}
                      min={1}
                      value={formData.diasMensuales}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          diasMensuales: parseInt(e.target.value, 10) || 1,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      Máx. Seguidos
                    </label>
                    <input
                      type="number"
                      required={!formData.sinLimite}
                      disabled={formData.sinLimite}
                      min={1}
                      value={formData.maxConsecutiveDays}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          maxConsecutiveDays: parseInt(e.target.value, 10) || 1,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      Usos/Año (0=∞)
                    </label>
                    <input
                      type="number"
                      min={0}
                      disabled={formData.sinLimite}
                      value={formData.maxUsagePerYear}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          maxUsagePerYear: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-mono font-bold disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                      Tipo de Días
                    </label>
                    <select
                      value={formData.tipoDias}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tipoDias: e.target.value as 'habiles' | 'continuos',
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white font-bold"
                    >
                      <option value="habiles">Hábiles</option>
                      <option value="continuos">Continuos</option>
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-4">
                    <input
                      type="checkbox"
                      checked={formData.requiresJustification}
                      onChange={(e) =>
                        setFormData({ ...formData, requiresJustification: e.target.checked })
                      }
                      className="rounded text-blue-600 cursor-pointer"
                    />
                    <span>Requiere comprobante</span>
                  </label>
                </div>
              </div>

              {modalError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2 text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md cursor-pointer"
                >
                  Guardar Configuración
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV IMPORT MODAL (Nomenclador PF con vista previa) */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 text-slate-900">
                <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-base">Importar CSV del Nomenclador PF</h3>
              </div>
              <button
                onClick={() => setShowCsvModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Formato oficial:{' '}
              <code className="text-blue-700 font-mono font-bold">Código,Descripción,Tipo</code>{' '}
              (admite columnas opcionales como <code className="font-mono">Nombre Agente</code>,{' '}
              <code className="font-mono">Habilitado</code>, <code className="font-mono">SISO</code>).
              Las licencias existentes conservan sus reglas e historial.
            </p>

            <div className="space-y-3 text-xs sm:text-sm">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700">Subir archivo .csv:</label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  O pegue el contenido CSV:
                </label>
                <textarea
                  rows={8}
                  placeholder={`Código,Descripción,Tipo\n2404a,Docente- Licencia por Enfermedad (Corto tratamiento),LI`}
                  value={csvInput}
                  onChange={(e) => setCsvInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono text-xs"
                />
              </div>

              {pfCsvPreview && (
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 space-y-1">
                  <div className="font-bold">Vista previa detectada (Nomenclador PF):</div>
                  <div className="flex flex-wrap gap-3">
                    <span>
                      Total: <strong>{pfCsvPreview.rows.length}</strong>
                    </span>
                    <span className="text-emerald-700">
                      Nuevas: <strong>{pfCsvPreview.toCreate}</strong>
                    </span>
                    <span className="text-blue-700">
                      Actualizan reglas conservadas: <strong>{pfCsvPreview.toUpdate}</strong>
                    </span>
                    <span className="text-amber-700">
                      Legado preservado: <strong>{pfCsvPreview.legacyUnmatched}</strong>
                    </span>
                  </div>
                </div>
              )}

              {csvMsg && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold ${
                    csvMsg.error
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  }`}
                >
                  {csvMsg.text}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCsvModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isImportingCsv}
                  onClick={handleProcessCsvImport}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md disabled:opacity-50 cursor-pointer"
                >
                  {isImportingCsv ? 'Importando...' : 'Confirmar e Importar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Autocomplete con los 386 códigos oficiales PF */}
      <datalist id="cfg-pf-motivos-list">
        {PF_MOTIVOS_SEED_ROWS.map((r) => (
          <option key={`${r.tipo}-${r.codigo}`} value={r.codigo}>
            {r.tipo} · {r.descripcion}
          </option>
        ))}
      </datalist>
    </div>
  );
};
