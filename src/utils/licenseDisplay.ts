import { LicenseRequest, LicenseType } from '../types';

export interface ParsedPfNomencladorRow {
  codigo: string;
  descripcion: string;
  tipo: string;
  tipotramnro: string;
  nombreAgente?: string;
  habilitadoAgente?: boolean;
  sisoEquivalentes?: string[];
  diasTotales?: number | null;
  diasMensuales?: number | null;
  tipoDias?: 'habiles' | 'continuos';
  requiereJustificacion?: boolean;
}

const TIPO_TO_NRO: Record<string, string> = {
  AL: '1',
  TP: '2',
  LI: '3',
  SE: '4',
  CE: '5',
};

const NRO_TO_TIPO: Record<string, string> = {
  '1': 'AL',
  '2': 'TP',
  '3': 'LI',
  '4': 'SE',
  '5': 'CE',
};

export function normalizePfTipoToNro(tipo?: string | null): string {
  const clean = String(tipo || '').trim().toUpperCase();
  if (!clean) return '3';
  if (TIPO_TO_NRO[clean]) return TIPO_TO_NRO[clean];
  if (NRO_TO_TIPO[clean]) return clean;
  if (clean.startsWith('AL')) return '1';
  if (clean.startsWith('TP') || clean.startsWith('TOMA')) return '2';
  if (clean.startsWith('LI')) return '3';
  if (clean.startsWith('SE') || clean.startsWith('SIT')) return '4';
  if (clean.startsWith('CE')) return '5';
  return '3';
}

export function getPfTipoShortLabel(nro?: string | null): string {
  const clean = String(nro || '').trim();
  return NRO_TO_TIPO[clean] || clean || 'LI';
}

/**
 * Nombre sencillo que ve el AGENTE (nunca expone código PF ni leyenda extensa).
 */
export function getAgentLicenseLabel(lt?: Partial<LicenseType> | null): string {
  if (!lt) return 'Licencia';
  const friendly = String(lt.nombreAgente || lt.nombre_agente || '').trim();
  if (friendly) return friendly;
  return String(lt.name || lt.nombre || 'Licencia').trim();
}

/**
 * Texto que ve el ADMIN en selectores/tablas: código oficial PF + leyenda completa.
 */
export function getAdminLicenseCode(lt?: Partial<LicenseType> | null): string {
  if (!lt) return '';
  return String(lt.pfTramiteCod || lt.pf_tramite_cod || lt.code || lt.codigo || '').trim();
}

export function getAdminLicenseLegend(lt?: Partial<LicenseType> | null): string {
  if (!lt) return '';
  return String(lt.pfLeyenda || lt.pf_leyenda || lt.name || lt.nombre || '').trim();
}

export function getAdminLicensePrimaryLabel(lt?: Partial<LicenseType> | null): string {
  if (!lt) return '';
  const cod = getAdminLicenseCode(lt);
  const legend = getAdminLicenseLegend(lt);
  if (cod && legend) return `${cod} — ${legend}`;
  return legend || cod;
}

/**
 * Etiqueta de una solicitud para la vista del AGENTE (solo nombre sencillo).
 */
export function getRequestAgentLabel(
  req: Pick<LicenseRequest, 'agentLicenseName' | 'licenseTypeName' | 'licenseTypeCode'>,
  lt?: Partial<LicenseType> | null
): string {
  const fromLt = String(lt?.nombreAgente || lt?.nombre_agente || '').trim();
  if (fromLt) return fromLt;
  const fromReq = String(req.agentLicenseName || '').trim();
  if (fromReq) return fromReq;
  return String(req.licenseTypeName || lt?.name || 'Licencia').trim();
}

/**
 * Etiqueta de una solicitud para la vista del ADMIN (código PF + leyenda completa).
 */
export function getRequestAdminLabel(
  req: Pick<LicenseRequest, 'pfTramiteCod' | 'pfLeyenda' | 'licenseTypeCode' | 'licenseTypeName'>,
  lt?: Partial<LicenseType> | null
): { code: string; legend: string; full: string; simpleName: string } {
  const code = String(
    req.pfTramiteCod || lt?.pfTramiteCod || lt?.pf_tramite_cod || req.licenseTypeCode || ''
  ).trim();
  const legend = String(
    req.pfLeyenda || lt?.pfLeyenda || lt?.pf_leyenda || req.licenseTypeName || lt?.name || ''
  ).trim();
  const simpleName = String(lt?.nombreAgente || lt?.nombre_agente || '').trim();
  const full = code && legend ? `${code} — ${legend}` : legend || code;
  return { code, legend, full, simpleName };
}

export function inferLicenseCategoryFromPf(
  descripcion: string
): 'Corta duración' | 'Larga duración' | 'Especial' {
  const low = String(descripcion || '').toLowerCase();
  if (
    /largo tratamiento|adopci|nacimiento|premature|pretérmino|parto m|embarazo|polític|electiv|gremial|cargo no direct|cargos en puestos|mayor jerarq|coordinador|jefatura|asesor|j\. clasificaci|jubilaci|cambio de funciones permanente|prolongaci|prorroga|tercer año|3er año/.test(
      low
    )
  ) {
    return 'Larga duración';
  }
  if (
    /corto tratamiento|familiar enfermo|razones particulares|matrimonio|fallecimiento|donaci|mesa|examen|estudios|fenómenos|actos|adaptación|turnos|defensa civil|viajes educativos|festividad|año nuevo|no cómputo|permiso/.test(
      low
    )
  ) {
    return 'Corta duración';
  }
  return 'Especial';
}

/**
 * Sugiere un nombre sencillo para el agente a partir de la leyenda oficial PF.
 */
export function suggestSimpleAgentName(leyenda?: string | null): string {
  let clean = String(leyenda || '').trim();
  if (!clean) return '';
  clean = clean
    .replace(/^(EPCAPP|Docente|CPE)\s*[-–:]\s*/i, '')
    .replace(/\s*[-–]\s*(Ley|Dto\.?|Dcto\.?|Rs\.?|Res\.?|Art\.?)\s*.*$/i, '')
    .replace(/\.\s*$/, '')
    .replace(/^Licencia\s+(por|para|x|p\/)\s+/i, '')
    .replace(/^Lic\.?\s+(por|para|x|p\/)\s+/i, '')
    .trim();
  if (!clean) return String(leyenda || '').trim().slice(0, 60);
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

/**
 * Parseador CSV robusto con soporte de comillas para el nomenclador oficial PF:
 * Código,Descripción,Tipo (+ columnas opcionales: Nombre Agente, Habilitado, SISO, Días...)
 */
export function parseCsvLine(line: string, delimiter = ','): string[] {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export function isPfNomencladorCsv(csvText: string): boolean {
  const firstLine = String(csvText || '').trim().split(/\r?\n/)[0] || '';
  const low = firstLine.toLowerCase();
  return (
    (low.includes('código') || low.includes('codigo')) &&
    (low.includes('descripci') || low.includes('leyenda'))
  );
}

export function parsePfNomencladorCsv(csvText: string): ParsedPfNomencladorRow[] {
  const lines = String(csvText || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headerLine = lines[0];
  const delimiter =
    (headerLine.match(/;/g)?.length || 0) > (headerLine.match(/,/g)?.length || 0) ? ';' : ',';
  const headers = parseCsvLine(headerLine, delimiter).map((h) =>
    h
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
  );

  const findIdx = (...candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h === c || h.includes(c)));

  const idxCod = findIdx('codigo', 'cod', 'tramite');
  const idxDesc = findIdx('descripcion', 'leyenda', 'nombre');
  const idxTipo = findIdx('tipo');
  const idxNombreAgente = findIdx('nombre agente', 'nombre_agente', 'sencillo', 'alias');
  const idxHabilitado = findIdx('habilitado', 'visible');
  const idxSiso = findIdx('siso', 'rrhh', 'equivalente');
  const idxDiasTot = findIdx('dias_totales', 'dias totales', 'tope anual');
  const idxDiasMes = findIdx('dias_mensuales', 'dias mensuales', 'tope mensual');
  const idxTipoDias = findIdx('tipo_dias', 'tipo dias');
  const idxJustif = findIdx('justif', 'comprobante');

  const safeCodIdx = idxCod >= 0 ? idxCod : 0;
  const safeDescIdx = idxDesc >= 0 ? idxDesc : 1;
  const safeTipoIdx = idxTipo >= 0 ? idxTipo : 2;

  const seen = new Set<string>();
  const rows: ParsedPfNomencladorRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i], delimiter);
    const codigo = String(cols[safeCodIdx] || '').trim();
    const descripcion = String(cols[safeDescIdx] || '').trim();
    if (!codigo || !descripcion) continue;
    const key = codigo.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const rawTipo = String(cols[safeTipoIdx] || 'LI').trim().toUpperCase() || 'LI';
    const tipotramnro = normalizePfTipoToNro(rawTipo);

    const row: ParsedPfNomencladorRow = {
      codigo,
      descripcion,
      tipo: getPfTipoShortLabel(tipotramnro),
      tipotramnro,
    };

    if (idxNombreAgente >= 0 && cols[idxNombreAgente]) {
      row.nombreAgente = cols[idxNombreAgente].trim();
    }
    if (idxHabilitado >= 0 && cols[idxHabilitado] !== undefined && cols[idxHabilitado] !== '') {
      const v = cols[idxHabilitado].trim().toLowerCase();
      row.habilitadoAgente = v === 'si' || v === 'sí' || v === 'true' || v === '1';
    }
    if (idxSiso >= 0 && cols[idxSiso]) {
      row.sisoEquivalentes = cols[idxSiso]
        .split(/[|;,]/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
    if (idxDiasTot >= 0 && cols[idxDiasTot]) {
      const n = parseInt(cols[idxDiasTot], 10);
      if (!isNaN(n) && n > 0) row.diasTotales = n;
    }
    if (idxDiasMes >= 0 && cols[idxDiasMes]) {
      const n = parseInt(cols[idxDiasMes], 10);
      if (!isNaN(n) && n > 0) row.diasMensuales = n;
    }
    if (idxTipoDias >= 0 && cols[idxTipoDias]) {
      row.tipoDias = cols[idxTipoDias].toLowerCase().includes('contin') ? 'continuos' : 'habiles';
    }
    if (idxJustif >= 0 && cols[idxJustif] !== undefined && cols[idxJustif] !== '') {
      const v = cols[idxJustif].trim().toLowerCase();
      row.requiereJustificacion = v === 'si' || v === 'sí' || v === 'true' || v === '1';
    }

    rows.push(row);
  }

  return rows;
}
