import { PfCatalogoItem, PfCatalogoTipo, PfConfiguracion, PfEnvioParams } from '../types';

export const DEFAULT_PF_CONFIG: PfConfiguracion = {
  clave: 'default',
  baseUrl: 'https://ws.neuquen.gov.ar/web/',
  escnro: '466',
  tenro: '',
  nuevoDefault: 1,
  tidnroDefault: '1', // value="1" -> 5 (DNI) en selTipoDocu del HTML real
  tipotramnroDefault: '3', // value="3" -> LI (Licencias.) en selTipNovedad
  autoMarcarAlEnviar: false,
  sitRevMap: {
    Titular: '1',
    Interino: '2',
    Suplente: '3',
    Permanente: '4',
    Temporario: '5',
  },
};

export const PF_TIPO_NOVEDAD_OPTIONS = [
  { value: '1', label: '1 · AL (Altas.)' },
  { value: '2', label: '2 · TP (Tomas de posesión.)' },
  { value: '3', label: '3 · LI (Licencias.)' },
  { value: '4', label: '4 · SE (Situaciones Especiales)' },
  { value: '5', label: '5 · CE (Ceses.)' },
];

export const PF_TIPO_DOC_OPTIONS = [
  { value: '1', label: '5 (DNI) · val=1' },
  { value: '2', label: '1 (LE) · val=2' },
  { value: '3', label: '2 (LC) · val=3' },
  { value: '4', label: '3 (CI) · val=4' },
];

export const PF_SIT_REV_OPTIONS = [
  { value: '1', label: '1 · T (TITULAR)' },
  { value: '2', label: '2 · I (INTERINO)' },
  { value: '3', label: '3 · S (SUPLENTE)' },
  { value: '4', label: '4 · P (PERMANENTE)' },
  { value: '5', label: '5 · T (TEMPORARIO Esc. Gen.)' },
  { value: '6', label: '6 · O (INTERINO CONTRATADO)' },
  { value: '7', label: '7 · D (SUPLENTE CONTRATADO)' },
  { value: '8', label: '8 · F (POLITICO FUNC.)' },
  { value: '9', label: '9 · M (Mensualizado)' },
  { value: '10', label: '10 · C (Contratado)' },
];

export const DEFAULT_PF_CATALOGOS: PfCatalogoItem[] = [
  // selTipoDocu exacto del HTML (option value = nroInterno)
  { tipo: 'tipo_doc', nroInterno: '1', codigo: '5', descripcion: 'DNI', activo: true },
  { tipo: 'tipo_doc', nroInterno: '2', codigo: '1', descripcion: 'LE', activo: true },
  { tipo: 'tipo_doc', nroInterno: '3', codigo: '2', descripcion: 'LC', activo: true },
  { tipo: 'tipo_doc', nroInterno: '4', codigo: '3', descripcion: 'CI', activo: true },
  // selTipNovedad exacto del HTML
  { tipo: 'tipo_novedad', nroInterno: '1', codigo: 'AL', descripcion: 'Altas', activo: true },
  { tipo: 'tipo_novedad', nroInterno: '2', codigo: 'TP', descripcion: 'Tomas de posesión', activo: true },
  { tipo: 'tipo_novedad', nroInterno: '3', codigo: 'LI', descripcion: 'Licencias', activo: true },
  { tipo: 'tipo_novedad', nroInterno: '4', codigo: 'SE', descripcion: 'Situaciones Especiales', activo: true },
  { tipo: 'tipo_novedad', nroInterno: '5', codigo: 'CE', descripcion: 'Ceses', activo: true },
  // selSitRev exacto del HTML (10 opciones)
  { tipo: 'sit_revista', nroInterno: '1', codigo: 'T', descripcion: 'TITULAR', activo: true },
  { tipo: 'sit_revista', nroInterno: '2', codigo: 'I', descripcion: 'INTERINO', activo: true },
  { tipo: 'sit_revista', nroInterno: '3', codigo: 'S', descripcion: 'SUPLENTE', activo: true },
  { tipo: 'sit_revista', nroInterno: '4', codigo: 'P', descripcion: 'PERMANENTE', activo: true },
  { tipo: 'sit_revista', nroInterno: '5', codigo: 'TEMP', descripcion: 'TEMPORARIO (Esc. Gen.)', activo: true },
  { tipo: 'sit_revista', nroInterno: '6', codigo: 'O', descripcion: 'INTERINO CONTRATADO', activo: true },
  { tipo: 'sit_revista', nroInterno: '7', codigo: 'D', descripcion: 'SUPLENTE CONTRATADO', activo: true },
  { tipo: 'sit_revista', nroInterno: '8', codigo: 'F', descripcion: 'POLITICO (FUNC.)', activo: true },
  { tipo: 'sit_revista', nroInterno: '9', codigo: 'M', descripcion: 'Mensualizado', activo: true },
  { tipo: 'sit_revista', nroInterno: '10', codigo: 'C', descripcion: 'Contratado', activo: true },
  // IDs internos confirmados directamente desde el HTML de editor24.html
  { tipo: 'categoria', nroInterno: '430', codigo: 'DAA6', descripcion: '1 HrCat Nivel Medio', activo: true },
  { tipo: 'turno', nroInterno: '1', codigo: 'M', descripcion: 'Mañana', activo: true },
  { tipo: 'grado', nroInterno: '5', codigo: '4', descripcion: 'Cuarto', activo: true },
  { tipo: 'seccion', nroInterno: '1', codigo: 'A', descripcion: 'SECCION A', activo: true },
  { tipo: 'materia', nroInterno: '16541', codigo: '746060405', descripcion: 'Lengua y Literatura', activo: true },
];

export function resolveCatalogNro(
  catalogos: PfCatalogoItem[],
  tipo: PfCatalogoTipo,
  codigo?: string | null
): string {
  const cod = String(codigo || '').trim();
  if (!cod) return '';
  const upper = cod.toUpperCase();
  const match = catalogos.find(
    (c) => c.tipo === tipo && c.codigo.trim().toUpperCase() === upper && String(c.nroInterno || '').trim()
  );
  return match ? String(match.nroInterno).trim() : '';
}

export function resolveSitRevNro(
  sitRevistaLocal: string | undefined,
  sitRevMap?: Record<string, string>
): string {
  const raw = String(sitRevistaLocal || '').trim();
  if (!raw) return '';
  const merged: Record<string, string> = {
    ...DEFAULT_PF_CONFIG.sitRevMap,
    ...Object.fromEntries(
      Object.entries(sitRevMap || {})
        .filter(([, v]) => String(v ?? '').trim() !== '')
        .map(([k, v]) => [k, String(v).trim()])
    ),
  };

  if (merged[raw]) return merged[raw];
  const lower = raw.toLowerCase();
  const matchedKey = Object.keys(merged).find((k) => k.toLowerCase() === lower);
  if (matchedKey && merged[matchedKey]) return merged[matchedKey];

  // Opciones exactas de selSitRev del HTML (1..10)
  if (lower === 't' || lower.startsWith('tit')) return merged.Titular || '1';
  if (lower === 'i' || (lower.startsWith('int') && !lower.includes('contr'))) return merged.Interino || '2';
  if (lower === 's' || (lower.startsWith('sup') && !lower.includes('contr'))) return merged.Suplente || '3';
  if (lower === 'p' || lower.startsWith('perm')) return merged.Permanente || '4';
  if (lower.startsWith('temp')) return merged.Temporario || '5';
  if (lower === 'o' || (lower.includes('interino') && lower.includes('contr'))) return '6';
  if (lower === 'd' || (lower.includes('suplente') && lower.includes('contr'))) return '7';
  if (lower === 'f' || lower.includes('pol')) return '8';
  if (lower === 'm' || lower.startsWith('mens')) return '9';
  if (lower === 'c' || lower.startsWith('contr')) return '10';
  if (/^([1-9]|10)$/.test(raw)) return raw;
  return '';
}

export const DA6_CATEGORY_REGEX = /DA.6/i;

export function normalizeBaseUrl(raw?: string): string {
  const base = (raw || DEFAULT_PF_CONFIG.baseUrl).trim();
  if (!base) return DEFAULT_PF_CONFIG.baseUrl;
  return base.endsWith('/') ? base : `${base}/`;
}

/**
 * Convierte cualquier fecha (YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY) al formato
 * estricto DD/MM/YYYY requerido por editor24.html y feriado05.html.
 */
export function formatPfDate(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) return s;
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  const dmyDash = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})/);
  if (dmyDash) {
    return `${dmyDash[1].padStart(2, '0')}/${dmyDash[2].padStart(2, '0')}/${dmyDash[3]}`;
  }
  const dmySlash = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmySlash) {
    return `${dmySlash[1].padStart(2, '0')}/${dmySlash[2].padStart(2, '0')}/${dmySlash[3]}`;
  }
  return s;
}

export function extractYearFromPfDate(pfDate?: string): string {
  const normalized = formatPfDate(pfDate);
  const parts = normalized.split('/');
  if (parts.length === 3 && /^\d{4}$/.test(parts[2])) return parts[2];
  return String(new Date().getFullYear());
}

/**
 * Parsea fecha DD/MM/YYYY a Date local medianoche.
 */
function parsePfDateToDate(pfDate?: string): Date | null {
  const f = formatPfDate(pfDate);
  const m = f.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const d = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10) - 1;
  const y = parseInt(m[3], 10);
  const dt = new Date(y, mo, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
  return dt;
}

/**
 * Calcula días continuos (inclusivo) y días hábiles (Lunes a Viernes, sin contemplar feriados).
 */
export function calculatePfDays(desdeRaw?: string, hastaRaw?: string): {
  continuos: number;
  habiles: number;
} {
  const d1 = parsePfDateToDate(desdeRaw);
  const d2 = parsePfDateToDate(hastaRaw);
  if (!d1 || !d2 || d2 < d1) {
    return { continuos: 0, habiles: 0 };
  }

  let continuos = 0;
  let habiles = 0;
  const cursor = new Date(d1);
  while (cursor <= d2) {
    continuos++;
    const dow = cursor.getDay();
    if (dow !== 0 && dow !== 6) habiles++;
    cursor.setDate(cursor.getDate() + 1);
  }
  return { continuos, habiles };
}

export function isCategoryDA6(categoriaCod?: string): boolean {
  return DA6_CATEGORY_REGEX.test(String(categoriaCod || '').trim());
}

/**
 * Construye la URL exacta de envío hacia editor24.html respetando los 26 qs-*.
 * Preserva ceros a la izquierda en códigos como "000004002".
 */
export function buildEditor24Url(baseUrl: string, params: PfEnvioParams): string {
  const root = normalizeBaseUrl(baseUrl);
  const qs = new URLSearchParams();
  qs.set('qs-nuevo', String(params.nuevo ?? '1'));
  qs.set('qs-escnro', String(params.escnro ?? '466'));
  qs.set('qs-tenro', String(params.tenro ?? ''));
  qs.set('qs-tramitecod', String(params.tramitecod ?? ''));
  qs.set('qs-tidnro', String(params.tidnro ?? ''));
  qs.set('qs-cartramdoc', String(params.cartramdoc ?? ''));
  qs.set('qs-cartramleg', String(params.cartramleg ?? ''));
  qs.set('qs-cartrammateria', String(params.cartrammateria ?? ''));
  qs.set('qs-cartramfecdesde', formatPfDate(params.cartramfecdesde));
  qs.set('qs-cartramfechasta', formatPfDate(params.cartramfechasta));
  qs.set('qs-cartramsec', String(params.cartramsec ?? ''));
  qs.set('qs-cartramaniolic', String(params.cartramaniolic ?? ''));
  qs.set('qs-cartramdiashab', String(params.cartramdiashab ?? ''));
  qs.set('qs-cartramdiaslab', String(params.cartramdiaslab ?? ''));
  qs.set('qs-cartramdiascont', String(params.cartramdiascont ?? ''));
  qs.set('qs-cartramoblig', String(params.cartramoblig ?? ''));
  qs.set('qs-tipotramnro', String(params.tipotramnro ?? ''));
  qs.set('qs-cartramturno', String(params.cartramturno ?? ''));
  qs.set('qs-turnonro', String(params.turnonro ?? ''));
  qs.set('qs-cartramgrado', String(params.cartramgrado ?? ''));
  qs.set('qs-cartramseccion', String(params.cartramseccion ?? ''));
  qs.set('qs-cartramcategoria', String(params.cartramcategoria ?? ''));
  qs.set('qs-sitrevnro', String(params.sitrevnro ?? ''));
  qs.set('qs-catnro', String(params.catnro ?? ''));
  qs.set('qs-seccarnro', String(params.seccarnro ?? ''));
  qs.set('qs-matcarnro', String(params.matcarnro ?? ''));
  return `${root}editor24.html?${qs.toString()}`;
}

/**
 * URLs oficiales de ayuda y búsqueda extraídas del script de ws.neuquen.gov.ar/web/.
 */
export function buildPfHelperUrls(config: Pick<PfConfiguracion, 'baseUrl' | 'escnro'>) {
  const root = normalizeBaseUrl(config.baseUrl);
  const esc = encodeURIComponent(config.escnro || '466');

  return {
    motivosLista: (tipotramnro?: string) =>
      `${root}aymoti00.html?qs-tiptramnro=${encodeURIComponent(tipotramnro || '')}`,
    motivoBuscar: (cod: string, tipotramnro?: string) =>
      `${root}busmot00.html?qs-motcod=${encodeURIComponent(cod)}&qs-tiptramnro=${encodeURIComponent(
        tipotramnro || ''
      )}`,
    turnosLista: () => `${root}ayshared00.html?qs-param=ayturno&qs-titulo=Turno&qs-filtro=`,
    turnoBuscar: (cod: string) => `${root}bustur00.html?qs-cod=${encodeURIComponent(cod)}`,
    gradosLista: () =>
      `${root}ayshared00.html?qs-param=aygrado&qs-titulo=${encodeURIComponent(
        'Grado para Nivel del Establecimiento'
      )}&qs-filtro=${esc}`,
    gradoBuscar: (cod: string) =>
      `${root}busgra00.html?qs-cod=${encodeURIComponent(cod)}&qs-rel=${esc}`,
    seccionesLista: () => `${root}ayshared00.html?qs-param=aysecc&qs-titulo=Seccion&qs-filtro=`,
    seccionBuscar: (cod: string) => `${root}bussec00.html?qs-cod=${encodeURIComponent(cod)}`,
    categoriasLista: () =>
      `${root}ayshared00.html?qs-param=aycateg&qs-titulo=Categoria&qs-filtro=${esc}`,
    categoriaBuscar: (cod: string) => `${root}buscat00.html?qs-cod=${encodeURIComponent(cod)}`,
    materiasLista: (catNro: string, seccNro: string) =>
      `${root}ayshared00.html?qs-param=aymat&qs-titulo=Materia&qs-filtro=${encodeURIComponent(
        `${catNro || ''},${seccNro || ''},${config.escnro || '466'}`
      )}`,
    materiaBuscar: (cod: string, catNro: string, seccNro: string) =>
      `${root}busmat00.html?qs-cod=${encodeURIComponent(cod)}&qs-rel1=${encodeURIComponent(
        catNro || ''
      )}&qs-rel2=${encodeURIComponent(seccNro || '')}`,
    empleadoPorLegajo: (legajo: string) =>
      `${root}busemp00.html?qs-legajo=${encodeURIComponent(legajo || '')}`,
    empleadoPorDoc: (tidnro: string, nroDoc: string) =>
      `${root}busemp01.html?qs-tipodoc=${encodeURIComponent(tidnro || '')}&qs-nrodoc=${encodeURIComponent(
        nroDoc || ''
      )}`,
    feriadosDias: (catNro: string, fdesde: string, fhasta: string) =>
      `${root}feriado05.html?qs-escnro=${esc}&qs-catnro=${encodeURIComponent(
        catNro || ''
      )}&qs-fdesde=${encodeURIComponent(formatPfDate(fdesde))}&qs-fhasta=${encodeURIComponent(
        formatPfDate(fhasta)
      )}`,
  };
}

export function getMissingPfRequiredFields(params: Partial<PfEnvioParams>): string[] {
  const missing: string[] = [];
  const check = (val: string | undefined, label: string) => {
    if (!String(val || '').trim()) missing.push(label);
  };

  check(params.tipotramnro, 'Tipo de Novedad (tipotramnro)');
  check(params.tidnro, 'Tipo de Documento (tidnro)');
  check(params.cartramdoc, 'N° de Documento');
  check(params.cartramleg, 'Legajo');
  check(params.cartramcategoria, 'Categoría (código)');
  check(params.catnro, 'Categoría (Nro interno)');
  check(params.cartramsec, 'Secuencia');
  check(params.cartramturno, 'Turno (código)');
  check(params.turnonro, 'Turno (Nro interno)');
  check(params.cartramgrado, 'Grado');

  // Excepción original del sistema provincial: categorías DA.6 no exigen Sección
  if (!isCategoryDA6(params.cartramcategoria)) {
    check(params.cartramseccion, 'Sección (código)');
    check(params.seccarnro, 'Sección (Nro interno)');
  }

  check(params.cartrammateria, 'Materia (código)');
  check(params.matcarnro, 'Materia (Nro interno)');
  check(params.cartramfecdesde, 'Fecha Desde');
  check(params.cartramfechasta, 'Fecha Hasta');
  check(params.tramitecod, 'Motivo de Novedad (tramitecod)');
  check(params.sitrevnro, 'Situación de Revista (sitrevnro)');
  return missing;
}

/**
 * Normaliza un código SISO a una clave corta estable para mapear contra pf_mapeos_motivos.
 * Ej: "4A - CORTO TRATAM.DOCENTE (Cód.RRHH: 2404A)" -> "4A - CORTO TRATAM.DOCENTE (Cód.RRHH: 2404A)"
 */
export function buildSisoMotivoKey(codLicencia?: string, tipo?: string): string {
  const cod = String(codLicencia || '').trim();
  if (cod) return cod;
  return String(tipo || 'SISO').trim();
}

/**
 * Parser flexible para importar listados de códigos pegados desde las páginas ay*
 * o CSV/TSV. Acepta:
 * - "nroInterno;codigo;descripcion"
 * - "nroInterno\tcodigo\tdescripcion"
 * - "codigo;descripcion"
 * - "codigo - descripcion"
 */
export function parseCatalogBulkText(
  tipo: PfCatalogoTipo,
  rawText: string
): PfCatalogoItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: PfCatalogoItem[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    let parts: string[] = [];
    if (line.includes('\t')) {
      parts = line.split('\t').map((p) => p.trim());
    } else if (line.includes(';')) {
      parts = line.split(';').map((p) => p.trim());
    } else if (line.includes(',')) {
      parts = line.split(',').map((p) => p.trim());
    } else if (line.includes(' - ')) {
      const idx = line.indexOf(' - ');
      parts = [line.slice(0, idx).trim(), line.slice(idx + 3).trim()];
    } else {
      parts = [line];
    }

    let nroInterno = '';
    let codigo = '';
    let descripcion = '';

    if (parts.length >= 3) {
      nroInterno = parts[0];
      codigo = parts[1];
      descripcion = parts.slice(2).join(' ');
    } else if (parts.length === 2) {
      codigo = parts[0];
      descripcion = parts[1];
      if (/^\d+$/.test(parts[0])) {
        nroInterno = parts[0];
      }
    } else {
      codigo = parts[0];
      descripcion = parts[0];
    }

    codigo = codigo.replace(/^"|"$/g, '').trim();
    nroInterno = nroInterno.replace(/^"|"$/g, '').trim();
    descripcion = descripcion.replace(/^"|"$/g, '').trim();

    if (!codigo) continue;
    const dedup = `${tipo}|${codigo.toUpperCase()}`;
    if (seen.has(dedup)) continue;
    seen.add(dedup);

    items.push({
      tipo,
      nroInterno,
      codigo,
      descripcion,
      activo: true,
    });
  }

  return items;
}

export function extractPfTurnoCodeFromCargo(turno?: string, turnoCodigo?: string): string {
  const code = String(turnoCodigo || '').trim().toUpperCase();
  if (code) {
    if (code === 'TM' || code === 'M') return 'M';
    if (code === 'TT' || code === 'T') return 'T';
    if (code === 'TV' || code === 'V') return 'V';
    if (code === 'TC' || code === 'C') return 'C';
    if (code === 'TE' || code === 'E') return 'E';
    if (code === 'TI' || code === 'I') return 'I';
    if (code === 'TN' || code === 'N') return 'N';
    return code.slice(0, 1);
  }
  const t = String(turno || '').toLowerCase();
  if (t.includes('mañ')) return 'M';
  if (t.includes('tard')) return 'T';
  if (t.includes('vesp')) return 'V';
  if (t.includes('cent') || t.includes('comp')) return 'C';
  if (t.includes('ext')) return 'E';
  if (t.includes('inter')) return 'I';
  if (t.includes('noch')) return 'N';
  return '';
}

export function extractPfGradoFromCurso(curso?: string, cursoRaw?: string): string {
  const raw = String(cursoRaw || curso || '').trim();
  const numMatch = raw.match(/\d+/);
  if (numMatch) return numMatch[0];
  return '';
}

export function extractPfSeccionFromCargo(seccion?: string, seccionRaw?: string): string {
  const raw = String(seccionRaw || seccion || '')
    .replace(/^div\.?\s*/i, '')
    .replace(/°/g, '')
    .trim();
  if (!raw) return '';
  return raw.toUpperCase();
}
