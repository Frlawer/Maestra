import { AusenciaSlotTipo, Cargo, DiaSemana, Horario } from '../types';

export interface ModuloPreset {
  numero: number;
  nombre: string;
  corto: string;
  horaIngreso: string;
  horaSalida: string;
}

export const MODULOS_MANANA: ModuloPreset[] = [
  { numero: 1, nombre: '1° Bloque (08:00 - 08:40)', corto: '1° Mód.', horaIngreso: '08:00', horaSalida: '08:40' },
  { numero: 2, nombre: '2° Bloque (08:40 - 09:20)', corto: '2° Mód.', horaIngreso: '08:40', horaSalida: '09:20' },
  { numero: 3, nombre: '3° Bloque (09:30 - 10:10)', corto: '3° Mód.', horaIngreso: '09:30', horaSalida: '10:10' },
  { numero: 4, nombre: '4° Bloque (10:10 - 10:50)', corto: '4° Mód.', horaIngreso: '10:10', horaSalida: '10:50' },
  { numero: 5, nombre: '5° Bloque (11:00 - 11:40)', corto: '5° Mód.', horaIngreso: '11:00', horaSalida: '11:40' },
  { numero: 6, nombre: '6° Bloque (11:40 - 12:20)', corto: '6° Mód.', horaIngreso: '11:40', horaSalida: '12:20' },
  { numero: 7, nombre: '7° Bloque (12:20 - 13:00)', corto: '7° Mód.', horaIngreso: '12:20', horaSalida: '13:00' },
];

export const MODULOS_TARDE: ModuloPreset[] = [
  { numero: 1, nombre: '1° Bloque (13:30 - 14:10)', corto: '1° Mód.', horaIngreso: '13:30', horaSalida: '14:10' },
  { numero: 2, nombre: '2° Bloque (14:10 - 14:50)', corto: '2° Mód.', horaIngreso: '14:10', horaSalida: '14:50' },
  { numero: 3, nombre: '3° Bloque (15:00 - 15:40)', corto: '3° Mód.', horaIngreso: '15:00', horaSalida: '15:40' },
  { numero: 4, nombre: '4° Bloque (15:40 - 16:20)', corto: '4° Mód.', horaIngreso: '15:40', horaSalida: '16:20' },
  { numero: 5, nombre: '5° Bloque (16:30 - 17:10)', corto: '5° Mód.', horaIngreso: '16:30', horaSalida: '17:10' },
  { numero: 6, nombre: '6° Bloque (17:10 - 17:50)', corto: '6° Mód.', horaIngreso: '17:10', horaSalida: '17:50' },
  { numero: 7, nombre: '7° Bloque (17:50 - 18:30)', corto: '7° Mód.', horaIngreso: '17:50', horaSalida: '18:30' },
];

export const MODULOS_VESPERTINO: ModuloPreset[] = [
  { numero: 1, nombre: '1° Bloque (18:00 - 18:40)', corto: '1° Mód.', horaIngreso: '18:00', horaSalida: '18:40' },
  { numero: 2, nombre: '2° Bloque (18:40 - 19:20)', corto: '2° Mód.', horaIngreso: '18:40', horaSalida: '19:20' },
  { numero: 3, nombre: '3° Bloque (19:30 - 20:10)', corto: '3° Mód.', horaIngreso: '19:30', horaSalida: '20:10' },
  { numero: 4, nombre: '4° Bloque (20:10 - 20:50)', corto: '4° Mód.', horaIngreso: '20:10', horaSalida: '20:50' },
  { numero: 5, nombre: '5° Bloque (21:00 - 21:40)', corto: '5° Mód.', horaIngreso: '21:00', horaSalida: '21:40' },
  { numero: 6, nombre: '6° Bloque (21:40 - 22:20)', corto: '6° Mód.', horaIngreso: '21:40', horaSalida: '22:20' },
];

const JS_DAY_TO_DIA_SEMANA: Record<number, DiaSemana | null> = {
  0: null, // Domingo
  1: 'Lunes',
  2: 'Martes',
  3: 'Miércoles',
  4: 'Jueves',
  5: 'Viernes',
  6: 'Sábado',
};

export function getDiaSemanaFromYMD(ymd: string): DiaSemana | null {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (isNaN(dt.getTime())) return null;
  return JS_DAY_TO_DIA_SEMANA[dt.getDay()] || null;
}

export function timeToMinutes(hhmm?: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatAgentNameTitleCase(name?: string): string {
  if (!name) return '';
  return name
    .toLowerCase()
    .replace(/(^|[\s,.\-'])(\p{L})/gu, (_, sep: string, ch: string) => `${sep}${ch.toUpperCase()}`);
}

export function getTurnoShortCode(turno?: string | null, turnoCodigo?: string | null): string {
  const code = (turnoCodigo || '').trim().toUpperCase();
  if (code) {
    if (code === 'M' || code === 'TM') return 'TM';
    if (code === 'T' || code === 'TT') return 'TT';
    if (code === 'V' || code === 'TV') return 'TV';
    if (code === 'C' || code === 'TC') return 'TC';
    if (code === 'E' || code === 'TE') return 'TE';
    if (code === 'I' || code === 'TI') return 'TI';
    if (code === 'N' || code === 'TN') return 'TN';
    if (code === 'Z' || code === 'TZ') return 'TZ';
    return code.length === 1 ? `T${code}` : code.slice(0, 2);
  }

  const t = (turno || '').trim().toLowerCase();
  if (!t) return '';
  if (t.includes('mañ') || t === 'm' || t === 'tm') return 'TM';
  if (t.includes('tard') || t === 't' || t === 'tt') return 'TT';
  if (t.includes('vesp') || t === 'v' || t === 'tv') return 'TV';
  if (t.includes('cent') || t === 'c' || t === 'tc') return 'TC';
  if (t.includes('ext') || t === 'e' || t === 'te') return 'TE';
  if (t.includes('inter') || t === 'i' || t === 'ti') return 'TI';
  if (t.includes('noch') || t === 'n' || t === 'tn') return 'TN';
  if (t === 'z' || t === 'tz') return 'TZ';
  return t.slice(0, 2).toUpperCase();
}

export function cleanCursoCode(raw?: string | null): string {
  const val = (raw || '').trim();
  if (!val) return '';
  return val
    .replace(/°\s*año/gi, '')
    .replace(/°/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanSeccionCode(raw?: string | null): string {
  const val = (raw || '').trim();
  if (!val) return '';
  return val
    .replace(/^div\.?\s*/i, '')
    .replace(/°/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatCargoCursoDivision(
  cargo?: {
    curso?: string | null;
    curso_raw?: string | null;
    seccion?: string | null;
    seccion_raw?: string | null;
  } | null
): string {
  if (!cargo) return '';
  const curso = cleanCursoCode(cargo.curso_raw || cargo.curso);
  const seccion = cleanSeccionCode(cargo.seccion_raw || cargo.seccion);
  return `${curso}${seccion}`.trim();
}

export function formatCargoCompactCode(
  cargo?: {
    curso?: string | null;
    curso_raw?: string | null;
    seccion?: string | null;
    seccion_raw?: string | null;
    turno?: string | null;
    turno_codigo?: string | null;
  } | null
): string {
  if (!cargo) return '';
  const cursoDiv = formatCargoCursoDivision(cargo);
  const turnoCode = getTurnoShortCode(cargo.turno, cargo.turno_codigo);
  return [cursoDiv, turnoCode].filter(Boolean).join(' ').trim();
}

export function normalizeLegacyCargoText(text?: string | null): string {
  if (!text) return '';
  return text.replace(
    /\b([A-Za-z0-9]+)\s*°\s*Div\.?\s*([A-Za-z0-9]+)(?:\s*\(([^)]+)\))?/gi,
    (_full, curso: string, seccion: string, turnoRaw?: string) => {
      const turnoCode = turnoRaw ? getTurnoShortCode(turnoRaw) : '';
      return `${curso.trim()}${seccion.trim()}${turnoCode ? ` ${turnoCode}` : ''}`;
    }
  );
}

export function isEducacionFisicaCargo(cargo: Cargo): boolean {
  const desc = (cargo.descripcion || '').toLowerCase();
  return desc.includes('educación física') || desc.includes('educacion fisica') || desc.includes('efi');
}

export function isCargoAulico(cargo: Cargo): boolean {
  const curso = (cargo.curso || '').toLowerCase();
  const seccion = (cargo.seccion || '').toLowerCase();
  const desc = (cargo.descripcion || '').toLowerCase();
  const nonClassKeywords = [
    'preceptor',
    'jefe de preceptores',
    'subjefe de preceptores',
    'auxiliar',
    'secretario',
    'prosecretario',
    'director',
    'vicedirector',
    'asesor',
    'equipo de apoyo',
    'coordinador',
    'jefe de departamento',
    'bibliotecario',
    'laboratorista',
    'ayudante de clases',
    'emtp',
  ];
  if (nonClassKeywords.some((k) => desc.includes(k))) return false;
  if (curso.includes('institucional')) return false;
  if (['pm', 'pj', 'sj', 'aa', 'bb', 'cc', 'ax'].some((s) => seccion.includes(s))) return false;
  return true;
}

export function describeCargoSlot(
  cargo: Cargo,
  horario: Horario,
  isArticulacion: boolean
): { moduloLabel: string; tipoSlot: AusenciaSlotTipo } {
  const timeRange = `${horario.horaIngreso}-${horario.horaSalida}`;

  if (isArticulacion || horario.articulacion) {
    const descLower = (cargo.descripcion || '').toLowerCase();
    const isConsultivo =
      descLower.includes('equipo de apoyo') ||
      descLower.includes('jefatura') ||
      descLower.includes('coordin');
    return {
      moduloLabel: `${isConsultivo ? 'Consultivo' : 'Articulación'} (${timeRange})`,
      tipoSlot: 'ARTICULACION',
    };
  }

  const startMin = timeToMinutes(horario.horaIngreso);
  const endMin = timeToMinutes(horario.horaSalida);
  const presets =
    cargo.turno === 'Tarde' || cargo.turno_codigo === 'T'
      ? MODULOS_TARDE
      : cargo.turno === 'Vespertino' || cargo.turno_codigo === 'V'
      ? MODULOS_VESPERTINO
      : MODULOS_MANANA;

  const matchedMods = presets.filter((slot) => {
    const sMin = timeToMinutes(slot.horaIngreso);
    const eMin = timeToMinutes(slot.horaSalida);
    return startMin < eMin && sMin < endMin;
  });

  if (isEducacionFisicaCargo(cargo)) {
    // Check if it sits outside standard class blocks or is contraturno
    const exactMatch = presets.some(
      (p) => p.horaIngreso === horario.horaIngreso && p.horaSalida === horario.horaSalida
    );
    if (!exactMatch || !isCargoAulico(cargo)) {
      return {
        moduloLabel: `EFI Contraturno (${timeRange})`,
        tipoSlot: 'EFI_CONTRATURNO',
      };
    }
  }

  if (!isCargoAulico(cargo)) {
    return {
      moduloLabel: `Horario Cargo (${timeRange})`,
      tipoSlot: 'CARGO_INSTITUCIONAL',
    };
  }

  if (matchedMods.length === 1) {
    return {
      moduloLabel: `${matchedMods[0].numero}° Módulo (${timeRange})`,
      tipoSlot: 'CLASE',
    };
  }

  if (matchedMods.length > 1) {
    const first = matchedMods[0].numero;
    const last = matchedMods[matchedMods.length - 1].numero;
    return {
      moduloLabel: `${first}° a ${last}° Módulo (${timeRange})`,
      tipoSlot: 'CLASE',
    };
  }

  if (isEducacionFisicaCargo(cargo)) {
    return {
      moduloLabel: `EFI Contraturno (${timeRange})`,
      tipoSlot: 'EFI_CONTRATURNO',
    };
  }

  return {
    moduloLabel: `Horario (${timeRange})`,
    tipoSlot: 'CLASE',
  };
}

export interface CargoDaySlot {
  slotKey: string;
  cargo: Cargo;
  horario: Horario;
  isArticulacion: boolean;
  moduloLabel: string;
  tipoSlot: AusenciaSlotTipo;
  startMin: number;
  endMin: number;
}

export function getCargoSlotsForDay(cargo: Cargo, dia: DiaSemana): CargoDaySlot[] {
  const slots: CargoDaySlot[] = [];
  const seen = new Set<string>();

  const pushSlot = (h: Horario, isArt: boolean, idx: number) => {
    if (h.dia !== dia) return;
    const key = `${cargo.id}|${h.horaIngreso}|${h.horaSalida}|${isArt ? 'art' : 'reg'}`;
    if (seen.has(key)) return;
    seen.add(key);

    const { moduloLabel, tipoSlot } = describeCargoSlot(cargo, h, isArt);
    slots.push({
      slotKey: `${cargo.id}::${h.id || `${h.horaIngreso}-${h.horaSalida}-${idx}`}::${isArt ? 'art' : 'reg'}`,
      cargo,
      horario: h,
      isArticulacion: isArt,
      moduloLabel,
      tipoSlot,
      startMin: timeToMinutes(h.horaIngreso),
      endMin: timeToMinutes(h.horaSalida),
    });
  };

  (cargo.horarios || []).forEach((h, i) => pushSlot(h, Boolean(h.articulacion), i));

  const artList =
    cargo.horariosArticulacion && cargo.horariosArticulacion.length > 0
      ? cargo.horariosArticulacion
      : cargo.horarioArticulacion
      ? [cargo.horarioArticulacion]
      : [];

  artList.forEach((h, i) => pushSlot(h, true, i));

  return slots.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
}
