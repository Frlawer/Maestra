import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Database,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { dataService, formatDMY, normalizeSisoDate } from '../../services/dataService';
import {
  Agent,
  Cargo,
  PfCatalogoItem,
  PfCatalogoTipo,
  PfConfiguracion,
  PfEnvioParams,
  PfMapeoCargo,
  PfMapeoMotivo,
  Puesto,
} from '../../types';
import { formatCargoCompactCode } from '../../utils/horariosUtils';
import {
  buildEditor24Url,
  buildPfHelperUrls,
  buildSisoMotivoKey,
  calculatePfDays,
  extractPfGradoFromCurso,
  extractPfSeccionFromCargo,
  extractPfTurnoCodeFromCargo,
  extractYearFromPfDate,
  formatPfDate,
  getMissingPfRequiredFields,
  isCategoryDA6,
  parseCatalogBulkText,
  PF_SIT_REV_OPTIONS,
  PF_TIPO_DOC_OPTIONS,
  PF_TIPO_NOVEDAD_OPTIONS,
  resolveCatalogNro,
  resolveSitRevNro,
} from '../../utils/plantaFuncionalUtils';
import {
  CONFIRMED_PF_INTERNAL_IDS,
  matchCargoToPfSeed,
} from '../../utils/pfCargosSeedData';
import {
  extractPfMotivoFromSiso,
  findPfMotivoByCode,
} from '../../utils/pfMotivosSeedData';

interface NovedadesPfModuleProps {
  initialSearch?: string;
  initialSource?: 'TODOS' | 'SISO' | 'Solicitud';
  onClearInitialFilter?: () => void;
}

interface QueueRow {
  rowKey: string;
  origen: 'Solicitud' | 'SISO';
  licenciaRef: string;
  licenciaLabel: string;
  licenciaStatus: string;
  isRelevantStatus: boolean;
  motivoKey: string;
  motivoNameLocal: string;
  agente: Agent;
  cargo: Cargo;
  cargoCompact: string;
  sitRevistaLocal: string;
  dateFromYMD: string;
  dateToYMD: string;
  dateFromPf: string;
  dateToPf: string;
  obligacionesRaw: string;
  params: PfEnvioParams;
  url: string;
  missingFields: string[];
  isReady: boolean;
  isSent: boolean;
  sentAt?: string;
  sentBy?: string;
  envioObs?: string;
  mapeoCargo?: PfMapeoCargo;
  mapeoMotivo?: PfMapeoMotivo;
}

const CATALOGO_LABELS: Record<PfCatalogoTipo, string> = {
  tipo_novedad: 'Tipos de Novedad',
  tipo_doc: 'Tipos de Documento',
  sit_revista: 'Situación de Revista',
  motivo: 'Motivos de Novedad',
  turno: 'Turnos',
  grado: 'Grados',
  seccion: 'Secciones',
  categoria: 'Categorías',
  materia: 'Materias',
};

const SIT_REV_KEYS = ['Titular', 'Interino', 'Suplente', 'Permanente', 'Temporario'];

const SQL_MIGRATION_PREVIEW = `-- Ejecutar el archivo completo database/migration_planta_funcional.sql en Supabase SQL Editor.
-- Tablas creadas:
--   1. public.pf_configuracion (base_url = https://ws.neuquen.gov.ar/web/, escnro = 466)
--   2. public.pf_catalogos
--   3. public.pf_mapeos_cargos
--   4. public.pf_mapeos_motivos
--   5. public.pf_envios`;

function isRelevantSolicitudStatus(status: string): boolean {
  return ['Justificada', 'Autorizada', 'Completada'].includes(status);
}

function isRelevantSisoStatus(justifica: string): boolean {
  const j = String(justifica || '').toUpperCase();
  if (!j) return false;
  return !j.includes('RECHAZ') && !j.includes('ANUL') && !j.includes('INJUST');
}

function matchAgent(
  agentsByLegajo: Map<string, Agent>,
  agentsByDni: Map<string, Agent>,
  legajo?: string | number | null,
  dni?: string | number | null
): Agent | null {
  const lKey = String(legajo || '').trim().toLowerCase();
  if (lKey && lKey !== '0' && agentsByLegajo.has(lKey)) {
    return agentsByLegajo.get(lKey)!;
  }
  const dKey = String(dni || '').replace(/\D/g, '');
  if (dKey && dKey !== '0' && agentsByDni.has(dKey)) {
    return agentsByDni.get(dKey)!;
  }
  return null;
}

export const NovedadesPfModule: React.FC<NovedadesPfModuleProps> = ({
  initialSearch,
  initialSource,
  onClearInitialFilter,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'cola' | 'mapeos' | 'config'>('cola');
  const [mapeosSubTab, setMapeosSubTab] = useState<'cargos' | 'motivos'>('cargos');
  const [syncVersion, setSyncVersion] = useState(0);

  // Filters - Cola
  const [searchQuery, setSearchQuery] = useState(initialSearch || '');
  const [filterSource, setFilterSource] = useState<'TODOS' | 'SISO' | 'Solicitud'>(
    initialSource || 'TODOS'
  );
  const [filterSent, setFilterSent] = useState<'TODOS' | 'PENDIENTES' | 'ENVIADAS'>('PENDIENTES');
  const [filterReady, setFilterReady] = useState<'TODOS' | 'LISTAS' | 'FALTA_MAPEAR'>('TODOS');
  const [filterLicenseStatus, setFilterLicenseStatus] = useState<'RELEVANTES' | 'TODAS'>(
    'RELEVANTES'
  );
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 40;

  // Filters - Mapeos
  const [mapeoSearch, setMapeoSearch] = useState('');
  const [mapeoOnlyIncomplete, setMapeoOnlyIncomplete] = useState(false);

  // Modals
  const [previewRow, setPreviewRow] = useState<QueueRow | null>(null);
  const [draftParams, setDraftParams] = useState<PfEnvioParams | null>(null);
  const [draftObs, setDraftObs] = useState('');
  const [rememberMappings, setRememberMappings] = useState(true);
  const [editingCargoMap, setEditingCargoMap] = useState<{
    cargo: Cargo;
    form: Omit<PfMapeoCargo, 'cargoId' | 'mapeo_cargo_id' | 'actualizadoPor' | 'updatedAt'>;
  } | null>(null);
  const [showSqlModal, setShowSqlModal] = useState(false);

  // Config & Catalogs
  const [configDraft, setConfigDraft] = useState<PfConfiguracion>(() => dataService.getPfConfig());
  const [selectedCatalogTipo, setSelectedCatalogTipo] = useState<PfCatalogoTipo>('motivo');
  const [bulkCatalogText, setBulkCatalogText] = useState('');

  // Inline motivo drafts
  const [motivoDrafts, setMotivoDrafts] = useState<
    Record<string, { tramiteCod: string; motivoDesc: string; tipotramnro: string }>
  >({});

  // Feedback
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

  useEffect(() => {
    return dataService.subscribe(() => setSyncVersion((v) => v + 1));
  }, []);

  useEffect(() => {
    if (initialSearch !== undefined) {
      setSearchQuery(initialSearch);
      setFilterSent('TODOS');
      setFilterLicenseStatus('TODAS');
      setCurrentPage(1);
    }
    if (initialSource) {
      setFilterSource(initialSource);
    }
    if (initialSearch !== undefined || initialSource) {
      onClearInitialFilter?.();
    }
  }, [initialSearch, initialSource]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const storageMode = dataService.getPfStorageMode();
  const pfConfig = dataService.getPfConfig();
  const helpers = useMemo(() => buildPfHelperUrls(pfConfig), [pfConfig]);

  useEffect(() => {
    setConfigDraft(dataService.getPfConfig());
  }, [syncVersion]);

  const catalogos = dataService.getPfCatalogos();
  const catalogosByTipo = useMemo(() => {
    const map: Record<PfCatalogoTipo, PfCatalogoItem[]> = {
      tipo_novedad: [],
      tipo_doc: [],
      sit_revista: [],
      motivo: [],
      turno: [],
      grado: [],
      seccion: [],
      categoria: [],
      materia: [],
    };
    for (const c of catalogos) {
      if (c.activo !== false && map[c.tipo]) {
        map[c.tipo].push(c);
      }
    }
    return map;
  }, [catalogos]);

  // Build unified queue (1 row = 1 license + 1 affected cargo)
  const queueRows = useMemo<QueueRow[]>(() => {
    const agents = dataService.getAgents();
    const cargos = dataService.getCargos().filter((c) => c.activo !== false);
    const puestos = dataService.getPuestos();
    const requests = dataService.getRequests();
    const sisoLicenses = dataService.getSisoLicenses();
    const mapeosCargos = dataService.getPfMapeosCargosMap();
    const mapeosMotivos = dataService.getPfMapeosMotivosMap();
    const enviosMap = dataService.getPfEnviosMap();
    const cfg = dataService.getPfConfig();

    const agentsByLegajo = new Map<string, Agent>();
    const agentsByDni = new Map<string, Agent>();
    for (const ag of agents) {
      const l = String(ag.employeeNumber || ag.legajo || '').trim().toLowerCase();
      if (l && l !== '0') agentsByLegajo.set(l, ag);
      const d = String(ag.dni || '').replace(/\D/g, '');
      if (d && d !== '0') agentsByDni.set(d, ag);
    }

    const cargoById = new Map<string, Cargo>();
    for (const c of cargos) cargoById.set(c.id, c);

    // Map agentId -> list of { cargo, puesto, sitRevista }
    const assignmentsByAgentId = new Map<
      string,
      Array<{ cargo: Cargo; puesto: Puesto; sitRevista: string }>
    >();
    for (const p of puestos) {
      const cargo = cargoById.get(p.cargoId);
      if (!cargo) continue;
      for (const asig of p.agentesAsignados || []) {
        if (!asig.agenteId) continue;
        const list = assignmentsByAgentId.get(asig.agenteId) || [];
        list.push({
          cargo,
          puesto: p,
          sitRevista: String(asig.situacionRevista || 'Titular'),
        });
        assignmentsByAgentId.set(asig.agenteId, list);
      }
    }

    const buildRow = (opts: {
      origen: 'Solicitud' | 'SISO';
      licenciaRef: string;
      licenciaLabel: string;
      licenciaStatus: string;
      isRelevantStatus: boolean;
      motivoKey: string;
      motivoNameLocal: string;
      licenseTypeId?: string;
      agente: Agent;
      cargo: Cargo;
      sitRevistaLocal: string;
      dateFromYMD: string;
      dateToYMD: string;
      obligacionesRaw: string;
    }): QueueRow => {
      const cargoNumId = opts.cargo.cargo_id || 0;
      const mc = mapeosCargos.get(cargoNumId);
      const mm = mapeosMotivos.get(`${opts.origen}|${opts.motivoKey}`);
      const seedMatch = matchCargoToPfSeed(opts.cargo);

      const dateFromPf = formatPfDate(opts.dateFromYMD);
      const dateToPf = formatPfDate(opts.dateToYMD);
      const dayStats = calculatePfDays(dateFromPf, dateToPf);
      const anioLic = extractYearFromPfDate(dateFromPf);

      const sitKey = opts.sitRevistaLocal || mc?.sitRevDefault || '';
      const sitRevNro = resolveSitRevNro(sitKey, cfg.sitRevMap);

      const catCod = mc?.categoriaCod || opts.cargo.categoria || seedMatch?.categoria || '';
      const matCod = mc?.materiaCod || opts.cargo.materia_cod || seedMatch?.materiaCod || '';
      const turnoCod =
        mc?.turnoCod ||
        seedMatch?.turno ||
        extractPfTurnoCodeFromCargo(opts.cargo.turno, opts.cargo.turno_codigo);
      const gradoCod =
        mc?.gradoCod ||
        seedMatch?.grado ||
        extractPfGradoFromCurso(opts.cargo.curso, opts.cargo.curso_raw);
      const seccionCod =
        mc?.seccionCod ||
        seedMatch?.seccion ||
        extractPfSeccionFromCargo(opts.cargo.seccion, opts.cargo.seccion_raw);

      const catNro =
        mc?.categoriaNro ||
        resolveCatalogNro(catalogos, 'categoria', catCod) ||
        CONFIRMED_PF_INTERNAL_IDS.categoriaNro[catCod.toUpperCase()] ||
        '';
      const turnoNro =
        mc?.turnoNro ||
        resolveCatalogNro(catalogos, 'turno', turnoCod) ||
        CONFIRMED_PF_INTERNAL_IDS.turnoNro[turnoCod.toUpperCase()] ||
        '';
      const seccionNro =
        mc?.seccionNro ||
        resolveCatalogNro(catalogos, 'seccion', seccionCod) ||
        CONFIRMED_PF_INTERNAL_IDS.seccionNro[seccionCod.toUpperCase()] ||
        '';
      const matNro =
        mc?.materiaNro ||
        resolveCatalogNro(catalogos, 'materia', matCod) ||
        CONFIRMED_PF_INTERNAL_IDS.materiaNro[matCod] ||
        '';

      const unifiedLt =
        opts.origen === 'Solicitud'
          ? dataService.getLicenseTypeById(opts.licenseTypeId)
          : dataService.findLicenseTypeForSiso(opts.licenciaLabel, opts.motivoNameLocal);

      const sisoAutoMotivo =
        !mm?.tramiteCod && !unifiedLt?.pfTramiteCod && opts.origen === 'SISO'
          ? extractPfMotivoFromSiso(`${opts.licenciaLabel} ${opts.motivoKey}`)
          : null;

      const resolvedTramiteCod =
        mm?.tramiteCod || unifiedLt?.pfTramiteCod || sisoAutoMotivo?.codigo || '';
      const resolvedTipoTramNro =
        mm?.tipotramnro ||
        unifiedLt?.pfTipotramnro ||
        sisoAutoMotivo?.tipotramnro ||
        cfg.tipotramnroDefault ||
        '3';

      const params: PfEnvioParams = {
        nuevo: String(cfg.nuevoDefault ?? 1),
        escnro: cfg.escnro || '466',
        tenro: cfg.tenro || '',
        tramitecod: resolvedTramiteCod,
        tidnro: cfg.tidnroDefault || '1',
        cartramdoc: String(opts.agente.dni || '').replace(/\D/g, ''),
        cartramleg: String(opts.agente.employeeNumber || opts.agente.legajo || '').trim(),
        cartrammateria: matCod,
        cartramfecdesde: dateFromPf,
        cartramfechasta: dateToPf,
        cartramsec: mc?.secuenciaOverride || opts.cargo.secuencia || '',
        cartramaniolic: anioLic,
        cartramdiashab: String(dayStats.habiles || ''),
        cartramdiaslab: String(dayStats.habiles || ''),
        cartramdiascont: String(dayStats.continuos || ''),
        cartramoblig: mc?.obligacionesDefault || opts.obligacionesRaw || opts.cargo.obligaciones || '',
        tipotramnro: resolvedTipoTramNro,
        cartramturno: turnoCod,
        turnonro: turnoNro,
        cartramgrado: gradoCod,
        cartramseccion: seccionCod,
        cartramcategoria: catCod,
        sitrevnro: sitRevNro,
        catnro: catNro,
        seccarnro: seccionNro,
        matcarnro: matNro,
      };

      const missingFields = getMissingPfRequiredFields(params);
      const url = buildEditor24Url(cfg.baseUrl, params);
      const envioKey = dataService.getPfEnvioKey(opts.origen, opts.licenciaRef, cargoNumId);
      const envioRec = enviosMap.get(envioKey);

      return {
        rowKey: envioKey,
        origen: opts.origen,
        licenciaRef: opts.licenciaRef,
        licenciaLabel: opts.licenciaLabel,
        licenciaStatus: opts.licenciaStatus,
        isRelevantStatus: opts.isRelevantStatus,
        motivoKey: opts.motivoKey,
        motivoNameLocal: opts.motivoNameLocal,
        agente: opts.agente,
        cargo: opts.cargo,
        cargoCompact: formatCargoCompactCode(opts.cargo),
        sitRevistaLocal: opts.sitRevistaLocal,
        dateFromYMD: opts.dateFromYMD,
        dateToYMD: opts.dateToYMD,
        dateFromPf,
        dateToPf,
        obligacionesRaw: opts.obligacionesRaw,
        params,
        url,
        missingFields,
        isReady: missingFields.length === 0,
        isSent: envioRec?.estado === 'enviada',
        sentAt: envioRec?.enviadoAt,
        sentBy: envioRec?.enviadoPor,
        envioObs: envioRec?.observacion,
        mapeoCargo: mc,
        mapeoMotivo: mm,
      };
    };

    const rows: QueueRow[] = [];

    // 1. Solicitudes
    for (const req of requests) {
      if (req.status === 'Eliminada') continue;
      const ag = matchAgent(agentsByLegajo, agentsByDni, req.employeeNumber, req.agentDni);
      if (!ag) continue;
      const agentAsigs = assignmentsByAgentId.get(ag.id) || [];
      const matchingAsigs = agentAsigs.filter((a) =>
        dataService.doesLicenseCoverPost({ postsSelection: req.postsSelection }, a.cargo, a.puesto)
      );
      if (matchingAsigs.length === 0) continue;

      const normFrom = normalizeSisoDate(req.dateFrom);
      const normTo = normalizeSisoDate(req.dateTo);
      const motivoKey = (req.licenseTypeCode || req.licenseTypeId || '').trim();

      for (const asig of matchingAsigs) {
        rows.push(
          buildRow({
            origen: 'Solicitud',
            licenciaRef: req.id,
            licenciaLabel: `${req.licenseTypeCode} - ${req.licenseTypeName}`,
            licenciaStatus: req.status,
            isRelevantStatus: isRelevantSolicitudStatus(req.status),
            motivoKey,
            motivoNameLocal: req.pfLeyenda || req.licenseTypeName || req.licenseTypeCode,
            licenseTypeId: req.licenseTypeId,
            agente: ag,
            cargo: asig.cargo,
            sitRevistaLocal: asig.sitRevista,
            dateFromYMD: normFrom || req.dateFrom,
            dateToYMD: normTo || req.dateTo,
            obligacionesRaw: String(req.cantidadObligaciones || req.obligaciones || ''),
          })
        );
      }
    }

    // 2. SISO
    for (const s of sisoLicenses) {
      const ag = matchAgent(
        agentsByLegajo,
        agentsByDni,
        s.nroEmpleado ?? s.nro_empleado,
        s.dni
      );
      if (!ag) continue;
      const agentAsigs = assignmentsByAgentId.get(ag.id) || [];
      if (agentAsigs.length === 0) continue;

      const normFrom = normalizeSisoDate(String(s.desde || s.fecha_desde || ''));
      const normTo = normalizeSisoDate(String(s.hasta || s.fecha_hasta || ''));
      const motivoKey = buildSisoMotivoKey(
        String(s.codLicencia ?? s.cod_licencia ?? ''),
        s.tipo
      );
      const licRef = String(s.id || s.siso_id || '');
      if (!licRef) continue;

      for (const asig of agentAsigs) {
        rows.push(
          buildRow({
            origen: 'SISO',
            licenciaRef: licRef,
            licenciaLabel: [String(s.codLicencia || s.cod_licencia || '').trim(), s.tipo]
              .filter(Boolean)
              .join(' - '),
            licenciaStatus: String(s.justifica || 'SISO'),
            isRelevantStatus: isRelevantSisoStatus(s.justifica),
            motivoKey,
            motivoNameLocal: String(s.tipo || motivoKey),
            agente: ag,
            cargo: asig.cargo,
            sitRevistaLocal: asig.sitRevista,
            dateFromYMD: normFrom || String(s.desde || ''),
            dateToYMD: normTo || String(s.hasta || ''),
            obligacionesRaw: asig.cargo.obligaciones || '',
          })
        );
      }
    }

    return rows.sort((a, b) => {
      if (a.isSent !== b.isSent) return a.isSent ? 1 : -1;
      const dDiff = (b.dateFromYMD || '').localeCompare(a.dateFromYMD || '');
      if (dDiff !== 0) return dDiff;
      return a.agente.fullName.localeCompare(b.agente.fullName);
    });
  }, [syncVersion]);

  const filteredQueue = useMemo(() => {
    return queueRows.filter((row) => {
      if (filterSource !== 'TODOS' && row.origen !== filterSource) return false;
      if (filterSent === 'PENDIENTES' && row.isSent) return false;
      if (filterSent === 'ENVIADAS' && !row.isSent) return false;
      if (filterReady === 'LISTAS' && !row.isReady) return false;
      if (filterReady === 'FALTA_MAPEAR' && row.isReady) return false;
      if (filterLicenseStatus === 'RELEVANTES' && !row.isRelevantStatus) return false;
      if (filterDateFrom && row.dateToYMD && row.dateToYMD < filterDateFrom) return false;
      if (filterDateTo && row.dateFromYMD && row.dateFromYMD > filterDateTo) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = [
          row.licenciaRef,
          row.licenciaLabel,
          row.agente.fullName,
          row.agente.employeeNumber,
          row.agente.dni,
          row.cargo.descripcion,
          row.cargo.secuencia,
          row.cargoCompact,
          row.params.tramitecod,
          row.params.cartramcategoria,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    queueRows,
    filterSource,
    filterSent,
    filterReady,
    filterLicenseStatus,
    filterDateFrom,
    filterDateTo,
    searchQuery,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredQueue.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedQueue = filteredQueue.slice((safePage - 1) * pageSize, safePage * pageSize);

  const kpis = useMemo(() => {
    const scope =
      filterLicenseStatus === 'RELEVANTES'
        ? queueRows.filter((r) => r.isRelevantStatus)
        : queueRows;
    const pendientes = scope.filter((r) => !r.isSent);
    return {
      pendientes: pendientes.length,
      listas: pendientes.filter((r) => r.isReady).length,
      faltaMapear: pendientes.filter((r) => !r.isReady).length,
      enviadas: scope.filter((r) => r.isSent).length,
    };
  }, [queueRows, filterLicenseStatus]);

  // Distinct motivos list for Mapeos tab
  const motivosList = useMemo(() => {
    const mapeosMotivos = dataService.getPfMapeosMotivosMap();
    const list: Array<{
      origen: 'Solicitud' | 'SISO';
      codigoLocal: string;
      nombreLocal: string;
      saved?: PfMapeoMotivo;
    }> = [];
    const seen = new Set<string>();

    for (const lt of dataService.getAllLicenseTypes()) {
      const cod = String(lt.code || lt.id).trim();
      if (!cod) continue;
      const key = `Solicitud|${cod}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        origen: 'Solicitud',
        codigoLocal: cod,
        nombreLocal: lt.name || cod,
        saved: mapeosMotivos.get(key),
      });
    }

    for (const s of dataService.getSisoLicenses()) {
      const cod = buildSisoMotivoKey(
        String(s.codLicencia ?? s.cod_licencia ?? ''),
        s.tipo
      );
      if (!cod) continue;
      const key = `SISO|${cod}`;
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        origen: 'SISO',
        codigoLocal: cod,
        nombreLocal: String(s.tipo || cod),
        saved: mapeosMotivos.get(key),
      });
    }

    const q = mapeoSearch.toLowerCase().trim();
    return list
      .filter((item) => {
        if (mapeoOnlyIncomplete && item.saved?.tramiteCod) return false;
        if (!q) return true;
        return `${item.origen} ${item.codigoLocal} ${item.nombreLocal} ${
          item.saved?.tramiteCod || ''
        }`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => a.origen.localeCompare(b.origen) || a.codigoLocal.localeCompare(b.codigoLocal));
  }, [syncVersion, mapeoSearch, mapeoOnlyIncomplete]);

  // Cargos list for Mapeos tab
  const cargosForMapeo = useMemo(() => {
    const mapeosCargos = dataService.getPfMapeosCargosMap();
    const q = mapeoSearch.toLowerCase().trim();
    return dataService
      .getCargos()
      .filter((c) => c.activo !== false)
      .map((cargo) => {
        const mapped = mapeosCargos.get(cargo.cargo_id || 0);
        const seed = matchCargoToPfSeed(cargo);
        const catCod = mapped?.categoriaCod || cargo.categoria || seed?.categoria || '';
        const catNro =
          mapped?.categoriaNro ||
          resolveCatalogNro(catalogos, 'categoria', catCod) ||
          CONFIRMED_PF_INTERNAL_IDS.categoriaNro[catCod.toUpperCase()] ||
          '';
        const matCod = mapped?.materiaCod || cargo.materia_cod || seed?.materiaCod || '';
        const matNro =
          mapped?.materiaNro ||
          resolveCatalogNro(catalogos, 'materia', matCod) ||
          CONFIRMED_PF_INTERNAL_IDS.materiaNro[matCod] ||
          '';
        const turnoCod =
          mapped?.turnoCod ||
          seed?.turno ||
          extractPfTurnoCodeFromCargo(cargo.turno, cargo.turno_codigo);
        const turnoNro =
          mapped?.turnoNro ||
          resolveCatalogNro(catalogos, 'turno', turnoCod) ||
          CONFIRMED_PF_INTERNAL_IDS.turnoNro[turnoCod.toUpperCase()] ||
          '';
        const gradoCod =
          mapped?.gradoCod || seed?.grado || extractPfGradoFromCurso(cargo.curso, cargo.curso_raw);
        const seccionCod =
          mapped?.seccionCod ||
          seed?.seccion ||
          extractPfSeccionFromCargo(cargo.seccion, cargo.seccion_raw);
        const seccionNro =
          mapped?.seccionNro ||
          resolveCatalogNro(catalogos, 'seccion', seccionCod) ||
          CONFIRMED_PF_INTERNAL_IDS.seccionNro[seccionCod.toUpperCase()] ||
          '';

        const effectiveMapped: PfMapeoCargo = {
          cargoId: cargo.id,
          cargo_id: cargo.cargo_id || 0,
          categoriaCod: catCod,
          categoriaNro: catNro,
          categoriaDesc: mapped?.categoriaDesc,
          turnoCod,
          turnoNro,
          turnoDesc: mapped?.turnoDesc,
          gradoCod,
          gradoDesc: mapped?.gradoDesc,
          seccionCod,
          seccionNro,
          seccionDesc: mapped?.seccionDesc,
          materiaCod: matCod,
          materiaNro: matNro,
          materiaDesc: mapped?.materiaDesc,
          secuenciaOverride: mapped?.secuenciaOverride,
          obligacionesDefault: mapped?.obligacionesDefault,
          sitRevDefault: mapped?.sitRevDefault,
        };

        const da6 = isCategoryDA6(catCod);
        const isComplete = Boolean(
          catCod &&
            catNro &&
            turnoCod &&
            turnoNro &&
            gradoCod &&
            matCod &&
            matNro &&
            (da6 || (seccionCod && seccionNro))
        );
        return { cargo, mapped: effectiveMapped, isComplete };
      })
      .filter((entry) => {
        if (mapeoOnlyIncomplete && entry.isComplete) return false;
        if (!q) return true;
        return `${entry.cargo.secuencia} ${entry.cargo.descripcion} ${formatCargoCompactCode(
          entry.cargo
        )} ${entry.mapped?.categoriaCod || ''} ${entry.mapped?.materiaCod || ''}`
          .toLowerCase()
          .includes(q);
      });
  }, [syncVersion, catalogos, mapeoSearch, mapeoOnlyIncomplete]);

  const openPreview = (row: QueueRow) => {
    setPreviewRow(row);
    setDraftParams({ ...row.params });
    setDraftObs(row.envioObs || '');
    setRememberMappings(true);
  };

  const livePreviewUrl = useMemo(() => {
    if (!draftParams) return '';
    return buildEditor24Url(pfConfig.baseUrl, draftParams);
  }, [draftParams, pfConfig.baseUrl]);

  const liveMissingFields = useMemo(() => {
    if (!draftParams) return [];
    return getMissingPfRequiredFields(draftParams);
  }, [draftParams]);

  const copyToClipboard = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setToast({ type: 'success', text: `${label} copiado al portapapeles.` });
      setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1500);
    } catch {
      setToast({ type: 'error', text: 'No se pudo copiar al portapapeles.' });
    }
  };

  const handleToggleSent = async (
    row: QueueRow,
    nextEstado: 'enviada' | 'anulada',
    overrideParams?: PfEnvioParams,
    overrideUrl?: string,
    overrideObs?: string
  ) => {
    setSavingKey(row.rowKey);
    try {
      const mode = await dataService.savePfEnvioState({
        origen: row.origen,
        licenciaRef: row.licenciaRef,
        cargo_id: row.cargo.cargo_id || 0,
        agente_id: row.agente.agente_id || null,
        estado: nextEstado,
        urlGenerada: overrideUrl || row.url,
        parametrosJson: overrideParams || row.params,
        observacion: overrideObs !== undefined ? overrideObs : row.envioObs,
      });
      setToast({
        type: 'success',
        text: `${row.agente.fullName} · ${row.cargoCompact || row.cargo.secuencia}: ${
          nextEstado === 'enviada' ? 'Marcado como Enviada a PF' : 'Marcado como Pendiente'
        }${mode === 'local' ? ' (guardado local provisorio)' : ''}.`,
      });
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Error al actualizar estado.' });
    } finally {
      setSavingKey(null);
    }
  };

  const handleSavePreviewMappingsAndMark = async (markAsSent: boolean) => {
    if (!previewRow || !draftParams) return;
    setSavingKey(previewRow.rowKey);
    try {
      if (rememberMappings) {
        await dataService.savePfMapeoCargo({
          cargo_id: previewRow.cargo.cargo_id || 0,
          categoriaCod: draftParams.cartramcategoria,
          categoriaNro: draftParams.catnro,
          turnoCod: draftParams.cartramturno,
          turnoNro: draftParams.turnonro,
          gradoCod: draftParams.cartramgrado,
          seccionCod: draftParams.cartramseccion,
          seccionNro: draftParams.seccarnro,
          materiaCod: draftParams.cartrammateria,
          materiaNro: draftParams.matcarnro,
          secuenciaOverride:
            draftParams.cartramsec !== (previewRow.cargo.secuencia || '')
              ? draftParams.cartramsec
              : undefined,
          obligacionesDefault: draftParams.cartramoblig || undefined,
          sitRevDefault: previewRow.sitRevistaLocal || undefined,
        });

        if (draftParams.tramitecod || draftParams.tipotramnro) {
          await dataService.savePfMapeoMotivo({
            origen: previewRow.origen,
            codigoLocal: previewRow.motivoKey,
            nombreLocal: previewRow.motivoNameLocal,
            tramiteCod: draftParams.tramitecod,
            tipotramnro: draftParams.tipotramnro,
          });
        }
      }

      if (markAsSent) {
        await dataService.savePfEnvioState({
          origen: previewRow.origen,
          licenciaRef: previewRow.licenciaRef,
          cargo_id: previewRow.cargo.cargo_id || 0,
          agente_id: previewRow.agente.agente_id || null,
          estado: 'enviada',
          urlGenerada: livePreviewUrl,
          parametrosJson: draftParams,
          observacion: draftObs,
        });
      }

      setToast({
        type: 'success',
        text: markAsSent
          ? 'Envío registrado como Enviada a Planta Funcional.'
          : 'Códigos recordados para futuros envíos.',
      });
      if (markAsSent) setPreviewRow(null);
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Error al guardar datos.' });
    } finally {
      setSavingKey(null);
    }
  };

  const handleOpenEditCargoMap = (cargo: Cargo, existing?: PfMapeoCargo) => {
    const seed = matchCargoToPfSeed(cargo);
    const catCod = existing?.categoriaCod || cargo.categoria || seed?.categoria || '';
    const matCod = existing?.materiaCod || cargo.materia_cod || seed?.materiaCod || '';
    const turnoCod =
      existing?.turnoCod ||
      seed?.turno ||
      extractPfTurnoCodeFromCargo(cargo.turno, cargo.turno_codigo);
    const gradoCod =
      existing?.gradoCod || seed?.grado || extractPfGradoFromCurso(cargo.curso, cargo.curso_raw);
    const seccionCod =
      existing?.seccionCod ||
      seed?.seccion ||
      extractPfSeccionFromCargo(cargo.seccion, cargo.seccion_raw);

    setEditingCargoMap({
      cargo,
      form: {
        cargo_id: cargo.cargo_id || 0,
        categoriaCod: catCod,
        categoriaNro:
          existing?.categoriaNro ||
          resolveCatalogNro(catalogos, 'categoria', catCod) ||
          CONFIRMED_PF_INTERNAL_IDS.categoriaNro[catCod.toUpperCase()] ||
          '',
        categoriaDesc:
          existing?.categoriaDesc || (catCod === 'DAA6' ? '1 HrCat Nivel Medio' : ''),
        turnoCod,
        turnoNro:
          existing?.turnoNro ||
          resolveCatalogNro(catalogos, 'turno', turnoCod) ||
          CONFIRMED_PF_INTERNAL_IDS.turnoNro[turnoCod.toUpperCase()] ||
          '',
        turnoDesc: existing?.turnoDesc || (turnoCod === 'M' ? 'Mañana' : ''),
        gradoCod,
        gradoDesc: existing?.gradoDesc || '',
        seccionCod,
        seccionNro:
          existing?.seccionNro ||
          resolveCatalogNro(catalogos, 'seccion', seccionCod) ||
          CONFIRMED_PF_INTERNAL_IDS.seccionNro[seccionCod.toUpperCase()] ||
          '',
        seccionDesc: existing?.seccionDesc || (seccionCod === 'A' ? 'SECCION A' : ''),
        materiaCod: matCod,
        materiaNro:
          existing?.materiaNro ||
          resolveCatalogNro(catalogos, 'materia', matCod) ||
          CONFIRMED_PF_INTERNAL_IDS.materiaNro[matCod] ||
          '',
        materiaDesc: existing?.materiaDesc || cargo.descripcion || '',
        secuenciaOverride: existing?.secuenciaOverride || '',
        obligacionesDefault: existing?.obligacionesDefault || cargo.obligaciones || '',
        sitRevDefault: existing?.sitRevDefault || '',
      },
    });
  };

  const handleBulkSyncCsvCargos = async () => {
    setSavingKey('bulk-sync-csv');
    try {
      const res = await dataService.bulkSyncCargosPfFromSeed();
      setToast({
        type: 'success',
        text: `CSV sincronizado: ${res.matched} cargos coincidentes (${res.updatedMapeos} mapeos PF listos${
          res.cargosColsMissing
            ? ' · Ejecutá database/migration_cargos_pf_csv.sql para persistir las columnas en tabla cargos'
            : ` · ${res.updatedCargosCol} filas actualizadas en cargos`
        }).`,
      });
    } catch (err: any) {
      setToast({
        type: 'error',
        text: err?.message || 'Error al sincronizar el listado CSV de cargos.',
      });
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveCargoMap = async () => {
    if (!editingCargoMap) return;
    setSavingKey(`cargo-${editingCargoMap.cargo.cargo_id}`);
    try {
      const mode = await dataService.savePfMapeoCargo(editingCargoMap.form);
      setToast({
        type: 'success',
        text: `Mapeo guardado para Sec. ${editingCargoMap.cargo.secuencia} · ${editingCargoMap.cargo.descripcion}${
          mode === 'local' ? ' (local provisorio)' : ''
        }.`,
      });
      setEditingCargoMap(null);
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Error al guardar mapeo.' });
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveMotivoRow = async (
    origen: 'Solicitud' | 'SISO',
    codigoLocal: string,
    nombreLocal: string,
    existing?: PfMapeoMotivo,
    fallbackDraft?: { tramiteCod: string; motivoDesc: string; tipotramnro: string }
  ) => {
    const key = `${origen}|${codigoLocal}`;
    const draft = motivoDrafts[key] || fallbackDraft || {
      tramiteCod: existing?.tramiteCod || '',
      motivoDesc: existing?.motivoDesc || '',
      tipotramnro: existing?.tipotramnro || pfConfig.tipotramnroDefault || '',
    };
    setSavingKey(key);
    try {
      await dataService.savePfMapeoMotivo({
        origen,
        codigoLocal,
        nombreLocal,
        tramiteCod: draft.tramiteCod,
        motivoDesc: draft.motivoDesc,
        tipotramnro: draft.tipotramnro,
      });
      setToast({ type: 'success', text: `Motivo mapeado para "${codigoLocal}".` });
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Error al guardar motivo.' });
    } finally {
      setSavingKey(null);
    }
  };

  const handleSaveConfig = async () => {
    setSavingKey('config');
    try {
      const mode = await dataService.savePfConfig(configDraft);
      setToast({
        type: 'success',
        text: `Configuración de Planta Funcional guardada${
          mode === 'local' ? ' (local provisorio)' : ''
        }.`,
      });
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Error al guardar configuración.' });
    } finally {
      setSavingKey(null);
    }
  };

  const handleImportCatalogBulk = async () => {
    const parsed = parseCatalogBulkText(selectedCatalogTipo, bulkCatalogText);
    if (parsed.length === 0) {
      setToast({
        type: 'info',
        text: 'No se detectaron códigos válidos en el texto pegado.',
      });
      return;
    }
    setSavingKey('catalogo-import');
    try {
      await dataService.upsertPfCatalogoItems(parsed);
      setBulkCatalogText('');
      setToast({
        type: 'success',
        text: `Se importaron ${parsed.length} elementos en "${CATALOGO_LABELS[selectedCatalogTipo]}".`,
      });
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Error al importar catálogo.' });
    } finally {
      setSavingKey(null);
    }
  };

  const getCatalogHelperUrl = (tipo: PfCatalogoTipo): string => {
    switch (tipo) {
      case 'motivo':
        return helpers.motivosLista(configDraft.tipotramnroDefault);
      case 'turno':
        return helpers.turnosLista();
      case 'grado':
        return helpers.gradosLista();
      case 'seccion':
        return helpers.seccionesLista();
      case 'categoria':
        return helpers.categoriasLista();
      case 'materia':
        return helpers.materiasLista('', '');
      default:
        return configDraft.baseUrl;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
            <Send className="w-6 h-6 text-blue-700 shrink-0" />
            <span>Novedades Planta Funcional</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Cola unificada de SISO y Solicitudes desglosada por cargo para enviar hacia{' '}
            <span className="font-mono text-slate-700">ws.neuquen.gov.ar/web/</span> (Escuela{' '}
            <span className="font-mono font-semibold text-slate-700">{pfConfig.escnro}</span>).
          </p>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveSubTab('cola')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSubTab === 'cola'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Cola de Envíos ({kpis.pendientes})
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('mapeos')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSubTab === 'mapeos'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Mapeo Cargos y Motivos
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('config')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSubTab === 'config'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Configuración y Catálogos
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`p-3 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : toast.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : 'bg-blue-50 border-blue-200 text-blue-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Storage notice */}
      {storageMode === 'local' && (
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-slate-500 shrink-0" />
            <span>
              Los mapeos y estados de envío se guardan provisoriamente en este navegador hasta
              ejecutar{' '}
              <code className="font-mono bg-slate-200/70 px-1 rounded">
                database/migration_planta_funcional.sql
              </code>{' '}
              en Supabase.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowSqlModal(true)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ver SQL
          </button>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: COLA UNIFICADA (SISO + SOLICITUDES POR CARGO)              */}
      {/* ================================================================= */}
      {activeSubTab === 'cola' && (
        <div className="space-y-4">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-xs font-medium text-slate-500 block">Pendientes de Envío</span>
              <span className="text-2xl font-bold text-slate-900 block mt-1 tabular-nums">
                {kpis.pendientes}
              </span>
              <span className="text-xs text-slate-400 mt-0.5 block">Trámites licencia + cargo</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-xs font-medium text-slate-500 block">Listas para 1-Clic</span>
              <span className="text-2xl font-bold text-emerald-700 block mt-1 tabular-nums">
                {kpis.listas}
              </span>
              <span className="text-xs text-slate-400 mt-0.5 block">Códigos completos</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-xs font-medium text-slate-500 block">Falta Mapear</span>
              <span className="text-2xl font-bold text-amber-700 block mt-1 tabular-nums">
                {kpis.faltaMapear}
              </span>
              <span className="text-xs text-slate-400 mt-0.5 block">Requieren código PF</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-xs font-medium text-slate-500 block">Enviadas a PF</span>
              <span className="text-2xl font-bold text-blue-700 block mt-1 tabular-nums">
                {kpis.enviadas}
              </span>
              <span className="text-xs text-slate-400 mt-0.5 block">Registradas como enviadas</span>
            </div>
          </div>

          {/* Filter Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Buscar por agente, legajo, DNI, cargo, secuencia, licencia o código PF..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
                {(['PENDIENTES', 'ENVIADAS', 'TODOS'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setFilterSent(st);
                      setCurrentPage(1);
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      filterSent === st
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'PENDIENTES' ? 'Pendientes' : st === 'ENVIADAS' ? 'Enviadas' : 'Todas'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Origen:</span>
                <select
                  value={filterSource}
                  onChange={(e) => {
                    setFilterSource(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="py-1 px-2 rounded-lg border border-slate-200 bg-white text-slate-700"
                >
                  <option value="TODOS">Todos</option>
                  <option value="SISO">SISO</option>
                  <option value="Solicitud">Solicitudes</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Preparación:</span>
                <select
                  value={filterReady}
                  onChange={(e) => {
                    setFilterReady(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="py-1 px-2 rounded-lg border border-slate-200 bg-white text-slate-700"
                >
                  <option value="TODOS">Todas</option>
                  <option value="LISTAS">Listas para enviar</option>
                  <option value="FALTA_MAPEAR">Falta mapear</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 font-medium">Licencias:</span>
                <select
                  value={filterLicenseStatus}
                  onChange={(e) => {
                    setFilterLicenseStatus(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="py-1 px-2 rounded-lg border border-slate-200 bg-white text-slate-700"
                >
                  <option value="RELEVANTES">Aprobadas / Justificadas</option>
                  <option value="TODAS">Incluir todos los estados</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="date"
                  value={filterDateFrom}
                  onChange={(e) => {
                    setFilterDateFrom(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="py-1 px-2 rounded-lg border border-slate-200 bg-white text-slate-700 font-mono"
                />
                <span className="text-slate-400">-</span>
                <input
                  type="date"
                  value={filterDateTo}
                  onChange={(e) => {
                    setFilterDateTo(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="py-1 px-2 rounded-lg border border-slate-200 bg-white text-slate-700 font-mono"
                />
              </div>

              <div className="ml-auto text-slate-500 tabular-nums">
                <strong className="text-slate-800">{filteredQueue.length}</strong> filas
              </div>
            </div>
          </div>

          {/* Queue Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs min-w-[980px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-3">Agente · Origen</th>
                    <th className="py-2.5 px-3">Cargo Individual</th>
                    <th className="py-2.5 px-3">Licencia · Motivo PF</th>
                    <th className="py-2.5 px-3">Período · Días</th>
                    <th className="py-2.5 px-3">Preparación</th>
                    <th className="py-2.5 px-3">Estado PF</th>
                    <th className="py-2.5 px-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedQueue.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500">
                        <p className="font-semibold text-slate-700">
                          No hay novedades para los filtros seleccionados.
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Verifica si los agentes tienen cargos asignados o cambia el filtro de
                          estado.
                        </p>
                      </td>
                    </tr>
                  ) : (
                    paginatedQueue.map((row) => {
                      const isSaving = savingKey === row.rowKey;
                      return (
                        <tr
                          key={row.rowKey}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            row.isSent ? 'opacity-70' : ''
                          }`}
                        >
                          <td className="py-2.5 px-3 align-middle">
                            <div className="font-semibold text-slate-900">
                              {row.agente.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                              {row.origen} · Leg {row.agente.employeeNumber || 'S/D'} · DNI{' '}
                              {row.agente.dni || 'S/D'}
                            </div>
                          </td>

                          <td className="py-2.5 px-3 align-middle">
                            <div className="font-semibold text-slate-900">
                              {row.cargoCompact || '-'} · {row.cargo.descripcion}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                              Sec. {row.params.cartramsec || '-'} · {row.sitRevistaLocal}
                            </div>
                          </td>

                          <td className="py-2.5 px-3 align-middle max-w-[230px]">
                            <div
                              className="font-medium text-slate-800 truncate"
                              title={row.licenciaLabel}
                            >
                              {row.licenciaLabel}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono truncate">
                              {row.licenciaStatus} · Motivo:{' '}
                              <span className="text-slate-700 font-semibold">
                                {row.params.tramitecod || 'Sin mapear'}
                              </span>
                            </div>
                          </td>

                          <td className="py-2.5 px-3 align-middle whitespace-nowrap font-mono tabular-nums">
                            <div className="text-slate-800 font-medium">
                              {row.dateFromPf} al {row.dateToPf}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Háb {row.params.cartramdiashab || '0'} · Lab{' '}
                              {row.params.cartramdiaslab || '0'} · Cont{' '}
                              {row.params.cartramdiascont || '0'}
                            </div>
                          </td>

                          <td className="py-2.5 px-3 align-middle whitespace-nowrap">
                            {row.isReady ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                <span>Lista</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openPreview(row)}
                                title={`Falta: ${row.missingFields.join(', ')}`}
                                className="inline-flex items-center gap-1 text-amber-700 hover:underline font-semibold text-[11px] cursor-pointer"
                              >
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                <span>Faltan {row.missingFields.length}</span>
                              </button>
                            )}
                          </td>

                          <td className="py-2.5 px-3 align-middle whitespace-nowrap">
                            {row.isSent ? (
                              <div>
                                <span className="inline-flex items-center gap-1 text-blue-700 font-semibold text-[11px]">
                                  <Check className="w-3.5 h-3.5 shrink-0" />
                                  <span>Enviada</span>
                                </span>
                                {row.sentAt && (
                                  <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                                    {formatDMY(row.sentAt.slice(0, 10))}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-500 text-[11px]">
                                <Clock className="w-3.5 h-3.5 shrink-0" />
                                <span>Pendiente</span>
                              </span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 align-middle text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {row.isReady ? (
                                <a
                                  href={row.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => {
                                    if (pfConfig.autoMarcarAlEnviar && !row.isSent) {
                                      handleToggleSent(row, 'enviada');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>Enviar</span>
                                </a>
                              ) : null}

                              <button
                                type="button"
                                onClick={() => openPreview(row)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Link2 className="w-3 h-3" />
                                <span>Vista Previa</span>
                              </button>

                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() =>
                                  handleToggleSent(row, row.isSent ? 'anulada' : 'enviada')
                                }
                                title={
                                  row.isSent
                                    ? 'Volver a Pendiente'
                                    : 'Marcar como Enviada a Planta Funcional'
                                }
                                className={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer ${
                                  row.isSent
                                    ? 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                                    : 'border-slate-200 bg-white text-slate-500 hover:text-emerald-700 hover:border-emerald-300'
                                }`}
                              >
                                {row.isSent ? (
                                  <RotateCcw className="w-3.5 h-3.5" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {filteredQueue.length > pageSize && (
              <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span className="tabular-nums">
                  Página <strong>{safePage}</strong> de <strong>{totalPages}</strong> (
                  {filteredQueue.length} registros)
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Anterior</span>
                  </button>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: MAPEO DE CARGOS Y MOTIVOS                                  */}
      {/* ================================================================= */}
      {activeSubTab === 'mapeos' && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setMapeosSubTab('cargos')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  mapeosSubTab === 'cargos'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cargos ({cargosForMapeo.length})
              </button>
              <button
                type="button"
                onClick={() => setMapeosSubTab('motivos')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                  mapeosSubTab === 'motivos'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Motivos y Licencias ({motivosList.length})
              </button>
            </div>

            <div className="flex flex-1 sm:max-w-md items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
                <input
                  type="text"
                  placeholder="Filtrar..."
                  value={mapeoSearch}
                  onChange={(e) => setMapeoSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-none focus:border-blue-500"
                />
              </div>
              <label className="flex items-center gap-1.5 text-xs text-slate-600 whitespace-nowrap shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={mapeoOnlyIncomplete}
                  onChange={(e) => setMapeoOnlyIncomplete(e.target.checked)}
                  className="rounded text-blue-600"
                />
                <span>Solo incompletos</span>
              </label>
              {mapeosSubTab === 'cargos' && (
                <button
                  type="button"
                  onClick={handleBulkSyncCsvCargos}
                  disabled={savingKey === 'bulk-sync-csv'}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  title="Carga Categoría y Materia (9 dígitos) desde el listado oficial CSV en todos los cargos coincidentes"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {savingKey === 'bulk-sync-csv'
                      ? 'Sincronizando...'
                      : 'Cargar CSV Cat.+Mat.'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {mapeosSubTab === 'cargos' ? (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <th className="py-2.5 px-3">Cargo Local</th>
                      <th className="py-2.5 px-3">Categoría (cod / nro)</th>
                      <th className="py-2.5 px-3">Turno · Grado · Sección</th>
                      <th className="py-2.5 px-3">Materia (cod / nro)</th>
                      <th className="py-2.5 px-3">Estado</th>
                      <th className="py-2.5 px-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cargosForMapeo.map(({ cargo, mapped, isComplete }) => (
                      <tr key={cargo.id} className="hover:bg-slate-50">
                        <td className="py-2 px-3">
                          <div className="font-semibold text-slate-900">
                            {formatCargoCompactCode(cargo)} · {cargo.descripcion}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            Sec. {cargo.secuencia} · Oblig. {cargo.obligaciones || '1'}
                          </div>
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-700">
                          {mapped?.categoriaCod || '—'} / {mapped?.categoriaNro || '—'}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-700">
                          {mapped?.turnoCod || '-'}({mapped?.turnoNro || '-'}) · G:
                          {mapped?.gradoCod || '-'} · S:{mapped?.seccionCod || '-'}(
                          {mapped?.seccionNro || '-'})
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-700">
                          {mapped?.materiaCod || '—'} / {mapped?.materiaNro || '—'}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {isComplete ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Completo</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold text-[11px]">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Incompleto</span>
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenEditCargoMap(cargo, mapped)}
                            className="px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] cursor-pointer"
                          >
                            Editar Códigos
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600">
                  Asocia cada tipo de licencia o código SISO con su{' '}
                  <code className="font-mono">qs-tramitecod</code> y{' '}
                  <code className="font-mono">qs-tipotramnro</code>.
                </span>
                <a
                  href={helpers.motivosLista(pfConfig.tipotramnroDefault)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-700 hover:underline font-semibold whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir ayuda motivos (aymoti00)</span>
                </a>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                      <th className="py-2.5 px-3">Origen · Código Local</th>
                      <th className="py-2.5 px-3">Código Motivo PF (tramitecod)</th>
                      <th className="py-2.5 px-3">Tipo Novedad (tipotramnro)</th>
                      <th className="py-2.5 px-3">Descripción / Nota</th>
                      <th className="py-2.5 px-3 text-right">Guardar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {motivosList.map((item) => {
                      const key = `${item.origen}|${item.codigoLocal}`;
                      const autoMotivo =
                        item.origen === 'SISO' && !item.saved?.tramiteCod
                          ? extractPfMotivoFromSiso(`${item.codigoLocal} ${item.nombreLocal}`)
                          : null;
                      const defaultDraft = {
                        tramiteCod: item.saved?.tramiteCod || autoMotivo?.codigo || '',
                        motivoDesc: item.saved?.motivoDesc || autoMotivo?.descripcion || '',
                        tipotramnro:
                          item.saved?.tipotramnro ||
                          autoMotivo?.tipotramnro ||
                          pfConfig.tipotramnroDefault ||
                          '3',
                      };
                      const draft = motivoDrafts[key] || defaultDraft;
                      const matchedOfficial = findPfMotivoByCode(draft.tramiteCod);
                      const isSaving = savingKey === key;

                      return (
                        <tr key={key} className="hover:bg-slate-50">
                          <td className="py-2 px-3 max-w-[280px]">
                            <div className="font-semibold text-slate-900 truncate" title={item.codigoLocal}>
                              {item.codigoLocal}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.origen} · {item.nombreLocal}
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              list="pf-datalist-motivo"
                              value={draft.tramiteCod}
                              onChange={(e) =>
                                setMotivoDrafts((prev) => ({
                                  ...prev,
                                  [key]: { ...draft, tramiteCod: e.target.value },
                                }))
                              }
                              placeholder="Ej. 2404a"
                              className="w-36 px-2 py-1 rounded border border-slate-200 font-mono text-xs"
                            />
                            {matchedOfficial && (
                              <div
                                className="text-[10px] text-emerald-700 mt-0.5 truncate max-w-[180px]"
                                title={`${matchedOfficial.tipo} (${matchedOfficial.tipotramnro}) · ${matchedOfficial.descripcion}`}
                              >
                                {autoMotivo && !item.saved?.tramiteCod ? 'Auto · ' : ''}
                                {matchedOfficial.tipo}: {matchedOfficial.descripcion}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              list="pf-datalist-tipo-novedad"
                              value={draft.tipotramnro}
                              onChange={(e) =>
                                setMotivoDrafts((prev) => ({
                                  ...prev,
                                  [key]: { ...draft, tipotramnro: e.target.value },
                                }))
                              }
                              placeholder={pfConfig.tipotramnroDefault || 'Cód.'}
                              className="w-24 px-2 py-1 rounded border border-slate-200 font-mono text-xs"
                            />
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={draft.motivoDesc}
                              onChange={(e) =>
                                setMotivoDrafts((prev) => ({
                                  ...prev,
                                  [key]: { ...draft, motivoDesc: e.target.value },
                                }))
                              }
                              placeholder="Descripción opcional"
                              className="w-full px-2 py-1 rounded border border-slate-200 text-xs"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleSaveMotivoRow(
                                  item.origen,
                                  item.codigoLocal,
                                  item.nombreLocal,
                                  item.saved,
                                  defaultDraft
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              <Save className="w-3 h-3" />
                              <span>Guardar</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: CONFIGURACIÓN PF Y CATÁLOGOS                               */}
      {/* ================================================================= */}
      {activeSubTab === 'config' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Institutional Config */}
          <div className="xl:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-slate-700" />
                <h2 className="font-bold text-sm text-slate-900">
                  Parámetros Fijos CPEM N° 25
                </h2>
              </div>
              <button
                type="button"
                disabled={savingKey === 'config'}
                onClick={handleSaveConfig}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Guardar</span>
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">URL Base</label>
                <input
                  type="text"
                  value={configDraft.baseUrl}
                  onChange={(e) => setConfigDraft({ ...configDraft, baseUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Escuela (qs-escnro)
                  </label>
                  <input
                    type="text"
                    value={configDraft.escnro}
                    onChange={(e) => setConfigDraft({ ...configDraft, escnro: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    T.E. N° (qs-tenro)
                  </label>
                  <input
                    type="text"
                    value={configDraft.tenro}
                    onChange={(e) => setConfigDraft({ ...configDraft, tenro: e.target.value })}
                    placeholder="Vacío por defecto"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">qs-nuevo</label>
                  <input
                    type="number"
                    value={configDraft.nuevoDefault}
                    onChange={(e) =>
                      setConfigDraft({
                        ...configDraft,
                        nuevoDefault: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Tipo Doc (qs-tidnro)
                  </label>
                  <select
                    value={configDraft.tidnroDefault}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, tidnroDefault: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-mono text-xs"
                  >
                    {PF_TIPO_DOC_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    Tipo Nov. (tipotramnro)
                  </label>
                  <select
                    value={configDraft.tipotramnroDefault}
                    onChange={(e) =>
                      setConfigDraft({ ...configDraft, tipotramnroDefault: e.target.value })
                    }
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-mono text-xs"
                  >
                    {PF_TIPO_NOVEDAD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={configDraft.autoMarcarAlEnviar}
                  onChange={(e) =>
                    setConfigDraft({ ...configDraft, autoMarcarAlEnviar: e.target.checked })
                  }
                  className="rounded text-blue-600"
                />
                <span className="text-slate-700 font-medium">
                  Marcar automáticamente como Enviada al presionar el botón 1-clic &quot;Enviar&quot;
                </span>
              </label>

              <div className="pt-3 border-t border-slate-100 space-y-2">
                <span className="font-semibold text-slate-700 block">
                  Códigos numéricos de Situación de Revista (qs-sitrevnro)
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {SIT_REV_KEYS.map((sr) => (
                    <div key={sr} className="flex items-center gap-2">
                      <span className="w-24 text-slate-600">{sr}:</span>
                      <input
                        type="text"
                        value={configDraft.sitRevMap?.[sr] || ''}
                        onChange={(e) =>
                          setConfigDraft({
                            ...configDraft,
                            sitRevMap: {
                              ...configDraft.sitRevMap,
                              [sr]: e.target.value,
                            },
                          })
                        }
                        placeholder="N° PF"
                        className="flex-1 px-2 py-1 rounded border border-slate-200 font-mono"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Catalog Bulk Import & Viewer */}
          <div className="xl:col-span-7 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-bold text-sm text-slate-900">
                  Catálogo de Códigos Provinciales
                </h2>
                <p className="text-xs text-slate-500">
                  Se usan como sugerencias automáticas en la vista previa y en el mapeo.
                </p>
              </div>
              <a
                href={getCatalogHelperUrl(selectedCatalogTipo)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir consulta oficial</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(CATALOGO_LABELS) as PfCatalogoTipo[]).map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  onClick={() => setSelectedCatalogTipo(tipo)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                    selectedCatalogTipo === tipo
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {CATALOGO_LABELS[tipo]} ({catalogosByTipo[tipo].length})
                </button>
              ))}
            </div>

            <div className="space-y-2 text-xs">
              <label className="block font-semibold text-slate-600">
                Pegar listado masivo para &quot;{CATALOGO_LABELS[selectedCatalogTipo]}&quot;
              </label>
              <textarea
                rows={4}
                value={bulkCatalogText}
                onChange={(e) => setBulkCatalogText(e.target.value)}
                placeholder={'Una línea por elemento. Formatos aceptados:\nnroInterno;codigo;descripcion\ncodigo;descripcion\ncodigo - descripcion'}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono text-[11px]"
              />
              <button
                type="button"
                disabled={!bulkCatalogText.trim() || savingKey === 'catalogo-import'}
                onClick={handleImportCatalogBulk}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Importar códigos</span>
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 text-[11px] font-semibold text-slate-600">
                  <tr>
                    <th className="py-2 px-3">Nro Interno</th>
                    <th className="py-2 px-3">Código</th>
                    <th className="py-2 px-3">Descripción</th>
                    <th className="py-2 px-3 text-right">Quitar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {catalogosByTipo[selectedCatalogTipo].length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        Sin elementos cargados para este catálogo.
                      </td>
                    </tr>
                  ) : (
                    catalogosByTipo[selectedCatalogTipo].map((item) => (
                      <tr key={`${item.tipo}-${item.codigo}`}>
                        <td className="py-1.5 px-3 font-mono text-slate-600">
                          {item.nroInterno || '—'}
                        </td>
                        <td className="py-1.5 px-3 font-mono font-semibold text-slate-900">
                          {item.codigo}
                        </td>
                        <td className="py-1.5 px-3 text-slate-700">{item.descripcion}</td>
                        <td className="py-1.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => dataService.deletePfCatalogoItem(item)}
                            className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL VISTA PREVIA DE PARÁMETROS Y ENVÍO (EDITOR24.HTML)          */}
      {/* ================================================================= */}
      {previewRow && draftParams && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setPreviewRow(null)}
        >
          <div
            className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-base text-slate-900 truncate">
                  Vista Previa · {previewRow.agente.fullName} ({previewRow.cargoCompact || previewRow.cargo.secuencia})
                </h3>
                <div className="text-xs text-slate-500 font-mono truncate">
                  {previewRow.origen} #{previewRow.licenciaRef} · {previewRow.licenciaLabel}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewRow(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Body ordered exactly like editor24.html screenshot */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {liveMissingFields.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                  <strong>Faltan completar para envío directo:</strong>{' '}
                  {liveMissingFields.join(', ')}.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                {/* Tipo de Novedad */}
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Tipo de Novedad (tipotramnro)</label>
                  </div>
                  <select
                    value={draftParams.tipotramnro}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, tipotramnro: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                  >
                    <option value="">Seleccionar...</option>
                    {PF_TIPO_NOVEDAD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Tipo Doc */}
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">Tipo Doc (tidnro)</label>
                  <select
                    value={draftParams.tidnro}
                    onChange={(e) => setDraftParams({ ...draftParams, tidnro: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                  >
                    {PF_TIPO_DOC_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Nro Doc */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">N° Documento</label>
                  <input
                    type="text"
                    value={draftParams.cartramdoc}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramdoc: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Legajo */}
                <div className="sm:col-span-3">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Legajo</label>
                    <a
                      href={helpers.empleadoPorLegajo(draftParams.cartramleg)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-[10px]"
                    >
                      Verificar
                    </a>
                  </div>
                  <input
                    type="text"
                    value={draftParams.cartramleg}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramleg: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Categoría */}
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Categoría (cod)</label>
                    <a
                      href={helpers.categoriasLista()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-[10px]"
                    >
                      Ayuda aycateg
                    </a>
                  </div>
                  <input
                    type="text"
                    list="pf-datalist-categoria"
                    value={draftParams.cartramcategoria}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = catalogosByTipo.categoria.find(
                        (c) => c.codigo.toUpperCase() === val.toUpperCase()
                      );
                      setDraftParams({
                        ...draftParams,
                        cartramcategoria: val,
                        catnro: match?.nroInterno || draftParams.catnro,
                      });
                    }}
                    placeholder="Ej. DAY2"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Cat. Nro</label>
                  <input
                    type="text"
                    value={draftParams.catnro}
                    onChange={(e) => setDraftParams({ ...draftParams, catnro: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Secuencia */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Secuencia</label>
                  <input
                    type="text"
                    value={draftParams.cartramsec}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramsec: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Turno */}
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Turno (cod)</label>
                    <a
                      href={helpers.turnosLista()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-[10px]"
                    >
                      Ayuda
                    </a>
                  </div>
                  <input
                    type="text"
                    list="pf-datalist-turno"
                    value={draftParams.cartramturno}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = catalogosByTipo.turno.find(
                        (c) => c.codigo.toUpperCase() === val.toUpperCase()
                      );
                      setDraftParams({
                        ...draftParams,
                        cartramturno: val,
                        turnonro: match?.nroInterno || draftParams.turnonro,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Turno Nro</label>
                  <input
                    type="text"
                    value={draftParams.turnonro}
                    onChange={(e) => setDraftParams({ ...draftParams, turnonro: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Grado */}
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Grado</label>
                    <a
                      href={helpers.gradosLista()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-[10px]"
                    >
                      Ayuda
                    </a>
                  </div>
                  <input
                    type="text"
                    list="pf-datalist-grado"
                    value={draftParams.cartramgrado}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramgrado: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Sección */}
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">
                      Sección {isCategoryDA6(draftParams.cartramcategoria) ? '(opcional DA.6)' : ''}
                    </label>
                    <a
                      href={helpers.seccionesLista()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-[10px]"
                    >
                      Ayuda
                    </a>
                  </div>
                  <input
                    type="text"
                    list="pf-datalist-seccion"
                    value={draftParams.cartramseccion}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = catalogosByTipo.seccion.find(
                        (c) => c.codigo.toUpperCase() === val.toUpperCase()
                      );
                      setDraftParams({
                        ...draftParams,
                        cartramseccion: val,
                        seccarnro: match?.nroInterno || draftParams.seccarnro,
                      });
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Secc. Nro</label>
                  <input
                    type="text"
                    value={draftParams.seccarnro}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, seccarnro: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Materia */}
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Materia (cod)</label>
                    <a
                      href={helpers.materiasLista(draftParams.catnro, draftParams.seccarnro)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-[10px]"
                    >
                      Ayuda aymat
                    </a>
                  </div>
                  <input
                    type="text"
                    list="pf-datalist-materia"
                    value={draftParams.cartrammateria}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = catalogosByTipo.materia.find(
                        (c) => c.codigo.toUpperCase() === val.toUpperCase()
                      );
                      setDraftParams({
                        ...draftParams,
                        cartrammateria: val,
                        matcarnro: match?.nroInterno || draftParams.matcarnro,
                      });
                    }}
                    placeholder="Ej. 000004002"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Mat. Nro</label>
                  <input
                    type="text"
                    value={draftParams.matcarnro}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, matcarnro: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Fechas */}
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Desde (DD/MM/YYYY)
                  </label>
                  <input
                    type="text"
                    value={draftParams.cartramfecdesde}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramfecdesde: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Hasta (DD/MM/YYYY)
                  </label>
                  <input
                    type="text"
                    value={draftParams.cartramfechasta}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramfechasta: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Motivo */}
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Motivo (tramitecod)</label>
                    <a
                      href={helpers.motivosLista(draftParams.tipotramnro)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-[10px]"
                    >
                      Ayuda aymoti00
                    </a>
                  </div>
                  <input
                    type="text"
                    list="pf-datalist-motivo-filtered"
                    value={draftParams.tramitecod}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, tramitecod: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                  {(() => {
                    const matched = findPfMotivoByCode(draftParams.tramitecod);
                    if (!matched) return null;
                    const mismatch =
                      draftParams.tipotramnro && matched.tipotramnro !== draftParams.tipotramnro;
                    return (
                      <div
                        className={`text-[10px] mt-1 leading-tight ${
                          mismatch ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                        title={matched.descripcion}
                      >
                        <span className="font-semibold">{matched.tipo}:</span>{' '}
                        {matched.descripcion}
                        {mismatch && (
                          <span className="font-semibold">
                            {' '}
                            (Pertenece a {matched.tipo}={matched.tipotramnro})
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </div>

                {/* Sit Rev */}
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Sit. Rev. (sitrevnro)
                  </label>
                  <select
                    value={draftParams.sitrevnro}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, sitrevnro: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono"
                  >
                    <option value="">Seleccionar...</option>
                    {PF_SIT_REV_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Año y días */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Año Lic.</label>
                  <input
                    type="text"
                    value={draftParams.cartramaniolic}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramaniolic: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700">Días Háb.</label>
                    <a
                      href={helpers.feriadosDias(
                        draftParams.catnro,
                        draftParams.cartramfecdesde,
                        draftParams.cartramfechasta
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline text-[10px]"
                    >
                      feriado05
                    </a>
                  </div>
                  <input
                    type="text"
                    value={draftParams.cartramdiashab}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramdiashab: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Obligaciones</label>
                  <input
                    type="text"
                    value={draftParams.cartramoblig}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramoblig: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">Días Laborales</label>
                  <input
                    type="text"
                    value={draftParams.cartramdiaslab}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramdiaslab: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">Días Continuos</label>
                  <input
                    type="text"
                    value={draftParams.cartramdiascont}
                    onChange={(e) =>
                      setDraftParams({ ...draftParams, cartramdiascont: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                  />
                </div>

                {/* Constantes */}
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-500 mb-1">qs-nuevo</label>
                  <input
                    type="text"
                    value={draftParams.nuevo}
                    onChange={(e) => setDraftParams({ ...draftParams, nuevo: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-500 mb-1">qs-escnro</label>
                  <input
                    type="text"
                    value={draftParams.escnro}
                    onChange={(e) => setDraftParams({ ...draftParams, escnro: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-500 mb-1">qs-tenro</label>
                  <input
                    type="text"
                    value={draftParams.tenro}
                    onChange={(e) => setDraftParams({ ...draftParams, tenro: e.target.value })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-mono"
                  />
                </div>
              </div>

              {/* Observation + Remember */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-slate-100">
                <div className="sm:col-span-7">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Observación interna del envío (opcional)
                  </label>
                  <input
                    type="text"
                    value={draftObs}
                    onChange={(e) => setDraftObs(e.target.value)}
                    placeholder="Ej. N° de trámite devuelto por Planta Funcional..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200"
                  />
                </div>
                <div className="sm:col-span-5 flex items-end pb-1.5">
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700 font-medium">
                    <input
                      type="checkbox"
                      checked={rememberMappings}
                      onChange={(e) => setRememberMappings(e.target.checked)}
                      className="rounded text-blue-600"
                    />
                    <span>Recordar códigos para futuros envíos</span>
                  </label>
                </div>
              </div>

              {/* URL Preview */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">URL generada (editor24.html)</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard('url', livePreviewUrl, 'URL de editor24.html')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] cursor-pointer"
                  >
                    {copiedKey === 'url' ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedKey === 'url' ? 'Copiada' : 'Copiar URL'}</span>
                  </button>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[10px] break-all select-all">
                  {livePreviewUrl}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={savingKey === previewRow.rowKey}
                onClick={() => handleSavePreviewMappingsAndMark(false)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Solo guardar códigos</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={livePreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir en Planta Funcional</span>
                </a>
                <button
                  type="button"
                  disabled={savingKey === previewRow.rowKey}
                  onClick={() => handleSavePreviewMappingsAndMark(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Marcar como Enviada</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL EDITAR MAPEO DE CARGO                                       */}
      {/* ================================================================= */}
      {editingCargoMap && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setEditingCargoMap(null)}
        >
          <div
            className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Mapeo PF · {formatCargoCompactCode(editingCargoMap.cargo)} ·{' '}
                  {editingCargoMap.cargo.descripcion}
                </h3>
                <span className="text-xs text-slate-500 font-mono">
                  Secuencia {editingCargoMap.cargo.secuencia}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingCargoMap(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <label className="font-semibold text-slate-700">Categoría (cod)</label>
                  <a
                    href={helpers.categoriasLista()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-[10px]"
                  >
                    aycateg
                  </a>
                </div>
                <input
                  type="text"
                  list="pf-datalist-categoria"
                  value={editingCargoMap.form.categoriaCod}
                  onChange={(e) => {
                    const val = e.target.value;
                    const match = catalogosByTipo.categoria.find(
                      (c) => c.codigo.toUpperCase() === val.toUpperCase()
                    );
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: {
                        ...editingCargoMap.form,
                        categoriaCod: val,
                        categoriaNro: match?.nroInterno || editingCargoMap.form.categoriaNro,
                      },
                    });
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Categoría (nro)</label>
                <input
                  type="text"
                  value={editingCargoMap.form.categoriaNro}
                  onChange={(e) =>
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: { ...editingCargoMap.form, categoriaNro: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="font-semibold text-slate-700">Turno (cod)</label>
                  <a
                    href={helpers.turnosLista()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-[10px]"
                  >
                    ayturno
                  </a>
                </div>
                <input
                  type="text"
                  list="pf-datalist-turno"
                  value={editingCargoMap.form.turnoCod}
                  onChange={(e) =>
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: { ...editingCargoMap.form, turnoCod: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Turno (nro)</label>
                <input
                  type="text"
                  value={editingCargoMap.form.turnoNro}
                  onChange={(e) =>
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: { ...editingCargoMap.form, turnoNro: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="font-semibold text-slate-700">Grado</label>
                  <a
                    href={helpers.gradosLista()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-[10px]"
                  >
                    aygrado
                  </a>
                </div>
                <input
                  type="text"
                  list="pf-datalist-grado"
                  value={editingCargoMap.form.gradoCod}
                  onChange={(e) =>
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: { ...editingCargoMap.form, gradoCod: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Obligaciones por defecto
                </label>
                <input
                  type="text"
                  value={editingCargoMap.form.obligacionesDefault || ''}
                  onChange={(e) =>
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: { ...editingCargoMap.form, obligacionesDefault: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="font-semibold text-slate-700">
                    Sección (cod){' '}
                    {isCategoryDA6(editingCargoMap.form.categoriaCod) ? '(DA.6 opcional)' : ''}
                  </label>
                  <a
                    href={helpers.seccionesLista()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-[10px]"
                  >
                    aysecc
                  </a>
                </div>
                <input
                  type="text"
                  list="pf-datalist-seccion"
                  value={editingCargoMap.form.seccionCod}
                  onChange={(e) =>
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: { ...editingCargoMap.form, seccionCod: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Sección (nro)</label>
                <input
                  type="text"
                  value={editingCargoMap.form.seccionNro}
                  onChange={(e) =>
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: { ...editingCargoMap.form, seccionNro: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <label className="font-semibold text-slate-700">Materia (cod)</label>
                  <a
                    href={helpers.materiasLista(
                      editingCargoMap.form.categoriaNro,
                      editingCargoMap.form.seccionNro
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-blue-600 hover:underline text-[10px]"
                  >
                    aymat
                  </a>
                </div>
                <input
                  type="text"
                  list="pf-datalist-materia"
                  value={editingCargoMap.form.materiaCod}
                  onChange={(e) => {
                    const val = e.target.value;
                    const match = catalogosByTipo.materia.find(
                      (c) => c.codigo.toUpperCase() === val.toUpperCase()
                    );
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: {
                        ...editingCargoMap.form,
                        materiaCod: val,
                        materiaNro: match?.nroInterno || editingCargoMap.form.materiaNro,
                      },
                    });
                  }}
                  placeholder="Ej. 000004002"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Materia (nro)</label>
                <input
                  type="text"
                  value={editingCargoMap.form.materiaNro}
                  onChange={(e) =>
                    setEditingCargoMap({
                      ...editingCargoMap,
                      form: { ...editingCargoMap.form, materiaNro: e.target.value },
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 font-mono"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCargoMap(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveCargoMap}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Guardar Mapeo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SQL Modal */}
      {showSqlModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowSqlModal(false)}
        >
          <div
            className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-slate-700" />
                <h3 className="font-bold text-sm text-slate-900">
                  Migración SQL Planta Funcional
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSqlModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs text-slate-600">
              <p>
                Ejecuta el archivo{' '}
                <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                  database/migration_planta_funcional.sql
                </code>{' '}
                en el SQL Editor de Supabase para habilitar la persistencia en la nube.
              </p>
              <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
                {SQL_MIGRATION_PREVIEW}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Shared HTML5 datalists powered by pf_catalogos */}
      <datalist id="pf-datalist-tipo-novedad">
        {catalogosByTipo.tipo_novedad.map((c) => (
          <option key={c.codigo} value={c.nroInterno || c.codigo}>
            {c.codigo} · {c.descripcion}
          </option>
        ))}
      </datalist>
      <datalist id="pf-datalist-sit-revista">
        {catalogosByTipo.sit_revista.map((c) => (
          <option key={c.codigo} value={c.nroInterno || c.codigo}>
            {c.codigo} · {c.descripcion}
          </option>
        ))}
      </datalist>
      <datalist id="pf-datalist-motivo">
        {catalogosByTipo.motivo.map((c) => (
          <option key={`${c.nroInterno}-${c.codigo}`} value={c.codigo}>
            {c.meta?.tipo_novedad ? `${String(c.meta.tipo_novedad)} · ` : ''}
            {c.descripcion}
          </option>
        ))}
      </datalist>
      <datalist id="pf-datalist-motivo-filtered">
        {catalogosByTipo.motivo
          .filter((c) => {
            if (!draftParams?.tipotramnro) return true;
            const itemTipo = String(c.nroInterno || c.meta?.tipotramnro || '');
            return !itemTipo || itemTipo === draftParams.tipotramnro;
          })
          .map((c) => (
            <option key={`${c.nroInterno}-${c.codigo}`} value={c.codigo}>
              {c.descripcion}
            </option>
          ))}
      </datalist>
      <datalist id="pf-datalist-categoria">
        {catalogosByTipo.categoria.map((c) => (
          <option key={c.codigo} value={c.codigo}>
            {c.nroInterno ? `${c.nroInterno} · ` : ''}
            {c.descripcion}
          </option>
        ))}
      </datalist>
      <datalist id="pf-datalist-turno">
        {catalogosByTipo.turno.map((c) => (
          <option key={c.codigo} value={c.codigo}>
            {c.nroInterno ? `${c.nroInterno} · ` : ''}
            {c.descripcion}
          </option>
        ))}
      </datalist>
      <datalist id="pf-datalist-grado">
        {catalogosByTipo.grado.map((c) => (
          <option key={c.codigo} value={c.codigo}>
            {c.descripcion}
          </option>
        ))}
      </datalist>
      <datalist id="pf-datalist-seccion">
        {catalogosByTipo.seccion.map((c) => (
          <option key={c.codigo} value={c.codigo}>
            {c.nroInterno ? `${c.nroInterno} · ` : ''}
            {c.descripcion}
          </option>
        ))}
      </datalist>
      <datalist id="pf-datalist-materia">
        {catalogosByTipo.materia.map((c) => (
          <option key={c.codigo} value={c.codigo}>
            {c.nroInterno ? `${c.nroInterno} · ` : ''}
            {c.descripcion}
          </option>
        ))}
      </datalist>
    </div>
  );
};
