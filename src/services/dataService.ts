import { supabase } from './supabaseClient';
import { authService } from './authService';
import { db } from './firebase';
import { collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import {
  Agent,
  AreaDisciplinar,
  Cargo,
  Puesto,
  Horario,
  LicenseType,
  LicenseRequest,
  SisoLicense,
  SisoImportHistory,
  AuditLog,
  WeeklyAbsenceRow,
  LongLicenseItem,
  LicenseStatus,
  HistorialEstadoSolicitud,
  PuestoCargo,
  SituacionRevista,
  AusenciaActor,
  AusenciaModulo,
  AusenciaEditHistoryItem,
  AusenciaSlotTipo,
  PreceptoriaSession,
  RespaldoAusencia,
  AsambleaEstadoPublicacion,
  AsambleaPublicacionRecord,
  PfConfiguracion,
  PfCatalogoItem,
  PfCatalogoTipo,
  PfMapeoCargo,
  PfMapeoMotivo,
  PfEnvioRecord,
  PfEnvioParams,
} from '../types';
import {
  formatCargoCompactCode,
  getDiaSemanaFromYMD,
  normalizeLegacyCargoText,
} from '../utils/horariosUtils';
import {
  DEFAULT_PF_CATALOGOS,
  DEFAULT_PF_CONFIG,
  extractPfGradoFromCurso,
  extractPfSeccionFromCargo,
  extractPfTurnoCodeFromCargo,
  resolveCatalogNro,
} from '../utils/plantaFuncionalUtils';
import {
  CONFIRMED_PF_INTERNAL_IDS,
  matchCargoToPfSeed,
} from '../utils/pfCargosSeedData';
import {
  extractPfMotivoFromSiso,
  PF_MOTIVOS_SEED_ROWS,
} from '../utils/pfMotivosSeedData';
import {
  getAgentLicenseLabel,
  inferLicenseCategoryFromPf,
  parsePfNomencladorCsv,
  ParsedPfNomencladorRow,
} from '../utils/licenseDisplay';

const PF_MOTIVOS_CATALOGO_ITEMS: PfCatalogoItem[] = PF_MOTIVOS_SEED_ROWS.map((r) => ({
  tipo: 'motivo',
  nroInterno: r.tipotramnro,
  codigo: r.codigo,
  descripcion: r.descripcion,
  meta: { tipo_novedad: r.tipo, tipotramnro: r.tipotramnro },
  activo: true,
}));

const ALL_DEFAULT_PF_CATALOGOS: PfCatalogoItem[] = (() => {
  const seen = new Set<string>();
  const list: PfCatalogoItem[] = [];
  for (const item of [...DEFAULT_PF_CATALOGOS, ...PF_MOTIVOS_CATALOGO_ITEMS]) {
    const key = `${item.tipo}|${item.codigo.toUpperCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      list.push(item);
    }
  }
  return list;
})();

const LEGACY_STORAGE_KEYS = [
  'cpem_agents_v7',
  'cpem_cargos_v6',
  'cpem_puestos_v7',
  'cpem_puestos_cargos_v7',
  'cpem_license_types_v6',
  'cpem_license_requests_v6',
  'cpem_siso_licenses_v7',
  'cpem_siso_imports_v7',
  'cpem_audit_logs_v6',
];

const TURNO_CODE_TO_LABEL: Record<string, Cargo['turno']> = {
  M: 'Mañana',
  TM: 'Mañana',
  T: 'Tarde',
  TT: 'Tarde',
  V: 'Vespertino',
  TV: 'Vespertino',
  C: 'Central',
  TC: 'Central',
  E: 'Extendido',
  TE: 'Extendido',
  I: 'Intermedio',
  TI: 'Intermedio',
  N: 'Noche',
  TN: 'Noche',
};

function turnoLabelToCode(turno?: string, explicitCode?: string): string {
  if (explicitCode && explicitCode.trim()) return explicitCode.trim().slice(0, 2).toUpperCase();
  const t = (turno || '').toLowerCase();
  if (t.includes('tard')) return 'T';
  if (t.includes('vesp')) return 'V';
  if (t.includes('cent')) return 'TC';
  if (t.includes('ext')) return 'TE';
  if (t.includes('inter')) return 'TI';
  if (t.includes('noch')) return 'N';
  return 'M';
}

function mapTurnoCode(code?: string): Cargo['turno'] {
  const clean = (code || '').trim().toUpperCase();
  return TURNO_CODE_TO_LABEL[clean] || 'Mañana';
}

function formatCursoDisplay(raw?: string | null): string {
  const val = (raw || '').trim();
  if (!val) return '';
  return val.includes('°') ? val : `${val}°`;
}

function formatSeccionDisplay(raw?: string | null): string {
  const val = (raw || '').trim();
  if (!val) return '';
  return /^div\./i.test(val) ? val : `Div. ${val}`;
}

/**
 * Normaliza fechas provenientes de SISO (DD-MM-YYYY o DD/MM/YYYY) a formato estándar ISO YYYY-MM-DD.
 */
export function normalizeSisoDate(dateStr: string): string {
  if (!dateStr) return '';
  const trimmed = String(dateStr).trim().split(/[T\s]/)[0].trim();
  const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    const year = dmyMatch[3];
    return `${year}-${month}-${day}`;
  }
  const ymdMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdMatch) {
    const year = ymdMatch[1];
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return trimmed;
}

/**
 * Limpia y normaliza el nombre de un encabezado CSV para comparación robusta
 */
export function cleanHeaderKey(h: string): string {
  return h
    .trim()
    .replace(/^["']|["']$/g, '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[._\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const STANDARD_SISO_HEADERS: string[] = [
  'ID',
  'NRO EMPLEADO',
  'DNI',
  'NOMBRE',
  'EMAIL',
  'TIPO',
  'CARGA',
  'DESDE',
  'HASTA',
  'DIAS',
  'JUSTIFICA',
  'COD LICENCIA',
  'FECHA ALTA',
  'AUDITOR',
  'PATOLOGIA',
  'FECHA AUDITORIA',
  'MEDICO_INTERVINIENTE',
  'MATRICULA_MEDICO_INTERVINIENTE',
  'ESTABLECIMIENTOS O SECTOR',
];

export interface PreprocessedSisoResult {
  headers: string[];
  dataRows: string[];
  delimiter: string;
  isHeaderAutoAssigned: boolean;
}

export function preprocessSisoCsv(rawText: string): PreprocessedSisoResult {
  const rawLines = rawText.split(/\r?\n/);
  const cleanLines: string[] = [];

  for (const l of rawLines) {
    let line = l.trim();
    if (!line) continue;
    if (/^[-*•]?\s*encabezados\s*:\s*/i.test(line)) {
      line = line.replace(/^[-*•]?\s*encabezados\s*:\s*/i, '').trim();
    }
    if (/^[-*•]?\s*ejemplos?\s*:\s*$/i.test(line) || /^[-*•]?\s*notas?\s*:\s*$/i.test(line)) {
      continue;
    }
    if (line.startsWith('#') || line.startsWith('//')) continue;

    cleanLines.push(line);
  }

  if (cleanLines.length === 0) {
    return {
      headers: [],
      dataRows: [],
      delimiter: ';',
      isHeaderAutoAssigned: false,
    };
  }

  const firstWithSep = cleanLines.find((l) => l.includes(';') || l.includes(',')) || cleanLines[0];
  const semiCount = (firstWithSep.match(/;/g) || []).length;
  const commaCount = (firstWithSep.match(/,/g) || []).length;
  const delimiter = semiCount >= commaCount ? ';' : ',';

  const firstLineTokens = parseCSVLine(cleanLines[0], delimiter);
  const firstLineUpper = cleanLines[0].toUpperCase();

  const isHeaderRow =
    firstLineUpper.includes('ID') ||
    firstLineUpper.includes('EMPLEADO') ||
    firstLineUpper.includes('LEGAJO') ||
    firstLineUpper.includes('NOMBRE') ||
    firstLineUpper.includes('DESDE');

  let headers: string[] = [];
  let dataRows: string[] = [];
  let isHeaderAutoAssigned = false;

  if (isHeaderRow) {
    headers = firstLineTokens.map(cleanHeaderKey);
    dataRows = cleanLines.slice(1);
  } else {
    headers = STANDARD_SISO_HEADERS.map(cleanHeaderKey);
    dataRows = cleanLines;
    isHeaderAutoAssigned = true;
  }

  return { headers, dataRows, delimiter, isHeaderAutoAssigned };
}

export function getField(row: Record<string, string>, ...keys: string[]): string {
  for (const k of keys) {
    const cleanK = cleanHeaderKey(k);
    if (row[cleanK] !== undefined && row[cleanK] !== '') {
      return row[cleanK].trim();
    }
  }
  return '';
}

export function parseCSVLine(line: string, delimiter?: string): string[] {
  if (!delimiter) {
    const semiCount = (line.match(/;/g) || []).length;
    const commaCount = (line.match(/,/g) || []).length;
    delimiter = semiCount >= commaCount ? ';' : ',';
  }

  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current.trim().replace(/^["']|["']$/g, ''));
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim().replace(/^["']|["']$/g, ''));
  return result;
}

export function calculateDaysBetween(from: string, to: string): number {
  if (!from || !to) return 0;
  const normFrom = normalizeSisoDate(from);
  const normTo = normalizeSisoDate(to);
  const d1 = new Date(normFrom + 'T00:00:00');
  const d2 = new Date(normTo + 'T00:00:00');
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
  const diffTime = d2.getTime() - d1.getTime();
  if (diffTime < 0) return 0;
  return Math.round(diffTime / (1000 * 60 * 60 * 24)) + 1;
}

export function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function formatYMD(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDM(d: Date): string {
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${day}-${month}`;
}

export function formatDMY(dateInput?: string | Date | null): string {
  if (!dateInput) return '';

  if (dateInput instanceof Date) {
    if (isNaN(dateInput.getTime())) return '';
    const day = String(dateInput.getDate()).padStart(2, '0');
    const month = String(dateInput.getMonth() + 1).padStart(2, '0');
    const year = String(dateInput.getFullYear()).slice(-2);
    return `${day}-${month}-${year}`;
  }

  const str = String(dateInput).trim();
  if (!str) return '';

  const cleanStr = str.split('T')[0].trim();

  const ymdMatch = cleanStr.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdMatch) {
    const year = ymdMatch[1].slice(-2);
    const month = ymdMatch[2].padStart(2, '0');
    const day = ymdMatch[3].padStart(2, '0');
    return `${day}-${month}-${year}`;
  }

  const dmy4Match = cleanStr.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmy4Match) {
    const day = dmy4Match[1].padStart(2, '0');
    const month = dmy4Match[2].padStart(2, '0');
    const year = dmy4Match[3].slice(-2);
    return `${day}-${month}-${year}`;
  }

  const dmy2Match = cleanStr.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2})$/);
  if (dmy2Match) {
    const day = dmy2Match[1].padStart(2, '0');
    const month = dmy2Match[2].padStart(2, '0');
    const year = dmy2Match[3];
    return `${day}-${month}-${year}`;
  }

  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    const day = String(parsed.getDate()).padStart(2, '0');
    const month = String(parsed.getMonth() + 1).padStart(2, '0');
    const year = String(parsed.getFullYear()).slice(-2);
    return `${day}-${month}-${year}`;
  }

  return str;
}

export function formatDateTimeDMY(dateInput?: string | Date | null): string {
  if (!dateInput) return '';
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return formatDMY(dateInput);
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = String(d.getFullYear()).slice(-2);
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${day}-${month}-${year} ${hours}:${mins} hs`;
}

export function generateLicenseRequestCode(date = new Date()): string {
  const year = date.getFullYear();
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = new Uint8Array(6);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
    for (let i = 0; i < 6; i++) {
      suffix += alphabet[bytes[i] % alphabet.length];
    }
  } else {
    suffix = Math.random().toString(36).slice(2, 8).toUpperCase().padEnd(6, 'X');
  }
  return `SOL-${year}-${suffix}`;
}

class DataService {
  private agents: Agent[] = [];
  private areas: AreaDisciplinar[] = [];
  private areasHaveNativeSiglasCol = false;
  private areaSiglasFallback = new Map<number, string>();
  private areasSiglasFirestoreUnsub: (() => void) | null = null;
  private cargos: Cargo[] = [];
  private puestos: Puesto[] = [];
  private puestosCargos: PuestoCargo[] = [];
  private licenseTypes: LicenseType[] = [];
  private requests: LicenseRequest[] = [];
  private sisoLicenses: SisoLicense[] = [];
  private sisoImports: SisoImportHistory[] = [];
  private auditLogs: AuditLog[] = [];
  private ausenciasModulos: AusenciaModulo[] = [];
  private ausenciasStorageMode: 'supabase' | 'firestore' = 'supabase';
  private ausenciasFirestoreUnsub: (() => void) | null = null;
  private asambleaPublicaciones: Map<string, AsambleaPublicacionRecord> = new Map();
  private asambleaStorageMode: 'supabase' | 'local' = 'supabase';
  private pfConfig: PfConfiguracion = { ...DEFAULT_PF_CONFIG };
  private pfCatalogos: PfCatalogoItem[] = [...ALL_DEFAULT_PF_CATALOGOS];
  private pfMapeosCargos: Map<number, PfMapeoCargo> = new Map();
  private pfMapeosMotivos: Map<string, PfMapeoMotivo> = new Map();
  private pfEnvios: Map<string, PfEnvioRecord> = new Map();
  private pfStorageMode: 'supabase' | 'local' = 'supabase';
  private pfLicenseColumnsAvailable = true;
  private pfLicenseMetaOverlay: Record<
    string,
    {
      pfTramiteCod?: string;
      pfTipotramnro?: string;
      pfLeyenda?: string;
      nombreAgente?: string;
      habilitadoAgente?: boolean;
      esOficialPf?: boolean;
      sisoCodEquivalentes?: string[];
    }
  > = {};
  private initialized = false;
  private isLoaded = false;
  private loadPromise: Promise<void> | null = null;
  private realtimeSetup = false;
  private refreshDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners: Array<() => void> = [];

  constructor() {
    this.purgeLegacyCache();
  }

  private purgeLegacyCache() {
    if (typeof localStorage === 'undefined') return;
    try {
      for (const key of LEGACY_STORAGE_KEYS) {
        localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage access restrictions
    }
  }

  public subscribe(fn: () => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  public notifyListeners() {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch (e) {
        console.error('Error in dataService listener:', e);
      }
    }
  }

  public getIsLoaded(): boolean {
    return this.isLoaded;
  }

  private async fetchAllRows<T = any>(
    table: string,
    orderCol: string,
    ascending = true,
    secondaryOrderCol?: string
  ): Promise<{ data: T[] | null; error: any }> {
    const pageSize = 1000;
    let from = 0;
    const allRows: T[] = [];

    while (true) {
      let query = supabase.from(table).select('*').order(orderCol, { ascending });
      if (secondaryOrderCol) {
        query = query.order(secondaryOrderCol, { ascending: true });
      }
      const { data, error } = await query.range(from, from + pageSize - 1);
      if (error) {
        return { data: null, error };
      }
      if (!data || data.length === 0) {
        break;
      }
      allRows.push(...(data as T[]));
      if (data.length < pageSize) {
        break;
      }
      from += pageSize;
    }

    return { data: allRows, error: null };
  }

  private isPrimaryKeyViolation(error: any, table: string): boolean {
    if (!error) return false;
    const msg = `${error.message || ''} ${error.details || ''}`.toLowerCase();
    return error.code === '23505' && (msg.includes(`${table}_pkey`) || msg.includes('_pkey'));
  }

  private async insertWithIdentityFallback<T = any>(
    table: string,
    pkColumn: string,
    payload: Record<string, any>
  ): Promise<{ data: T | null; error: any }> {
    const firstAttempt = await supabase.from(table).insert(payload).select().single();
    if (!firstAttempt.error) {
      return { data: firstAttempt.data as T, error: null };
    }

    if (!this.isPrimaryKeyViolation(firstAttempt.error, table)) {
      return { data: null, error: firstAttempt.error };
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      const { data: maxRows, error: maxErr } = await supabase
        .from(table)
        .select(pkColumn)
        .order(pkColumn, { ascending: false })
        .limit(1);

      if (maxErr) {
        return { data: null, error: maxErr };
      }

      const currentMax = maxRows && maxRows.length > 0 ? Number((maxRows[0] as any)[pkColumn]) || 0 : 0;
      const nextId = currentMax + 1 + attempt;

      const retry = await supabase
        .from(table)
        .insert({ ...payload, [pkColumn]: nextId })
        .select()
        .single();

      if (!retry.error) {
        return { data: retry.data as T, error: null };
      }

      if (!this.isPrimaryKeyViolation(retry.error, table)) {
        return { data: null, error: retry.error };
      }
    }

    return { data: null, error: firstAttempt.error };
  }

  private async insertManyWithIdentityFallback<T = any>(
    table: string,
    pkColumn: string,
    rows: Record<string, any>[]
  ): Promise<{ data: T[] | null; error: any }> {
    if (rows.length === 0) return { data: [], error: null };

    const firstAttempt = await supabase.from(table).insert(rows).select();
    if (!firstAttempt.error) {
      return { data: (firstAttempt.data || []) as T[], error: null };
    }

    if (!this.isPrimaryKeyViolation(firstAttempt.error, table)) {
      return { data: null, error: firstAttempt.error };
    }

    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: maxRows, error: maxErr } = await supabase
        .from(table)
        .select(pkColumn)
        .order(pkColumn, { ascending: false })
        .limit(1);

      if (maxErr) {
        return { data: null, error: maxErr };
      }

      const currentMax = maxRows && maxRows.length > 0 ? Number((maxRows[0] as any)[pkColumn]) || 0 : 0;
      const startId = currentMax + 1 + attempt * rows.length;
      const rowsWithIds = rows.map((r, idx) => ({ ...r, [pkColumn]: startId + idx }));

      const retry = await supabase.from(table).insert(rowsWithIds).select();
      if (!retry.error) {
        return { data: (retry.data || []) as T[], error: null };
      }

      if (!this.isPrimaryKeyViolation(retry.error, table)) {
        return { data: null, error: retry.error };
      }
    }

    return { data: null, error: firstAttempt.error };
  }

  public async initialize(force = false): Promise<void> {
    if (this.initialized && !force) return;
    if (this.loadPromise && !force) return this.loadPromise;

    this.loadPromise = (async () => {
      this.initialized = true;
      await this.refreshFromSupabase();
      this.setupRealtimeSubscriptions();
      // Cargar SISO en segundo plano sin bloquear el arranque inicial
      this.refreshSisoFromSupabase().catch((err) => {
        console.warn('Error cargando SISO en segundo plano:', err);
      });
    })();

    return this.loadPromise;
  }

  private mapDbAgent(a: any): Agent {
    return {
      id: `ag-${a.agente_id}`,
      agente_id: a.agente_id,
      apellidos: a.apellido || '',
      apellido: a.apellido || '',
      nombres: a.nombre || '',
      nombre: a.nombre || '',
      fullName: `${a.apellido || ''}, ${a.nombre || ''}`.trim(),
      employeeNumber: String(a.legajo || ''),
      legajo: a.legajo,
      dni: String(a.dni || ''),
      telefono: a.telefono || '',
      email: a.email || '',
      fechaNacimiento: a.fecha_nac || '',
      fecha_nac: a.fecha_nac || '',
      lugarNacimiento: a.lugar_nacimiento || '',
      lugar_nacimiento: a.lugar_nacimiento || '',
      domicilio: a.domicilio || '',
      titulo: a.titulo || '',
      activo: a.activo !== false,
      hasAssignedPost: false,
      createdAt: a.created_at || new Date().toISOString(),
    };
  }

  private mapDbCargo(
    c: any,
    horariosByCargoId: Map<number, any[]>,
    areaById?: Map<number, AreaDisciplinar>
  ): Cargo {
    const cargoHorariosList = horariosByCargoId.get(Number(c.cargo_id)) || [];
    const regularHorarios = cargoHorariosList
      .filter((h) => !h.articulacion)
      .map((h) => ({
        id: `horario-${h.horario_id}`,
        horario_id: h.horario_id,
        cargo_id: h.cargo_id,
        dia: h.dia,
        horaIngreso: (h.hora_desde || '').slice(0, 5),
        horaSalida: (h.hora_hasta || '').slice(0, 5),
        articulacion: false,
      }));

    const artHorarios = cargoHorariosList.filter((h) => h.articulacion);
    const primerHorarioArt =
      artHorarios.length > 0
        ? {
            id: `horario-${artHorarios[0].horario_id}`,
            horario_id: artHorarios[0].horario_id,
            cargo_id: artHorarios[0].cargo_id,
            dia: artHorarios[0].dia,
            horaIngreso: (artHorarios[0].hora_desde || '').slice(0, 5),
            horaSalida: (artHorarios[0].hora_hasta || '').slice(0, 5),
            articulacion: true,
          }
        : undefined;

    const horariosArticulacionList = artHorarios.map((h) => ({
      id: `horario-${h.horario_id}`,
      horario_id: h.horario_id,
      cargo_id: h.cargo_id,
      dia: h.dia,
      horaIngreso: (h.hora_desde || '').slice(0, 5),
      horaSalida: (h.hora_hasta || '').slice(0, 5),
      articulacion: true,
    }));

    const numAreaId = c.area_id !== undefined && c.area_id !== null ? Number(c.area_id) : null;
    const areaObj = numAreaId && areaById ? areaById.get(numAreaId) : undefined;

    return {
      id: `cargo-${c.cargo_id}`,
      cargo_id: c.cargo_id,
      secuencia: String(c.secuencia ?? ''),
      turno: mapTurnoCode(c.turno),
      turno_codigo: c.turno,
      curso: formatCursoDisplay(c.curso),
      curso_raw: c.curso || '',
      seccion: formatSeccionDisplay(c.seccion),
      seccion_raw: c.seccion || '',
      descripcion: c.descripccion || '',
      categoria:
        c.categoria !== undefined && c.categoria !== null && String(c.categoria).trim() !== ''
          ? String(c.categoria).trim().toUpperCase()
          : matchCargoToPfSeed({
              secuencia: c.secuencia,
              turno_codigo: c.turno,
              curso_raw: c.curso,
              seccion_raw: c.seccion,
              descripcion: c.descripccion,
            })?.categoria || undefined,
      materia_cod:
        c.materia_cod !== undefined && c.materia_cod !== null && String(c.materia_cod).trim() !== ''
          ? String(c.materia_cod).trim()
          : matchCargoToPfSeed({
              secuencia: c.secuencia,
              turno_codigo: c.turno,
              curso_raw: c.curso,
              seccion_raw: c.seccion,
              descripcion: c.descripccion,
            })?.materiaCod || undefined,
      obligaciones: String(c.obligaciones || 1),
      area: areaObj?.descripcion || '',
      area_id: numAreaId,
      areaSigla: areaObj?.siglas || undefined,
      horarios: regularHorarios,
      tieneArticulacion: Boolean(c.tiene_art) || artHorarios.length > 0,
      tiene_art: Boolean(c.tiene_art) || artHorarios.length > 0,
      horarioArticulacion: primerHorarioArt,
      horariosArticulacion: horariosArticulacionList,
      activo: c.activo !== false,
      ordenVisual: c.orden_visual ?? c.cargo_id ?? 1,
      orden_visual: c.orden_visual ?? c.cargo_id ?? 1,
      createdAt: c.created_at || new Date().toISOString(),
    };
  }

  private loadPfLicenseMetaOverlay() {
    try {
      const raw = localStorage.getItem('cpem_pf_license_meta_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this.pfLicenseMetaOverlay = parsed;
        }
      }
    } catch {
      // Ignore storage error
    }
  }

  private savePfLicenseMetaOverlay(
    key: string,
    meta: {
      pfTramiteCod?: string;
      pfTipotramnro?: string;
      pfLeyenda?: string;
      nombreAgente?: string;
      habilitadoAgente?: boolean;
      esOficialPf?: boolean;
      sisoCodEquivalentes?: string[];
    }
  ) {
    const cleanKey = key.trim().toLowerCase();
    if (!cleanKey) return;
    this.pfLicenseMetaOverlay[cleanKey] = {
      ...(this.pfLicenseMetaOverlay[cleanKey] || {}),
      ...meta,
    };
    try {
      localStorage.setItem('cpem_pf_license_meta_v1', JSON.stringify(this.pfLicenseMetaOverlay));
    } catch {
      // Ignore quota error
    }
  }

  private mapDbLicenseType(t: any): LicenseType {
    const tipoDiasNorm: 'habiles' | 'continuos' =
      String(t.tipo_dias || '').toLowerCase().includes('contin') ? 'continuos' : 'habiles';
    const hasDbPfCols =
      t.habilitado_agente !== undefined ||
      t.es_oficial_pf !== undefined ||
      t.pf_tramite_cod !== undefined ||
      t.nombre_agente !== undefined;
    if (hasDbPfCols) {
      this.pfLicenseColumnsAvailable = true;
    }

    const codeClean = String(t.codigo || '').trim();
    const idKey = `type-${t.tipo_licencia_id}`;
    const overlay =
      this.pfLicenseMetaOverlay[idKey.toLowerCase()] ||
      this.pfLicenseMetaOverlay[codeClean.toLowerCase()] ||
      {};

    const pfTramiteCod = String(
      t.pf_tramite_cod ?? overlay.pfTramiteCod ?? ''
    ).trim();
    const pfTipotramnro = String(
      t.pf_tipotramnro ?? overlay.pfTipotramnro ?? (pfTramiteCod ? '3' : '')
    ).trim();
    const pfLeyenda = String(
      t.pf_leyenda ?? overlay.pfLeyenda ?? ''
    ).trim();
    const nombreAgente = String(
      t.nombre_agente ?? overlay.nombreAgente ?? ''
    ).trim();
    const esOficialPf =
      t.es_oficial_pf !== undefined
        ? Boolean(t.es_oficial_pf)
        : overlay.esOficialPf !== undefined
        ? Boolean(overlay.esOficialPf)
        : Boolean(pfTramiteCod);
    const habilitadoAgente =
      t.habilitado_agente !== undefined
        ? Boolean(t.habilitado_agente)
        : overlay.habilitadoAgente !== undefined
        ? Boolean(overlay.habilitadoAgente)
        : t.activo !== false;
    const rawSiso = Array.isArray(t.siso_cod_equivalentes)
      ? t.siso_cod_equivalentes
      : Array.isArray(overlay.sisoCodEquivalentes)
      ? overlay.sisoCodEquivalentes
      : [];
    const sisoCodEquivalentes = rawSiso
      .map((s: any) => String(s || '').trim())
      .filter(Boolean);

    return {
      id: idKey,
      tipo_licencia_id: t.tipo_licencia_id,
      code: codeClean,
      codigo: codeClean,
      name: t.nombre || '',
      nombre: t.nombre || '',
      category: (t.categoria as any) || 'Corta duración',
      categoria: t.categoria || 'Corta duración',
      sinLimite: Boolean(t.sin_limite),
      sin_limite: Boolean(t.sin_limite),
      maxDaysPerYear: t.max_dias_anio,
      max_dias_anio: t.max_dias_anio,
      diasTotales: t.max_dias_anio,
      maxConsecutiveDays: t.max_dias_seguidos,
      max_dias_seguidos: t.max_dias_seguidos,
      diasMensuales: t.dias_mensuales ?? t.max_dias_seguidos,
      tipoDias: tipoDiasNorm,
      maxUsagePerYear: t.max_usos_anio ?? null,
      requiresJustification: Boolean(t.requiere_justificacion),
      requiere_justificacion: Boolean(t.requiere_justificacion),
      requiresObligations: t.requiere_obligaciones !== false,
      requiere_obligaciones: t.requiere_obligaciones !== false,
      description: t.descripccion || '',
      descripccion: t.descripccion || '',
      active: t.activo !== false,
      activo: t.activo !== false,
      pfTramiteCod: pfTramiteCod || undefined,
      pf_tramite_cod: pfTramiteCod || undefined,
      pfTipotramnro: pfTipotramnro || undefined,
      pf_tipotramnro: pfTipotramnro || undefined,
      pfLeyenda: pfLeyenda || undefined,
      pf_leyenda: pfLeyenda || undefined,
      nombreAgente: nombreAgente || undefined,
      nombre_agente: nombreAgente || undefined,
      habilitadoAgente,
      habilitado_agente: habilitadoAgente,
      esOficialPf,
      es_oficial_pf: esOficialPf,
      sisoCodEquivalentes,
      siso_cod_equivalentes: sisoCodEquivalentes,
    };
  }

  private mergePfNomencladorLicenseTypes(dbTypes: LicenseType[]): LicenseType[] {
    const officialLi = PF_MOTIVOS_SEED_ROWS.filter((r) => r.tipo === 'LI');
    const officialByCode = new Map(officialLi.map((r) => [r.codigo.toLowerCase(), r]));
    const matchedCodes = new Set<string>();

    const merged = dbTypes.map((lt) => {
      const pfKey = String(lt.pfTramiteCod || '').trim().toLowerCase();
      const codeKey = String(lt.code || '').trim().toLowerCase();
      const official =
        (pfKey && officialByCode.get(pfKey)) ||
        (codeKey && officialByCode.get(codeKey)) ||
        null;
      if (official) {
        matchedCodes.add(official.codigo.toLowerCase());
        return {
          ...lt,
          pfTramiteCod: lt.pfTramiteCod || official.codigo,
          pf_tramite_cod: lt.pfTramiteCod || official.codigo,
          pfTipotramnro: lt.pfTipotramnro || official.tipotramnro,
          pf_tipotramnro: lt.pfTipotramnro || official.tipotramnro,
          pfLeyenda: lt.pfLeyenda || official.descripcion,
          pf_leyenda: lt.pfLeyenda || official.descripcion,
          esOficialPf: true,
          es_oficial_pf: true,
        };
      }
      return lt;
    });

    for (const row of officialLi) {
      const key = row.codigo.toLowerCase();
      if (matchedCodes.has(key)) continue;
      const overlay = this.pfLicenseMetaOverlay[key] || {};
      const nombreAgente = String(overlay.nombreAgente || '').trim();
      const habilitadoAgente = Boolean(overlay.habilitadoAgente);
      const sisoCodEquivalentes = Array.isArray(overlay.sisoCodEquivalentes)
        ? overlay.sisoCodEquivalentes
        : [];
      merged.push({
        id: `pf-li-${row.codigo}`,
        code: row.codigo,
        codigo: row.codigo,
        name: row.descripcion.slice(0, 150),
        nombre: row.descripcion.slice(0, 150),
        category: inferLicenseCategoryFromPf(row.descripcion),
        categoria: inferLicenseCategoryFromPf(row.descripcion),
        sinLimite: true,
        sin_limite: true,
        maxDaysPerYear: null,
        max_dias_anio: null,
        diasTotales: null,
        maxConsecutiveDays: null,
        max_dias_seguidos: null,
        diasMensuales: null,
        tipoDias: 'continuos',
        maxUsagePerYear: null,
        requiresJustification: true,
        requiere_justificacion: true,
        requiresObligations: false,
        requiere_obligaciones: false,
        description: row.descripcion,
        descripccion: row.descripcion,
        active: true,
        activo: true,
        pfTramiteCod: row.codigo,
        pf_tramite_cod: row.codigo,
        pfTipotramnro: row.tipotramnro,
        pf_tipotramnro: row.tipotramnro,
        pfLeyenda: row.descripcion,
        pf_leyenda: row.descripcion,
        nombreAgente: nombreAgente || undefined,
        nombre_agente: nombreAgente || undefined,
        habilitadoAgente,
        habilitado_agente: habilitadoAgente,
        esOficialPf: true,
        es_oficial_pf: true,
        sisoCodEquivalentes,
        siso_cod_equivalentes: sisoCodEquivalentes,
        isSyntheticPfSeed: true,
      });
    }

    return merged;
  }

  private syncCargosAreaLabels() {
    const areaById = new Map<number, AreaDisciplinar>();
    for (const area of this.areas) {
      areaById.set(area.area_id, area);
    }
    this.cargos = this.cargos.map((c) => {
      if (!c.area_id) {
        return { ...c, area: '', areaSigla: undefined };
      }
      const found = areaById.get(Number(c.area_id));
      return {
        ...c,
        area: found?.descripcion || '',
        areaSigla: found?.siglas || undefined,
      };
    });
  }

  private ensureAreasSiglasFirestoreListener() {
    if (this.areasSiglasFirestoreUnsub) return;
    try {
      this.areasSiglasFirestoreUnsub = onSnapshot(
        doc(db, 'system_settings', 'areas_siglas_v1'),
        (snap) => {
          if (!snap.exists() || this.areasHaveNativeSiglasCol) return;
          const rawMap = (snap.data()?.siglasMap || {}) as Record<string, string>;
          this.areaSiglasFallback.clear();
          Object.entries(rawMap).forEach(([k, v]) => {
            const numId = Number(k);
            if (!isNaN(numId)) {
              this.areaSiglasFallback.set(numId, String(v || '').trim());
            }
          });
          this.areas = this.areas.map((a) => ({
            ...a,
            siglas: this.areaSiglasFallback.get(a.area_id) ?? a.siglas,
          }));
          this.syncCargosAreaLabels();
          this.notifyListeners();
        },
        (err) => {
          console.warn('Firestore areas siglas listener notice:', err?.message || err);
        }
      );
    } catch (e) {
      console.warn('Could not attach Firestore areas siglas listener:', e);
    }
  }

  private async loadAreaSiglasFallback(): Promise<void> {
    try {
      const snap = await getDoc(doc(db, 'system_settings', 'areas_siglas_v1'));
      if (snap.exists()) {
        const rawMap = (snap.data()?.siglasMap || {}) as Record<string, string>;
        this.areaSiglasFallback.clear();
        Object.entries(rawMap).forEach(([k, v]) => {
          const numId = Number(k);
          if (!isNaN(numId)) {
            this.areaSiglasFallback.set(numId, String(v || '').trim());
          }
        });
      }
      this.ensureAreasSiglasFirestoreListener();
    } catch (e) {
      console.warn('Could not load areas siglas fallback:', e);
    }
  }

  public async refreshFromSupabase(): Promise<void> {
    try {
      const [
        agentesRes,
        areasRes,
        cargosRes,
        horariosRes,
        puestosRes,
        puestosCargosRes,
        typesRes,
      ] = await Promise.all([
        this.fetchAllRows('agentes', 'agente_id', true),
        this.fetchAllRows('areas', 'area_id', true),
        this.fetchAllRows('cargos', 'orden_visual', true, 'cargo_id'),
        this.fetchAllRows('horarios_cargos', 'horario_id', true),
        this.fetchAllRows('puestos', 'puesto_id', true),
        this.fetchAllRows('puestos_cargos', 'orden', true, 'puestos_cargos_id'),
        this.fetchAllRows('tipos_licencias', 'tipo_licencia_id', true),
      ]);

      // 1. Agentes
      if (agentesRes.error) {
        console.error('Error fetching agentes from Supabase:', agentesRes.error.message);
      } else if (agentesRes.data) {
        this.agents = agentesRes.data.map((a) => this.mapDbAgent(a));
      }

      // 1b. Áreas Disciplinares
      if (areasRes.error) {
        console.error('Error fetching areas from Supabase:', areasRes.error.message);
      } else if (areasRes.data) {
        this.areasHaveNativeSiglasCol = areasRes.data.some((a: any) =>
          Object.prototype.hasOwnProperty.call(a, 'siglas')
        );
        if (!this.areasHaveNativeSiglasCol) {
          await this.loadAreaSiglasFallback();
        }
        this.areas = areasRes.data.map((a: any) => {
          const numId = Number(a.area_id);
          const nativeSigla =
            a.siglas !== undefined && a.siglas !== null ? String(a.siglas).trim() : '';
          const fallbackSigla = this.areaSiglasFallback.get(numId) || '';
          return {
            id: `area-${numId}`,
            area_id: numId,
            descripcion: String(a.descripccion || '').trim(),
            siglas: this.areasHaveNativeSiglasCol ? nativeSigla : nativeSigla || fallbackSigla,
          };
        });
      }

      const areaById = new Map<number, AreaDisciplinar>();
      for (const ar of this.areas) {
        areaById.set(ar.area_id, ar);
      }

      // 2. Horarios + Cargos (solo activos)
      const horariosByCargoId = new Map<number, any[]>();
      if (horariosRes.error) {
        console.error('Error fetching horarios_cargos from Supabase:', horariosRes.error.message);
      } else if (horariosRes.data) {
        for (const h of horariosRes.data) {
          const cid = Number(h.cargo_id);
          if (!horariosByCargoId.has(cid)) {
            horariosByCargoId.set(cid, []);
          }
          horariosByCargoId.get(cid)!.push(h);
        }
      }

      if (cargosRes.error) {
        console.error('Error fetching cargos from Supabase:', cargosRes.error.message);
      } else if (cargosRes.data) {
        this.cargos = cargosRes.data
          .filter((c: any) => c.activo !== false)
          .map((c: any) => this.mapDbCargo(c, horariosByCargoId, areaById));
      }

      // 3. Puestos (solo activos)
      if (puestosRes.error) {
        console.error('Error fetching puestos from Supabase:', puestosRes.error.message);
      } else if (puestosRes.data) {
        this.puestos = puestosRes.data
          .filter((p: any) => p.activo !== false)
          .map((p: any) => ({
            id: `puesto-${p.puesto_id}`,
            puesto_id: p.puesto_id,
            cargoId: `cargo-${p.cargo_id}`,
            cargo_id: p.cargo_id,
            agentesAsignados: [],
            activo: p.activo !== false,
            createdAt: p.created_at || new Date().toISOString(),
          }));
      }

      // 4. Puestos Cargos (asignaciones)
      if (puestosCargosRes.error) {
        console.error('Error fetching puestos_cargos from Supabase:', puestosCargosRes.error.message);
      } else if (puestosCargosRes.data) {
        this.puestosCargos = puestosCargosRes.data.map((pc: any) => ({
          puestos_cargos_id: pc.puestos_cargos_id,
          puesto_id: pc.puesto_id,
          agente_id: pc.agente_id,
          orden: pc.orden || 1,
          sit_revista: pc.sit_revista || 'Interino',
          fecha_alta: pc.fecha_alta,
          activo: pc.activo !== false,
          detalle: pc.detalle,
        }));

        for (const p of this.puestos) {
          const asigs = this.puestosCargos
            .filter((pc) => pc.puesto_id === p.puesto_id && pc.activo !== false)
            .sort((a, b) => (a.orden || 1) - (b.orden || 1));

          p.agentesAsignados = asigs.map((asig) => ({
            agenteId: `ag-${asig.agente_id}`,
            orden: asig.orden,
            fechaAsignacion: asig.fecha_alta || '2026-02-01',
            situacionRevista: (asig.sit_revista as any) || 'Interino',
            observacion: asig.detalle || undefined,
          }));
        }
      }

      // 5. Tipos de Licencias (Nomenclador Unificado PF)
      this.loadPfLicenseMetaOverlay();
      if (typesRes.error) {
        console.error('Error fetching tipos_licencias from Supabase:', typesRes.error.message);
        this.licenseTypes = this.mergePfNomencladorLicenseTypes([]);
      } else if (typesRes.data) {
        const hasDbPfCol = typesRes.data.some(
          (t: any) =>
            t &&
            (t.habilitado_agente !== undefined ||
              t.es_oficial_pf !== undefined ||
              t.pf_tramite_cod !== undefined)
        );
        this.pfLicenseColumnsAvailable = hasDbPfCol || typesRes.data.length === 0;
        this.licenseTypes = this.mergePfNomencladorLicenseTypes(
          typesRes.data.map((t: any) => this.mapDbLicenseType(t))
        );
      }

      // 6. Solicitudes de Licencias
      await this.refreshRequestsFromSupabase(false);

      // 7. Ausencias por módulo (Preceptoría)
      await this.refreshAusenciasFromStore(false);

      // 8. Seguimiento de publicaciones en Asamblea
      await this.refreshAsambleaPublicacionesFromSupabase(false);

      // 9. Planta Funcional (Neuquén ws.neuquen.gov.ar/web/)
      await this.refreshPfFromSupabase(false);

      this.isLoaded = true;
      this.notifyListeners();
    } catch (err) {
      console.error('Error refreshing from Supabase:', err);
    }
  }

  public async refreshSisoFromSupabase(): Promise<void> {
    try {
      const [{ data: dbSiso, error }, importsRes] = await Promise.all([
        this.fetchAllRows('siso_licencias', 'siso_id', false),
        supabase.from('siso_imports').select('*').order('fecha', { ascending: false }).limit(50),
      ]);

      if (!importsRes.error && importsRes.data) {
        this.sisoImports = importsRes.data.map((imp: any) => ({
          id: imp.import_code || `imp-${imp.siso_import_id}`,
          fecha: imp.fecha || imp.created_at || new Date().toISOString(),
          nombreArchivo: imp.nombre_archivo || 'Importación SISO',
          cantidadDetectados: Number(imp.cantidad_detectados || 0),
          registrosNuevos: Number(imp.registros_nuevos || 0),
          registrosActualizados: Number(imp.registros_actualizados || 0),
          usuario: imp.usuario || 'admin@cpem.edu.ar',
          errores: Array.isArray(imp.errores) ? imp.errores : [],
        }));
      }

      if (error) {
        console.warn('Error fetching siso_licencias from Supabase:', error.message);
        return;
      }
      if (dbSiso) {
        const seenSisoKeys = new Set<string>();
        const mapped: SisoLicense[] = [];
        for (const s of dbSiso as any[]) {
          const dedupKey = `${String(s.id ?? '').trim()}|${String(s.nro_empleado ?? '').trim()}|${String(s.fecha_desde ?? '').trim()}|${String(s.fecha_hasta ?? '').trim()}`;
          if (seenSisoKeys.has(dedupKey)) continue;
          seenSisoKeys.add(dedupKey);
          mapped.push({
            id: s.id,
            siso_id: s.siso_id,
            nro_empleado: s.nro_empleado,
            nroEmpleado: s.nro_empleado || '',
            dni: s.dni || '',
            nombre: s.nombre || '',
            email: s.email || '',
            tipo: s.tipo || '',
            carga: s.carga || '',
            fecha_desde: s.fecha_desde,
            fecha_hasta: s.fecha_hasta,
            desde: s.fecha_desde || '',
            hasta: s.fecha_hasta || '',
            dias: s.dias || '',
            justifica: s.justifica || '',
            cod_licencia: s.cod_licencia ? String(s.cod_licencia) : '',
            codLicencia: s.cod_licencia ? String(s.cod_licencia) : '',
            fecha_alta: s.fecha_alta,
            fechaAlta: s.fecha_alta,
            auditor: s.auditor,
            patologia: s.patologia,
            fecha_auditoria: s.fecha_auditoria,
            fechaAuditoria: s.fecha_auditoria,
            medico_interviniente: s.medico_interviniente,
            medicoInterviniente: s.medico_interviniente,
            matricula_medico_interviniente: s.matricula_medico_interviniente,
            matriculaMedicoInterviniente: s.matricula_medico_interviniente,
            establecimientos_o_sector: s.establecimientos_o_sector,
            establecimientosOSector: s.establecimientos_o_sector,
            fechaImportacion: s.updated_at || s.created_at || undefined,
            created_at: s.created_at || undefined,
            importId: 'import-supabase',
          });
        }
        this.sisoLicenses = mapped;
        this.notifyListeners();
      }
    } catch (e) {
      console.warn('Error refreshing SISO from Supabase:', e);
    }
  }

  private scheduleRefreshFromSupabase() {
    if (this.refreshDebounceTimer) {
      clearTimeout(this.refreshDebounceTimer);
    }
    this.refreshDebounceTimer = setTimeout(() => {
      this.refreshFromSupabase();
    }, 250);
  }

  private setupRealtimeSubscriptions() {
    if (this.realtimeSetup) return;
    this.realtimeSetup = true;
    try {
      supabase
        .channel('cpem25_realtime_sync')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitud_licencias' }, () => {
          this.refreshRequestsFromSupabase(true);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'areas' }, () => {
          this.scheduleRefreshFromSupabase();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'cargos' }, () => {
          this.scheduleRefreshFromSupabase();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'horarios_cargos' }, () => {
          this.scheduleRefreshFromSupabase();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'puestos' }, () => {
          this.scheduleRefreshFromSupabase();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'puestos_cargos' }, () => {
          this.scheduleRefreshFromSupabase();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'agentes' }, () => {
          this.scheduleRefreshFromSupabase();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tipos_licencias' }, () => {
          this.scheduleRefreshFromSupabase();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'siso_licencias' }, () => {
          this.refreshSisoFromSupabase();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'ausencias_modulos' }, () => {
          this.refreshAusenciasFromStore(true);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'asamblea_publicaciones' }, () => {
          this.refreshAsambleaPublicacionesFromSupabase(true);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pf_configuracion' }, () => {
          this.refreshPfFromSupabase(true);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pf_catalogos' }, () => {
          this.refreshPfFromSupabase(true);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pf_mapeos_cargos' }, () => {
          this.refreshPfFromSupabase(true);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pf_mapeos_motivos' }, () => {
          this.refreshPfFromSupabase(true);
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'pf_envios' }, () => {
          this.refreshPfFromSupabase(true);
        })
        .subscribe();
    } catch (e) {
      console.warn('Realtime subscription notice:', e);
    }
  }

  public async refreshRequestsFromSupabase(notify = true) {
    try {
      const [{ data: dbReqs, error }, historialesRes] = await Promise.all([
        this.fetchAllRows('solicitud_licencias', 'solicitud_licencia_id', false),
        this.fetchAllRows('solicitud_historiales', 'fecha', false),
      ]);

      if (error) {
        console.error('Error refreshing requests from Supabase:', error.message);
        return;
      }

      const historyByRequestId = new Map<number, HistorialEstadoSolicitud[]>();
      if (!historialesRes.error && historialesRes.data) {
        for (const h of historialesRes.data as any[]) {
          const solId = Number(h.solicitud_id);
          if (!solId) continue;
          const list = historyByRequestId.get(solId) || [];
          list.push({
            id: `sh-${h.solicitud_historial_id}`,
            estadoAnterior: (h.estado_anterior as LicenseStatus) || 'Pendiente',
            estadoNuevo: (h.estado_nuevo as LicenseStatus) || 'Pendiente',
            fecha: h.fecha || new Date().toISOString(),
            usuario: h.usuario_email || (h.usuario ? `Usuario #${h.usuario}` : 'Sistema'),
            detalle: h.detalle_cambio || '',
          });
          historyByRequestId.set(solId, list);
        }
      }

      if (dbReqs) {
        const extractDriveId = (url?: string | null): string | undefined => {
          if (!url || !url.includes('drive.google.com')) return undefined;
          const m = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
          return m?.[1];
        };

        const existingHistoryMap = new Map<string, HistorialEstadoSolicitud[]>();
        for (const existing of this.requests) {
          if (existing.historialEstados && existing.historialEstados.length > 0) {
            existingHistoryMap.set(existing.id, existing.historialEstados);
          }
        }

        this.requests = dbReqs.map((row: any): LicenseRequest => {
          const agent = this.agents.find((a) => a.agente_id === row.agente_id);
          const type = this.licenseTypes.find((t) => t.tipo_licencia_id === row.tipo_licencia_id);
          const sigUrl: string = row.signature_data_url || '';
          const justUrl: string | undefined = row.justificacion_url || undefined;
          const sigDriveId = extractDriveId(sigUrl);
          const justDriveId = extractDriveId(justUrl);
          const reqCodigo = row.codigo || `SOL-2026-${String(row.solicitud_licencia_id).padStart(3, '0')}`;

          const rawPosts = Array.isArray(row.puestos_id) ? row.puestos_id : [];
          let postDescription = 'Cargos asignados';
          if (rawPosts.length > 0 && rawPosts[0] !== 'ALL') {
            const descs = rawPosts
              .map((pid: string) => {
                const p = this.puestos.find(
                  (pu) => pu.id === pid || String(pu.puesto_id) === String(pid)
                );
                const c = p ? this.cargos.find((cg) => cg.id === p.cargoId) : null;
                if (!c) return null;
                const compact = formatCargoCompactCode(c);
                return compact ? `${c.descripcion} (${compact})`.trim() : c.descripcion;
              })
              .filter(Boolean);
            if (descs.length > 0) {
              postDescription = descs.join(' / ');
            }
          }

          const dbHistory = historyByRequestId.get(Number(row.solicitud_licencia_id)) || [];
          const fallbackHistory = existingHistoryMap.get(reqCodigo) || [];

          const derivedJustName =
            row.justificacion_nombre ||
            (justUrl ? (row.detalle_estado?.match(/\(([^)]+\.\w{2,5})\)/)?.[1] || 'Comprobante adjunto') : undefined);

          return {
            id: reqCodigo,
            solicitud_licencia_id: row.solicitud_licencia_id,
            employeeNumber: String(agent?.legajo || agent?.employeeNumber || ''),
            agentName: agent?.fullName || `Agente #${row.agente_id}`,
            agentDni: String(agent?.dni || ''),
            postsSelection: rawPosts.length > 0 ? rawPosts.join(', ') : 'ALL',
            postDescription,
            dateFrom: row.fecha_desde,
            dateTo: row.fecha_hasta,
            isArticulation: row.articulacion || false,
            licenseTypeId: `type-${row.tipo_licencia_id}`,
            licenseTypeCode: type?.pfTramiteCod || type?.code || '',
            licenseTypeName: type?.name || '',
            agentLicenseName: type ? getAgentLicenseLabel(type) : undefined,
            pfTramiteCod: type?.pfTramiteCod || undefined,
            pfTipotramnro: type?.pfTipotramnro || undefined,
            pfLeyenda: type?.pfLeyenda || undefined,
            note: row.detalle_solicitud || undefined,
            detail: row.detalle_solicitud || undefined,
            cantidadObligaciones: row.obligaciones || 1,
            justificationName: derivedJustName,
            justificationDataUrl: justUrl,
            justificationDriveUrl: justUrl && justUrl.includes('drive.google.com') ? justUrl : undefined,
            justificationDriveFileId: justDriveId,
            signatureDataUrl: sigUrl,
            signatureDriveUrl: sigUrl && sigUrl.includes('drive.google.com') ? sigUrl : undefined,
            signatureDriveFileId: sigDriveId,
            status: (row.estado as LicenseStatus) || 'Pendiente',
            createdAt: row.created_at || row.fecha_carga || new Date().toISOString(),
            deletedAt: row.deleted_at || undefined,
            source: 'Solicitud',
            historialEstados: dbHistory.length > 0 ? dbHistory : fallbackHistory,
          };
        });

        if (notify) {
          this.notifyListeners();
        }
      }
    } catch (e) {
      console.warn('Error refreshing requests from Supabase:', e);
    }
  }

  // AGENTES CRUD
  public getAgents(): Agent[] {
    return this.agents.map((ag) => {
      const assignedPuestos = this.puestos.filter((p) =>
        p.agentesAsignados.some(
          (asig) =>
            asig.agenteId === ag.id ||
            (ag.agente_id && asig.agenteId === `ag-${ag.agente_id}`) ||
            (ag.agente_id && asig.agenteId === String(ag.agente_id))
        )
      );
      return {
        ...ag,
        hasAssignedPost: assignedPuestos.length > 0,
        posts: assignedPuestos.map((p) => {
          const c = this.cargos.find((cargo) => cargo.id === p.cargoId);
          return {
            id: p.id,
            cargo: c?.descripcion || 'Cargo',
            curso: formatCargoCompactCode(c) || c?.turno || '',
            situacionRevista:
              p.agentesAsignados.find(
                (as) =>
                  as.agenteId === ag.id ||
                  (ag.agente_id && as.agenteId === `ag-${ag.agente_id}`) ||
                  (ag.agente_id && as.agenteId === String(ag.agente_id))
              )?.situacionRevista || 'Titular',
            assigned: true,
          };
        }),
      };
    });
  }

  public getAgentById(id: string): Agent | null {
    const list = this.getAgents();
    return list.find((a) => a.id === id) || null;
  }

  public async verifyAgent(employeeNumber: string): Promise<Agent | null> {
    await this.initialize();
    const trimmed = employeeNumber.trim().toLowerCase();
    if (!trimmed) return null;
    const cleanDigits = trimmed.replace(/\D/g, '');

    const list = this.getAgents();
    const found = list.find((a) => {
      const aEmp = (a.employeeNumber || '').trim().toLowerCase();
      const aDni = (a.dni || '').trim().toLowerCase();
      const aDniDigits = aDni.replace(/\D/g, '');
      const aEmpDigits = aEmp.replace(/\D/g, '');
      return (
        (aEmp && aEmp === trimmed) ||
        (aDni && aDni === trimmed) ||
        (cleanDigits.length > 0 && aDniDigits === cleanDigits) ||
        (cleanDigits.length > 0 && aEmpDigits === cleanDigits)
      );
    });
    if (found) return found;

    try {
      const numVal = parseInt(cleanDigits, 10);
      if (!isNaN(numVal) && numVal > 0) {
        const { data: dbAgs } = await supabase
          .from('agentes')
          .select('*')
          .or(`dni.eq.${numVal},legajo.eq.${numVal}`)
          .limit(1);
        if (dbAgs && dbAgs.length > 0) {
          await this.refreshFromSupabase();
          return this.getAgents().find((a) => a.agente_id === dbAgs[0].agente_id) || null;
        }
      }
    } catch (err) {
      console.warn('Error querying agente directly from Supabase:', err);
    }
    return null;
  }

  public async createAgent(data: Omit<Agent, 'id' | 'fullName' | 'hasAssignedPost'>): Promise<Agent> {
    await this.initialize();

    const cleanDni = data.dni.replace(/\D/g, '');
    const cleanLegajo = data.employeeNumber.replace(/\D/g, '');
    const dniNum = parseInt(cleanDni, 10);
    const legajoNum = parseInt(cleanLegajo, 10);

    if (isNaN(dniNum) || dniNum <= 0) {
      throw new Error('El DNI debe ser numérico y válido.');
    }
    if (isNaN(legajoNum) || legajoNum <= 0) {
      throw new Error('El número de empleado / legajo debe ser numérico y válido.');
    }

    const existsNum = this.agents.some((a) => a.employeeNumber.replace(/\D/g, '') === String(legajoNum));
    if (existsNum) {
      throw new Error(`Ya existe un agente registrado con el número de empleado ${legajoNum}.`);
    }
    const existsDni = this.agents.some((a) => a.dni.replace(/\D/g, '') === String(dniNum));
    if (existsDni) {
      throw new Error(`Ya existe un agente registrado con el DNI ${dniNum}.`);
    }

    const { data: insData, error } = await this.insertWithIdentityFallback('agentes', 'agente_id', {
      dni: dniNum,
      legajo: legajoNum,
      apellido: data.apellidos.trim().toUpperCase(),
      nombre: data.nombres.trim().toUpperCase(),
      telefono: (data.telefono || '').trim(),
      email: (data.email || '').trim().toLowerCase(),
      fecha_nac: data.fecha_nac || data.fechaNacimiento || null,
      lugar_nacimiento: data.lugarNacimiento?.trim() || null,
      domicilio: data.domicilio?.trim() || '',
      titulo: data.titulo?.trim() || '',
      activo: true,
    });

    if (error || !insData) {
      const msg = (error?.message || '').toLowerCase();
      if (error?.code === '23505' || msg.includes('duplicate key') || msg.includes('agentes_dni_key')) {
        throw new Error(`Ya existe un agente registrado con el DNI ${dniNum}.`);
      }
      throw new Error(error?.message || 'Error al crear agente en Supabase.');
    }

    const newAgent = this.mapDbAgent(insData);
    this.agents.push(newAgent);
    this.notifyListeners();
    return newAgent;
  }

  public async updateAgent(id: string, updates: Partial<Agent>): Promise<Agent> {
    const index = this.agents.findIndex((a) => a.id === id);
    if (index === -1) throw new Error('Agente no encontrado.');

    const current = this.agents[index];
    const numAgId = current.agente_id || parseInt(id.replace(/\D/g, ''), 10);
    if (!numAgId || isNaN(numAgId)) {
      throw new Error('Identificador de agente inválido en Supabase.');
    }

    const sbUpdates: Record<string, any> = {};
    if (updates.apellidos !== undefined) sbUpdates.apellido = updates.apellidos.trim().toUpperCase();
    if (updates.nombres !== undefined) sbUpdates.nombre = updates.nombres.trim().toUpperCase();
    if (updates.employeeNumber !== undefined) {
      const legNum = parseInt(updates.employeeNumber.replace(/\D/g, ''), 10);
      if (!isNaN(legNum) && legNum > 0) sbUpdates.legajo = legNum;
    }
    if (updates.dni !== undefined) {
      const dniNum = parseInt(updates.dni.replace(/\D/g, ''), 10);
      if (!isNaN(dniNum) && dniNum > 0) sbUpdates.dni = dniNum;
    }
    if (updates.telefono !== undefined) sbUpdates.telefono = updates.telefono.trim();
    if (updates.email !== undefined) sbUpdates.email = updates.email.trim().toLowerCase();
    if (updates.fechaNacimiento !== undefined) {
      sbUpdates.fecha_nac = updates.fechaNacimiento.trim() || null;
    }
    if (updates.lugarNacimiento !== undefined) {
      sbUpdates.lugar_nacimiento = updates.lugarNacimiento.trim() || null;
    }
    if (updates.domicilio !== undefined) sbUpdates.domicilio = updates.domicilio.trim();
    if (updates.titulo !== undefined) sbUpdates.titulo = updates.titulo.trim();
    if (updates.activo !== undefined) sbUpdates.activo = updates.activo;

    if (Object.keys(sbUpdates).length > 0) {
      const { data: updatedRow, error } = await supabase
        .from('agentes')
        .update(sbUpdates)
        .eq('agente_id', numAgId)
        .select()
        .single();

      if (error) {
        throw new Error(`Error actualizando agente en Supabase: ${error.message}`);
      }
      if (updatedRow) {
        this.agents[index] = this.mapDbAgent(updatedRow);
        this.notifyListeners();
        return this.agents[index];
      }
    }

    const apellidos = updates.apellidos !== undefined ? updates.apellidos.trim() : current.apellidos;
    const nombres = updates.nombres !== undefined ? updates.nombres.trim() : current.nombres;
    this.agents[index] = {
      ...current,
      ...updates,
      apellidos,
      nombres,
      fullName: `${apellidos}, ${nombres}`,
    };
    this.notifyListeners();
    return this.agents[index];
  }

  public async toggleAgentActive(id: string, activo: boolean): Promise<Agent> {
    const index = this.agents.findIndex((a) => a.id === id);
    if (index === -1) throw new Error('Agente no encontrado.');

    const numAgId = this.agents[index].agente_id || parseInt(id.replace(/\D/g, ''), 10);
    if (!numAgId || isNaN(numAgId)) {
      throw new Error('Identificador de agente inválido en Supabase.');
    }

    const { error } = await supabase
      .from('agentes')
      .update({ activo })
      .eq('agente_id', numAgId);

    if (error) {
      throw new Error(`Error al actualizar estado del agente en Supabase: ${error.message}`);
    }

    this.agents[index].activo = activo;
    this.notifyListeners();
    return this.agents[index];
  }

  public async importAgentsFromCSV(csvText: string): Promise<{
    totalRows: number;
    uniqueParsed: number;
    newAdded: number;
    updated: number;
    duplicatesSkipped: number;
  }> {
    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };

    const clean = (s?: string) => (s ? s.replace(/^["'\s]+|["'\s]+$/g, '').trim() : '');
    const formatDob = (raw?: string): string => {
      if (!raw) return '';
      const parts = raw.split('/');
      if (parts.length === 3) {
        const day = parts[0].padStart(2, '0');
        const month = parts[1].padStart(2, '0');
        let year = parts[2].trim();
        if (year.length === 2) {
          const num = parseInt(year, 10);
          year = num > 30 ? '19' + year : '20' + year;
        }
        return `${year}-${month}-${day}`;
      }
      return raw;
    };

    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) {
      throw new Error('El archivo CSV está vacío.');
    }

    let startIndex = 0;
    const firstRow = parseLine(lines[0]);
    if (
      firstRow.some(
        (col) =>
          col.toLowerCase().includes('correo') ||
          col.toLowerCase().includes('apellido') ||
          col.toLowerCase().includes('dni')
      )
    ) {
      startIndex = 1;
    }

    const dataRows = lines.slice(startIndex);
    const seenMap = new Map<string, Agent>();
    let duplicatesSkipped = 0;

    for (let i = dataRows.length - 1; i >= 0; i--) {
      const row = parseLine(dataRows[i]);
      if (row.length < 5) continue;

      const emailReal = clean(row[1]).toLowerCase();
      const apellidos = clean(row[2]);
      const nombres = clean(row[3]);
      const rawDni = clean(row[4]);
      const rawEmpNum = clean(row[5]);
      const telefono = clean(row[6]);
      const lugarNacimiento = clean(row[8]);
      const fechaNacimiento = clean(row[9]);

      const cleanDni = rawDni.replace(/[.\s-]/g, '');
      const cleanEmpNum = rawEmpNum.replace(/[.\s-]/g, '');

      if (!cleanDni && !cleanEmpNum) continue;

      const keyDni = cleanDni ? `DNI_${cleanDni}` : null;
      const keyEmp = cleanEmpNum ? `EMP_${cleanEmpNum}` : null;

      if ((keyDni && seenMap.has(keyDni)) || (keyEmp && seenMap.has(keyEmp))) {
        duplicatesSkipped++;
        continue;
      }

      const agent: Agent = {
        id: `agent-${cleanEmpNum || cleanDni}`,
        apellidos: apellidos || 'Sin Apellido',
        nombres: nombres || 'Sin Nombre',
        fullName: `${apellidos || 'Sin Apellido'}, ${nombres || 'Sin Nombre'}`,
        employeeNumber: cleanEmpNum || cleanDni,
        dni: cleanDni,
        telefono,
        email: emailReal,
        fechaNacimiento: formatDob(fechaNacimiento),
        lugarNacimiento,
        activo: true,
        hasAssignedPost: false,
        createdAt: new Date().toISOString(),
      };

      if (keyDni) seenMap.set(keyDni, agent);
      if (keyEmp) seenMap.set(keyEmp, agent);
      seenMap.set(`ID_${agent.id}`, agent);
    }

    const uniqueList = Array.from(new Set(Array.from(seenMap.values())));
    let newAdded = 0;
    let updated = 0;

    for (const newAg of uniqueList) {
      const existing = this.agents.find(
        (a) =>
          (newAg.dni && a.dni.replace(/\D/g, '') === newAg.dni.replace(/\D/g, '')) ||
          (newAg.employeeNumber && a.employeeNumber === newAg.employeeNumber)
      );

      const dniNum = parseInt(newAg.dni.replace(/\D/g, ''), 10);
      const legNum = parseInt(newAg.employeeNumber.replace(/\D/g, ''), 10);
      if (isNaN(dniNum) || dniNum <= 0) continue;

      const payload = {
        dni: dniNum,
        legajo: !isNaN(legNum) && legNum > 0 ? legNum : dniNum,
        apellido: newAg.apellidos.toUpperCase(),
        nombre: newAg.nombres.toUpperCase(),
        telefono: newAg.telefono || '',
        email: newAg.email || '',
        fecha_nac: newAg.fechaNacimiento || null,
        lugar_nacimiento: newAg.lugarNacimiento || null,
        activo: true,
      };

      if (existing?.agente_id) {
        await supabase.from('agentes').update(payload).eq('agente_id', existing.agente_id);
        updated++;
      } else {
        await supabase.from('agentes').upsert(payload, { onConflict: 'dni' });
        newAdded++;
      }
    }

    await this.refreshFromSupabase();

    return {
      totalRows: dataRows.length,
      uniqueParsed: uniqueList.length,
      newAdded,
      updated,
      duplicatesSkipped,
    };
  }

  // CARGOS CRUD
  public getCargos(): Cargo[] {
    return [...this.cargos].sort((a, b) => {
      const orderA = a.ordenVisual !== undefined ? a.ordenVisual : a.cargo_id || 99999;
      const orderB = b.ordenVisual !== undefined ? b.ordenVisual : b.cargo_id || 99999;
      return orderA - orderB;
    });
  }

  // ÁREAS DISCIPLINARES
  public getAreas(): AreaDisciplinar[] {
    return [...this.areas].sort((a, b) => a.area_id - b.area_id);
  }

  public hasNativeAreasSiglasColumn(): boolean {
    return this.areasHaveNativeSiglasCol;
  }

  public async createArea(payload: {
    descripcion: string;
    siglas?: string;
  }): Promise<AreaDisciplinar> {
    const cleanDesc = (payload.descripcion || '').trim().slice(0, 255);
    const cleanSiglas = (payload.siglas || '').trim().toUpperCase().slice(0, 30);
    if (!cleanDesc) {
      throw new Error('La descripción del área es obligatoria.');
    }

    const dbRow: Record<string, any> = { descripccion: cleanDesc };
    if (this.areasHaveNativeSiglasCol) {
      dbRow.siglas = cleanSiglas || null;
    }

    const { data: inserted, error } = await this.insertWithIdentityFallback(
      'areas',
      'area_id',
      dbRow
    );

    if (error || !inserted) {
      throw new Error(error?.message || 'Error al crear área en Supabase.');
    }

    const newAreaId = Number(inserted.area_id);
    if (!this.areasHaveNativeSiglasCol && cleanSiglas) {
      this.areaSiglasFallback.set(newAreaId, cleanSiglas);
      await setDoc(
        doc(db, 'system_settings', 'areas_siglas_v1'),
        {
          siglasMap: Object.fromEntries(
            Array.from(this.areaSiglasFallback.entries()).map(([k, v]) => [String(k), v])
          ),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      this.ensureAreasSiglasFirestoreListener();
    }

    const newArea: AreaDisciplinar = {
      id: `area-${newAreaId}`,
      area_id: newAreaId,
      descripcion: cleanDesc,
      siglas: cleanSiglas,
    };

    this.areas.push(newArea);
    this.notifyListeners();
    return newArea;
  }

  public async updateArea(
    areaId: number,
    updates: { descripcion?: string; siglas?: string }
  ): Promise<AreaDisciplinar> {
    const idx = this.areas.findIndex((a) => a.area_id === areaId);
    if (idx === -1) {
      throw new Error('Área disciplinar no encontrada.');
    }

    const current = this.areas[idx];
    const nextDesc =
      updates.descripcion !== undefined
        ? updates.descripcion.trim().slice(0, 255)
        : current.descripcion;
    const nextSiglas =
      updates.siglas !== undefined
        ? updates.siglas.trim().toUpperCase().slice(0, 30)
        : current.siglas;

    if (!nextDesc) {
      throw new Error('La descripción del área no puede estar vacía.');
    }

    const sbPayload: Record<string, any> = {};
    if (nextDesc !== current.descripcion) {
      sbPayload.descripccion = nextDesc;
    }
    if (this.areasHaveNativeSiglasCol && updates.siglas !== undefined) {
      sbPayload.siglas = nextSiglas || null;
    }

    if (Object.keys(sbPayload).length > 0) {
      const { error } = await supabase
        .from('areas')
        .update(sbPayload)
        .eq('area_id', areaId);

      if (error) {
        throw new Error(`Error actualizando área en Supabase: ${error.message}`);
      }
    }

    // Si aún no existe la columna siglas en Supabase, intentar probar o persistir en Firestore
    if (!this.areasHaveNativeSiglasCol && updates.siglas !== undefined) {
      const { error: probeErr } = await supabase
        .from('areas')
        .update({ siglas: nextSiglas || null })
        .eq('area_id', areaId);

      if (!probeErr) {
        this.areasHaveNativeSiglasCol = true;
      } else {
        this.areaSiglasFallback.set(areaId, nextSiglas);
        await setDoc(
          doc(db, 'system_settings', 'areas_siglas_v1'),
          {
            siglasMap: Object.fromEntries(
              Array.from(this.areaSiglasFallback.entries()).map(([k, v]) => [String(k), v])
            ),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
        this.ensureAreasSiglasFirestoreListener();
      }
    }

    const updatedArea: AreaDisciplinar = {
      ...current,
      descripcion: nextDesc,
      siglas: nextSiglas,
    };

    this.areas[idx] = updatedArea;
    this.syncCargosAreaLabels();
    this.notifyListeners();
    return updatedArea;
  }

  public async bulkAssignAreaToCargos(
    cargoIds: string[],
    areaId: number | null
  ): Promise<number> {
    const numIds = cargoIds
      .map((id) => {
        const c = this.cargos.find((x) => x.id === id);
        return c?.cargo_id || parseInt(id.replace(/\D/g, ''), 10);
      })
      .filter((n) => !isNaN(n) && n > 0);

    if (numIds.length === 0) return 0;

    const { error } = await supabase
      .from('cargos')
      .update({ area_id: areaId ?? null })
      .in('cargo_id', numIds);

    if (error) {
      throw new Error(`Error asignando área masivamente en Supabase: ${error.message}`);
    }

    const areaObj = areaId ? this.areas.find((a) => a.area_id === areaId) : undefined;
    const idSet = new Set(numIds);

    this.cargos = this.cargos.map((c) => {
      const cid = c.cargo_id || parseInt(c.id.replace(/\D/g, ''), 10);
      if (idSet.has(cid)) {
        return {
          ...c,
          area_id: areaId ?? null,
          area: areaObj?.descripcion || '',
          areaSigla: areaObj?.siglas || undefined,
        };
      }
      return c;
    });

    this.notifyListeners();
    return numIds.length;
  }

  private async persistCargoOrdersToSupabase(changedCargos: Cargo[]): Promise<void> {
    if (changedCargos.length === 0) return;
    const chunkSize = 25;
    for (let i = 0; i < changedCargos.length; i += chunkSize) {
      const chunk = changedCargos.slice(i, i + chunkSize);
      await Promise.all(
        chunk.map(async (c) => {
          const numId = c.cargo_id || parseInt(c.id.replace(/\D/g, ''), 10);
          if (!numId || isNaN(numId)) return;
          const { error } = await supabase
            .from('cargos')
            .update({ orden_visual: c.ordenVisual })
            .eq('cargo_id', numId);
          if (error) {
            console.error(`Error persisting orden_visual for cargo ${numId}:`, error.message);
          }
        })
      );
    }
  }

  public async moveCargoUp(cargoId: string): Promise<Cargo[]> {
    const list = this.getCargos();
    const idx = list.findIndex((c) => c.id === cargoId);
    if (idx > 0) {
      const temp = list[idx];
      list[idx] = list[idx - 1];
      list[idx - 1] = temp;
      const changed: Cargo[] = [];
      list.forEach((c, i) => {
        const nextOrden = i + 1;
        if (c.ordenVisual !== nextOrden) {
          c.ordenVisual = nextOrden;
          c.orden_visual = nextOrden;
          changed.push(c);
        }
      });
      this.cargos = list;
      this.notifyListeners();
      await this.persistCargoOrdersToSupabase(changed);
    }
    return this.getCargos();
  }

  public async moveCargoDown(cargoId: string): Promise<Cargo[]> {
    const list = this.getCargos();
    const idx = list.findIndex((c) => c.id === cargoId);
    if (idx >= 0 && idx < list.length - 1) {
      const temp = list[idx];
      list[idx] = list[idx + 1];
      list[idx + 1] = temp;
      const changed: Cargo[] = [];
      list.forEach((c, i) => {
        const nextOrden = i + 1;
        if (c.ordenVisual !== nextOrden) {
          c.ordenVisual = nextOrden;
          c.orden_visual = nextOrden;
          changed.push(c);
        }
      });
      this.cargos = list;
      this.notifyListeners();
      await this.persistCargoOrdersToSupabase(changed);
    }
    return this.getCargos();
  }

  public async moveCargoToPosition(cargoId: string, targetPosition: number): Promise<Cargo[]> {
    const list = this.getCargos();
    const idx = list.findIndex((c) => c.id === cargoId);
    if (idx === -1) return list;
    const targetIdx = Math.max(0, Math.min(list.length - 1, targetPosition - 1));
    if (idx === targetIdx) return list;

    const [item] = list.splice(idx, 1);
    list.splice(targetIdx, 0, item);

    const changed: Cargo[] = [];
    list.forEach((c, i) => {
      const nextOrden = i + 1;
      if (c.ordenVisual !== nextOrden) {
        c.ordenVisual = nextOrden;
        c.orden_visual = nextOrden;
        changed.push(c);
      }
    });
    this.cargos = list;
    this.notifyListeners();
    await this.persistCargoOrdersToSupabase(changed);
    return this.getCargos();
  }

  public async reorderCargos(newOrder: Cargo[]): Promise<Cargo[]> {
    const changed: Cargo[] = [];
    newOrder.forEach((c, i) => {
      const nextOrden = i + 1;
      if (c.ordenVisual !== nextOrden) {
        c.ordenVisual = nextOrden;
        c.orden_visual = nextOrden;
        changed.push(c);
      }
    });
    this.cargos = newOrder;
    this.notifyListeners();
    await this.persistCargoOrdersToSupabase(changed);
    return this.getCargos();
  }

  public async resetCargosToCSVOrder(): Promise<Cargo[]> {
    await this.refreshFromSupabase();
    return this.getCargos();
  }

  private resolveAreaId(areaId?: number | null, areaLabel?: string): number | null {
    if (areaId !== undefined) {
      return areaId === null || isNaN(Number(areaId)) ? null : Number(areaId);
    }
    const clean = (areaLabel || '').trim().toLowerCase();
    if (!clean) return null;
    const matched = this.areas.find(
      (a) =>
        a.descripcion.toLowerCase() === clean ||
        (a.siglas && a.siglas.toLowerCase() === clean)
    );
    return matched ? matched.area_id : null;
  }

  public async createCargo(data: Omit<Cargo, 'id'>): Promise<Cargo> {
    const rawCurso = (data.curso_raw || data.curso.replace(/\D/g, '') || data.curso.trim())
      .slice(0, 2);
    const rawSeccion = (data.seccion_raw || data.seccion.replace(/Div\.\s*/i, '').replace(/°/g, '').trim())
      .slice(0, 2);
    const turnoCode = turnoLabelToCode(data.turno, data.turno_codigo);
    const secuenciaNum = parseInt(String(data.secuencia).replace(/\D/g, ''), 10) || 1;
    const obligacionesNum = parseInt(String(data.obligaciones || '1').replace(/\D/g, ''), 10) || 1;
    const resolvedAreaId = this.resolveAreaId(data.area_id, data.area);
    const maxOrden = this.cargos.reduce((max, c) => Math.max(max, c.ordenVisual || 0), 0);
    const nextOrden = data.ordenVisual || maxOrden + 1;

    const cargoInsertPayload: Record<string, any> = {
      secuencia: secuenciaNum,
      turno: turnoCode,
      curso: rawCurso || null,
      seccion: rawSeccion || null,
      descripccion: data.descripcion.trim().slice(0, 150),
      obligaciones: obligacionesNum,
      area_id: resolvedAreaId,
      activo: true,
      tiene_art: Boolean(data.tieneArticulacion),
      orden_visual: nextOrden,
    };
    if (data.categoria !== undefined) {
      cargoInsertPayload.categoria = data.categoria.trim().toUpperCase().slice(0, 10) || null;
    }
    if (data.materia_cod !== undefined) {
      cargoInsertPayload.materia_cod = data.materia_cod.trim().slice(0, 20) || null;
    }

    let { data: insCargo, error: cgErr } = await this.insertWithIdentityFallback(
      'cargos',
      'cargo_id',
      cargoInsertPayload
    );

    if (
      cgErr &&
      (cgErr.message?.includes('categoria') || cgErr.message?.includes('materia_cod'))
    ) {
      delete cargoInsertPayload.categoria;
      delete cargoInsertPayload.materia_cod;
      const retry = await this.insertWithIdentityFallback('cargos', 'cargo_id', cargoInsertPayload);
      insCargo = retry.data;
      cgErr = retry.error;
    }

    if (cgErr || !insCargo) {
      throw new Error(cgErr?.message || 'Error al crear cargo en Supabase.');
    }

    const { data: insPuesto, error: puErr } = await this.insertWithIdentityFallback(
      'puestos',
      'puesto_id',
      {
        cargo_id: insCargo.cargo_id,
        activo: true,
      }
    );

    if (puErr || !insPuesto) {
      throw new Error(puErr?.message || 'Cargo creado pero ocurrió un error al crear el puesto en Supabase.');
    }

    // Insertar horarios asociados si fueron cargados en el formulario
    const regularHorarios = data.horarios || [];
    const artHorariosList: Horario[] = data.tieneArticulacion
      ? data.horariosArticulacion && data.horariosArticulacion.length > 0
        ? data.horariosArticulacion
        : data.horarioArticulacion
        ? [data.horarioArticulacion]
        : []
      : [];

    const horarioRows = [
      ...regularHorarios.map((h) => ({
        cargo_id: insCargo.cargo_id,
        dia: h.dia,
        hora_desde: h.horaIngreso.length === 5 ? `${h.horaIngreso}:00` : h.horaIngreso,
        hora_hasta: h.horaSalida.length === 5 ? `${h.horaSalida}:00` : h.horaSalida,
        articulacion: false,
      })),
      ...artHorariosList.map((h) => ({
        cargo_id: insCargo.cargo_id,
        dia: h.dia,
        hora_desde: h.horaIngreso.length === 5 ? `${h.horaIngreso}:00` : h.horaIngreso,
        hora_hasta: h.horaSalida.length === 5 ? `${h.horaSalida}:00` : h.horaSalida,
        articulacion: true,
      })),
    ];

    if (horarioRows.length > 0) {
      const { error: hrErr } = await this.insertManyWithIdentityFallback(
        'horarios_cargos',
        'horario_id',
        horarioRows
      );
      if (hrErr) {
        console.error('Error al insertar horarios del cargo en Supabase:', hrErr.message);
      }
    }

    await this.refreshFromSupabase();
    const areaById = new Map<number, AreaDisciplinar>();
    this.areas.forEach((a) => areaById.set(a.area_id, a));
    const createdCargo =
      this.cargos.find((c) => c.cargo_id === insCargo.cargo_id) ||
      this.mapDbCargo(insCargo, new Map(), areaById);
    return createdCargo;
  }

  public async updateCargo(id: string, updates: Partial<Cargo>): Promise<Cargo> {
    const index = this.cargos.findIndex((c) => c.id === id);
    if (index === -1) throw new Error('Cargo no encontrado.');

    const cargoItem = this.cargos[index];
    const numCargoId = cargoItem.cargo_id || parseInt(id.replace(/\D/g, ''), 10);
    if (!numCargoId || isNaN(numCargoId)) {
      throw new Error('Identificador de cargo inválido en Supabase.');
    }

    const sbUpdates: Record<string, any> = {};
    if (updates.descripcion !== undefined) {
      sbUpdates.descripccion = updates.descripcion.trim().slice(0, 150);
    }
    if (updates.secuencia !== undefined) {
      sbUpdates.secuencia = parseInt(String(updates.secuencia).replace(/\D/g, ''), 10) || 1;
    }
    if (updates.turno !== undefined) {
      sbUpdates.turno = turnoLabelToCode(updates.turno, updates.turno_codigo);
    }
    if (updates.curso !== undefined) {
      const cVal = (updates.curso.replace(/\D/g, '') || updates.curso.trim()).slice(0, 2);
      sbUpdates.curso = cVal || null;
    }
    if (updates.seccion !== undefined) {
      const sVal = updates.seccion.replace(/Div\.\s*/i, '').replace(/°/g, '').trim().slice(0, 2);
      sbUpdates.seccion = sVal || null;
    }
    if (updates.obligaciones !== undefined) {
      sbUpdates.obligaciones = parseInt(String(updates.obligaciones).replace(/\D/g, ''), 10) || 1;
    }
    if (updates.area_id !== undefined) {
      sbUpdates.area_id = updates.area_id === null || isNaN(Number(updates.area_id)) ? null : Number(updates.area_id);
    } else if (updates.area !== undefined) {
      sbUpdates.area_id = this.resolveAreaId(undefined, updates.area);
    }
    if (updates.activo !== undefined) sbUpdates.activo = updates.activo;
    if (updates.tieneArticulacion !== undefined) sbUpdates.tiene_art = updates.tieneArticulacion;
    if (updates.categoria !== undefined) {
      sbUpdates.categoria = updates.categoria.trim().toUpperCase().slice(0, 10) || null;
    }
    if (updates.materia_cod !== undefined) {
      sbUpdates.materia_cod = updates.materia_cod.trim().slice(0, 20) || null;
    }

    if (Object.keys(sbUpdates).length > 0) {
      let { error } = await supabase
        .from('cargos')
        .update(sbUpdates)
        .eq('cargo_id', numCargoId);
      if (
        error &&
        (error.message?.includes('categoria') || error.message?.includes('materia_cod'))
      ) {
        delete sbUpdates.categoria;
        delete sbUpdates.materia_cod;
        if (Object.keys(sbUpdates).length > 0) {
          const retry = await supabase.from('cargos').update(sbUpdates).eq('cargo_id', numCargoId);
          error = retry.error;
        } else {
          error = null;
        }
      }
      if (error) {
        throw new Error(`Error actualizando cargo en Supabase: ${error.message}`);
      }
    }

    const shouldSyncHorarios =
      updates.horarios !== undefined ||
      updates.tieneArticulacion !== undefined ||
      updates.horarioArticulacion !== undefined ||
      updates.horariosArticulacion !== undefined;

    if (shouldSyncHorarios) {
      const nextHorarios = updates.horarios ?? cargoItem.horarios ?? [];
      const nextTieneArt = updates.tieneArticulacion ?? cargoItem.tieneArticulacion ?? false;
      const nextHorArt = updates.horarioArticulacion ?? cargoItem.horarioArticulacion;
      const nextHorArtList = updates.horariosArticulacion ?? cargoItem.horariosArticulacion;
      const horRes = await this.saveCargoHorarios(
        numCargoId,
        nextHorarios,
        nextTieneArt,
        nextHorArt,
        nextHorArtList
      );
      if (!horRes.success) {
        throw new Error(horRes.error || 'Error actualizando horarios del cargo en Supabase.');
      }
    }

    await this.refreshFromSupabase();
    return this.cargos.find((c) => c.cargo_id === numCargoId) || this.cargos[index];
  }

  public async saveCargoHorarios(
    cargoId: string | number,
    horarios: Horario[],
    tieneArticulacion: boolean,
    horarioArticulacion?: Horario | null,
    horariosArticulacion?: Horario[]
  ): Promise<{ success: boolean; error?: string }> {
    const idStr = String(cargoId);
    const cargo = this.cargos.find(
      (c) => c.id === idStr || c.id === `cargo-${idStr}` || c.cargo_id === Number(idStr)
    );

    if (!cargo) {
      return { success: false, error: `Cargo ${cargoId} no encontrado.` };
    }

    const numCargoId = cargo.cargo_id || Number(cargo.id.replace('cargo-', ''));
    if (!numCargoId || isNaN(numCargoId)) {
      return { success: false, error: `Identificador de cargo inválido: ${cargoId}` };
    }

    const cleanRegular: Horario[] = horarios.map((h, idx) => ({
      id: h.id || `h-${cargo.id}-${idx}-${Date.now()}`,
      cargo_id: numCargoId,
      dia: h.dia,
      horaIngreso: h.horaIngreso,
      horaSalida: h.horaSalida,
      articulacion: false,
    }));

    let cleanArtList: Horario[] = [];
    if (tieneArticulacion) {
      if (horariosArticulacion && horariosArticulacion.length > 0) {
        cleanArtList = horariosArticulacion.map((ha, idx) => ({
          id: ha.id || `h-art-${cargo.id}-${idx}-${Date.now()}`,
          cargo_id: numCargoId,
          dia: ha.dia,
          horaIngreso: ha.horaIngreso,
          horaSalida: ha.horaSalida,
          articulacion: true,
        }));
      } else if (horarioArticulacion && horarioArticulacion.dia && horarioArticulacion.horaIngreso) {
        cleanArtList = [
          {
            id: horarioArticulacion.id || `h-art-${cargo.id}-${Date.now()}`,
            cargo_id: numCargoId,
            dia: horarioArticulacion.dia,
            horaIngreso: horarioArticulacion.horaIngreso,
            horaSalida: horarioArticulacion.horaSalida || horarioArticulacion.horaIngreso,
            articulacion: true,
          },
        ];
      }
    }

    try {
      const { error: updErr } = await supabase
        .from('cargos')
        .update({ tiene_art: tieneArticulacion })
        .eq('cargo_id', numCargoId);
      if (updErr) {
        return { success: false, error: updErr.message };
      }

      const { error: delErr } = await supabase
        .from('horarios_cargos')
        .delete()
        .eq('cargo_id', numCargoId);
      if (delErr) {
        return { success: false, error: delErr.message };
      }

      const rowsToInsert = [
        ...cleanRegular.map((h) => ({
          cargo_id: numCargoId,
          dia: h.dia,
          hora_desde: h.horaIngreso.length === 5 ? `${h.horaIngreso}:00` : h.horaIngreso,
          hora_hasta: h.horaSalida.length === 5 ? `${h.horaSalida}:00` : h.horaSalida,
          articulacion: false,
        })),
        ...cleanArtList.map((h) => ({
          cargo_id: numCargoId,
          dia: h.dia,
          hora_desde: h.horaIngreso.length === 5 ? `${h.horaIngreso}:00` : h.horaIngreso,
          hora_hasta: h.horaSalida.length === 5 ? `${h.horaSalida}:00` : h.horaSalida,
          articulacion: true,
        })),
      ];

      if (rowsToInsert.length > 0) {
        const { data: insertedRows, error: insErr } = await this.insertManyWithIdentityFallback(
          'horarios_cargos',
          'horario_id',
          rowsToInsert
        );

        if (insErr) {
          return { success: false, error: insErr.message };
        }

        if (insertedRows) {
          cargo.horarios = insertedRows
            .filter((h: any) => !h.articulacion)
            .map((h: any) => ({
              id: `horario-${h.horario_id}`,
              horario_id: h.horario_id,
              cargo_id: h.cargo_id,
              dia: h.dia,
              horaIngreso: (h.hora_desde || '').slice(0, 5),
              horaSalida: (h.hora_hasta || '').slice(0, 5),
              articulacion: false,
            }));
          const artDb = insertedRows.filter((h: any) => h.articulacion);
          cargo.horariosArticulacion = artDb.map((h: any) => ({
            id: `horario-${h.horario_id}`,
            horario_id: h.horario_id,
            cargo_id: h.cargo_id,
            dia: h.dia,
            horaIngreso: (h.hora_desde || '').slice(0, 5),
            horaSalida: (h.hora_hasta || '').slice(0, 5),
            articulacion: true,
          }));
          cargo.horarioArticulacion = cargo.horariosArticulacion[0];
        }
      } else {
        cargo.horarios = [];
        cargo.horarioArticulacion = undefined;
        cargo.horariosArticulacion = [];
      }

      cargo.tieneArticulacion = tieneArticulacion;
      cargo.tiene_art = tieneArticulacion;
      this.notifyListeners();

      return { success: true };
    } catch (err: any) {
      console.error('Error sincronizando horarios con Supabase:', err);
      return { success: false, error: err?.message || 'Error inesperado sincronizando horarios.' };
    }
  }

  public async saveBatchHorarios(
    updates: Array<{
      cargoId: string | number;
      horarios: Horario[];
      tieneArticulacion: boolean;
      horarioArticulacion?: Horario | null;
      horariosArticulacion?: Horario[];
    }>
  ): Promise<{ success: boolean; count: number }> {
    let successCount = 0;
    for (const item of updates) {
      const res = await this.saveCargoHorarios(
        item.cargoId,
        item.horarios,
        item.tieneArticulacion,
        item.horarioArticulacion,
        item.horariosArticulacion
      );
      if (res.success) successCount++;
    }
    return { success: true, count: successCount };
  }

  public async deleteCargo(id: string): Promise<void> {
    const puesto = this.puestos.find((p) => p.cargoId === id && p.agentesAsignados.length > 0);
    if (puesto) {
      throw new Error(
        'No es posible eliminar un cargo que tiene agentes asignados. Desasigne primero los agentes o desactive el cargo.'
      );
    }
    const cargoToDelete = this.cargos.find((c) => c.id === id);
    const numCargoId = cargoToDelete?.cargo_id || parseInt(id.replace(/\D/g, ''), 10);

    if (numCargoId && !isNaN(numCargoId)) {
      const { error: puErr } = await supabase
        .from('puestos')
        .update({ activo: false })
        .eq('cargo_id', numCargoId);
      if (puErr) {
        throw new Error(`Error al desactivar puesto en Supabase: ${puErr.message}`);
      }

      const { error: cgErr } = await supabase
        .from('cargos')
        .update({ activo: false })
        .eq('cargo_id', numCargoId);
      if (cgErr) {
        throw new Error(`Error al desactivar cargo en Supabase: ${cgErr.message}`);
      }
    }

    this.cargos = this.cargos.filter((c) => c.id !== id);
    this.puestos = this.puestos.filter((p) => p.cargoId !== id);
    this.notifyListeners();
  }

  // PUESTOS & ASIGNACIONES
  public getPuestos(): Puesto[] {
    return this.puestos;
  }

  public getPuestosCargos(): PuestoCargo[] {
    return this.puestosCargos;
  }

  public getPuestoByCargoId(cargoId: string): Puesto | null {
    return this.puestos.find((p) => p.cargoId === cargoId) || null;
  }

  public async getOrCreatePuestoForCargo(cargoId: string): Promise<Puesto> {
    const existing = this.puestos.find((p) => p.cargoId === cargoId);
    if (existing) return existing;

    const cargo = this.cargos.find((c) => c.id === cargoId);
    const numCargoId = cargo?.cargo_id || parseInt(cargoId.replace(/\D/g, ''), 10);
    if (!numCargoId || isNaN(numCargoId)) {
      throw new Error('Cargo no encontrado para crear puesto.');
    }

    const { data: insPuesto, error } = await this.insertWithIdentityFallback(
      'puestos',
      'puesto_id',
      { cargo_id: numCargoId, activo: true }
    );

    if (error || !insPuesto) {
      throw new Error(error?.message || 'Error al crear puesto en Supabase.');
    }

    const newPuesto: Puesto = {
      id: `puesto-${insPuesto.puesto_id}`,
      puesto_id: insPuesto.puesto_id,
      cargoId: `cargo-${numCargoId}`,
      cargo_id: numCargoId,
      agentesAsignados: [],
      activo: true,
      createdAt: insPuesto.created_at || new Date().toISOString(),
    };
    this.puestos.push(newPuesto);
    this.notifyListeners();
    return newPuesto;
  }

  public async assignAgentToPuesto(
    puestoId: string,
    agenteId: string,
    situacionRevista: SituacionRevista = 'Titular'
  ): Promise<Puesto> {
    const index = this.puestos.findIndex((p) => p.id === puestoId);
    if (index === -1) throw new Error('Puesto no encontrado.');

    const currentPuesto = this.puestos[index];
    const exists = currentPuesto.agentesAsignados.some((a) => a.agenteId === agenteId);
    if (exists) {
      throw new Error('El agente ya se encuentra asignado a este puesto.');
    }

    const numPuestoId = currentPuesto.puesto_id || parseInt(puestoId.replace(/\D/g, ''), 10);
    const agObj = this.agents.find((a) => a.id === agenteId);
    const numAgenteId = agObj?.agente_id || parseInt(agenteId.replace(/\D/g, ''), 10);

    if (!numPuestoId || isNaN(numPuestoId) || !numAgenteId || isNaN(numAgenteId)) {
      throw new Error('Identificadores inválidos de puesto o agente para Supabase.');
    }

    const nextOrden = currentPuesto.agentesAsignados.length + 1;
    const today = formatYMD(new Date());

    const { data: insPC, error } = await this.insertWithIdentityFallback(
      'puestos_cargos',
      'puestos_cargos_id',
      {
        puesto_id: numPuestoId,
        agente_id: numAgenteId,
        orden: nextOrden,
        sit_revista: situacionRevista,
        fecha_alta: today,
        activo: true,
      }
    );

    if (error || !insPC) {
      throw new Error(error?.message || 'Error al asignar agente en Supabase.');
    }

    currentPuesto.agentesAsignados.push({
      agenteId: `ag-${numAgenteId}`,
      orden: nextOrden,
      fechaAsignacion: today,
      situacionRevista,
    });

    this.puestosCargos.push({
      puestos_cargos_id: insPC.puestos_cargos_id,
      puesto_id: numPuestoId,
      agente_id: numAgenteId,
      orden: nextOrden,
      sit_revista: situacionRevista,
      fecha_alta: today,
      activo: true,
    });

    this.notifyListeners();
    return currentPuesto;
  }

  public async updatePuestoAssignment(
    puestoId: string,
    originalAgenteId: string,
    newAgenteId: string,
    situacionRevista: SituacionRevista,
    orden?: number
  ): Promise<Puesto> {
    const index = this.puestos.findIndex((p) => p.id === puestoId);
    if (index === -1) throw new Error('Puesto no encontrado.');

    const currentPuesto = this.puestos[index];
    if (
      newAgenteId !== originalAgenteId &&
      currentPuesto.agentesAsignados.some((a) => a.agenteId === newAgenteId)
    ) {
      throw new Error('El agente seleccionado ya se encuentra asignado en otra posición de este puesto.');
    }

    const numPuestoId = currentPuesto.puesto_id || parseInt(puestoId.replace(/\D/g, ''), 10);
    const origAgObj = this.agents.find((a) => a.id === originalAgenteId);
    const numOrigAgId = origAgObj?.agente_id || parseInt(originalAgenteId.replace(/\D/g, ''), 10);
    const newAgObj = this.agents.find((a) => a.id === newAgenteId);
    const numNewAgId = newAgObj?.agente_id || parseInt(newAgenteId.replace(/\D/g, ''), 10);

    if (
      !numPuestoId ||
      isNaN(numPuestoId) ||
      !numOrigAgId ||
      isNaN(numOrigAgId) ||
      !numNewAgId ||
      isNaN(numNewAgId)
    ) {
      throw new Error('Identificadores inválidos de puesto o agente para Supabase.');
    }

    let query = supabase
      .from('puestos_cargos')
      .update({
        agente_id: numNewAgId,
        sit_revista: situacionRevista,
      })
      .eq('puesto_id', numPuestoId)
      .eq('agente_id', numOrigAgId)
      .eq('activo', true);

    if (orden !== undefined) {
      query = query.eq('orden', orden);
    }

    const { error } = await query;
    if (error) {
      throw new Error(error.message || 'Error al actualizar la asignación en Supabase.');
    }

    const formattedNewAgId = `ag-${numNewAgId}`;
    currentPuesto.agentesAsignados = currentPuesto.agentesAsignados.map((a) => {
      const matchesAg = a.agenteId === originalAgenteId;
      const matchesOrd = orden === undefined || a.orden === orden;
      if (matchesAg && matchesOrd) {
        return {
          ...a,
          agenteId: formattedNewAgId,
          situacionRevista,
        };
      }
      return a;
    });

    this.puestosCargos = this.puestosCargos.map((pc) => {
      if (
        pc.puesto_id === numPuestoId &&
        pc.agente_id === numOrigAgId &&
        pc.activo !== false &&
        (orden === undefined || pc.orden === orden)
      ) {
        return {
          ...pc,
          agente_id: numNewAgId,
          sit_revista: situacionRevista,
        };
      }
      return pc;
    });

    this.notifyListeners();
    return currentPuesto;
  }

  public async removeAgentFromPuesto(puestoId: string, agenteId: string): Promise<Puesto> {
    const index = this.puestos.findIndex((p) => p.id === puestoId);
    if (index === -1) throw new Error('Puesto no encontrado.');

    const currentPuesto = this.puestos[index];
    const numPuestoId = currentPuesto.puesto_id || parseInt(puestoId.replace(/\D/g, ''), 10);
    const agObj = this.agents.find((a) => a.id === agenteId);
    const numAgenteId = agObj?.agente_id || parseInt(agenteId.replace(/\D/g, ''), 10);

    if (!numPuestoId || isNaN(numPuestoId) || !numAgenteId || isNaN(numAgenteId)) {
      throw new Error('Identificadores inválidos para desasignar agente en Supabase.');
    }

    const { error } = await supabase
      .from('puestos_cargos')
      .update({ activo: false })
      .eq('puesto_id', numPuestoId)
      .eq('agente_id', numAgenteId)
      .eq('activo', true);

    if (error) {
      throw new Error(error.message || 'Error al desasignar agente en Supabase.');
    }

    this.puestosCargos = this.puestosCargos.map((pc) =>
      pc.puesto_id === numPuestoId && pc.agente_id === numAgenteId ? { ...pc, activo: false } : pc
    );

    const remaining = currentPuesto.agentesAsignados
      .filter((a) => a.agenteId !== agenteId)
      .map((a, i) => ({ ...a, orden: i + 1 }));

    currentPuesto.agentesAsignados = remaining;

    // Re-indexar orden de los agentes restantes en Supabase
    await Promise.all(
      remaining.map(async (asig) => {
        const remAgId = parseInt(asig.agenteId.replace(/\D/g, ''), 10);
        if (!isNaN(remAgId)) {
          await supabase
            .from('puestos_cargos')
            .update({ orden: asig.orden })
            .eq('puesto_id', numPuestoId)
            .eq('agente_id', remAgId)
            .eq('activo', true);
        }
      })
    );

    this.notifyListeners();
    return currentPuesto;
  }

  public async reorderPuestoAgents(puestoId: string, orderedAgentIds: string[]): Promise<Puesto> {
    const index = this.puestos.findIndex((p) => p.id === puestoId);
    if (index === -1) throw new Error('Puesto no encontrado.');

    const currentPuesto = this.puestos[index];
    const numPuestoId = currentPuesto.puesto_id || parseInt(puestoId.replace(/\D/g, ''), 10);

    const newAssignments = orderedAgentIds.map((agId, i) => {
      const existing = currentPuesto.agentesAsignados.find((a) => a.agenteId === agId);
      return {
        agenteId: agId,
        orden: i + 1,
        fechaAsignacion: existing?.fechaAsignacion || formatYMD(new Date()),
        situacionRevista: existing?.situacionRevista || 'Titular',
      };
    });

    if (numPuestoId && !isNaN(numPuestoId)) {
      await Promise.all(
        orderedAgentIds.map(async (agId, idx) => {
          const numAgId = parseInt(agId.replace(/\D/g, ''), 10);
          if (!isNaN(numAgId)) {
            const { error } = await supabase
              .from('puestos_cargos')
              .update({ orden: idx + 1 })
              .eq('puesto_id', numPuestoId)
              .eq('agente_id', numAgId)
              .eq('activo', true);
            if (error) {
              console.error('Error reordenando agente en puestos_cargos:', error.message);
            }
          }
        })
      );
    }

    currentPuesto.agentesAsignados = newAssignments;
    this.notifyListeners();
    return currentPuesto;
  }

  // SOLICITUDES DE LICENCIAS
  public getRequests(): LicenseRequest[] {
    return [...this.requests].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  private async persistSolicitudHistory(
    req: LicenseRequest,
    prevStatus: LicenseStatus,
    newStatus: LicenseStatus,
    usuarioEmail: string,
    detalle: string
  ): Promise<void> {
    try {
      let solicitudNumericId = req.solicitud_licencia_id;
      if (!solicitudNumericId) {
        const { data: foundRow } = await supabase
          .from('solicitud_licencias')
          .select('solicitud_licencia_id')
          .eq('codigo', req.id)
          .limit(1)
          .maybeSingle();
        solicitudNumericId = foundRow?.solicitud_licencia_id;
        if (solicitudNumericId) req.solicitud_licencia_id = solicitudNumericId;
      }
      if (!solicitudNumericId) return;

      const payload: Record<string, any> = {
        solicitud_id: solicitudNumericId,
        estado_anterior: prevStatus,
        estado_nuevo: newStatus,
        usuario_email: usuarioEmail,
        detalle_cambio: (detalle || '').slice(0, 255),
        fecha: new Date().toISOString(),
      };

      const { error } = await supabase.from('solicitud_historiales').insert(payload);
      if (error) {
        // Fallback softly when schema hasn't added usuario_email or nullable usuario yet
        console.debug('solicitud_historiales insert notice:', error.message);
      }
    } catch {
      // Non-blocking history sync
    }
  }

  private async persistAuditLog(log: AuditLog): Promise<void> {
    try {
      await supabase.from('audit_logs').insert({
        action: log.action,
        target_request_id: log.targetRequestId || null,
        employee_number: log.employeeNumber || null,
        agent_name: log.agentName || null,
        reason: log.reason,
        usuario: log.usuario || null,
        created_at: log.timestamp,
      });
    } catch {
      // Non-blocking audit log sync
    }
  }

  public async getRequestsByEmployee(employeeNumber: string): Promise<LicenseRequest[]> {
    await this.initialize();
    await this.refreshRequestsFromSupabase(false);

    const trimmed = employeeNumber.trim().toLowerCase();
    const cleanDigits = trimmed.replace(/\D/g, '');
    const ag = this.agents.find((a) => {
      const aEmp = (a.employeeNumber || '').trim().toLowerCase();
      const aDni = (a.dni || '').trim().toLowerCase();
      return (
        (aEmp && aEmp === trimmed) ||
        (aDni && aDni === trimmed) ||
        (cleanDigits.length > 0 && aDni.replace(/\D/g, '') === cleanDigits) ||
        (cleanDigits.length > 0 && aEmp.replace(/\D/g, '') === cleanDigits)
      );
    });

    const list = this.requests
      .filter((r) => {
        if (r.status === 'Eliminada') return false;
        if (r.employeeNumber && r.employeeNumber.toLowerCase() === trimmed) return true;
        if (ag && ((ag.dni && r.agentDni === ag.dni) || (ag.employeeNumber && r.employeeNumber === ag.employeeNumber))) {
          return true;
        }
        return false;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return list;
  }

  public async createLicenseRequest(
    data: Omit<LicenseRequest, 'id' | 'createdAt' | 'status' | 'source' | 'historialEstados' | 'signatureDataUrl'> & {
      id?: string;
      signatureDataUrl?: string;
      initialStatus?: LicenseStatus;
      adminEmail?: string;
      statusDetail?: string;
      createdByAdmin?: boolean;
    }
  ): Promise<LicenseRequest> {
    const {
      initialStatus,
      adminEmail,
      statusDetail,
      createdByAdmin,
      signatureDataUrl,
      ...restData
    } = data;

    const codeId = restData.id || generateLicenseRequestCode();
    const targetStatus: LicenseStatus = initialStatus || 'Pendiente';
    const nowIso = new Date().toISOString();
    const actorEmail = (adminEmail || '').trim();
    const cleanStatusDetail = (statusDetail || '').trim();

    const initialHistory: HistorialEstadoSolicitud[] =
      createdByAdmin || targetStatus !== 'Pendiente'
        ? [
            {
              id: 'h-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
              estadoAnterior: 'Pendiente',
              estadoNuevo: targetStatus,
              fecha: nowIso,
              usuario: actorEmail || 'admin@cpem.edu.ar',
              detalle:
                cleanStatusDetail ||
                `Carga administrativa directa desde secretaría (estado inicial: ${targetStatus}).`,
            },
          ]
        : [];

    const newReq: LicenseRequest = {
      ...restData,
      postDescription: normalizeLegacyCargoText(restData.postDescription),
      signatureDataUrl: signatureDataUrl || '',
      id: codeId,
      status: targetStatus,
      createdAt: nowIso,
      source: 'Solicitud',
      historialEstados: initialHistory,
    };

    const empClean = (newReq.employeeNumber || '').trim().toLowerCase();
    const dniDigits = (newReq.agentDni || '').replace(/\D/g, '');
    let ag = this.agents.find(
      (a) =>
        (empClean && a.employeeNumber.trim().toLowerCase() === empClean) ||
        (dniDigits && a.dni.replace(/\D/g, '') === dniDigits)
    );
    if (!ag && (empClean || dniDigits)) {
      ag = (await this.verifyAgent(newReq.employeeNumber || newReq.agentDni)) || undefined;
    }
    if (!ag?.agente_id) {
      throw new Error('No se pudo identificar el agente en la base de datos de Supabase.');
    }

    let lt = this.licenseTypes.find((t) => t.id === newReq.licenseTypeId);
    if (lt?.isSyntheticPfSeed && !lt.tipo_licencia_id) {
      lt = await this.createLicenseType({
        ...lt,
        id: undefined as any,
        isSyntheticPfSeed: false,
      } as Omit<LicenseType, 'id'>);
      newReq.licenseTypeId = lt.id;
    }
    if (lt) {
      newReq.agentLicenseName = getAgentLicenseLabel(lt);
      newReq.pfTramiteCod = lt.pfTramiteCod;
      newReq.pfTipotramnro = lt.pfTipotramnro;
      newReq.pfLeyenda = lt.pfLeyenda;
    }
    const typeIdNum = lt?.tipo_licencia_id || parseInt(newReq.licenseTypeId.replace(/\D/g, ''), 10) || 1;
    const obligacionesNum =
      newReq.cantidadObligaciones ||
      parseInt(newReq.obligaciones || newReq.obligations || '1', 10) ||
      1;

    const puestosArray =
      newReq.postsSelection && newReq.postsSelection !== 'ALL'
        ? newReq.postsSelection
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : ['ALL'];

    const basePayload: Record<string, any> = {
      agente_id: ag.agente_id,
      tipo_licencia_id: typeIdNum,
      puestos_id: puestosArray,
      fecha_desde: newReq.dateFrom,
      fecha_hasta: newReq.dateTo,
      articulacion: newReq.isArticulation || false,
      obligaciones: obligacionesNum,
      detalle_solicitud: newReq.note || newReq.detail || '',
      codigo: newReq.id,
      estado: targetStatus,
      signature_data_url: newReq.signatureDriveUrl || newReq.signatureDataUrl || null,
      justificacion_url: newReq.justificationDriveUrl || newReq.justificationDataUrl || null,
      fecha_carga: newReq.createdAt,
    };

    if (cleanStatusDetail || targetStatus !== 'Pendiente') {
      basePayload.detalle_estado =
        cleanStatusDetail ||
        `Carga administrativa directa desde secretaría (${targetStatus}).`;
    }

    let res = await this.insertWithIdentityFallback(
      'solicitud_licencias',
      'solicitud_licencia_id',
      newReq.justificationName
        ? { ...basePayload, justificacion_nombre: newReq.justificationName }
        : basePayload
    );

    if (
      res.error &&
      newReq.justificationName &&
      String(res.error.message || '').toLowerCase().includes('justificacion_nombre')
    ) {
      res = await this.insertWithIdentityFallback(
        'solicitud_licencias',
        'solicitud_licencia_id',
        basePayload
      );
    }

    if (res.error) {
      throw new Error(`Error al guardar solicitud en Supabase: ${res.error.message}`);
    }

    if (res.data) {
      if (res.data.codigo) newReq.id = res.data.codigo;
      if (res.data.solicitud_licencia_id) {
        newReq.solicitud_licencia_id = res.data.solicitud_licencia_id;
      }
    }

    this.requests.unshift(newReq);

    if (initialHistory.length > 0) {
      await this.persistSolicitudHistory(
        newReq,
        'Pendiente',
        targetStatus,
        initialHistory[0].usuario,
        initialHistory[0].detalle
      );
    }

    const auditEntry: AuditLog = {
      id: 'log-' + Date.now(),
      action: 'CREACION_SOLICITUD',
      targetRequestId: newReq.id,
      employeeNumber: newReq.employeeNumber,
      agentName: newReq.agentName,
      reason: createdByAdmin
        ? `Licencia cargada desde dashboard (${targetStatus}) para ${newReq.postDescription}.${cleanStatusDetail ? ` ${cleanStatusDetail}` : ''}`
        : `Solicitud creada para ${newReq.postDescription}`,
      usuario: actorEmail || undefined,
      timestamp: nowIso,
    };
    this.auditLogs.unshift(auditEntry);
    this.persistAuditLog(auditEntry);

    this.notifyListeners();
    return newReq;
  }

  public updateLicenseRequest(id: string, updates: Partial<LicenseRequest>): LicenseRequest {
    const index = this.requests.findIndex((r) => r.id === id);
    if (index === -1) throw new Error('Solicitud no encontrada.');
    this.requests[index] = { ...this.requests[index], ...updates };

    const numId = parseInt(id.replace(/\D/g, ''), 10);
    const sbPayload: Record<string, any> = {};
    if (updates.status !== undefined) sbPayload.estado = updates.status;
    if (updates.note !== undefined || updates.detail !== undefined) {
      sbPayload.detalle_solicitud = updates.note || updates.detail;
    }

    if (Object.keys(sbPayload).length > 0) {
      const q = supabase.from('solicitud_licencias').update(sbPayload);
      const reqExec =
        !isNaN(numId) && numId > 0 && !id.startsWith('SOL-')
          ? q.or(`codigo.eq.${id},solicitud_licencia_id.eq.${numId}`)
          : q.eq('codigo', id);
      reqExec.then(({ error }) => {
        if (error) console.error('Supabase update solicitud_licencias error:', error.message);
      });
    }

    this.notifyListeners();
    return this.requests[index];
  }

  public updateRequestStatus(
    requestId: string,
    newStatus: LicenseStatus,
    usuarioEmail: string,
    detalleObservacion: string
  ): LicenseRequest {
    const index = this.requests.findIndex((r) => r.id === requestId);
    if (index === -1) throw new Error('Solicitud no encontrada.');

    const req = this.requests[index];
    const prevStatus = req.status;
    const cleanObs = detalleObservacion.trim() || 'Modificación de estado desde panel administrativo.';

    const historyEntry: HistorialEstadoSolicitud = {
      id: 'h-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      estadoAnterior: prevStatus,
      estadoNuevo: newStatus,
      fecha: new Date().toISOString(),
      usuario: usuarioEmail,
      detalle: cleanObs,
    };

    req.status = newStatus;
    if (!req.historialEstados) req.historialEstados = [];
    req.historialEstados.unshift(historyEntry);

    supabase
      .from('solicitud_licencias')
      .update({
        estado: newStatus,
        detalle_estado: cleanObs,
      })
      .eq('codigo', req.id)
      .then(({ error }) => {
        if (error) console.error('Supabase update solicitud_licencias error:', error.message);
      });

    this.persistSolicitudHistory(req, prevStatus, newStatus, usuarioEmail, cleanObs);

    const auditEntry: AuditLog = {
      id: 'log-' + Date.now(),
      action: 'CAMBIO_ESTADO',
      targetRequestId: req.id,
      employeeNumber: req.employeeNumber,
      agentName: req.agentName,
      reason: `Estado cambiado de ${prevStatus} a ${newStatus}. ${cleanObs}`,
      usuario: usuarioEmail,
      timestamp: new Date().toISOString(),
    };
    this.auditLogs.unshift(auditEntry);
    this.persistAuditLog(auditEntry);

    this.notifyListeners();
    return req;
  }

  public async justifyAuthorizedRequest(
    requestId: string,
    employeeNumber: string,
    file: { name: string; size: string; dataUrl: string; driveUrl?: string; driveFileId?: string },
    observacion?: string,
    agentDni?: string
  ): Promise<LicenseRequest> {
    await this.initialize();
    let index = this.requests.findIndex((r) => r.id === requestId);
    if (index === -1) {
      await this.refreshRequestsFromSupabase(false);
      index = this.requests.findIndex((r) => r.id === requestId);
    }
    if (index === -1) throw new Error('Solicitud no encontrada.');

    const req = this.requests[index];

    const cleanParam = (employeeNumber || '').trim().toLowerCase();
    const cleanDigits = cleanParam.replace(/\D/g, '');
    const dniParamDigits = (agentDni || '').replace(/\D/g, '');

    const reqEmp = (req.employeeNumber || '').trim().toLowerCase();
    const reqEmpDigits = reqEmp.replace(/\D/g, '');
    const reqDni = (req.agentDni || '').trim().toLowerCase();
    const reqDniDigits = reqDni.replace(/\D/g, '');

    const agentByParam = this.agents.find((a) => {
      const aEmp = (a.employeeNumber || '').trim().toLowerCase();
      const aDni = (a.dni || '').trim().toLowerCase();
      const aEmpDigits = aEmp.replace(/\D/g, '');
      const aDniDigits = aDni.replace(/\D/g, '');
      return (
        (cleanParam !== '' && (aEmp === cleanParam || aDni === cleanParam)) ||
        (cleanDigits !== '' && (aEmpDigits === cleanDigits || aDniDigits === cleanDigits)) ||
        (dniParamDigits !== '' && aDniDigits === dniParamDigits)
      );
    });

    const agentByReq = this.agents.find((a) => {
      const aEmp = (a.employeeNumber || '').trim().toLowerCase();
      const aDni = (a.dni || '').trim().toLowerCase();
      const aEmpDigits = aEmp.replace(/\D/g, '');
      const aDniDigits = aDni.replace(/\D/g, '');
      return (
        (reqEmp !== '' && (aEmp === reqEmp || aDni === reqEmp)) ||
        (reqDni !== '' && (aEmp === reqDni || aDni === reqDni)) ||
        (reqEmpDigits !== '' && (aEmpDigits === reqEmpDigits || aDniDigits === reqEmpDigits)) ||
        (reqDniDigits !== '' && (aEmpDigits === reqDniDigits || aDniDigits === reqDniDigits))
      );
    });

    const isDirectMatch =
      (cleanParam !== '' && (reqEmp === cleanParam || reqDni === cleanParam)) ||
      (cleanDigits !== '' && (reqEmpDigits === cleanDigits || reqDniDigits === cleanDigits)) ||
      (dniParamDigits !== '' && reqDniDigits === dniParamDigits);

    const isCrossAgentMatch =
      (agentByParam && agentByReq && (agentByParam.id === agentByReq.id || (agentByParam.dni && agentByParam.dni === agentByReq.dni))) ||
      (agentByParam &&
        ((agentByParam.employeeNumber && agentByParam.employeeNumber.trim().toLowerCase() === reqEmp) ||
          (agentByParam.dni && agentByParam.dni.trim().toLowerCase() === reqDni) ||
          (reqDniDigits !== '' && agentByParam.dni.replace(/\D/g, '') === reqDniDigits)));

    const isAdmin = authService.isAdminOrSuperadmin();

    if (!isDirectMatch && !isCrossAgentMatch && !isAdmin) {
      throw new Error('No tiene permisos para justificar esta solicitud.');
    }

    if (!isAdmin && req.status !== 'Autorizada') {
      throw new Error('Solo pueden justificarse solicitudes en estado Autorizada.');
    }

    const prevStatus = req.status;
    const justDetalle = observacion?.trim()
      ? `Comprobante de justificación adjuntado (${file.name}): ${observacion.trim()}`
      : `Comprobante de justificación adjuntado por el agente (${file.name}).`;

    // Use SECURITY DEFINER RPC first so non-admin portal agents can justify safely under RLS
    let rpcHandled = false;
    const { error: rpcError } = await supabase.rpc('justify_public_license_request', {
      p_codigo: req.id,
      p_employee_number: employeeNumber || req.employeeNumber || '',
      p_dni: agentDni || null,
      p_justificacion_url: file.driveUrl || file.dataUrl,
      p_justificacion_nombre: file.name,
      p_observacion: observacion?.trim() || '',
    });

    if (!rpcError) {
      rpcHandled = true;
    } else {
      const rpcMsg = String(rpcError.message || '').toLowerCase();
      const missingRpc =
        rpcMsg.includes('pgrst202') ||
        rpcMsg.includes('could not find the function') ||
        rpcMsg.includes('does not exist');
      if (!missingRpc) {
        throw new Error(rpcError.message || 'No se pudo justificar la solicitud.');
      }

      const baseJustUpdate = {
        estado: 'Justificada',
        justificacion_url: file.driveUrl || file.dataUrl,
        detalle_estado: observacion?.trim() || `Comprobante adjuntado (${file.name})`,
      };

      let { error } = await supabase
        .from('solicitud_licencias')
        .update({ ...baseJustUpdate, justificacion_nombre: file.name })
        .eq('codigo', req.id);

      if (error && String(error.message || '').toLowerCase().includes('justificacion_nombre')) {
        const retry = await supabase
          .from('solicitud_licencias')
          .update(baseJustUpdate)
          .eq('codigo', req.id);
        error = retry.error;
      }

      if (error) {
        throw new Error(`Error al guardar la justificación: ${error.message}`);
      }
    }

    req.justificationName = file.name;
    req.justificationDataUrl = file.driveUrl || file.dataUrl;
    req.justificationDriveUrl = file.driveUrl;
    req.justificationDriveFileId = file.driveFileId;
    req.status = 'Justificada';

    const historyEntry: HistorialEstadoSolicitud = {
      id: 'h-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
      estadoAnterior: prevStatus,
      estadoNuevo: 'Justificada',
      fecha: new Date().toISOString(),
      usuario: `Agente Leg. ${req.employeeNumber || employeeNumber}`,
      detalle: justDetalle,
    };

    if (!req.historialEstados) req.historialEstados = [];
    req.historialEstados.unshift(historyEntry);

    if (!rpcHandled) {
      this.persistSolicitudHistory(
        req,
        prevStatus,
        'Justificada',
        `Agente Leg. ${req.employeeNumber || employeeNumber}`,
        justDetalle
      );
    }

    const auditEntry: AuditLog = {
      id: 'log-' + Date.now(),
      action: 'CAMBIO_ESTADO',
      targetRequestId: req.id,
      employeeNumber: req.employeeNumber,
      agentName: req.agentName,
      reason: `El agente adjuntó comprobante de justificación (${file.name}). Estado actualizado a Justificada.`,
      usuario: `Agente Leg. ${req.employeeNumber || employeeNumber}`,
      timestamp: new Date().toISOString(),
    };
    this.auditLogs.unshift(auditEntry);
    if (!rpcHandled) {
      this.persistAuditLog(auditEntry);
    }

    this.notifyListeners();
    return req;
  }

  public bulkUpdateStatus(
    requestIds: string[],
    newStatus: LicenseStatus,
    usuarioEmail: string,
    detalleObservacion: string
  ): { updatedCount: number } {
    let count = 0;
    const bulkDetalle = `Modificación masiva: ${detalleObservacion || 'Cambio por lote de solicitudes.'}`;
    for (const id of requestIds) {
      const index = this.requests.findIndex((r) => r.id === id);
      if (index !== -1) {
        const req = this.requests[index];
        const prevStatus = req.status;

        const historyEntry: HistorialEstadoSolicitud = {
          id: 'h-' + Date.now() + '-' + count,
          estadoAnterior: prevStatus,
          estadoNuevo: newStatus,
          fecha: new Date().toISOString(),
          usuario: usuarioEmail,
          detalle: bulkDetalle,
        };

        req.status = newStatus;
        if (!req.historialEstados) req.historialEstados = [];
        req.historialEstados.unshift(historyEntry);
        this.persistSolicitudHistory(req, prevStatus, newStatus, usuarioEmail, bulkDetalle);
        count++;
      }
    }

    supabase
      .from('solicitud_licencias')
      .update({
        estado: newStatus,
        detalle_estado: detalleObservacion || 'Modificación masiva de estado',
      })
      .in('codigo', requestIds)
      .then(({ error }) => {
        if (error) console.error('Supabase bulk update error:', error.message);
      });

    const auditEntry: AuditLog = {
      id: 'log-' + Date.now(),
      action: 'MODIFICACION_MASIVA',
      reason: `Se modificó en lote el estado de ${count} solicitudes a "${newStatus}". Detalle: ${detalleObservacion}`,
      usuario: usuarioEmail,
      timestamp: new Date().toISOString(),
    };
    this.auditLogs.unshift(auditEntry);
    this.persistAuditLog(auditEntry);

    this.notifyListeners();
    return { updatedCount: count };
  }

  public async deleteLicenseRequest(
    requestId: string,
    employeeNumber: string,
    reason: string,
    agentDni?: string
  ): Promise<boolean> {
    const index = this.requests.findIndex((r) => r.id === requestId);
    if (index === -1) throw new Error('La solicitud no fue encontrada.');

    const req = this.requests[index];
    if (req.status !== 'Pendiente' && req.status !== 'Rechazada') {
      throw new Error(`No se permite eliminar solicitudes en estado "${req.status}".`);
    }

    const isAdmin = authService.isAdminOrSuperadmin();
    const cleanParam = (employeeNumber || '').trim().toLowerCase();
    const cleanDigits = cleanParam.replace(/\D/g, '');
    const dniParamDigits = (agentDni || '').replace(/\D/g, '');

    const reqEmp = (req.employeeNumber || '').trim().toLowerCase();
    const reqEmpDigits = reqEmp.replace(/\D/g, '');
    const reqDni = (req.agentDni || '').trim().toLowerCase();
    const reqDniDigits = reqDni.replace(/\D/g, '');

    const matchesCaller =
      (cleanParam !== '' && (reqEmp === cleanParam || reqDni === cleanParam)) ||
      (cleanDigits !== '' && (reqEmpDigits === cleanDigits || reqDniDigits === cleanDigits)) ||
      (dniParamDigits !== '' && reqDniDigits === dniParamDigits);

    if (!isAdmin && !matchesCaller) {
      throw new Error('No posee permisos para eliminar una solicitud de otro agente.');
    }

    const prevStatus = req.status;
    const deletedAt = new Date().toISOString();
    const cleanReason = reason?.trim() || 'Eliminada por el agente';
    let rpcHandled = false;

    const { error: rpcError } = await supabase.rpc('delete_public_license_request', {
      p_codigo: requestId,
      p_employee_number: employeeNumber || '',
      p_dni: agentDni || null,
      p_reason: cleanReason,
    });

    if (!rpcError) {
      rpcHandled = true;
    } else {
      const rpcMsg = String(rpcError.message || '').toLowerCase();
      const missingRpc =
        rpcMsg.includes('pgrst202') ||
        rpcMsg.includes('could not find the function') ||
        rpcMsg.includes('does not exist');
      if (!missingRpc) {
        throw new Error(rpcError.message || 'No se pudo eliminar la solicitud.');
      }

      const { error } = await supabase
        .from('solicitud_licencias')
        .update({
          estado: 'Eliminada',
          deleted_at: deletedAt,
          detalle_estado: cleanReason,
        })
        .eq('codigo', requestId)
        .in('estado', ['Pendiente', 'Rechazada']);

      if (error) {
        throw new Error(`Error al eliminar solicitud en Supabase: ${error.message}`);
      }
    }

    req.status = 'Eliminada';
    req.deletedAt = deletedAt;
    if (!rpcHandled) {
      this.persistSolicitudHistory(
        req,
        prevStatus,
        'Eliminada',
        `Agente Leg. ${req.employeeNumber || employeeNumber}`,
        cleanReason
      );
    }

    const auditEntry: AuditLog = {
      id: 'log-' + Date.now(),
      action: 'ELIMINACION_SOLICITUD',
      targetRequestId: requestId,
      employeeNumber: req.employeeNumber,
      agentName: req.agentName,
      reason: cleanReason,
      timestamp: deletedAt,
    };
    this.auditLogs.unshift(auditEntry);
    if (!rpcHandled) {
      this.persistAuditLog(auditEntry);
    }

    this.notifyListeners();
    return true;
  }

  public getRequestsWithJustifications(): LicenseRequest[] {
    return this.requests.filter(
      (r) =>
        (Boolean(r.justificationName) ||
          Boolean(r.justificationDataUrl) ||
          Boolean(r.justificationDriveUrl) ||
          Boolean(r.justificationDriveFileId)) &&
        r.status !== 'Eliminada'
    );
  }

  public deleteJustificationFiles(
    requestIds: string[],
    superadminEmail: string,
    reason: string = 'Eliminación administrativa de comprobantes por Superadmin',
    deleteWholeRequest: boolean = false
  ): { deletedCount: number; affectedRequests: LicenseRequest[] } {
    let count = 0;
    const affected: LicenseRequest[] = [];

    for (const id of requestIds) {
      const req = this.requests.find((r) => r.id === id);
      if (
        req &&
        (req.justificationName ||
          req.justificationDataUrl ||
          req.justificationDriveUrl ||
          req.justificationDriveFileId)
      ) {
        const fileName = req.justificationName || 'comprobante_adjunto';
        const prevStatus = req.status;

        if (deleteWholeRequest) {
          req.status = 'Eliminada';
          req.deletedAt = new Date().toISOString();
          req.justificationName = undefined;
          req.justificationDataUrl = undefined;
          req.justificationDriveUrl = undefined;
          req.justificationDriveFileId = undefined;
        } else {
          req.justificationName = undefined;
          req.justificationDataUrl = undefined;
          req.justificationDriveUrl = undefined;
          req.justificationDriveFileId = undefined;
          if (req.status === 'Justificada') {
            req.status = 'Autorizada';
          }
        }

        supabase
          .from('solicitud_licencias')
          .update({
            justificacion_url: null,
            estado: req.status,
            deleted_at: deleteWholeRequest ? req.deletedAt : null,
            detalle_estado: reason,
          })
          .eq('codigo', req.id)
          .then(({ error }) => {
            if (error) console.error('Supabase deleteJustificationFiles error:', error.message);
          });

        const historyEntry: HistorialEstadoSolicitud = {
          id: 'h-' + Date.now() + '-' + count,
          estadoAnterior: prevStatus,
          estadoNuevo: req.status,
          fecha: new Date().toISOString(),
          usuario: superadminEmail,
          detalle: deleteWholeRequest
            ? `Solicitud y comprobante "${fileName}" eliminados por Superadmin. Motivo: ${reason}`
            : `Comprobante adjunto "${fileName}" eliminado por Superadmin. Motivo: ${reason}`,
        };

        if (!req.historialEstados) req.historialEstados = [];
        req.historialEstados.unshift(historyEntry);

        this.auditLogs.unshift({
          id: 'log-' + Date.now() + '-' + count,
          action: 'ELIMINACION_ADJUNTO',
          targetRequestId: req.id,
          employeeNumber: req.employeeNumber,
          agentName: req.agentName,
          reason: `Archivo adjunto "${fileName}" eliminado por ${superadminEmail}. Motivo: ${reason}${
            deleteWholeRequest ? ' (Solicitud eliminada)' : ''
          }`,
          usuario: superadminEmail,
          timestamp: new Date().toISOString(),
        });

        count++;
        affected.push(req);
      }
    }

    if (count > 0) {
      this.notifyListeners();
    }

    return { deletedCount: count, affectedRequests: affected };
  }

  // SISO IMPORT
  public getSisoLicenses(): SisoLicense[] {
    return this.sisoLicenses;
  }

  public getSisoImports(): SisoImportHistory[] {
    return this.sisoImports;
  }

  public doesLicenseCoverPost(
    info: { postsSelection?: string },
    cargo?: Pick<Cargo, 'id' | 'cargo_id'> | null,
    puesto?: Pick<Puesto, 'id' | 'puesto_id'> | null
  ): boolean {
    const sel = (info.postsSelection || 'ALL').trim();
    if (!sel || sel.toUpperCase() === 'ALL') return true;
    if (!cargo && !puesto) return true;

    const tokens = sel
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);
    if (tokens.length === 0 || tokens.some((t) => t.toUpperCase() === 'ALL')) return true;

    if (puesto) {
      if (puesto.id && tokens.includes(puesto.id)) return true;
      if (puesto.puesto_id !== undefined && tokens.includes(String(puesto.puesto_id))) return true;
    }

    if (cargo) {
      if (cargo.id && tokens.includes(cargo.id)) return true;
      if (!puesto && cargo.cargo_id !== undefined && tokens.includes(String(cargo.cargo_id))) {
        return true;
      }
    }

    return false;
  }

  public getActiveLicensesListMap(referenceDate?: string): Map<
    string,
    Array<{
      id: string;
      source: 'Solicitud' | 'SISO';
      licenseType: string;
      dateFrom: string;
      dateTo: string;
      status: string;
      postsSelection: string;
    }>
  > {
    const today = referenceDate || formatYMD(new Date());
    const map = new Map<
      string,
      Array<{
        id: string;
        source: 'Solicitud' | 'SISO';
        licenseType: string;
        dateFrom: string;
        dateTo: string;
        status: string;
        postsSelection: string;
      }>
    >();

    const pushEntry = (
      key: string,
      info: {
        id: string;
        source: 'Solicitud' | 'SISO';
        licenseType: string;
        dateFrom: string;
        dateTo: string;
        status: string;
        postsSelection: string;
      }
    ) => {
      if (!key || key === '0') return;
      const list = map.get(key);
      if (!list) {
        map.set(key, [info]);
      } else if (!list.some((item) => item.id === info.id)) {
        list.push(info);
      }
    };

    for (const r of this.requests) {
      if (['Autorizada', 'Justificada', 'Completada', 'Descuento', 'Pendiente'].includes(r.status)) {
        const normFrom = normalizeSisoDate(r.dateFrom);
        const normTo = normalizeSisoDate(r.dateTo);
        if (normFrom && normTo && normFrom <= today && normTo >= today) {
          const info = {
            id: `sol:${r.id}`,
            source: r.source,
            licenseType: `${r.licenseTypeCode} - ${r.licenseTypeName}`,
            dateFrom: normFrom,
            dateTo: normTo,
            status: r.status,
            postsSelection: (r.postsSelection || 'ALL').trim() || 'ALL',
          };
          if (r.employeeNumber) pushEntry(r.employeeNumber.trim().toLowerCase(), info);
          if (r.agentDni) pushEntry(r.agentDni.replace(/\D/g, ''), info);
        }
      }
    }

    for (const s of this.sisoLicenses) {
      const normFrom = normalizeSisoDate(String(s.desde || s.fecha_desde || ''));
      const normTo = normalizeSisoDate(String(s.hasta || s.fecha_hasta || ''));
      if (!normFrom || !normTo) continue;

      if (normFrom <= today && normTo >= today) {
        const codePart = String(s.codLicencia || s.cod_licencia || '').trim();
        const tipoPart = String(s.tipo || '').trim();
        const licenseType = [codePart, tipoPart].filter(Boolean).join(' - ') || 'Licencia Médica SISO';

        const info = {
          id: `siso:${s.siso_id ?? s.id}`,
          source: 'SISO' as const,
          licenseType,
          dateFrom: normFrom,
          dateTo: normTo,
          status: String(s.justifica || 'SISO').trim(),
          postsSelection: 'ALL',
        };

        const rawLegajo = String(s.nro_empleado ?? s.nroEmpleado ?? '').trim().toLowerCase();
        const rawDni = String(s.dni || '').replace(/\D/g, '');
        if (rawLegajo) pushEntry(rawLegajo, info);
        if (rawDni) pushEntry(rawDni, info);
      }
    }

    return map;
  }

  public getActiveLicenseForAgent(
    activeLicensesListMap: Map<
      string,
      Array<{
        id: string;
        source: 'Solicitud' | 'SISO';
        licenseType: string;
        dateFrom: string;
        dateTo: string;
        status: string;
        postsSelection: string;
      }>
    >,
    agent?: Pick<Agent, 'id' | 'employeeNumber' | 'legajo' | 'dni'> | null,
    cargo?: Pick<Cargo, 'id' | 'cargo_id'> | null,
    puesto?: Pick<Puesto, 'id' | 'puesto_id'> | null
  ) {
    if (!agent) return null;
    const candidateKeys = [
      agent.employeeNumber ? agent.employeeNumber.trim().toLowerCase() : '',
      agent.legajo ? String(agent.legajo).trim().toLowerCase() : '',
      agent.dni ? agent.dni.replace(/\D/g, '') : '',
      agent.id || '',
    ].filter((k) => Boolean(k) && k !== '0');

    const seenIds = new Set<string>();
    const matches: Array<{
      id: string;
      source: 'Solicitud' | 'SISO';
      licenseType: string;
      dateFrom: string;
      dateTo: string;
      status: string;
      postsSelection: string;
    }> = [];

    for (const key of candidateKeys) {
      const entries = activeLicensesListMap.get(key);
      if (!entries) continue;
      for (const entry of entries) {
        if (seenIds.has(entry.id)) continue;
        seenIds.add(entry.id);
        if (this.doesLicenseCoverPost(entry, cargo, puesto)) {
          matches.push(entry);
        }
      }
    }

    if (matches.length === 0) return null;

    matches.sort((a, b) => {
      const aPend = a.source === 'Solicitud' && a.status === 'Pendiente' ? 1 : 0;
      const bPend = b.source === 'Solicitud' && b.status === 'Pendiente' ? 1 : 0;
      if (aPend !== bPend) return aPend - bPend;
      const aSiso = a.source === 'SISO' ? 0 : 1;
      const bSiso = b.source === 'SISO' ? 0 : 1;
      if (aSiso !== bSiso) return aSiso - bSiso;
      return b.dateTo.localeCompare(a.dateTo);
    });

    return matches[0];
  }

  public getActiveLicensesMap(referenceDate?: string): Map<
    string,
    {
      source: 'Solicitud' | 'SISO';
      licenseType: string;
      dateFrom: string;
      dateTo: string;
      status: string;
    }
  > {
    const listMap = this.getActiveLicensesListMap(referenceDate);
    const map = new Map<
      string,
      {
        source: 'Solicitud' | 'SISO';
        licenseType: string;
        dateFrom: string;
        dateTo: string;
        status: string;
      }
    >();

    for (const [key, list] of listMap.entries()) {
      if (list.length === 0) continue;
      let best = list[0];
      for (const item of list) {
        if (item.dateTo > best.dateTo) {
          best = item;
        }
      }
      map.set(key, {
        source: best.source,
        licenseType: best.licenseType,
        dateFrom: best.dateFrom,
        dateTo: best.dateTo,
        status: best.status,
      });
    }

    return map;
  }

  public getSisoLicensesByAgent(query: { dni?: string; nroEmpleado?: string }): SisoLicense[] {
    const dniClean = query.dni ? query.dni.replace(/\D/g, '') : '';
    const legajoClean = query.nroEmpleado ? query.nroEmpleado.trim().toLowerCase() : '';
    if (!dniClean && !legajoClean) return [];

    return this.sisoLicenses.filter((s) => {
      const sDni = (s.dni || '').replace(/\D/g, '');
      const sLegajo = ((s.nro_empleado ?? s.nroEmpleado ?? '') + '').trim().toLowerCase();
      return (dniClean && sDni === dniClean) || (legajoClean && sLegajo === legajoClean);
    });
  }

  public async querySisoLicensesByAgent(query: {
    dni?: string;
    nroEmpleado?: string;
  }): Promise<SisoLicense[]> {
    const dniClean = query.dni ? String(query.dni).replace(/\D/g, '') : '';
    const legajoClean = query.nroEmpleado ? String(query.nroEmpleado).trim() : '';
    if (!dniClean && !legajoClean) return [];

    try {
      let q = supabase.from('siso_licencias').select('*');
      if (dniClean && legajoClean) {
        q = q.or(`dni.eq.${dniClean},nro_empleado.eq.${legajoClean}`);
      } else if (dniClean) {
        q = q.eq('dni', dniClean);
      } else {
        q = q.eq('nro_empleado', legajoClean);
      }

      const { data: dbSiso, error } = await q.order('siso_id', { ascending: false });
      if (!error && dbSiso) {
        const seenSisoKeys = new Set<string>();
        const mapped: SisoLicense[] = [];
        for (const s of dbSiso as any[]) {
          const dedupKey = `${String(s.id ?? '').trim()}|${String(s.nro_empleado ?? '').trim()}|${String(s.fecha_desde ?? '').trim()}|${String(s.fecha_hasta ?? '').trim()}`;
          if (seenSisoKeys.has(dedupKey)) continue;
          seenSisoKeys.add(dedupKey);
          mapped.push({
            id: s.id,
            siso_id: s.siso_id,
            nro_empleado: s.nro_empleado,
            nroEmpleado: s.nro_empleado,
            dni: s.dni,
            nombre: s.nombre,
            email: s.email,
            tipo: s.tipo,
            carga: s.carga,
            fecha_desde: s.fecha_desde,
            fecha_hasta: s.fecha_hasta,
            desde: s.fecha_desde,
            hasta: s.fecha_hasta,
            dias: s.dias,
            justifica: s.justifica,
            cod_licencia: s.cod_licencia ? String(s.cod_licencia) : '',
            codLicencia: s.cod_licencia ? String(s.cod_licencia) : '',
            fecha_alta: s.fecha_alta,
            fechaAlta: s.fecha_alta,
            auditor: s.auditor,
            patologia: s.patologia,
            fecha_auditoria: s.fecha_auditoria,
            fechaAuditoria: s.fecha_auditoria,
            medico_interviniente: s.medico_interviniente,
            medicoInterviniente: s.medico_interviniente,
            matricula_medico_interviniente: s.matricula_medico_interviniente,
            matriculaMedicoInterviniente: s.matricula_medico_interviniente,
            establecimientos_o_sector: s.establecimientos_o_sector,
            establecimientosOSector: s.establecimientos_o_sector,
            fechaImportacion: s.created_at || new Date().toISOString(),
            importId: 'import-supabase',
          });
        }
        return mapped;
      }
    } catch (e) {
      console.warn('Error querying SISO from Supabase:', e);
    }

    return this.getSisoLicensesByAgent(query);
  }

  private getSiso30DayCutoffYMD(): string {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return formatYMD(d);
  }

  private isSisoWithin30Days(
    dates: {
      desde?: string;
      hasta?: string;
      carga?: string;
      fechaAuditoria?: string;
    },
    cutoffYMD: string
  ): boolean {
    const candidates = [
      normalizeSisoDate(dates.hasta || ''),
      normalizeSisoDate(dates.desde || ''),
      normalizeSisoDate(dates.carga || ''),
      normalizeSisoDate(dates.fechaAuditoria || ''),
    ];
    return candidates.some((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= cutoffYMD);
  }

  private buildSisoIndexMaps(): {
    byId: Map<string, number>;
    byAgentDates: Map<string, number>;
  } {
    const byId = new Map<string, number>();
    const byAgentDates = new Map<string, number>();

    for (let i = 0; i < this.sisoLicenses.length; i++) {
      const lic = this.sisoLicenses[i];
      const idStr = String(lic.id ?? '').trim();
      if (idStr && !byId.has(idStr)) byId.set(idStr, i);

      const sisoIdStr =
        lic.siso_id !== undefined && lic.siso_id !== null ? String(lic.siso_id).trim() : '';
      if (sisoIdStr && !byId.has(sisoIdStr)) byId.set(sisoIdStr, i);

      const emp = String(lic.nroEmpleado || lic.nro_empleado || '').trim();
      const d = normalizeSisoDate(String(lic.desde || lic.fecha_desde || ''));
      const h = normalizeSisoDate(String(lic.hasta || lic.fecha_hasta || ''));
      if (emp && d && h) {
        const key = `${emp}|${d}|${h}`;
        if (!byAgentDates.has(key)) byAgentDates.set(key, i);
      }
    }

    return { byId, byAgentDates };
  }

  private hasSisoRecordChanged(existing: SisoLicense, incoming: SisoLicense): boolean {
    const normStr = (v: unknown) => String(v ?? '').trim();
    const normUpper = (v: unknown) => String(v ?? '').trim().toUpperCase();
    const normCod = (v: unknown) => {
      const raw = String(v ?? '').trim();
      if (!raw) return '';
      const parsed = parseInt(raw, 10);
      return !isNaN(parsed) ? String(parsed) : raw.toUpperCase();
    };
    const normDias = (v: unknown) => {
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? String(n) : normStr(v);
    };

    if (normUpper(existing.justifica) !== normUpper(incoming.justifica)) return true;
    if (
      normCod(existing.codLicencia ?? existing.cod_licencia) !==
      normCod(incoming.codLicencia ?? incoming.cod_licencia)
    ) {
      return true;
    }
    if (
      normalizeSisoDate(String(existing.desde || existing.fecha_desde || '')) !==
      normalizeSisoDate(String(incoming.desde || incoming.fecha_desde || ''))
    ) {
      return true;
    }
    if (
      normalizeSisoDate(String(existing.hasta || existing.fecha_hasta || '')) !==
      normalizeSisoDate(String(incoming.hasta || incoming.fecha_hasta || ''))
    ) {
      return true;
    }
    if (normDias(existing.dias) !== normDias(incoming.dias)) return true;
    if (normStr(existing.auditor) !== normStr(incoming.auditor)) return true;
    if (normStr(existing.patologia) !== normStr(incoming.patologia)) return true;
    if (
      normalizeSisoDate(String(existing.fechaAuditoria || existing.fecha_auditoria || '')) !==
      normalizeSisoDate(String(incoming.fechaAuditoria || incoming.fecha_auditoria || ''))
    ) {
      return true;
    }
    if (
      normStr(existing.medicoInterviniente ?? existing.medico_interviniente) !==
      normStr(incoming.medicoInterviniente ?? incoming.medico_interviniente)
    ) {
      return true;
    }
    if (
      normStr(
        existing.matriculaMedicoInterviniente ?? existing.matricula_medico_interviniente
      ) !==
      normStr(
        incoming.matriculaMedicoInterviniente ?? incoming.matricula_medico_interviniente
      )
    ) {
      return true;
    }
    if (normUpper(existing.tipo) !== normUpper(incoming.tipo)) return true;
    if (normStr(existing.nombre) !== normStr(incoming.nombre)) return true;
    if (normStr(existing.email) !== normStr(incoming.email)) return true;
    if (normStr(existing.dni) !== normStr(incoming.dni)) return true;

    return false;
  }

  public analyzeSisoCsv(csvText: string): {
    valid: boolean;
    detected: number;
    newCount: number;
    updateCount: number;
    skippedCount: number;
    cutoffDate: string;
    errors: string[];
    warnings: string[];
    delimiter: string;
    previewRows: Array<{
      id: string;
      nombre: string;
      nroEmpleado: string;
      dni: string;
      tipo: string;
      desde: string;
      hasta: string;
      dias: number;
      justifica: string;
      codLicencia: string;
      isExisting: boolean;
    }>;
  } {
    const cutoffDate = this.getSiso30DayCutoffYMD();
    const { headers, dataRows, delimiter, isHeaderAutoAssigned } = preprocessSisoCsv(csvText);

    if (dataRows.length === 0) {
      return {
        valid: false,
        detected: 0,
        newCount: 0,
        updateCount: 0,
        skippedCount: 0,
        cutoffDate,
        errors: ['El archivo o texto no posee registros de datos suficientes para procesar.'],
        warnings: [],
        delimiter: ';',
        previewRows: [],
      };
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!isHeaderAutoAssigned) {
      const requiredConcepts = [
        { label: 'ID', keys: ['ID', 'NRO TRAMITE', 'ID SISO'] },
        { label: 'NRO EMPLEADO', keys: ['NRO EMPLEADO', 'LEGAJO', 'EMPLEADO'] },
        { label: 'DESDE', keys: ['DESDE', 'FECHA DESDE', 'INICIO'] },
        { label: 'HASTA', keys: ['HASTA', 'FECHA HASTA', 'FIN'] },
      ];

      const missing = requiredConcepts.filter(
        (req) => !headers.some((h) => req.keys.some((k) => cleanHeaderKey(k) === h || h.includes(cleanHeaderKey(k))))
      );

      if (missing.length > 0) {
        errors.push(`Columnas requeridas faltantes en el reporte SISO: ${missing.map((m) => m.label).join(', ')}`);
        return {
          valid: false,
          detected: 0,
          newCount: 0,
          updateCount: 0,
          skippedCount: 0,
          cutoffDate,
          errors,
          warnings,
          delimiter,
          previewRows: [],
        };
      }
    }

    const { byId, byAgentDates } = this.buildSisoIndexMaps();
    const seenIdsInCsv = new Set<string>();
    const seenAgentDatesInCsv = new Set<string>();

    let detected = 0;
    let newCount = 0;
    let updateCount = 0;
    let skippedCount = 0;
    const previewRows: Array<{
      id: string;
      nombre: string;
      nroEmpleado: string;
      dni: string;
      tipo: string;
      desde: string;
      hasta: string;
      dias: number;
      justifica: string;
      codLicencia: string;
      isExisting: boolean;
    }> = [];

    for (let i = 0; i < dataRows.length; i++) {
      const line = dataRows[i];
      if (!line.trim()) continue;

      const values = parseCSVLine(line, delimiter);
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = values[idx] !== undefined ? values[idx] : '';
      });

      const sisoId = getField(row, 'ID', 'ID SISO', 'NRO TRAMITE') || `siso-gen-${i + 1}`;
      const nroEmpleado = getField(row, 'NRO EMPLEADO', 'LEGAJO', 'EMPLEADO');
      const dni = getField(row, 'DNI', 'DOCUMENTO').replace(/\D/g, '');
      const nombre = getField(row, 'NOMBRE', 'APELLIDO Y NOMBRE', 'NOMBRE Y APELLIDO', 'AGENTE') || 'Sin Nombre';
      const email = getField(row, 'EMAIL', 'CORREO', 'MAIL');
      const rawCarga = getField(row, 'CARGA', 'FECHA CARGA');
      const rawDesde = getField(row, 'DESDE', 'FECHA DESDE', 'INICIO');
      const rawHasta = getField(row, 'HASTA', 'FECHA HASTA', 'FIN');
      const desde = normalizeSisoDate(rawDesde);
      const hasta = normalizeSisoDate(rawHasta);

      if (!sisoId || !desde || !hasta) {
        warnings.push(`Fila ${i + 1}: Datos incompletos (requiere ID, DESDE, HASTA).`);
        continue;
      }

      detected++;

      const agentDateKey = nroEmpleado.trim() ? `${nroEmpleado.trim()}|${desde}|${hasta}` : '';
      if (seenIdsInCsv.has(sisoId) || (agentDateKey && seenAgentDatesInCsv.has(agentDateKey))) {
        skippedCount++;
        continue;
      }
      seenIdsInCsv.add(sisoId);
      if (agentDateKey) seenAgentDatesInCsv.add(agentDateKey);

      const rawDias = getField(row, 'DIAS', 'CANTIDAD DIAS', 'DIAS TOTALES');
      const diasParsed = parseInt(rawDias, 10);
      const dias = !isNaN(diasParsed) && diasParsed > 0 ? diasParsed : calculateDaysBetween(desde, hasta);

      const justifica = getField(row, 'JUSTIFICA', 'ESTADO', 'JUSTIFICADO', 'AUDITORIA') || 'SIN AUDITAR';
      const codLicencia =
        getField(row, 'COD LICENCIA', 'CODIGO LICENCIA', 'CODIGO', 'ARTICULO') ||
        '7000 - PENDIENTE DE AUDITAR MEDICINA LABORAL';
      const tipo = getField(row, 'TIPO', 'TIPO LICENCIA') || 'ENFERMEDAD';
      const auditor = getField(row, 'AUDITOR', 'MEDICO AUDITOR');
      const patologia = getField(row, 'PATOLOGIA', 'DIAGNOSTICO', 'CIE10');
      const rawFechaAuditoria = getField(row, 'FECHA AUDITORIA');
      const medicoInterviniente = getField(row, 'MEDICO_INTERVINIENTE', 'MEDICO INTERVINIENTE', 'MEDICO');
      const matriculaMedicoInterviniente = getField(
        row,
        'MATRICULA_MEDICO_INTERVINIENTE',
        'MATRICULA MEDICO INTERVINIENTE',
        'MATRICULA'
      );

      const existingIdx =
        byId.get(sisoId) ?? (agentDateKey ? byAgentDates.get(agentDateKey) : undefined) ?? -1;

      if (existingIdx === -1) {
        newCount++;
        if (previewRows.length < 15) {
          previewRows.push({
            id: sisoId,
            nombre,
            nroEmpleado,
            dni,
            tipo,
            desde,
            hasta,
            dias,
            justifica,
            codLicencia,
            isExisting: false,
          });
        }
      } else {
        const isRecent = this.isSisoWithin30Days(
          { desde, hasta, carga: rawCarga, fechaAuditoria: rawFechaAuditoria },
          cutoffDate
        );

        if (!isRecent) {
          skippedCount++;
          continue;
        }

        const existingItem = this.sisoLicenses[existingIdx];
        const candidateItem: SisoLicense = {
          id: sisoId,
          nroEmpleado,
          dni,
          nombre,
          email,
          tipo,
          carga: rawCarga,
          desde: rawDesde,
          hasta: rawHasta,
          dias: rawDias || String(dias),
          justifica,
          codLicencia,
          cod_licencia: codLicencia,
          auditor,
          patologia,
          fechaAuditoria: rawFechaAuditoria,
          medicoInterviniente,
          matriculaMedicoInterviniente,
        };

        if (this.hasSisoRecordChanged(existingItem, candidateItem)) {
          updateCount++;
          if (previewRows.length < 15) {
            previewRows.push({
              id: sisoId,
              nombre,
              nroEmpleado,
              dni,
              tipo,
              desde,
              hasta,
              dias,
              justifica,
              codLicencia,
              isExisting: true,
            });
          }
        } else {
          skippedCount++;
        }
      }
    }

    return {
      valid: errors.length === 0 && detected > 0,
      detected,
      newCount,
      updateCount,
      skippedCount,
      cutoffDate,
      errors,
      warnings,
      delimiter,
      previewRows,
    };
  }

  public async importSisoCsv(
    csvText: string,
    fileName: string,
    usuarioEmail: string
  ): Promise<{
    success: boolean;
    detected: number;
    created: number;
    updated: number;
    skipped: number;
    errors: string[];
    importId: string;
  }> {
    if (this.sisoLicenses.length === 0) {
      await this.refreshSisoFromSupabase();
    }

    const { headers, dataRows, delimiter } = preprocessSisoCsv(csvText);

    if (dataRows.length === 0) {
      return {
        success: false,
        detected: 0,
        created: 0,
        updated: 0,
        skipped: 0,
        errors: ['El archivo CSV está vacío o no contiene filas de datos.'],
        importId: '',
      };
    }

    const cutoffDate = this.getSiso30DayCutoffYMD();
    const { byId, byAgentDates } = this.buildSisoIndexMaps();
    const seenIdsInCsv = new Set<string>();
    const seenAgentDatesInCsv = new Set<string>();

    const importId = 'imp-' + Date.now();
    const errors: string[] = [];
    let created = 0;
    let updated = 0;
    let skipped = 0;
    let detected = 0;
    const newSisoItemsToInsert: SisoLicense[] = [];
    const existingSisoItemsToUpdate: SisoLicense[] = [];
    const nowIso = new Date().toISOString();

    for (let i = 0; i < dataRows.length; i++) {
      const line = dataRows[i];
      if (!line.trim()) continue;

      const values = parseCSVLine(line, delimiter);
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = values[idx] !== undefined ? values[idx] : '';
      });

      const sisoId = getField(row, 'ID', 'ID SISO', 'NRO TRAMITE') || `siso-gen-${Date.now()}-${i}`;
      const nroEmpleado = getField(row, 'NRO EMPLEADO', 'LEGAJO', 'EMPLEADO');
      const dni = getField(row, 'DNI', 'DOCUMENTO').replace(/\D/g, '');
      const nombre = getField(row, 'NOMBRE', 'APELLIDO Y NOMBRE', 'NOMBRE Y APELLIDO', 'AGENTE') || 'Sin Nombre';
      const email = getField(row, 'EMAIL', 'CORREO', 'MAIL');
      const tipo = getField(row, 'TIPO', 'TIPO LICENCIA') || 'ENFERMEDAD';
      const rawCarga = getField(row, 'CARGA', 'FECHA CARGA');
      const rawDesde = getField(row, 'DESDE', 'FECHA DESDE', 'INICIO');
      const rawHasta = getField(row, 'HASTA', 'FECHA HASTA', 'FIN');
      const desde = normalizeSisoDate(rawDesde);
      const hasta = normalizeSisoDate(rawHasta);

      if (!sisoId || !desde || !hasta) {
        errors.push(`Fila ${i + 1}: Datos incompletos (requiere ID, DESDE, HASTA).`);
        continue;
      }

      detected++;

      const agentDateKey = nroEmpleado.trim() ? `${nroEmpleado.trim()}|${desde}|${hasta}` : '';
      if (seenIdsInCsv.has(sisoId) || (agentDateKey && seenAgentDatesInCsv.has(agentDateKey))) {
        skipped++;
        continue;
      }
      seenIdsInCsv.add(sisoId);
      if (agentDateKey) seenAgentDatesInCsv.add(agentDateKey);

      const rawDias = getField(row, 'DIAS', 'CANTIDAD DIAS', 'DIAS TOTALES');
      const diasParsed = parseInt(rawDias, 10);
      const dias = !isNaN(diasParsed) && diasParsed > 0 ? diasParsed : calculateDaysBetween(desde, hasta);

      const justifica = getField(row, 'JUSTIFICA', 'ESTADO', 'JUSTIFICADO', 'AUDITORIA') || 'SIN AUDITAR';
      const codLicencia =
        getField(row, 'COD LICENCIA', 'CODIGO LICENCIA', 'CODIGO', 'ARTICULO') ||
        '7000 - PENDIENTE DE AUDITAR MEDICINA LABORAL';
      const rawFechaAlta = getField(row, 'FECHA ALTA', 'ALTA');
      const auditor = getField(row, 'AUDITOR', 'MEDICO AUDITOR');
      const patologia = getField(row, 'PATOLOGIA', 'DIAGNOSTICO', 'CIE10');
      const rawFechaAuditoria = getField(row, 'FECHA AUDITORIA');
      const medicoInterviniente = getField(row, 'MEDICO_INTERVINIENTE', 'MEDICO INTERVINIENTE', 'MEDICO');
      const matriculaMedicoInterviniente = getField(
        row,
        'MATRICULA_MEDICO_INTERVINIENTE',
        'MATRICULA MEDICO INTERVINIENTE',
        'MATRICULA'
      );
      const establecimientosOSector =
        getField(row, 'ESTABLECIMIENTOS O SECTOR', 'ESTABLECIMIENTO', 'SECTOR') || 'CPEM N° 25';

      const existingIdx =
        byId.get(sisoId) ?? (agentDateKey ? byAgentDates.get(agentDateKey) : undefined) ?? -1;

      const existingItem = existingIdx !== -1 ? this.sisoLicenses[existingIdx] : undefined;

      if (existingItem) {
        const isRecent = this.isSisoWithin30Days(
          { desde, hasta, carga: rawCarga, fechaAuditoria: rawFechaAuditoria },
          cutoffDate
        );

        if (!isRecent) {
          skipped++;
          continue;
        }
      }

      const sisoItem: SisoLicense = {
        siso_id: existingItem?.siso_id ?? (!isNaN(Number(sisoId)) ? Number(sisoId) : sisoId),
        id: sisoId,
        nro_empleado: nroEmpleado,
        nroEmpleado,
        dni,
        nombre,
        email,
        tipo,
        carga: rawCarga,
        fecha_desde: rawDesde,
        fecha_hasta: rawHasta,
        desde: rawDesde,
        hasta: rawHasta,
        dias: rawDias || String(dias),
        justifica,
        cod_licencia: codLicencia,
        codLicencia,
        fecha_alta: rawFechaAlta,
        fechaAlta: rawFechaAlta,
        auditor,
        patologia,
        fecha_auditoria: rawFechaAuditoria,
        fechaAuditoria: rawFechaAuditoria,
        medico_interviniente: medicoInterviniente,
        medicoInterviniente,
        matricula_medico_interviniente: matriculaMedicoInterviniente,
        matriculaMedicoInterviniente,
        establecimientos_o_sector: establecimientosOSector,
        establecimientosOSector,
        fechaImportacion: nowIso,
        importId,
      };

      if (existingItem && existingIdx !== -1) {
        if (!this.hasSisoRecordChanged(existingItem, sisoItem)) {
          skipped++;
          continue;
        }
        this.sisoLicenses[existingIdx] = sisoItem;
        updated++;
        existingSisoItemsToUpdate.push(sisoItem);
      } else {
        created++;
        newSisoItemsToInsert.push(sisoItem);
      }
    }

    if (newSisoItemsToInsert.length > 0) {
      this.sisoLicenses.unshift(...newSisoItemsToInsert);
    }

    const toDbSisoRow = (s: SisoLicense) => {
      const parsedCod = s.cod_licencia ? parseInt(String(s.cod_licencia), 10) : NaN;
      return {
        id: s.id,
        nro_empleado: s.nro_empleado,
        dni: s.dni,
        nombre: s.nombre,
        email: s.email,
        tipo: s.tipo,
        carga: s.carga,
        fecha_desde: s.fecha_desde,
        fecha_hasta: s.fecha_hasta,
        dias: s.dias,
        justifica: s.justifica,
        cod_licencia: !isNaN(parsedCod) ? parsedCod : null,
        fecha_alta: s.fecha_alta,
        auditor: s.auditor,
        patologia: s.patologia,
        fecha_auditoria: s.fecha_auditoria,
        medico_interviniente: s.medico_interviniente,
        matricula_medico_interviniente: s.matricula_medico_interviniente,
        establecimientos_o_sector: s.establecimientos_o_sector,
      };
    };

    if (newSisoItemsToInsert.length > 0) {
      const dbRows = newSisoItemsToInsert.map(toDbSisoRow);
      for (let idx = 0; idx < dbRows.length; idx += 200) {
        const chunk = dbRows.slice(idx, idx + 200);
        const { error: insErr } = await supabase.from('siso_licencias').insert(chunk);
        if (insErr) {
          errors.push(`Error insertando lote SISO en Supabase: ${insErr.message}`);
        }
      }
    }

    if (existingSisoItemsToUpdate.length > 0) {
      const chunkSize = 25;
      for (let idx = 0; idx < existingSisoItemsToUpdate.length; idx += chunkSize) {
        const chunk = existingSisoItemsToUpdate.slice(idx, idx + chunkSize);
        await Promise.all(
          chunk.map(async (item) => {
            const payload = toDbSisoRow(item);
            let query = supabase.from('siso_licencias').update(payload);
            if (item.siso_id && !isNaN(Number(item.siso_id)) && Number(item.siso_id) !== Number(item.id)) {
              query = query.eq('siso_id', Number(item.siso_id));
            } else {
              query = query.eq('id', item.id);
            }
            const { error: updErr } = await query;
            if (updErr) {
              errors.push(`Error actualizando SISO #${item.id}: ${updErr.message}`);
            }
          })
        );
      }
    }

    const importRecord: SisoImportHistory = {
      id: importId,
      fecha: new Date().toISOString(),
      nombreArchivo: fileName,
      cantidadDetectados: detected,
      registrosNuevos: created,
      registrosActualizados: updated,
      usuario: usuarioEmail,
      errores: errors,
    };

    this.sisoImports.unshift(importRecord);

    supabase
      .from('siso_imports')
      .insert({
        import_code: importRecord.id,
        fecha: importRecord.fecha,
        nombre_archivo: importRecord.nombreArchivo,
        cantidad_detectados: importRecord.cantidadDetectados,
        registros_nuevos: importRecord.registrosNuevos,
        registros_actualizados: importRecord.registrosActualizados,
        usuario: importRecord.usuario,
        errores: importRecord.errores || [],
      })
      .then(({ error: impErr }) => {
        if (impErr) console.debug('siso_imports persist notice:', impErr.message);
      });

    const auditEntry: AuditLog = {
      id: 'log-' + Date.now(),
      action: 'IMPORTACION_SISO',
      reason: `Importación CSV "${fileName}": ${created} nuevos, ${updated} actualizados (últ. 30 días), ${skipped} omitidos de ${detected} detectados.`,
      usuario: usuarioEmail,
      timestamp: new Date().toISOString(),
    };
    this.auditLogs.unshift(auditEntry);
    this.persistAuditLog(auditEntry);

    this.notifyListeners();

    return {
      success: errors.length === 0,
      detected,
      created,
      updated,
      skipped,
      errors,
      importId,
    };
  }

  // LICENSE TYPES CONFIG (Nomenclador Unificado PF)
  public arePfLicenseColumnsAvailable(): boolean {
    return this.pfLicenseColumnsAvailable;
  }

  public getLicenseTypes(): Promise<LicenseType[]> {
    const visible = this.licenseTypes
      .filter((lt) => lt.active !== false && lt.habilitadoAgente === true)
      .sort((a, b) =>
        getAgentLicenseLabel(a).localeCompare(getAgentLicenseLabel(b), 'es', {
          sensitivity: 'base',
        })
      );
    return Promise.resolve(visible);
  }

  public getAllLicenseTypes(): LicenseType[] {
    return this.licenseTypes;
  }

  public getLicenseTypeById(id?: string | null): LicenseType | undefined {
    if (!id) return undefined;
    return this.licenseTypes.find((lt) => lt.id === id);
  }

  /**
   * Busca la licencia oficial unificada correspondiente a una licencia SISO
   * usando equivalencias configuradas y extracción automática de Cód.RRHH.
   */
  public findLicenseTypeForSiso(
    codLicencia?: string | number | null,
    tipo?: string | null
  ): LicenseType | undefined {
    const raw = String(codLicencia || '').trim();
    const combined = [raw, String(tipo || '').trim()].filter(Boolean).join(' ');
    const lowRaw = raw.toLowerCase();
    const extracted = extractPfMotivoFromSiso(combined);
    const extractedCode = extracted?.codigo.toLowerCase() || '';

    // 1) Coincidencia explícita en sisoCodEquivalentes
    if (raw) {
      const byEquiv = this.licenseTypes.find((lt) =>
        (lt.sisoCodEquivalentes || []).some((eq) => {
          const e = eq.trim().toLowerCase();
          return (
            e &&
            (e === lowRaw ||
              (extractedCode && e === extractedCode) ||
              lowRaw.includes(e))
          );
        })
      );
      if (byEquiv) return byEquiv;
    }

    // 2) Coincidencia directa por pfTramiteCod / code contra el Cód.RRHH extraído
    if (extractedCode) {
      const byPf = this.licenseTypes.find(
        (lt) =>
          String(lt.pfTramiteCod || '').trim().toLowerCase() === extractedCode ||
          String(lt.code || '').trim().toLowerCase() === extractedCode
      );
      if (byPf) return byPf;
    }

    return undefined;
  }

  public async updateLicenseType(id: string, updates: Partial<LicenseType>): Promise<LicenseType> {
    const index = this.licenseTypes.findIndex((lt) => lt.id === id);
    if (index === -1) throw new Error('Tipo de licencia no encontrado.');

    const current = this.licenseTypes[index];

    const mergedMeta = {
      pfTramiteCod:
        updates.pfTramiteCod !== undefined ? updates.pfTramiteCod : current.pfTramiteCod,
      pfTipotramnro:
        updates.pfTipotramnro !== undefined ? updates.pfTipotramnro : current.pfTipotramnro,
      pfLeyenda: updates.pfLeyenda !== undefined ? updates.pfLeyenda : current.pfLeyenda,
      nombreAgente:
        updates.nombreAgente !== undefined ? updates.nombreAgente : current.nombreAgente,
      habilitadoAgente:
        updates.habilitadoAgente !== undefined
          ? updates.habilitadoAgente
          : current.habilitadoAgente,
      esOficialPf:
        updates.esOficialPf !== undefined ? updates.esOficialPf : current.esOficialPf,
      sisoCodEquivalentes:
        updates.sisoCodEquivalentes !== undefined
          ? updates.sisoCodEquivalentes
          : current.sisoCodEquivalentes,
    };

    // Si es una fila oficial PF aún no persistida en tipos_licencias, crearla al editarla
    if (current.isSyntheticPfSeed && !current.tipo_licencia_id) {
      const overlayKey = String(current.pfTramiteCod || current.code || current.id);
      this.savePfLicenseMetaOverlay(overlayKey, mergedMeta);
      try {
        const created = await this.createLicenseType({
          ...current,
          ...updates,
          ...mergedMeta,
          isSyntheticPfSeed: false,
        });
        this.licenseTypes[index] = created;
        this.notifyListeners();
        return created;
      } catch (err) {
        // Si Supabase falla o no tiene permisos aún, mantener cambios en memoria + overlay
        const updatedLocal: LicenseType = {
          ...current,
          ...updates,
          ...mergedMeta,
        };
        this.licenseTypes[index] = updatedLocal;
        this.notifyListeners();
        if (!this.pfLicenseColumnsAvailable) {
          return updatedLocal;
        }
        throw err;
      }
    }

    const numId = current.tipo_licencia_id || parseInt(id.replace(/\D/g, ''), 10);

    const sbUpdates: Record<string, any> = {};
    if (updates.code !== undefined) sbUpdates.codigo = updates.code.trim().slice(0, 30);
    if (updates.name !== undefined) sbUpdates.nombre = updates.name.trim().slice(0, 150);
    if (updates.category !== undefined) sbUpdates.categoria = String(updates.category).slice(0, 50);
    if (updates.sinLimite !== undefined) sbUpdates.sin_limite = updates.sinLimite;
    if (updates.maxDaysPerYear !== undefined || updates.diasTotales !== undefined) {
      sbUpdates.max_dias_anio = updates.sinLimite ? null : (updates.maxDaysPerYear ?? updates.diasTotales ?? null);
    }
    if (updates.maxConsecutiveDays !== undefined) {
      sbUpdates.max_dias_seguidos = updates.maxConsecutiveDays ?? null;
    }
    if (updates.diasMensuales !== undefined) {
      sbUpdates.dias_mensuales = updates.diasMensuales ?? null;
    }
    if (updates.tipoDias !== undefined) {
      sbUpdates.tipo_dias = updates.tipoDias;
    }
    if (updates.maxUsagePerYear !== undefined) {
      sbUpdates.max_usos_anio = updates.maxUsagePerYear ?? null;
    }
    if (updates.requiresJustification !== undefined) {
      sbUpdates.requiere_justificacion = updates.requiresJustification;
    }
    if (updates.requiresObligations !== undefined) {
      sbUpdates.requiere_obligaciones = updates.requiresObligations;
    }
    if (updates.description !== undefined) sbUpdates.descripccion = updates.description;
    if (updates.active !== undefined) sbUpdates.activo = updates.active;
    if (updates.pfTramiteCod !== undefined) {
      sbUpdates.pf_tramite_cod = updates.pfTramiteCod ? updates.pfTramiteCod.trim().slice(0, 30) : null;
    }
    if (updates.pfTipotramnro !== undefined) {
      sbUpdates.pf_tipotramnro = updates.pfTipotramnro ? updates.pfTipotramnro.trim().slice(0, 10) : null;
    }
    if (updates.pfLeyenda !== undefined) {
      sbUpdates.pf_leyenda = updates.pfLeyenda ? updates.pfLeyenda.trim() : null;
    }
    if (updates.nombreAgente !== undefined) {
      sbUpdates.nombre_agente = updates.nombreAgente ? updates.nombreAgente.trim().slice(0, 180) : null;
    }
    if (updates.habilitadoAgente !== undefined) {
      sbUpdates.habilitado_agente = Boolean(updates.habilitadoAgente);
    }
    if (updates.esOficialPf !== undefined) {
      sbUpdates.es_oficial_pf = Boolean(updates.esOficialPf);
    }
    if (updates.sisoCodEquivalentes !== undefined) {
      sbUpdates.siso_cod_equivalentes = Array.isArray(updates.sisoCodEquivalentes)
        ? updates.sisoCodEquivalentes.map((s) => String(s).trim()).filter(Boolean)
        : [];
    }

    const PF_DB_COLS = [
      'pf_tramite_cod',
      'pf_tipotramnro',
      'pf_leyenda',
      'nombre_agente',
      'habilitado_agente',
      'es_oficial_pf',
      'siso_cod_equivalentes',
    ];

    if (numId && !isNaN(numId) && Object.keys(sbUpdates).length > 0) {
      let { data: updatedRow, error } = await supabase
        .from('tipos_licencias')
        .update(sbUpdates)
        .eq('tipo_licencia_id', numId)
        .select()
        .single();

      if (
        error &&
        /dias_mensuales|tipo_dias|max_usos_anio|pf_tramite_cod|pf_tipotramnro|pf_leyenda|nombre_agente|habilitado_agente|es_oficial_pf|siso_cod_equivalentes/i.test(
          error.message || ''
        )
      ) {
        if (
          /pf_tramite_cod|pf_tipotramnro|pf_leyenda|nombre_agente|habilitado_agente|es_oficial_pf|siso_cod_equivalentes/i.test(
            error.message || ''
          )
        ) {
          this.pfLicenseColumnsAvailable = false;
          this.savePfLicenseMetaOverlay(current.id, mergedMeta);
          if (current.code) this.savePfLicenseMetaOverlay(current.code, mergedMeta);
        }
        const legacyUpdates = { ...sbUpdates };
        delete legacyUpdates.dias_mensuales;
        delete legacyUpdates.tipo_dias;
        delete legacyUpdates.max_usos_anio;
        for (const col of PF_DB_COLS) delete legacyUpdates[col];

        if (Object.keys(legacyUpdates).length > 0) {
          const retry = await supabase
            .from('tipos_licencias')
            .update(legacyUpdates)
            .eq('tipo_licencia_id', numId)
            .select()
            .single();
          updatedRow = retry.data;
          error = retry.error;
        } else {
          updatedRow = null;
          error = null;
        }
      }

      if (error) {
        throw new Error(`Error al actualizar tipo de licencia en Supabase: ${error.message}`);
      }
      if (updatedRow) {
        const mapped = {
          ...this.mapDbLicenseType(updatedRow),
          diasMensuales: updates.diasMensuales ?? updatedRow.dias_mensuales ?? this.mapDbLicenseType(updatedRow).diasMensuales,
          tipoDias: updates.tipoDias ?? updatedRow.tipo_dias ?? this.mapDbLicenseType(updatedRow).tipoDias,
          maxUsagePerYear: updates.maxUsagePerYear !== undefined ? updates.maxUsagePerYear : (updatedRow.max_usos_anio ?? current.maxUsagePerYear ?? null),
          ...mergedMeta,
        };
        this.licenseTypes[index] = mapped;
        this.requests = this.requests.map((r) =>
          r.licenseTypeId === mapped.id
            ? {
                ...r,
                licenseTypeCode: mapped.pfTramiteCod || mapped.code || r.licenseTypeCode,
                agentLicenseName: getAgentLicenseLabel(mapped),
                pfTramiteCod: mapped.pfTramiteCod,
                pfTipotramnro: mapped.pfTipotramnro,
                pfLeyenda: mapped.pfLeyenda,
              }
            : r
        );
        this.notifyListeners();
        return this.licenseTypes[index];
      }
    }

    const localUpdated: LicenseType = {
      ...current,
      ...updates,
      ...mergedMeta,
    };
    this.savePfLicenseMetaOverlay(current.id, mergedMeta);
    if (current.code) this.savePfLicenseMetaOverlay(current.code, mergedMeta);
    this.licenseTypes[index] = localUpdated;
    this.notifyListeners();
    return this.licenseTypes[index];
  }

  public async createLicenseType(data: Omit<LicenseType, 'id'>): Promise<LicenseType> {
    const fullPayload: Record<string, any> = {
      codigo: data.code.trim().slice(0, 30),
      nombre: data.name.trim().slice(0, 150),
      categoria: String(data.category || 'Corta duración').slice(0, 50),
      sin_limite: Boolean(data.sinLimite),
      max_dias_anio: data.sinLimite ? null : (data.maxDaysPerYear ?? data.diasTotales ?? null),
      max_dias_seguidos: data.maxConsecutiveDays ?? null,
      dias_mensuales: data.diasMensuales ?? null,
      tipo_dias: data.tipoDias || 'habiles',
      max_usos_anio: data.maxUsagePerYear ?? null,
      requiere_justificacion: Boolean(data.requiresJustification),
      requiere_obligaciones: data.requiresObligations !== false,
      descripccion: data.description || '',
      activo: data.active !== false,
      pf_tramite_cod: data.pfTramiteCod ? data.pfTramiteCod.trim().slice(0, 30) : null,
      pf_tipotramnro: data.pfTipotramnro ? data.pfTipotramnro.trim().slice(0, 10) : null,
      pf_leyenda: data.pfLeyenda ? data.pfLeyenda.trim() : null,
      nombre_agente: data.nombreAgente ? data.nombreAgente.trim().slice(0, 180) : null,
      habilitado_agente: Boolean(data.habilitadoAgente),
      es_oficial_pf: Boolean(data.esOficialPf),
      siso_cod_equivalentes: Array.isArray(data.sisoCodEquivalentes)
        ? data.sisoCodEquivalentes.map((s) => String(s).trim()).filter(Boolean)
        : [],
    };

    const metaToOverlay = {
      pfTramiteCod: data.pfTramiteCod,
      pfTipotramnro: data.pfTipotramnro,
      pfLeyenda: data.pfLeyenda,
      nombreAgente: data.nombreAgente,
      habilitadoAgente: data.habilitadoAgente,
      esOficialPf: data.esOficialPf,
      sisoCodEquivalentes: data.sisoCodEquivalentes,
    };

    let { data: insRow, error } = await this.insertWithIdentityFallback(
      'tipos_licencias',
      'tipo_licencia_id',
      fullPayload
    );

    if (
      error &&
      /dias_mensuales|tipo_dias|max_usos_anio|pf_tramite_cod|pf_tipotramnro|pf_leyenda|nombre_agente|habilitado_agente|es_oficial_pf|siso_cod_equivalentes/i.test(
        error.message || ''
      )
    ) {
      if (
        /pf_tramite_cod|pf_tipotramnro|pf_leyenda|nombre_agente|habilitado_agente|es_oficial_pf|siso_cod_equivalentes/i.test(
          error.message || ''
        )
      ) {
        this.pfLicenseColumnsAvailable = false;
        this.savePfLicenseMetaOverlay(data.code, metaToOverlay);
      }
      const legacyPayload = { ...fullPayload };
      delete legacyPayload.dias_mensuales;
      delete legacyPayload.tipo_dias;
      delete legacyPayload.max_usos_anio;
      delete legacyPayload.pf_tramite_cod;
      delete legacyPayload.pf_tipotramnro;
      delete legacyPayload.pf_leyenda;
      delete legacyPayload.nombre_agente;
      delete legacyPayload.habilitado_agente;
      delete legacyPayload.es_oficial_pf;
      delete legacyPayload.siso_cod_equivalentes;
      const retry = await this.insertWithIdentityFallback(
        'tipos_licencias',
        'tipo_licencia_id',
        legacyPayload
      );
      insRow = retry.data;
      error = retry.error;
    }

    if (error || !insRow) {
      throw new Error(error?.message || 'Error al crear tipo de licencia en Supabase.');
    }

    const newType: LicenseType = {
      ...this.mapDbLicenseType(insRow),
      ...metaToOverlay,
      isSyntheticPfSeed: false,
    };
    const existingIdx = this.licenseTypes.findIndex(
      (lt) =>
        lt.id === newType.id ||
        (lt.isSyntheticPfSeed &&
          lt.code.trim().toLowerCase() === newType.code.trim().toLowerCase())
    );
    if (existingIdx >= 0) {
      this.licenseTypes[existingIdx] = newType;
    } else {
      this.licenseTypes.push(newType);
    }
    this.notifyListeners();
    return newType;
  }

  public previewPfNomencladorCsv(csvText: string): {
    rows: ParsedPfNomencladorRow[];
    toCreate: number;
    toUpdate: number;
    legacyUnmatched: number;
  } {
    const rows = parsePfNomencladorCsv(csvText);
    const csvCodeSet = new Set(rows.map((r) => r.codigo.toLowerCase()));
    let toCreate = 0;
    let toUpdate = 0;

    for (const r of rows) {
      const match = this.licenseTypes.find(
        (lt) =>
          !lt.isSyntheticPfSeed &&
          (String(lt.pfTramiteCod || '').trim().toLowerCase() === r.codigo.toLowerCase() ||
            String(lt.code || '').trim().toLowerCase() === r.codigo.toLowerCase())
      );
      if (match) toUpdate++;
      else toCreate++;
    }

    const legacyUnmatched = this.licenseTypes.filter(
      (lt) =>
        !lt.isSyntheticPfSeed &&
        !csvCodeSet.has(String(lt.pfTramiteCod || '').trim().toLowerCase()) &&
        !csvCodeSet.has(String(lt.code || '').trim().toLowerCase())
    ).length;

    return { rows, toCreate, toUpdate, legacyUnmatched };
  }

  public async importPfNomencladorCsv(csvText: string): Promise<{
    total: number;
    added: number;
    updated: number;
    legacyKept: number;
  }> {
    const preview = this.previewPfNomencladorCsv(csvText);
    if (preview.rows.length === 0) {
      throw new Error('No se encontraron filas válidas en el CSV de Planta Funcional.');
    }

    let added = 0;
    let updated = 0;
    const csvCodeSet = new Set(preview.rows.map((r) => r.codigo.toLowerCase()));

    for (const r of preview.rows) {
      const existing = this.licenseTypes.find(
        (lt) =>
          String(lt.pfTramiteCod || '').trim().toLowerCase() === r.codigo.toLowerCase() ||
          String(lt.code || '').trim().toLowerCase() === r.codigo.toLowerCase()
      );

      if (existing && !existing.isSyntheticPfSeed) {
        const patch: Partial<LicenseType> = {
          pfTramiteCod: r.codigo,
          pfTipotramnro: r.tipotramnro,
          pfLeyenda: r.descripcion,
          esOficialPf: true,
        };
        if (r.nombreAgente) patch.nombreAgente = r.nombreAgente;
        if (r.habilitadoAgente !== undefined) patch.habilitadoAgente = r.habilitadoAgente;
        if (r.sisoEquivalentes && r.sisoEquivalentes.length > 0) {
          patch.sisoCodEquivalentes = Array.from(
            new Set([...(existing.sisoCodEquivalentes || []), ...r.sisoEquivalentes])
          );
        }
        if (r.diasTotales !== undefined) {
          patch.diasTotales = r.diasTotales;
          patch.maxDaysPerYear = r.diasTotales;
          patch.sinLimite = false;
        }
        if (r.diasMensuales !== undefined) {
          patch.diasMensuales = r.diasMensuales;
        }
        if (r.tipoDias) patch.tipoDias = r.tipoDias;
        if (r.requiereJustificacion !== undefined) {
          patch.requiresJustification = r.requiereJustificacion;
        }
        await this.updateLicenseType(existing.id, patch);
        updated++;
      } else {
        await this.createLicenseType({
          code: r.codigo,
          name: r.descripcion.slice(0, 150),
          category: inferLicenseCategoryFromPf(r.descripcion),
          sinLimite: r.diasTotales === undefined,
          maxDaysPerYear: r.diasTotales ?? null,
          diasTotales: r.diasTotales ?? null,
          diasMensuales: r.diasMensuales ?? null,
          maxConsecutiveDays: r.diasMensuales ?? null,
          tipoDias: r.tipoDias || 'continuos',
          maxUsagePerYear: null,
          requiresJustification: r.requiereJustificacion ?? true,
          requiresObligations: false,
          description: r.descripcion,
          active: true,
          pfTramiteCod: r.codigo,
          pfTipotramnro: r.tipotramnro,
          pfLeyenda: r.descripcion,
          nombreAgente: r.nombreAgente || undefined,
          habilitadoAgente: r.habilitadoAgente ?? false,
          esOficialPf: true,
          sisoCodEquivalentes: r.sisoEquivalentes || [],
        });
        added++;
      }
    }

    // Marcar licencias previas no incluidas como legado (sin borrar nada ni romper FK)
    let legacyKept = 0;
    for (const lt of this.licenseTypes) {
      if (lt.isSyntheticPfSeed) continue;
      const inCsv =
        csvCodeSet.has(String(lt.pfTramiteCod || '').trim().toLowerCase()) ||
        csvCodeSet.has(String(lt.code || '').trim().toLowerCase());
      if (!inCsv) {
        legacyKept++;
        if (lt.esOficialPf) {
          await this.updateLicenseType(lt.id, { esOficialPf: false });
        }
      }
    }

    await this.refreshFromSupabase();
    return { total: preview.rows.length, added, updated, legacyKept };
  }

  public async linkLicenseTypeToPf(
    id: string,
    pfCodigo: string,
    pfTipotramnro: string,
    pfLeyenda: string
  ): Promise<LicenseType> {
    return this.updateLicenseType(id, {
      pfTramiteCod: pfCodigo.trim(),
      pfTipotramnro: pfTipotramnro.trim() || '3',
      pfLeyenda: pfLeyenda.trim(),
      esOficialPf: true,
    });
  }

  public async importLicenseTypesFromCSV(
    csvText: string
  ): Promise<{ total: number; added: number; updated: number }> {
    const lines = csvText.trim().split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) throw new Error('El archivo CSV no contiene filas de datos.');

    let added = 0;
    let updated = 0;

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const parts: string[] = [];
      let cur = '';
      let inQ = false;
      for (const c of line) {
        if (c === '"') inQ = !inQ;
        else if (c === ',' && !inQ) {
          parts.push(cur.trim());
          cur = '';
        } else {
          cur += c;
        }
      }
      parts.push(cur.trim());
      if (parts.length < 4) continue;

      const [licencia, dias_totales_str, tipo_dias, activa_str, dias_mensuales_str] = parts;
      const dias_totales = parseInt(dias_totales_str, 10) || 1;
      const dias_mensuales = parseInt(dias_mensuales_str || dias_totales_str, 10) || dias_totales;
      const activa = activa_str ? activa_str.toUpperCase() === 'SI' : true;
      const tipoDiasNorm: 'habiles' | 'continuos' =
        tipo_dias && tipo_dias.toLowerCase().includes('contin') ? 'continuos' : 'habiles';

      const existing = this.licenseTypes.find(
        (lt) => lt.name.trim().toLowerCase() === licencia.trim().toLowerCase()
      );

      const desc = `Régimen: ${dias_totales} días ${tipoDiasNorm} anuales (máx. ${dias_mensuales} días por mes).`;

      if (existing?.tipo_licencia_id) {
        await supabase
          .from('tipos_licencias')
          .update({
            nombre: licencia.trim().slice(0, 150),
            max_dias_anio: dias_totales,
            max_dias_seguidos: dias_mensuales,
            activo: activa,
            descripccion: desc,
          })
          .eq('tipo_licencia_id', existing.tipo_licencia_id);
        updated++;
      } else {
        const code = 'LIC-' + (this.licenseTypes.length + added + 1);
        await this.insertWithIdentityFallback('tipos_licencias', 'tipo_licencia_id', {
          codigo: code,
          nombre: licencia.trim().slice(0, 150),
          categoria: dias_totales >= 30 ? 'Larga duración' : 'Corta duración',
          sin_limite: dias_totales >= 365,
          max_dias_anio: dias_totales,
          max_dias_seguidos: dias_mensuales,
          requiere_justificacion: true,
          requiere_obligaciones: dias_totales > 5,
          descripccion: desc,
          activo: activa,
        });
        added++;
      }
    }

    await this.refreshFromSupabase();
    return { total: lines.length - 1, added, updated };
  }

  public async resetLicenseTypesToCSVDefault(): Promise<LicenseType[]> {
    await this.refreshFromSupabase();
    return this.licenseTypes;
  }

  // WEEKLY ABSENCES & LONG LICENSES
  public getWeeklyAbsences(monday: Date): WeeklyAbsenceRow[] {
    const mondayStr = formatYMD(monday);
    const friDate = new Date(monday);
    friDate.setDate(monday.getDate() + 4);
    const fridayStr = formatYMD(friDate);

    const weekDays: { dateStr: string; key: 'lun' | 'mar' | 'mie' | 'jue' | 'vie' }[] = [
      { dateStr: formatYMD(monday), key: 'lun' },
      { dateStr: formatYMD(new Date(monday.getTime() + 86400000 * 1)), key: 'mar' },
      { dateStr: formatYMD(new Date(monday.getTime() + 86400000 * 2)), key: 'mie' },
      { dateStr: formatYMD(new Date(monday.getTime() + 86400000 * 3)), key: 'jue' },
      { dateStr: formatYMD(new Date(monday.getTime() + 86400000 * 4)), key: 'vie' },
    ];

    const effectiveStatuses: LicenseStatus[] = ['Autorizada', 'Justificada', 'Completada', 'Descuento'];
    const rows: WeeklyAbsenceRow[] = [];
    const seenRequestIds = new Set<string>();

    for (const r of this.requests) {
      if (!effectiveStatuses.includes(r.status)) continue;
      const normFrom = normalizeSisoDate(r.dateFrom);
      const normTo = normalizeSisoDate(r.dateTo);
      if (!normFrom || !normTo || normTo < mondayStr || normFrom > fridayStr) continue;
      if (seenRequestIds.has(r.id)) continue;
      seenRequestIds.add(r.id);

      const days = { lun: false, mar: false, mie: false, jue: false, vie: false };
      for (const wDay of weekDays) {
        if (wDay.dateStr >= normFrom && wDay.dateStr <= normTo) {
          days[wDay.key] = true;
        }
      }

      rows.push({
        uniqueKey: `req-${r.id}`,
        agentName: r.agentName,
        employeeNumber: r.employeeNumber,
        cargoCursoSiso: r.postDescription,
        source: r.source,
        licenseType: `${r.licenseTypeCode} - ${r.licenseTypeName}`,
        dateFrom: normFrom,
        dateTo: normTo,
        status: r.status,
        days,
      });
    }

    const seenSisoKeys = new Set<string>();
    for (const s of this.sisoLicenses) {
      const justUpper = String(s.justifica || '').toUpperCase();
      if (justUpper.includes('RECHAZ')) continue;
      const normFrom = normalizeSisoDate(String(s.desde || s.fecha_desde || ''));
      const normTo = normalizeSisoDate(String(s.hasta || s.fecha_hasta || ''));
      if (!normFrom || !normTo || normTo < mondayStr || normFrom > fridayStr) continue;

      const sisoUnique = `siso-${s.siso_id || s.id}-${normFrom}-${normTo}`;
      if (seenSisoKeys.has(sisoUnique)) continue;
      seenSisoKeys.add(sisoUnique);

      const days = { lun: false, mar: false, mie: false, jue: false, vie: false };
      for (const wDay of weekDays) {
        if (wDay.dateStr >= normFrom && wDay.dateStr <= normTo) {
          days[wDay.key] = true;
        }
      }

      let mappedStatus: LicenseStatus = 'Autorizada';
      if (justUpper.includes('INJUSTIFIC')) mappedStatus = 'Injustificada';
      else if (justUpper.includes('JUSTIFIC')) mappedStatus = 'Justificada';
      else if (justUpper.includes('SIN AUDITAR') || justUpper.includes('PENDIENTE')) mappedStatus = 'Pendiente';

      const legajo = String(s.nro_empleado ?? s.nroEmpleado ?? '').trim();
      const dniDigits = String(s.dni || '').replace(/\D/g, '');
      const matchedAgent = this.agents.find(
        (a) =>
          (legajo && String(a.employeeNumber || '').trim() === legajo) ||
          (dniDigits && String(a.dni || '').replace(/\D/g, '') === dniDigits)
      );

      const codePart = String(s.codLicencia || s.cod_licencia || '').trim();
      const tipoPart = String(s.tipo || '').trim();
      const licenseLabel = [codePart, tipoPart].filter(Boolean).join(' - ') || 'Licencia SISO';

      rows.push({
        uniqueKey: sisoUnique,
        agentName: matchedAgent?.fullName || s.nombre || 'Agente SISO',
        employeeNumber: legajo || dniDigits || '-',
        cargoCursoSiso: s.establecimientosOSector || s.establecimientos_o_sector || 'SISO - Padrón Oficial',
        source: 'SISO',
        licenseType: licenseLabel,
        dateFrom: normFrom,
        dateTo: normTo,
        status: mappedStatus,
        days,
      });
    }

    return rows.sort((a, b) => a.agentName.localeCompare(b.agentName));
  }

  public getLongLicenses(): LongLicenseItem[] {
    const items: LongLicenseItem[] = [];
    const today = formatYMD(new Date());

    for (const r of this.requests) {
      if (r.status === 'Eliminada' || r.status === 'Rechazada') continue;
      const totalDays = calculateDaysBetween(r.dateFrom, r.dateTo);
      if (totalDays > 15) {
        const cleanDesc = normalizeLegacyCargoText(r.postDescription);
        let cargo = cleanDesc;
        let curso = 'Institucional';
        if (cleanDesc.includes(' - ')) {
          const parts = cleanDesc.split(' - ');
          cargo = parts[0].trim();
          curso = parts.slice(1).join(' - ').trim();
        } else if (cleanDesc.includes('(') && cleanDesc.endsWith(')')) {
          const idx = cleanDesc.lastIndexOf('(');
          cargo = cleanDesc.slice(0, idx).trim();
          curso = cleanDesc.slice(idx + 1, -1).trim() || 'Institucional';
        }

        items.push({
          id: r.id,
          agentName: r.agentName,
          employeeNumber: r.employeeNumber,
          cargo,
          curso,
          licenseType: `${r.licenseTypeCode} - ${r.licenseTypeName}`,
          dateFrom: r.dateFrom,
          dateTo: r.dateTo,
          totalDays,
          source: r.source,
          status: r.status,
        });
      }
    }

    const seenSisoIds = new Set<string>();
    for (const s of this.sisoLicenses) {
      const justUpper = String(s.justifica || '').toUpperCase();
      if (justUpper.includes('RECHAZ')) continue;
      const normFrom = normalizeSisoDate(String(s.desde || s.fecha_desde || ''));
      const normTo = normalizeSisoDate(String(s.hasta || s.fecha_hasta || ''));
      if (!normFrom || !normTo || normTo < today) continue;
      const parsedDays = parseInt(String(s.dias || ''), 10);
      const totalDays = !isNaN(parsedDays) && parsedDays > 0 ? parsedDays : calculateDaysBetween(normFrom, normTo);
      if (totalDays <= 15) continue;

      const uid = `siso-${s.id}`;
      if (seenSisoIds.has(uid)) continue;
      seenSisoIds.add(uid);

      let mappedStatus: LicenseStatus = 'Autorizada';
      if (justUpper.includes('INJUSTIFIC')) mappedStatus = 'Injustificada';
      else if (justUpper.includes('JUSTIFIC')) mappedStatus = 'Justificada';
      else if (justUpper.includes('SIN AUDITAR')) mappedStatus = 'Pendiente';

      items.push({
        id: uid,
        agentName: s.nombre || 'Agente SISO',
        employeeNumber: String(s.nroEmpleado || s.nro_empleado || '-'),
        cargo: s.establecimientosOSector || 'SISO - Padrón Oficial',
        curso: 'Institucional',
        licenseType: [String(s.codLicencia || ''), String(s.tipo || '')].filter(Boolean).join(' - ') || 'Licencia SISO',
        dateFrom: normFrom,
        dateTo: normTo,
        totalDays,
        source: 'SISO',
        status: mappedStatus,
      });
    }

    return items;
  }

  public getDashboardMetrics() {
    const today = formatYMD(new Date());
    const agents = this.getAgents();
    const activeAgents = agents.filter((a) => a.activo).length;
    const activeCargos = this.cargos.filter((c) => c.activo).length;
    const pendingRequests = this.requests.filter((r) => r.status === 'Pendiente').length;

    const absentAgentKeysToday = new Set<string>();
    for (const r of this.requests) {
      if (['Autorizada', 'Justificada', 'Completada', 'Descuento'].includes(r.status)) {
        const normFrom = normalizeSisoDate(r.dateFrom);
        const normTo = normalizeSisoDate(r.dateTo);
        if (normFrom && normTo && normFrom <= today && normTo >= today) {
          const key =
            (r.employeeNumber || '').trim().toLowerCase() ||
            (r.agentDni || '').replace(/\D/g, '') ||
            r.id;
          absentAgentKeysToday.add(key);
        }
      }
    }

    for (const s of this.sisoLicenses) {
      const justUpper = String(s.justifica || '').toUpperCase();
      if (justUpper.includes('RECHAZ') || justUpper.includes('INJUSTIFIC')) continue;
      const normFrom = normalizeSisoDate(String(s.desde || s.fecha_desde || ''));
      const normTo = normalizeSisoDate(String(s.hasta || s.fecha_hasta || ''));
      if (normFrom && normTo && normFrom <= today && normTo >= today) {
        const key =
          String(s.nro_empleado ?? s.nroEmpleado ?? '').trim().toLowerCase() ||
          String(s.dni || '').replace(/\D/g, '') ||
          String(s.id);
        absentAgentKeysToday.add(key);
      }
    }

    const longLicensesCount = this.getLongLicenses().length;

    let lastSisoImportDate: string | null = this.sisoImports[0]?.fecha || null;
    if (!lastSisoImportDate && this.sisoLicenses.length > 0) {
      const dates = this.sisoLicenses
        .map((s) => s.fechaImportacion || s.created_at)
        .filter((d): d is string => Boolean(d))
        .sort()
        .reverse();
      lastSisoImportDate = dates[0] || null;
    }

    return {
      activeAgents,
      activeCargos,
      pendingRequests,
      activeLicensesToday: absentAgentKeysToday.size,
      longLicensesCount,
      totalSisoLicenses: this.sisoLicenses.length,
      totalRequests: this.requests.length,
      lastSisoImportDate,
    };
  }

  // ============================================================================
  // CONTROL DE AUSENCIAS ÁULICAS / POR MÓDULO (PRECEPTORÍA + ADMIN)
  // ============================================================================

  private mapDbAusencia(row: any): AusenciaModulo {
    const rawHistory = Array.isArray(row.historial_ediciones)
      ? row.historial_ediciones
      : Array.isArray(row.historialEdiciones)
      ? row.historialEdiciones
      : [];

    const cargoIdStr = row.cargoId || `cargo-${row.cargo_id}`;
    const agenteAusenteIdStr = row.agenteAusenteId || `ag-${row.agente_ausente_id}`;

    return {
      id: row.id || `aus-${row.ausencia_id}`,
      ausencia_id: row.ausencia_id,
      fecha: String(row.fecha || '').slice(0, 10),
      diaSemana: (row.dia_semana || row.diaSemana || getDiaSemanaFromYMD(String(row.fecha || '').slice(0, 10)) || 'Lunes') as any,
      cargoId: cargoIdStr,
      cargo_id: row.cargo_id,
      horarioId: row.horarioId || (row.horario_id ? `horario-${row.horario_id}` : undefined),
      horario_id: row.horario_id ?? null,
      horaIngreso: String(row.hora_desde || row.horaIngreso || '').slice(0, 5),
      horaSalida: String(row.hora_hasta || row.horaSalida || '').slice(0, 5),
      moduloLabel: row.modulo_label || row.moduloLabel || 'Horario Cargo',
      tipoSlot: (row.tipo_slot || row.tipoSlot || 'CLASE') as AusenciaSlotTipo,
      turno: row.turno || 'Mañana',
      agenteAusenteId: agenteAusenteIdStr,
      agente_ausente_id: row.agente_ausente_id,
      agenteAusenteLegajo: String(row.agente_ausente_legajo || row.agenteAusenteLegajo || ''),
      agenteAusenteNombre: row.agente_ausente_nombre || row.agenteAusenteNombre || '',
      observacion: row.observacion || undefined,
      estado: row.estado === 'anulada' ? 'anulada' : 'activa',
      registradoPorAgenteId: row.registradoPorAgenteId || (row.registrado_por_agente_id ? `ag-${row.registrado_por_agente_id}` : undefined),
      registrado_por_agente_id: row.registrado_por_agente_id ?? null,
      registradoPorLegajo: String(row.registrado_por_legajo || row.registradoPorLegajo || ''),
      registradoPorNombre: row.registrado_por_nombre || row.registradoPorNombre || '',
      registradoPorCargo: row.registrado_por_cargo || row.registradoPorCargo || '',
      actualizadoPorLegajo: row.actualizado_por_legajo || row.actualizadoPorLegajo || undefined,
      actualizadoPorNombre: row.actualizado_por_nombre || row.actualizadoPorNombre || undefined,
      historialEdiciones: rawHistory,
      createdAt: row.created_at || row.createdAt || new Date().toISOString(),
      updatedAt: row.updated_at || row.updatedAt || new Date().toISOString(),
    };
  }

  private dedupeAusenciasList(items: AusenciaModulo[]): AusenciaModulo[] {
    const byId = new Map<string, AusenciaModulo>();
    for (const item of items) {
      byId.set(item.id, item);
    }
    return Array.from(byId.values()).sort(
      (a, b) =>
        b.fecha.localeCompare(a.fecha) ||
        a.horaIngreso.localeCompare(b.horaIngreso) ||
        b.createdAt.localeCompare(a.createdAt)
    );
  }

  private upsertAusenciaInMemory(record: AusenciaModulo) {
    const idx = this.ausenciasModulos.findIndex((a) => a.id === record.id);
    if (idx >= 0) {
      this.ausenciasModulos[idx] = record;
    } else {
      this.ausenciasModulos = this.dedupeAusenciasList([record, ...this.ausenciasModulos]);
    }
  }

  private ensureAusenciasFirestoreListener() {
    if (this.ausenciasFirestoreUnsub) return;
    try {
      this.ausenciasFirestoreUnsub = onSnapshot(
        query(collection(db, 'system_settings'), where('estado', 'in', ['activa', 'anulada'])),
        (snap) => {
          const items: AusenciaModulo[] = [];
          snap.forEach((docSnap) => {
            if (docSnap.id.startsWith('ausmod_')) {
              items.push(this.mapDbAusencia({ id: docSnap.id, ...docSnap.data() }));
            }
          });
          this.ausenciasModulos = this.dedupeAusenciasList(items);
          this.notifyListeners();
        },
        (err) => {
          console.warn('Firestore ausencias listener notice:', err?.message || err);
        }
      );
    } catch (e) {
      console.warn('Could not attach Firestore ausencias listener:', e);
    }
  }

  public async refreshAusenciasFromStore(notify = true): Promise<void> {
    try {
      const { data, error } = await this.fetchAllRows(
        'ausencias_modulos',
        'fecha',
        false,
        'ausencia_id'
      );

      if (!error && data) {
        this.ausenciasStorageMode = 'supabase';
        this.ausenciasModulos = this.dedupeAusenciasList(
          data.map((row: any) => this.mapDbAusencia(row))
        );
        if (notify) this.notifyListeners();
        return;
      }

      const msg = `${error?.message || ''} ${error?.code || ''}`.toLowerCase();
      if (
        msg.includes('pgrst205') ||
        msg.includes('does not exist') ||
        msg.includes('schema cache') ||
        msg.includes('could not find the table')
      ) {
        this.ausenciasStorageMode = 'firestore';
        const snap = await getDocs(
          query(collection(db, 'system_settings'), where('estado', 'in', ['activa', 'anulada']))
        );
        const items: AusenciaModulo[] = [];
        snap.forEach((docSnap) => {
          if (docSnap.id.startsWith('ausmod_')) {
            items.push(this.mapDbAusencia({ id: docSnap.id, ...docSnap.data() }));
          }
        });
        this.ausenciasModulos = this.dedupeAusenciasList(items);
        this.ensureAusenciasFirestoreListener();
        if (notify) this.notifyListeners();
      } else if (error) {
        console.warn('Error fetching ausencias_modulos:', error.message);
      }
    } catch (err) {
      console.warn('Error refreshing ausencias:', err);
    }
  }

  public getAusenciasStorageMode(): 'supabase' | 'firestore' {
    return this.ausenciasStorageMode;
  }

  public getAusenciasModulos(includeAnuladas = false): AusenciaModulo[] {
    if (includeAnuladas) return this.ausenciasModulos;
    return this.ausenciasModulos.filter((a) => a.estado !== 'anulada');
  }

  public getAusenciasPorFecha(fecha: string, includeAnuladas = true): AusenciaModulo[] {
    return this.ausenciasModulos.filter(
      (a) => a.fecha === fecha && (includeAnuladas || a.estado !== 'anulada')
    );
  }

  public async verifyPreceptoriaAccess(
    dniInput: string,
    legajoInput: string
  ): Promise<{ success: boolean; session?: PreceptoriaSession; error?: string }> {
    await this.initialize();

    const cleanDni = String(dniInput || '').replace(/\D/g, '');
    const cleanLegajo = String(legajoInput || '').replace(/\D/g, '');

    if (!cleanDni || !cleanLegajo) {
      return {
        success: false,
        error: 'Debe ingresar tanto su número de DNI como su número de Legajo.',
      };
    }

    const allAgents = this.getAgents();
    const matchedAgent = allAgents.find((ag) => {
      if (!ag.activo) return false;
      const agDni = String(ag.dni || '').replace(/\D/g, '');
      const agLegajo = String(ag.employeeNumber || ag.legajo || '').replace(/\D/g, '');
      return agDni === cleanDni && agLegajo === cleanLegajo;
    });

    if (!matchedAgent) {
      return {
        success: false,
        error: 'No se encontró un agente activo con esa combinación de DNI y Legajo.',
      };
    }

    // Buscar asignación activa en Jefe o Subjefe de Preceptores
    const preceptoriaPuestos = this.puestos.filter((p) => {
      if (p.activo === false) return false;
      const isAssigned = p.agentesAsignados.some(
        (asig) =>
          asig.agenteId === matchedAgent.id ||
          (matchedAgent.agente_id && asig.agenteId === `ag-${matchedAgent.agente_id}`) ||
          (matchedAgent.agente_id && asig.agenteId === String(matchedAgent.agente_id))
      );
      if (!isAssigned) return false;

      const cargo = this.cargos.find(
        (c) => c.id === p.cargoId || (p.cargo_id !== undefined && c.cargo_id === p.cargo_id)
      );
      if (!cargo || cargo.activo === false) return false;
      const desc = (cargo.descripcion || '').toLowerCase();
      return desc.includes('jefe de preceptores') || desc.includes('subjefe de preceptores');
    });

    if (preceptoriaPuestos.length === 0) {
      return {
        success: false,
        error:
          'Sus datos coinciden, pero actualmente no figura asignado al cargo de Jefe de Preceptores o Subjefe de Preceptores.',
      };
    }

    // Priorizar el rol exacto (Subjefe si solo tiene Subjefe, o Jefe si tiene Jefe)
    const matchedCargos = preceptoriaPuestos
      .map((p) =>
        this.cargos.find(
          (c) => c.id === p.cargoId || (p.cargo_id !== undefined && c.cargo_id === p.cargo_id)
        )
      )
      .filter((c): c is Cargo => Boolean(c));

    const subjefeCargo = matchedCargos.find((c) =>
      (c.descripcion || '').toLowerCase().includes('subjefe')
    );
    const jefeCargo = matchedCargos.find(
      (c) =>
        (c.descripcion || '').toLowerCase().includes('jefe') &&
        !(c.descripcion || '').toLowerCase().includes('subjefe')
    );

    const primaryCargo = jefeCargo || subjefeCargo || matchedCargos[0];
    const isSubjefe = (primaryCargo.descripcion || '').toLowerCase().includes('subjefe');

    const session: PreceptoriaSession = {
      agenteId: matchedAgent.id,
      agente_id: matchedAgent.agente_id,
      legajo: String(matchedAgent.employeeNumber || matchedAgent.legajo || cleanLegajo),
      dni: String(matchedAgent.dni || cleanDni),
      fullName: matchedAgent.fullName,
      cargoId: primaryCargo.id,
      cargoDescripcion: isSubjefe ? 'Subjefe de Preceptores' : 'Jefe de Preceptores',
      turnoHabitual: primaryCargo.turno || (isSubjefe ? 'Tarde' : 'Mañana'),
      loggedInAt: new Date().toISOString(),
    };

    return { success: true, session };
  }

  public async registrarAusenciasModulos(
    items: Array<{
      fecha: string;
      cargoId: string;
      horarioId?: string;
      horaIngreso: string;
      horaSalida: string;
      moduloLabel: string;
      tipoSlot: AusenciaSlotTipo;
      turno: string;
      agenteAusenteId: string;
      observacion?: string;
    }>,
    actor: AusenciaActor
  ): Promise<{ createdCount: number; skippedDuplicates: number; records: AusenciaModulo[] }> {
    await this.initialize();
    const nowIso = new Date().toISOString();
    const createdRecords: AusenciaModulo[] = [];
    let skippedDuplicates = 0;

    const actorLegajo = String(actor.legajo || 'ADMIN').trim().slice(0, 50);
    const actorNombre = String(actor.fullName || 'Administración').trim().slice(0, 200);
    const actorCargo = String(actor.cargoDescripcion || 'Administración').trim().slice(0, 150);

    for (const item of items) {
      const duplicate = this.ausenciasModulos.find(
        (existing) =>
          existing.estado === 'activa' &&
          existing.fecha === item.fecha &&
          existing.cargoId === item.cargoId &&
          existing.horaIngreso === item.horaIngreso &&
          existing.horaSalida === item.horaSalida &&
          existing.agenteAusenteId === item.agenteAusenteId
      );

      if (duplicate) {
        skippedDuplicates++;
        continue;
      }

      const agObj = this.agents.find((a) => a.id === item.agenteAusenteId);
      const cargoObj = this.cargos.find((c) => c.id === item.cargoId);
      const numCargoId =
        cargoObj?.cargo_id || parseInt(item.cargoId.replace(/\D/g, ''), 10) || undefined;
      const numAgenteId =
        agObj?.agente_id || parseInt(item.agenteAusenteId.replace(/\D/g, ''), 10) || undefined;
      const numHorarioId =
        item.horarioId && /^\d+$/.test(item.horarioId.replace(/^horario-/, ''))
          ? parseInt(item.horarioId.replace(/^horario-/, ''), 10)
          : null;
      const diaSemana = getDiaSemanaFromYMD(item.fecha) || 'Lunes';
      const agenteNombre = agObj?.fullName || `Agente ${item.agenteAusenteId}`;
      const agenteLegajo = String(agObj?.employeeNumber || agObj?.legajo || '');

      const historyEntry: AusenciaEditHistoryItem = {
        id: `ah-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        accion: 'CREACION',
        legajo: actorLegajo,
        nombre: actorNombre,
        fechaHora: nowIso,
        detalle: `Ausencia registrada por ${actorCargo} (${item.moduloLabel})${
          item.observacion?.trim() ? ` — Obs: ${item.observacion.trim()}` : ''
        }`,
      };

      const baseRecord: AusenciaModulo = {
        id: `ausmod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        fecha: item.fecha,
        diaSemana,
        cargoId: item.cargoId,
        cargo_id: numCargoId,
        horarioId: item.horarioId,
        horario_id: numHorarioId,
        horaIngreso: item.horaIngreso,
        horaSalida: item.horaSalida,
        moduloLabel: item.moduloLabel,
        tipoSlot: item.tipoSlot,
        turno: item.turno,
        agenteAusenteId: item.agenteAusenteId,
        agente_ausente_id: numAgenteId,
        agenteAusenteLegajo: agenteLegajo,
        agenteAusenteNombre: agenteNombre,
        observacion: item.observacion?.trim() || undefined,
        estado: 'activa',
        registradoPorAgenteId: actor.agenteId,
        registrado_por_agente_id: actor.agente_id || null,
        registradoPorLegajo: actorLegajo,
        registradoPorNombre: actorNombre,
        registradoPorCargo: actorCargo,
        actualizadoPorLegajo: actorLegajo,
        actualizadoPorNombre: actorNombre,
        historialEdiciones: [historyEntry],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (this.ausenciasStorageMode === 'supabase' && numCargoId && numAgenteId) {
        const dbPayload = {
          fecha: baseRecord.fecha,
          dia_semana: baseRecord.diaSemana,
          cargo_id: numCargoId,
          horario_id: numHorarioId,
          hora_desde: baseRecord.horaIngreso,
          hora_hasta: baseRecord.horaSalida,
          modulo_label: baseRecord.moduloLabel,
          tipo_slot: baseRecord.tipoSlot,
          turno: baseRecord.turno,
          agente_ausente_id: numAgenteId,
          agente_ausente_legajo: baseRecord.agenteAusenteLegajo,
          agente_ausente_nombre: baseRecord.agenteAusenteNombre,
          observacion: baseRecord.observacion || null,
          estado: 'activa',
          registrado_por_agente_id: actor.agente_id || null,
          registrado_por_legajo: baseRecord.registradoPorLegajo,
          registrado_por_nombre: baseRecord.registradoPorNombre,
          registrado_por_cargo: baseRecord.registradoPorCargo,
          actualizado_por_legajo: baseRecord.actualizadoPorLegajo,
          actualizado_por_nombre: baseRecord.actualizadoPorNombre,
          historial_ediciones: baseRecord.historialEdiciones,
          created_at: nowIso,
          updated_at: nowIso,
        };

        const { data: ins, error } = await this.insertWithIdentityFallback(
          'ausencias_modulos',
          'ausencia_id',
          dbPayload
        );

        if (!error && ins) {
          const mapped = this.mapDbAusencia(ins);
          this.upsertAusenciaInMemory(mapped);
          createdRecords.push(mapped);
          continue;
        }

        const msg = `${error?.message || ''} ${error?.code || ''}`.toLowerCase();
        if (
          msg.includes('pgrst205') ||
          msg.includes('does not exist') ||
          msg.includes('schema cache') ||
          msg.includes('could not find the table')
        ) {
          this.ausenciasStorageMode = 'firestore';
          this.ensureAusenciasFirestoreListener();
        } else if (error) {
          throw new Error(error.message || 'Error guardando ausencia en Supabase.');
        }
      }

      // Firestore persistence fallback
      await setDoc(doc(db, 'system_settings', baseRecord.id), baseRecord);
      this.upsertAusenciaInMemory(baseRecord);
      createdRecords.push(baseRecord);
    }

    if (createdRecords.length > 0) {
      this.notifyListeners();
    }

    return {
      createdCount: createdRecords.length,
      skippedDuplicates,
      records: createdRecords,
    };
  }

  public async editarAusenciaModulo(
    ausenciaId: string,
    updates: {
      agenteAusenteId?: string;
      observacion?: string;
      estado?: 'activa' | 'anulada';
    },
    actor: { legajo: string; nombre: string }
  ): Promise<AusenciaModulo> {
    const idx = this.ausenciasModulos.findIndex((a) => a.id === ausenciaId);
    if (idx === -1) {
      throw new Error('Registro de ausencia no encontrado.');
    }

    const current = this.ausenciasModulos[idx];
    const nowIso = new Date().toISOString();
    const changes: string[] = [];

    let nextAgenteId = current.agenteAusenteId;
    let nextAgenteNumId = current.agente_ausente_id;
    let nextAgenteLegajo = current.agenteAusenteLegajo;
    let nextAgenteNombre = current.agenteAusenteNombre;

    if (updates.agenteAusenteId && updates.agenteAusenteId !== current.agenteAusenteId) {
      const newAg = this.agents.find((a) => a.id === updates.agenteAusenteId);
      if (!newAg) {
        throw new Error('Agente seleccionado no encontrado.');
      }
      nextAgenteId = newAg.id;
      nextAgenteNumId = newAg.agente_id;
      nextAgenteLegajo = String(newAg.employeeNumber || newAg.legajo || '');
      nextAgenteNombre = newAg.fullName;
      changes.push(
        `Docente cambiado de "${current.agenteAusenteNombre} (Leg. ${current.agenteAusenteLegajo})" a "${nextAgenteNombre} (Leg. ${nextAgenteLegajo})"`
      );
    }

    const nextObs =
      updates.observacion !== undefined
        ? updates.observacion.trim() || undefined
        : current.observacion;
    if (updates.observacion !== undefined && (nextObs || '') !== (current.observacion || '')) {
      changes.push(
        nextObs
          ? `Observación actualizada: "${nextObs}"`
          : `Observación eliminada (antes: "${current.observacion}")`
      );
    }

    const nextEstado = updates.estado || current.estado;
    let accion: AusenciaEditHistoryItem['accion'] = 'EDICION';
    if (nextEstado !== current.estado) {
      if (nextEstado === 'anulada') {
        accion = 'ANULACION';
        changes.push('Ausencia anulada');
      } else {
        accion = 'REACTIVACION';
        changes.push('Ausencia reactivada');
      }
    }

    if (changes.length === 0) {
      return current;
    }

    const historyEntry: AusenciaEditHistoryItem = {
      id: `ah-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      accion,
      legajo: actor.legajo,
      nombre: actor.nombre,
      fechaHora: nowIso,
      detalle: changes.join(' • '),
    };

    const updatedRecord: AusenciaModulo = {
      ...current,
      agenteAusenteId: nextAgenteId,
      agente_ausente_id: nextAgenteNumId,
      agenteAusenteLegajo: nextAgenteLegajo,
      agenteAusenteNombre: nextAgenteNombre,
      observacion: nextObs,
      estado: nextEstado,
      actualizadoPorLegajo: actor.legajo,
      actualizadoPorNombre: actor.nombre,
      historialEdiciones: [...(current.historialEdiciones || []), historyEntry],
      updatedAt: nowIso,
    };

    if (this.ausenciasStorageMode === 'supabase' && current.ausencia_id) {
      const { error } = await supabase
        .from('ausencias_modulos')
        .update({
          agente_ausente_id: nextAgenteNumId,
          agente_ausente_legajo: nextAgenteLegajo,
          agente_ausente_nombre: nextAgenteNombre,
          observacion: nextObs || null,
          estado: nextEstado,
          actualizado_por_legajo: actor.legajo,
          actualizado_por_nombre: actor.nombre,
          historial_ediciones: updatedRecord.historialEdiciones,
          updated_at: nowIso,
        })
        .eq('ausencia_id', current.ausencia_id);

      if (error) {
        throw new Error(error.message || 'Error actualizando ausencia en Supabase.');
      }
    } else {
      await setDoc(doc(db, 'system_settings', updatedRecord.id), updatedRecord, { merge: true });
    }

    this.upsertAusenciaInMemory(updatedRecord);
    this.notifyListeners();
    return updatedRecord;
  }

  public checkRespaldoAusencia(params: {
    fecha: string;
    cargoId: string;
    agenteAusenteId: string;
    agenteAusenteLegajo?: string;
  }): RespaldoAusencia {
    const fechaTarget = normalizeSisoDate(params.fecha) || params.fecha;
    const agent =
      this.agents.find((a) => a.id === params.agenteAusenteId) ||
      this.agents.find(
        (a) =>
          params.agenteAusenteLegajo &&
          String(a.employeeNumber || a.legajo || '').trim() === params.agenteAusenteLegajo.trim()
      );

    const legajoLower = String(
      agent?.employeeNumber || agent?.legajo || params.agenteAusenteLegajo || ''
    )
      .trim()
      .toLowerCase();
    const dniDigits = String(agent?.dni || '').replace(/\D/g, '');

    // 1. Verificar SISO vigente en esa fecha
    const matchingSiso = this.sisoLicenses.filter((s) => {
      const sLegajo = String(s.nro_empleado ?? s.nroEmpleado ?? '').trim().toLowerCase();
      const sDni = String(s.dni || '').replace(/\D/g, '');
      const matchesAgent =
        (legajoLower && sLegajo === legajoLower) || (dniDigits && sDni === dniDigits);
      if (!matchesAgent) return false;
      const normFrom = normalizeSisoDate(String(s.desde || s.fecha_desde || ''));
      const normTo = normalizeSisoDate(String(s.hasta || s.fecha_hasta || ''));
      return Boolean(normFrom && normTo && normFrom <= fechaTarget && normTo >= fechaTarget);
    });

    if (matchingSiso.length > 0) {
      // Priorizar si hay uno JUSTIFICADO
      const bestSiso =
        matchingSiso.find((s) => (s.justifica || '').toUpperCase().includes('JUSTIFICADO')) ||
        matchingSiso[0];
      const normFrom = normalizeSisoDate(String(bestSiso.desde || bestSiso.fecha_desde || ''));
      const normTo = normalizeSisoDate(String(bestSiso.hasta || bestSiso.fecha_hasta || ''));
      const code = String(bestSiso.codLicencia || bestSiso.cod_licencia || '').trim();
      const tipo = String(bestSiso.tipo || '').trim();
      return {
        estado: 'SISO',
        titulo: `Licencia SISO (${bestSiso.justifica || 'Registrada'})`,
        detalle: `${[code, tipo].filter(Boolean).join(' - ')} • Vigente ${formatDMY(normFrom)} al ${formatDMY(normTo)}`,
        sisoId: bestSiso.id,
        sisoJustifica: bestSiso.justifica,
        dateFrom: normFrom,
        dateTo: normTo,
      };
    }

    // 2. Verificar Solicitud de Licencia vigente en esa fecha
    const puesto = this.puestos.find((p) => p.cargoId === params.cargoId);
    const matchingReqs = this.requests.filter((r) => {
      if (r.status === 'Eliminada' || r.status === 'Rechazada') return false;
      const rLegajo = String(r.employeeNumber || '').trim().toLowerCase();
      const rDni = String(r.agentDni || '').replace(/\D/g, '');
      const matchesAgent =
        (legajoLower && rLegajo === legajoLower) || (dniDigits && rDni === dniDigits);
      if (!matchesAgent) return false;
      const normFrom = normalizeSisoDate(r.dateFrom);
      const normTo = normalizeSisoDate(r.dateTo);
      return Boolean(normFrom && normTo && normFrom <= fechaTarget && normTo >= fechaTarget);
    });

    if (matchingReqs.length > 0) {
      const coversCargo = (req: LicenseRequest): boolean => {
        const sel = (req.postsSelection || 'ALL').trim();
        if (sel === 'ALL' || sel === '') return true;
        const tokens = sel.split(',').map((t) => t.trim());
        if (puesto) {
          if (tokens.includes(puesto.id)) return true;
          if (puesto.puesto_id !== undefined && tokens.includes(String(puesto.puesto_id))) return true;
        }
        return tokens.includes(params.cargoId);
      };

      const reqCovering = matchingReqs.find(coversCargo);
      if (reqCovering) {
        const isPending = reqCovering.status === 'Pendiente';
        return {
          estado: isPending ? 'SOLICITUD_PENDIENTE' : 'SOLICITUD_CUBIERTA',
          titulo: isPending
            ? 'Solicitud Pendiente de Revisión'
            : `Solicitud ${reqCovering.status}`,
          detalle: `${reqCovering.licenseTypeCode} - ${reqCovering.licenseTypeName} (${reqCovering.id}) • ${formatDMY(reqCovering.dateFrom)} al ${formatDMY(reqCovering.dateTo)}`,
          solicitudId: reqCovering.id,
          solicitudStatus: reqCovering.status,
          dateFrom: reqCovering.dateFrom,
          dateTo: reqCovering.dateTo,
        };
      }

      const otherReq = matchingReqs[0];
      return {
        estado: 'SOLICITUD_OTRO_CARGO',
        titulo: 'Solicitud en Otro Cargo',
        detalle: `Posee solicitud ${otherReq.status} (${otherReq.id}: ${otherReq.postDescription}) para esa fecha, pero no incluye este cargo.`,
        solicitudId: otherReq.id,
        solicitudStatus: otherReq.status,
        dateFrom: otherReq.dateFrom,
        dateTo: otherReq.dateTo,
      };
    }

    return {
      estado: 'SIN_RESPALDO',
      titulo: 'Sin Licencia ni Solicitud',
      detalle: 'No registra licencia en SISO ni solicitud interna para esta fecha.',
    };
  }

  // ASAMBLEA PUBLICACIONES (SUPABASE + RESPALDO LOCAL PROVISORIO SI FALTA TABLA)
  private loadAsambleaLocalFallback(): Map<string, AsambleaPublicacionRecord> {
    const map = new Map<string, AsambleaPublicacionRecord>();
    if (typeof localStorage === 'undefined') return map;
    try {
      const raw = localStorage.getItem('cpem_asamblea_publicaciones_v1');
      if (!raw) return map;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [key, val] of Object.entries(parsed)) {
          if (val && typeof val === 'object') {
            map.set(key, val as AsambleaPublicacionRecord);
          }
        }
      }
    } catch {
      // Ignore storage parse error
    }
    return map;
  }

  private saveAsambleaLocalFallback() {
    if (typeof localStorage === 'undefined') return;
    try {
      const obj: Record<string, AsambleaPublicacionRecord> = {};
      for (const [k, v] of this.asambleaPublicaciones.entries()) {
        obj[k] = v;
      }
      localStorage.setItem('cpem_asamblea_publicaciones_v1', JSON.stringify(obj));
    } catch {
      // Ignore storage quota error
    }
  }

  private mapDbAsambleaPublicacion(row: any): AsambleaPublicacionRecord {
    const numCargoId =
      row.cargo_id !== undefined && row.cargo_id !== null ? Number(row.cargo_id) : null;
    return {
      publicacion_id:
        row.publicacion_id !== undefined ? Number(row.publicacion_id) : undefined,
      itemKey: String(row.item_key || ''),
      cargoId: numCargoId ? `cargo-${numCargoId}` : '',
      cargo_id: numCargoId,
      tipoDisponibilidad:
        row.tipo_disponibilidad === 'LICENCIA_LARGA' ? 'LICENCIA_LARGA' : 'VACANTE',
      licenciaRef: row.licencia_ref ? String(row.licencia_ref) : undefined,
      estadoPublicacion: (row.estado_publicacion || 'sin_publicar') as AsambleaEstadoPublicacion,
      observacionCargo: row.observacion_cargo ? String(row.observacion_cargo) : undefined,
      observacionVacante: row.observacion_vacante ? String(row.observacion_vacante) : undefined,
      actualizadoPor: row.actualizado_por ? String(row.actualizado_por) : undefined,
      createdAt: row.created_at || undefined,
      updatedAt: row.updated_at || undefined,
    };
  }

  public async refreshAsambleaPublicacionesFromSupabase(notify = true): Promise<void> {
    try {
      const { data, error } = await this.fetchAllRows(
        'asamblea_publicaciones',
        'publicacion_id',
        false
      );

      if (!error && data) {
        this.asambleaStorageMode = 'supabase';
        const nextMap = new Map<string, AsambleaPublicacionRecord>();
        for (const row of data) {
          const mapped = this.mapDbAsambleaPublicacion(row);
          if (mapped.itemKey) {
            nextMap.set(mapped.itemKey, mapped);
          }
        }
        this.asambleaPublicaciones = nextMap;
        if (notify) this.notifyListeners();
        return;
      }

      const msg = `${error?.message || ''} ${error?.code || ''}`.toLowerCase();
      if (
        msg.includes('pgrst205') ||
        msg.includes('does not exist') ||
        msg.includes('schema cache') ||
        msg.includes('could not find the table')
      ) {
        this.asambleaStorageMode = 'local';
        this.asambleaPublicaciones = this.loadAsambleaLocalFallback();
        if (notify) this.notifyListeners();
      } else if (error) {
        console.warn('Error fetching asamblea_publicaciones:', error.message);
      }
    } catch (err) {
      console.warn('Error refreshing asamblea_publicaciones:', err);
    }
  }

  public getAsambleaPublicacionesMap(): Map<string, AsambleaPublicacionRecord> {
    return this.asambleaPublicaciones;
  }

  public getAsambleaStorageMode(): 'supabase' | 'local' {
    return this.asambleaStorageMode;
  }

  public async saveAsambleaPublicacionState(payload: {
    itemKey: string;
    cargoId: string;
    cargo_id?: number | null;
    tipoDisponibilidad: 'VACANTE' | 'LICENCIA_LARGA';
    licenciaRef?: string;
    estadoPublicacion: AsambleaEstadoPublicacion;
    observacionCargo?: string;
    observacionVacante?: string;
  }): Promise<{ mode: 'supabase' | 'local'; record: AsambleaPublicacionRecord }> {
    const previous = this.asambleaPublicaciones.get(payload.itemKey);
    const numCargoId =
      payload.cargo_id || parseInt(String(payload.cargoId || '').replace(/\D/g, ''), 10) || null;
    const actorEmail = authService.getCurrentUser()?.email || 'admin@cpem25.edu.ar';
    const nowIso = new Date().toISOString();

    const optimistic: AsambleaPublicacionRecord = {
      publicacion_id: previous?.publicacion_id,
      itemKey: payload.itemKey,
      cargoId: payload.cargoId,
      cargo_id: numCargoId,
      tipoDisponibilidad: payload.tipoDisponibilidad,
      licenciaRef: payload.licenciaRef,
      estadoPublicacion: payload.estadoPublicacion,
      observacionCargo: payload.observacionCargo,
      observacionVacante: payload.observacionVacante,
      actualizadoPor: actorEmail,
      createdAt: previous?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    const nextMap = new Map(this.asambleaPublicaciones);
    nextMap.set(payload.itemKey, optimistic);
    this.asambleaPublicaciones = nextMap;
    this.notifyListeners();

    if (numCargoId && this.asambleaStorageMode === 'supabase') {
      try {
        const { data, error } = await supabase
          .from('asamblea_publicaciones')
          .upsert(
            {
              item_key: payload.itemKey,
              cargo_id: numCargoId,
              tipo_disponibilidad: payload.tipoDisponibilidad,
              licencia_ref: payload.licenciaRef || null,
              estado_publicacion: payload.estadoPublicacion,
              observacion_cargo: payload.observacionCargo?.trim() || null,
              observacion_vacante: payload.observacionVacante?.trim() || null,
              actualizado_por: actorEmail,
              updated_at: nowIso,
            },
            { onConflict: 'item_key' }
          )
          .select('*')
          .single();

        if (!error && data) {
          const persisted = this.mapDbAsambleaPublicacion(data);
          const refreshed = new Map(this.asambleaPublicaciones);
          refreshed.set(persisted.itemKey, persisted);
          this.asambleaPublicaciones = refreshed;
          this.notifyListeners();
          return { mode: 'supabase', record: persisted };
        }

        const msg = `${error?.message || ''} ${error?.code || ''}`.toLowerCase();
        if (
          msg.includes('pgrst205') ||
          msg.includes('does not exist') ||
          msg.includes('schema cache') ||
          msg.includes('could not find the table')
        ) {
          this.asambleaStorageMode = 'local';
          this.saveAsambleaLocalFallback();
          this.notifyListeners();
          return { mode: 'local', record: optimistic };
        }

        // Revert on authorization or validation error
        const rollback = new Map(this.asambleaPublicaciones);
        if (previous) rollback.set(payload.itemKey, previous);
        else rollback.delete(payload.itemKey);
        this.asambleaPublicaciones = rollback;
        this.notifyListeners();
        throw new Error(error?.message || 'No se pudo guardar el estado de publicación.');
      } catch (err: any) {
        if (this.asambleaStorageMode === 'supabase') {
          const rollback = new Map(this.asambleaPublicaciones);
          if (previous) rollback.set(payload.itemKey, previous);
          else rollback.delete(payload.itemKey);
          this.asambleaPublicaciones = rollback;
          this.notifyListeners();
        }
        throw err;
      }
    }

    this.asambleaStorageMode = 'local';
    this.saveAsambleaLocalFallback();
    return { mode: 'local', record: optimistic };
  }

  // ============================================================================
  // PLANTA FUNCIONAL (ws.neuquen.gov.ar/web/ - CPEM N° 25 escnro 466)
  // ============================================================================
  private isMissingTableError(error: any): boolean {
    if (!error) return false;
    const msg = `${error?.message || ''} ${error?.code || ''}`.toLowerCase();
    return (
      msg.includes('pgrst205') ||
      msg.includes('does not exist') ||
      msg.includes('schema cache') ||
      msg.includes('could not find the table')
    );
  }

  private loadPfLocalFallback() {
    if (typeof localStorage === 'undefined') return;
    try {
      const cfgRaw = localStorage.getItem('cpem_pf_config_v1');
      if (cfgRaw) {
        const parsed = JSON.parse(cfgRaw);
        const nonEmptySitRev: Record<string, string> = Object.fromEntries(
          Object.entries(parsed?.sitRevMap || {})
            .filter(([, v]) => String(v ?? '').trim() !== '')
            .map(([k, v]) => [k, String(v).trim()])
        );
        const rawTid = String(parsed?.tidnroDefault || '').trim();
        this.pfConfig = {
          ...DEFAULT_PF_CONFIG,
          ...parsed,
          tidnroDefault: !rawTid || rawTid === '5' ? '1' : rawTid,
          tipotramnroDefault:
            String(parsed?.tipotramnroDefault || '').trim() || DEFAULT_PF_CONFIG.tipotramnroDefault,
          sitRevMap: { ...DEFAULT_PF_CONFIG.sitRevMap, ...nonEmptySitRev },
        };
      }
      const catRaw = localStorage.getItem('cpem_pf_catalogos_v1');
      if (catRaw) {
        const arr = JSON.parse(catRaw);
        if (Array.isArray(arr)) this.pfCatalogos = this.mergeDefaultPfCatalogos(arr);
      }
      const mcRaw = localStorage.getItem('cpem_pf_mapeos_cargos_v1');
      if (mcRaw) {
        const obj = JSON.parse(mcRaw);
        const map = new Map<number, PfMapeoCargo>();
        Object.entries(obj || {}).forEach(([k, v]) => map.set(Number(k), v as PfMapeoCargo));
        this.pfMapeosCargos = map;
      }
      const mmRaw = localStorage.getItem('cpem_pf_mapeos_motivos_v1');
      if (mmRaw) {
        const obj = JSON.parse(mmRaw);
        const map = new Map<string, PfMapeoMotivo>();
        Object.entries(obj || {}).forEach(([k, v]) => map.set(k, v as PfMapeoMotivo));
        this.pfMapeosMotivos = map;
      }
      const envRaw = localStorage.getItem('cpem_pf_envios_v1');
      if (envRaw) {
        const obj = JSON.parse(envRaw);
        const map = new Map<string, PfEnvioRecord>();
        Object.entries(obj || {}).forEach(([k, v]) => map.set(k, v as PfEnvioRecord));
        this.pfEnvios = map;
      }
    } catch {
      // Ignore storage parse error
    }
  }

  private savePfLocalFallback() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem('cpem_pf_config_v1', JSON.stringify(this.pfConfig));
      localStorage.setItem('cpem_pf_catalogos_v1', JSON.stringify(this.pfCatalogos));
      localStorage.setItem(
        'cpem_pf_mapeos_cargos_v1',
        JSON.stringify(Object.fromEntries(this.pfMapeosCargos.entries()))
      );
      localStorage.setItem(
        'cpem_pf_mapeos_motivos_v1',
        JSON.stringify(Object.fromEntries(this.pfMapeosMotivos.entries()))
      );
      localStorage.setItem(
        'cpem_pf_envios_v1',
        JSON.stringify(Object.fromEntries(this.pfEnvios.entries()))
      );
    } catch {
      // Ignore quota error
    }
  }

  private mergeDefaultPfCatalogos(items: PfCatalogoItem[]): PfCatalogoItem[] {
    // Limpiar el viejo valor erróneo tipo_doc DNI='5' (en el HTML real value='1')
    const cleaned = items.filter(
      (c) => !(c.tipo === 'tipo_doc' && c.codigo === '5' && c.nroInterno === '5')
    );
    const merged = [...cleaned];
    const existingKeys = new Set(cleaned.map((c) => `${c.tipo}|${c.codigo.toUpperCase()}`));
    for (const def of ALL_DEFAULT_PF_CATALOGOS) {
      const k = `${def.tipo}|${def.codigo.toUpperCase()}`;
      if (!existingKeys.has(k)) {
        merged.push(def);
        existingKeys.add(k);
      }
    }
    return merged;
  }

  private mapDbPfConfig(row: any): PfConfiguracion {
    const nonEmptySitRev: Record<string, string> =
      row.sit_rev_map && typeof row.sit_rev_map === 'object'
        ? Object.fromEntries(
            Object.entries(row.sit_rev_map)
              .filter(([, v]) => String(v ?? '').trim() !== '')
              .map(([k, v]) => [k, String(v).trim()])
          )
        : {};
    const rawTid = String(row.tidnro_default || '').trim();
    return {
      config_id: row.config_id !== undefined ? Number(row.config_id) : undefined,
      clave: String(row.clave || 'default'),
      baseUrl: String(row.base_url || DEFAULT_PF_CONFIG.baseUrl),
      escnro: String(row.escnro || '466'),
      tenro: String(row.tenro || ''),
      nuevoDefault: Number(row.nuevo_default ?? 1),
      tidnroDefault: !rawTid || rawTid === '5' ? '1' : rawTid,
      tipotramnroDefault:
        String(row.tipotramnro_default || '').trim() || DEFAULT_PF_CONFIG.tipotramnroDefault,
      autoMarcarAlEnviar: Boolean(row.auto_marcar_al_enviar),
      sitRevMap: {
        ...DEFAULT_PF_CONFIG.sitRevMap,
        ...nonEmptySitRev,
      },
      actualizadoPor: row.actualizado_por || undefined,
      updatedAt: row.updated_at || undefined,
    };
  }

  private mapDbPfCatalogo(row: any): PfCatalogoItem {
    return {
      catalogo_id: row.catalogo_id !== undefined ? Number(row.catalogo_id) : undefined,
      tipo: String(row.tipo) as PfCatalogoTipo,
      nroInterno: String(row.nro_interno || ''),
      codigo: String(row.codigo || ''),
      descripcion: String(row.descripcion || ''),
      meta: row.meta && typeof row.meta === 'object' ? row.meta : {},
      activo: row.activo !== false,
    };
  }

  private mapDbPfMapeoCargo(row: any): PfMapeoCargo {
    const cid = Number(row.cargo_id);
    return {
      mapeo_cargo_id: row.mapeo_cargo_id !== undefined ? Number(row.mapeo_cargo_id) : undefined,
      cargoId: `cargo-${cid}`,
      cargo_id: cid,
      categoriaCod: String(row.categoria_cod || ''),
      categoriaNro: String(row.categoria_nro || ''),
      categoriaDesc: row.categoria_desc || undefined,
      turnoCod: String(row.turno_cod || ''),
      turnoNro: String(row.turno_nro || ''),
      turnoDesc: row.turno_desc || undefined,
      gradoCod: String(row.grado_cod || ''),
      gradoDesc: row.grado_desc || undefined,
      seccionCod: String(row.seccion_cod || ''),
      seccionNro: String(row.seccion_nro || ''),
      seccionDesc: row.seccion_desc || undefined,
      materiaCod: String(row.materia_cod || ''),
      materiaNro: String(row.materia_nro || ''),
      materiaDesc: row.materia_desc || undefined,
      secuenciaOverride: row.secuencia_override || undefined,
      obligacionesDefault: row.obligaciones_default || undefined,
      sitRevDefault: row.sit_rev_default || undefined,
      actualizadoPor: row.actualizado_por || undefined,
      updatedAt: row.updated_at || undefined,
    };
  }

  private mapDbPfMapeoMotivo(row: any): PfMapeoMotivo {
    return {
      mapeo_motivo_id: row.mapeo_motivo_id !== undefined ? Number(row.mapeo_motivo_id) : undefined,
      origen: row.origen === 'SISO' ? 'SISO' : 'Solicitud',
      codigoLocal: String(row.codigo_local || ''),
      nombreLocal: row.nombre_local || undefined,
      tramiteCod: String(row.tramite_cod || ''),
      motivoDesc: row.motivo_desc || undefined,
      tipotramnro: String(row.tipotramnro || ''),
      actualizadoPor: row.actualizado_por || undefined,
      updatedAt: row.updated_at || undefined,
    };
  }

  private mapDbPfEnvio(row: any): PfEnvioRecord {
    const cid = Number(row.cargo_id);
    const agId = row.agente_id !== undefined && row.agente_id !== null ? Number(row.agente_id) : null;
    return {
      envio_id: row.envio_id !== undefined ? Number(row.envio_id) : undefined,
      itemKey: String(row.item_key || ''),
      origen: row.origen === 'SISO' ? 'SISO' : 'Solicitud',
      licenciaRef: String(row.licencia_ref || ''),
      cargoId: `cargo-${cid}`,
      cargo_id: cid,
      agenteId: agId ? `ag-${agId}` : undefined,
      agente_id: agId,
      estado: row.estado === 'anulada' ? 'anulada' : 'enviada',
      urlGenerada: row.url_generada || undefined,
      parametrosJson: row.parametros_json && typeof row.parametros_json === 'object' ? row.parametros_json : {},
      observacion: row.observacion || undefined,
      enviadoPor: row.enviado_por || undefined,
      enviadoAt: row.enviado_at || undefined,
      updatedAt: row.updated_at || undefined,
    };
  }

  public async refreshPfFromSupabase(notify = true): Promise<void> {
    try {
      const [cfgRes, catRes, mcRes, mmRes, envRes] = await Promise.all([
        supabase.from('pf_configuracion').select('*').eq('clave', 'default').maybeSingle(),
        this.fetchAllRows('pf_catalogos', 'catalogo_id', true),
        this.fetchAllRows('pf_mapeos_cargos', 'cargo_id', true),
        this.fetchAllRows('pf_mapeos_motivos', 'mapeo_motivo_id', true),
        this.fetchAllRows('pf_envios', 'envio_id', false),
      ]);

      const missing =
        this.isMissingTableError(cfgRes.error) ||
        this.isMissingTableError(catRes.error) ||
        this.isMissingTableError(mcRes.error) ||
        this.isMissingTableError(mmRes.error) ||
        this.isMissingTableError(envRes.error);

      if (missing) {
        this.pfStorageMode = 'local';
        this.loadPfLocalFallback();
        if (notify) this.notifyListeners();
        return;
      }

      this.pfStorageMode = 'supabase';
      if (!cfgRes.error && cfgRes.data) {
        this.pfConfig = this.mapDbPfConfig(cfgRes.data);
      }
      if (!catRes.error && catRes.data) {
        this.pfCatalogos = this.mergeDefaultPfCatalogos(
          catRes.data.map((r: any) => this.mapDbPfCatalogo(r))
        );
      }
      if (!mcRes.error && mcRes.data) {
        const map = new Map<number, PfMapeoCargo>();
        for (const r of mcRes.data) {
          const mapped = this.mapDbPfMapeoCargo(r);
          map.set(mapped.cargo_id, mapped);
        }
        this.pfMapeosCargos = map;
      }
      if (!mmRes.error && mmRes.data) {
        const map = new Map<string, PfMapeoMotivo>();
        for (const r of mmRes.data) {
          const mapped = this.mapDbPfMapeoMotivo(r);
          map.set(`${mapped.origen}|${mapped.codigoLocal}`, mapped);
        }
        this.pfMapeosMotivos = map;
      }
      if (!envRes.error && envRes.data) {
        const map = new Map<string, PfEnvioRecord>();
        for (const r of envRes.data) {
          const mapped = this.mapDbPfEnvio(r);
          if (mapped.itemKey) map.set(mapped.itemKey, mapped);
        }
        this.pfEnvios = map;
      }
      if (notify) this.notifyListeners();
    } catch (err) {
      console.warn('Error refreshing Planta Funcional from Supabase:', err);
    }
  }

  public getPfStorageMode(): 'supabase' | 'local' {
    return this.pfStorageMode;
  }

  public getPfConfig(): PfConfiguracion {
    return this.pfConfig;
  }

  public getPfCatalogos(tipo?: PfCatalogoTipo): PfCatalogoItem[] {
    if (!tipo) return this.pfCatalogos;
    return this.pfCatalogos.filter((c) => c.tipo === tipo && c.activo !== false);
  }

  public getPfMapeosCargosMap(): Map<number, PfMapeoCargo> {
    return this.pfMapeosCargos;
  }

  public getPfMapeosMotivosMap(): Map<string, PfMapeoMotivo> {
    return this.pfMapeosMotivos;
  }

  public getPfEnviosMap(): Map<string, PfEnvioRecord> {
    return this.pfEnvios;
  }

  public getPfEnvioKey(origen: 'Solicitud' | 'SISO', licenciaRef: string, cargo_id: number): string {
    return `${origen === 'SISO' ? 'siso' : 'sol'}|${String(licenciaRef).trim()}|${cargo_id}`;
  }

  public getPfLicenseSummary(
    origen: 'Solicitud' | 'SISO',
    licenciaRef: string,
    cargoIds: number[]
  ): { sent: number; total: number } {
    if (!cargoIds.length) return { sent: 0, total: 0 };
    let sent = 0;
    for (const cid of cargoIds) {
      const rec = this.pfEnvios.get(this.getPfEnvioKey(origen, licenciaRef, cid));
      if (rec && rec.estado === 'enviada') sent++;
    }
    return { sent, total: cargoIds.length };
  }

  public async savePfConfig(updates: Partial<PfConfiguracion>): Promise<'supabase' | 'local'> {
    const actorEmail = authService.getCurrentUser()?.email || 'admin@cpem25.edu.ar';
    const nowIso = new Date().toISOString();
    const next: PfConfiguracion = {
      ...this.pfConfig,
      ...updates,
      sitRevMap: {
        ...this.pfConfig.sitRevMap,
        ...(updates.sitRevMap || {}),
      },
      actualizadoPor: actorEmail,
      updatedAt: nowIso,
    };

    this.pfConfig = next;
    this.notifyListeners();

    if (this.pfStorageMode === 'supabase') {
      const { data, error } = await supabase
        .from('pf_configuracion')
        .upsert(
          {
            clave: 'default',
            base_url: next.baseUrl.trim() || DEFAULT_PF_CONFIG.baseUrl,
            escnro: next.escnro.trim() || '466',
            tenro: next.tenro.trim(),
            nuevo_default: Number(next.nuevoDefault || 1),
            tidnro_default: next.tidnroDefault.trim() || '1',
            tipotramnro_default: next.tipotramnroDefault.trim(),
            auto_marcar_al_enviar: Boolean(next.autoMarcarAlEnviar),
            sit_rev_map: next.sitRevMap,
            actualizado_por: actorEmail,
            updated_at: nowIso,
          },
          { onConflict: 'clave' }
        )
        .select('*')
        .single();

      if (!error && data) {
        this.pfConfig = this.mapDbPfConfig(data);
        this.notifyListeners();
        return 'supabase';
      }
      if (this.isMissingTableError(error)) {
        this.pfStorageMode = 'local';
        this.savePfLocalFallback();
        return 'local';
      }
      throw new Error(error?.message || 'Error al guardar configuración de Planta Funcional.');
    }

    this.savePfLocalFallback();
    return 'local';
  }

  public async upsertPfCatalogoItems(items: PfCatalogoItem[]): Promise<'supabase' | 'local'> {
    if (!items.length) return this.pfStorageMode;
    const nowIso = new Date().toISOString();

    // Update memory optimistically
    const merged = [...this.pfCatalogos];
    for (const item of items) {
      const idx = merged.findIndex(
        (m) => m.tipo === item.tipo && m.codigo.toUpperCase() === item.codigo.toUpperCase()
      );
      if (idx >= 0) {
        merged[idx] = { ...merged[idx], ...item, activo: true };
      } else {
        merged.push({ ...item, activo: true });
      }
    }
    this.pfCatalogos = merged;
    this.notifyListeners();

    if (this.pfStorageMode === 'supabase') {
      const rows = items.map((it) => ({
        tipo: it.tipo,
        nro_interno: String(it.nroInterno || '').trim(),
        codigo: String(it.codigo || '').trim(),
        descripcion: String(it.descripcion || '').trim(),
        meta: it.meta || {},
        activo: true,
        updated_at: nowIso,
      }));
      const { error } = await supabase
        .from('pf_catalogos')
        .upsert(rows, { onConflict: 'tipo,codigo' });

      if (!error) {
        await this.refreshPfFromSupabase(true);
        return 'supabase';
      }
      if (this.isMissingTableError(error)) {
        this.pfStorageMode = 'local';
        this.savePfLocalFallback();
        return 'local';
      }
      throw new Error(error?.message || 'Error al importar códigos al catálogo.');
    }

    this.savePfLocalFallback();
    return 'local';
  }

  public async deletePfCatalogoItem(item: PfCatalogoItem): Promise<'supabase' | 'local'> {
    this.pfCatalogos = this.pfCatalogos.filter(
      (c) => !(c.tipo === item.tipo && c.codigo === item.codigo)
    );
    this.notifyListeners();

    if (this.pfStorageMode === 'supabase') {
      const query = item.catalogo_id
        ? supabase.from('pf_catalogos').delete().eq('catalogo_id', item.catalogo_id)
        : supabase.from('pf_catalogos').delete().eq('tipo', item.tipo).eq('codigo', item.codigo);
      const { error } = await query;
      if (!error) return 'supabase';
      if (this.isMissingTableError(error)) {
        this.pfStorageMode = 'local';
        this.savePfLocalFallback();
        return 'local';
      }
      throw new Error(error?.message || 'Error al eliminar elemento del catálogo.');
    }

    this.savePfLocalFallback();
    return 'local';
  }

  public async savePfMapeoCargo(
    payload: Omit<PfMapeoCargo, 'cargoId' | 'mapeo_cargo_id' | 'actualizadoPor' | 'updatedAt'>
  ): Promise<'supabase' | 'local'> {
    const actorEmail = authService.getCurrentUser()?.email || 'admin@cpem25.edu.ar';
    const nowIso = new Date().toISOString();
    const record: PfMapeoCargo = {
      ...payload,
      cargoId: `cargo-${payload.cargo_id}`,
      actualizadoPor: actorEmail,
      updatedAt: nowIso,
    };

    const nextMap = new Map(this.pfMapeosCargos);
    nextMap.set(record.cargo_id, record);
    this.pfMapeosCargos = nextMap;
    this.notifyListeners();

    if (this.pfStorageMode === 'supabase') {
      const { data, error } = await supabase
        .from('pf_mapeos_cargos')
        .upsert(
          {
            cargo_id: record.cargo_id,
            categoria_cod: record.categoriaCod.trim(),
            categoria_nro: record.categoriaNro.trim(),
            categoria_desc: record.categoriaDesc?.trim() || null,
            turno_cod: record.turnoCod.trim(),
            turno_nro: record.turnoNro.trim(),
            turno_desc: record.turnoDesc?.trim() || null,
            grado_cod: record.gradoCod.trim(),
            grado_desc: record.gradoDesc?.trim() || null,
            seccion_cod: record.seccionCod.trim(),
            seccion_nro: record.seccionNro.trim(),
            seccion_desc: record.seccionDesc?.trim() || null,
            materia_cod: record.materiaCod.trim(),
            materia_nro: record.materiaNro.trim(),
            materia_desc: record.materiaDesc?.trim() || null,
            secuencia_override: record.secuenciaOverride?.trim() || null,
            obligaciones_default: record.obligacionesDefault?.trim() || null,
            sit_rev_default: record.sitRevDefault?.trim() || null,
            actualizado_por: actorEmail,
            updated_at: nowIso,
          },
          { onConflict: 'cargo_id' }
        )
        .select('*')
        .single();

      if (!error && data) {
        const refreshed = new Map(this.pfMapeosCargos);
        refreshed.set(record.cargo_id, this.mapDbPfMapeoCargo(data));
        this.pfMapeosCargos = refreshed;
        this.notifyListeners();
        return 'supabase';
      }
      if (this.isMissingTableError(error)) {
        this.pfStorageMode = 'local';
        this.savePfLocalFallback();
        return 'local';
      }
      throw new Error(error?.message || 'Error al guardar mapeo de cargo.');
    }

    this.savePfLocalFallback();
    return 'local';
  }

  public async savePfMapeoMotivo(
    payload: Omit<PfMapeoMotivo, 'mapeo_motivo_id' | 'actualizadoPor' | 'updatedAt'>
  ): Promise<'supabase' | 'local'> {
    const actorEmail = authService.getCurrentUser()?.email || 'admin@cpem25.edu.ar';
    const nowIso = new Date().toISOString();
    const record: PfMapeoMotivo = {
      ...payload,
      actualizadoPor: actorEmail,
      updatedAt: nowIso,
    };

    const key = `${record.origen}|${record.codigoLocal}`;
    const nextMap = new Map(this.pfMapeosMotivos);
    nextMap.set(key, record);
    this.pfMapeosMotivos = nextMap;
    this.notifyListeners();

    if (this.pfStorageMode === 'supabase') {
      const { data, error } = await supabase
        .from('pf_mapeos_motivos')
        .upsert(
          {
            origen: record.origen,
            codigo_local: record.codigoLocal.trim(),
            nombre_local: record.nombreLocal?.trim() || null,
            tramite_cod: record.tramiteCod.trim(),
            motivo_desc: record.motivoDesc?.trim() || null,
            tipotramnro: record.tipotramnro.trim(),
            actualizado_por: actorEmail,
            updated_at: nowIso,
          },
          { onConflict: 'origen,codigo_local' }
        )
        .select('*')
        .single();

      if (!error && data) {
        const refreshed = new Map(this.pfMapeosMotivos);
        const mapped = this.mapDbPfMapeoMotivo(data);
        refreshed.set(`${mapped.origen}|${mapped.codigoLocal}`, mapped);
        this.pfMapeosMotivos = refreshed;
        this.notifyListeners();
        return 'supabase';
      }
      if (this.isMissingTableError(error)) {
        this.pfStorageMode = 'local';
        this.savePfLocalFallback();
        return 'local';
      }
      throw new Error(error?.message || 'Error al guardar mapeo de motivo.');
    }

    this.savePfLocalFallback();
    return 'local';
  }

  public async savePfEnvioState(payload: {
    origen: 'Solicitud' | 'SISO';
    licenciaRef: string;
    cargo_id: number;
    agente_id?: number | null;
    estado: 'enviada' | 'anulada';
    urlGenerada?: string;
    parametrosJson?: Partial<PfEnvioParams>;
    observacion?: string;
  }): Promise<'supabase' | 'local'> {
    const actorEmail = authService.getCurrentUser()?.email || 'admin@cpem25.edu.ar';
    const nowIso = new Date().toISOString();
    const itemKey = this.getPfEnvioKey(payload.origen, payload.licenciaRef, payload.cargo_id);
    const previous = this.pfEnvios.get(itemKey);

    const optimistic: PfEnvioRecord = {
      envio_id: previous?.envio_id,
      itemKey,
      origen: payload.origen,
      licenciaRef: payload.licenciaRef,
      cargoId: `cargo-${payload.cargo_id}`,
      cargo_id: payload.cargo_id,
      agenteId: payload.agente_id ? `ag-${payload.agente_id}` : undefined,
      agente_id: payload.agente_id ?? null,
      estado: payload.estado,
      urlGenerada: payload.urlGenerada ?? previous?.urlGenerada,
      parametrosJson: payload.parametrosJson ?? previous?.parametrosJson,
      observacion: payload.observacion ?? previous?.observacion,
      enviadoPor: actorEmail,
      enviadoAt: nowIso,
      updatedAt: nowIso,
    };

    const nextMap = new Map(this.pfEnvios);
    nextMap.set(itemKey, optimistic);
    this.pfEnvios = nextMap;
    this.notifyListeners();

    if (this.pfStorageMode === 'supabase') {
      const { data, error } = await supabase
        .from('pf_envios')
        .upsert(
          {
            item_key: itemKey,
            origen: payload.origen,
            licencia_ref: String(payload.licenciaRef),
            cargo_id: payload.cargo_id,
            agente_id: payload.agente_id ?? null,
            estado: payload.estado,
            url_generada: optimistic.urlGenerada || null,
            parametros_json: optimistic.parametrosJson || {},
            observacion: optimistic.observacion?.trim() || null,
            enviado_por: actorEmail,
            enviado_at: nowIso,
            updated_at: nowIso,
          },
          { onConflict: 'item_key' }
        )
        .select('*')
        .single();

      if (!error && data) {
        const refreshed = new Map(this.pfEnvios);
        refreshed.set(itemKey, this.mapDbPfEnvio(data));
        this.pfEnvios = refreshed;
        this.notifyListeners();
        return 'supabase';
      }
      if (this.isMissingTableError(error)) {
        this.pfStorageMode = 'local';
        this.savePfLocalFallback();
        return 'local';
      }

      // Rollback on real error
      const rollback = new Map(this.pfEnvios);
      if (previous) rollback.set(itemKey, previous);
      else rollback.delete(itemKey);
      this.pfEnvios = rollback;
      this.notifyListeners();
      throw new Error(error?.message || 'Error al registrar estado de envío.');
    }

    this.savePfLocalFallback();
    return 'local';
  }

  /**
   * Sincroniza en bloque todos los cargos activos contra el listado oficial CSV
   * de Planta Funcional (actualiza categoria y materia_cod si existen las columnas
   * en public.cargos y completa pf_mapeos_cargos sin sobrescribir códigos ya cargados).
   */
  public async bulkSyncCargosPfFromSeed(): Promise<{
    matched: number;
    unmatched: number;
    updatedCargosCol: number;
    updatedMapeos: number;
    mode: 'supabase' | 'local';
    cargosColsMissing: boolean;
  }> {
    const activeCargos = this.cargos.filter((c) => c.activo !== false);
    const actorEmail = authService.getCurrentUser()?.email || 'admin@cpem25.edu.ar';
    const nowIso = new Date().toISOString();

    let matched = 0;
    let unmatched = 0;
    let updatedCargosCol = 0;
    let updatedMapeos = 0;
    let cargosColsMissing = false;

    const mapeoUpserts: Record<string, any>[] = [];

    for (const cargo of activeCargos) {
      const seed = matchCargoToPfSeed(cargo);
      const cid = cargo.cargo_id || 0;
      if (!seed || !cid) {
        if (!cargo.categoria && !cargo.materia_cod) unmatched++;
        continue;
      }
      matched++;

      const catCod = seed.categoria;
      const matCod = seed.materiaCod;
      const turnoCod = seed.turno || extractPfTurnoCodeFromCargo(cargo.turno, cargo.turno_codigo);
      const gradoCod = seed.grado || extractPfGradoFromCurso(cargo.curso, cargo.curso_raw);
      const seccionCod =
        seed.seccion || extractPfSeccionFromCargo(cargo.seccion, cargo.seccion_raw);

      const catNro =
        resolveCatalogNro(this.pfCatalogos, 'categoria', catCod) ||
        CONFIRMED_PF_INTERNAL_IDS.categoriaNro[catCod.toUpperCase()] ||
        '';
      const turnoNro =
        resolveCatalogNro(this.pfCatalogos, 'turno', turnoCod) ||
        CONFIRMED_PF_INTERNAL_IDS.turnoNro[turnoCod.toUpperCase()] ||
        '';
      const seccionNro =
        resolveCatalogNro(this.pfCatalogos, 'seccion', seccionCod) ||
        CONFIRMED_PF_INTERNAL_IDS.seccionNro[seccionCod.toUpperCase()] ||
        '';
      const matNro =
        resolveCatalogNro(this.pfCatalogos, 'materia', matCod) ||
        CONFIRMED_PF_INTERNAL_IDS.materiaNro[matCod] ||
        '';

      // Intentar persistir categoria / materia_cod en public.cargos (solo si la columna existe)
      if (!cargosColsMissing) {
        const { error: cErr } = await supabase
          .from('cargos')
          .update({ categoria: catCod, materia_cod: matCod })
          .eq('cargo_id', cid);
        if (cErr) {
          if (
            cErr.message?.includes('categoria') ||
            cErr.message?.includes('materia_cod') ||
            cErr.message?.includes('column')
          ) {
            cargosColsMissing = true;
          }
        } else {
          updatedCargosCol++;
        }
      }

      const existing = this.pfMapeosCargos.get(cid);
      const nextMap: PfMapeoCargo = {
        mapeo_cargo_id: existing?.mapeo_cargo_id,
        cargoId: cargo.id,
        cargo_id: cid,
        categoriaCod: existing?.categoriaCod || catCod,
        categoriaNro: existing?.categoriaNro || catNro,
        categoriaDesc:
          existing?.categoriaDesc || (catCod === 'DAA6' ? '1 HrCat Nivel Medio' : undefined),
        turnoCod: existing?.turnoCod || turnoCod,
        turnoNro: existing?.turnoNro || turnoNro,
        turnoDesc: existing?.turnoDesc || (turnoCod === 'M' ? 'Mañana' : undefined),
        gradoCod: existing?.gradoCod || gradoCod,
        gradoDesc: existing?.gradoDesc,
        seccionCod: existing?.seccionCod || seccionCod,
        seccionNro: existing?.seccionNro || seccionNro,
        seccionDesc: existing?.seccionDesc || (seccionCod === 'A' ? 'SECCION A' : undefined),
        materiaCod: existing?.materiaCod || matCod,
        materiaNro: existing?.materiaNro || matNro,
        materiaDesc: existing?.materiaDesc || cargo.descripcion,
        secuenciaOverride: existing?.secuenciaOverride,
        obligacionesDefault: existing?.obligacionesDefault || cargo.obligaciones,
        sitRevDefault: existing?.sitRevDefault,
        actualizadoPor: actorEmail,
        updatedAt: nowIso,
      };

      const nextStore = new Map(this.pfMapeosCargos);
      nextStore.set(cid, nextMap);
      this.pfMapeosCargos = nextStore;
      updatedMapeos++;

      if (this.pfStorageMode === 'supabase') {
        mapeoUpserts.push({
          cargo_id: cid,
          categoria_cod: nextMap.categoriaCod,
          categoria_nro: nextMap.categoriaNro,
          categoria_desc: nextMap.categoriaDesc || null,
          turno_cod: nextMap.turnoCod,
          turno_nro: nextMap.turnoNro,
          turno_desc: nextMap.turnoDesc || null,
          grado_cod: nextMap.gradoCod,
          seccion_cod: nextMap.seccionCod,
          seccion_nro: nextMap.seccionNro,
          materia_cod: nextMap.materiaCod,
          materia_nro: nextMap.materiaNro,
          materia_desc: nextMap.materiaDesc || null,
          secuencia_override: nextMap.secuenciaOverride || null,
          obligaciones_default: nextMap.obligacionesDefault || null,
          sit_rev_default: nextMap.sitRevDefault || null,
          actualizado_por: actorEmail,
          updated_at: nowIso,
        });
      }
    }

    if (this.pfStorageMode === 'supabase' && mapeoUpserts.length > 0) {
      const { error: mErr } = await supabase
        .from('pf_mapeos_cargos')
        .upsert(mapeoUpserts, { onConflict: 'cargo_id' });
      if (this.isMissingTableError(mErr)) {
        this.pfStorageMode = 'local';
        this.savePfLocalFallback();
      }
    } else {
      this.savePfLocalFallback();
    }

    this.notifyListeners();
    return {
      matched,
      unmatched,
      updatedCargosCol,
      updatedMapeos,
      mode: this.pfStorageMode,
      cargosColsMissing,
    };
  }
}

export const dataService = new DataService();
