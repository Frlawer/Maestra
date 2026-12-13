import { Agent, LicenseRequest, LicenseType, SisoLicense } from '../types';

export interface LicenseQuotaEvaluation {
  totalDays: number;
  usedMonthDays: number;
  usedYearDays: number;
  usedYearSystemDays: number;
  usedYearSisoDays: number;
  usedCountYear: number;
  annualLimit: number | null;
  monthlyLimit: number | null;
  maxConsecutiveDays: number | null;
  maxUsagePerYear: number | null;
  ruleError: string | null;
  ruleWarnings: string[];
}

function normalizeDateStr(val?: string | null): string {
  if (!val) return '';
  const trimmed = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
  const dmy = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return trimmed;
}

export function calculateInclusiveDays(from: string, to: string): number {
  if (!from || !to) return 0;
  const normFrom = normalizeDateStr(from);
  const normTo = normalizeDateStr(to);
  const d1 = new Date(`${normFrom}T00:00:00`);
  const d2 = new Date(`${normTo}T00:00:00`);
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
  const diff = d2.getTime() - d1.getTime();
  if (diff < 0) return 0;
  return Math.round(diff / (1000 * 60 * 60 * 24)) + 1;
}

export function evaluateLicenseRules(params: {
  agent: Agent | null;
  licenseType: LicenseType | null;
  dateFrom: string;
  dateTo: string;
  existingRequests: LicenseRequest[];
  sisoLicenses: SisoLicense[];
}): LicenseQuotaEvaluation {
  const { agent, licenseType, dateFrom, dateTo, existingRequests, sisoLicenses } = params;
  const totalDays = calculateInclusiveDays(dateFrom, dateTo);
  const annualLimit = licenseType ? (licenseType.diasTotales ?? licenseType.maxDaysPerYear ?? null) : null;
  const monthlyLimit = licenseType?.diasMensuales ?? null;
  const maxConsecutiveDays = licenseType?.maxConsecutiveDays ?? null;
  const maxUsagePerYear = licenseType?.maxUsagePerYear ?? null;

  const empty: LicenseQuotaEvaluation = {
    totalDays,
    usedMonthDays: 0,
    usedYearDays: 0,
    usedYearSystemDays: 0,
    usedYearSisoDays: 0,
    usedCountYear: 0,
    annualLimit,
    monthlyLimit,
    maxConsecutiveDays,
    maxUsagePerYear,
    ruleError: null,
    ruleWarnings: [],
  };

  if (!licenseType || !dateFrom || !dateTo || totalDays <= 0) {
    return empty;
  }

  const ruleWarnings: string[] = [];

  if (licenseType.sinLimite) {
    return empty;
  }

  if (maxConsecutiveDays && maxConsecutiveDays > 0 && totalDays > maxConsecutiveDays) {
    ruleWarnings.push(
      `El tipo de licencia seleccionado (${licenseType.code}) permite hasta un máximo de ${maxConsecutiveDays} días consecutivos por solicitud (solicitados: ${totalDays} días).`
    );
  }

  let usedMonthDays = 0;
  let usedYearSystemDays = 0;
  let usedYearSisoDays = 0;
  let usedCountYear = 0;

  if (agent && dateFrom) {
    const targetYear = dateFrom.slice(0, 4);
    const targetMonth = dateFrom.slice(0, 7);
    const agentEmp = (agent.employeeNumber || '').trim().toLowerCase();
    const agentDniDigits = (agent.dni || '').replace(/\D/g, '');

    const agentReqsSameType = existingRequests.filter((r) => {
      if (r.status === 'Rechazada' || r.status === 'Eliminada') return false;
      const sameAgent =
        (agentEmp && (r.employeeNumber || '').trim().toLowerCase() === agentEmp) ||
        (agentDniDigits && (r.agentDni || '').replace(/\D/g, '') === agentDniDigits);
      if (!sameAgent) return false;
      return (
        r.licenseTypeId === licenseType.id ||
        (Boolean(licenseType.code) && r.licenseTypeCode.toLowerCase() === licenseType.code.toLowerCase())
      );
    });

    usedMonthDays = agentReqsSameType
      .filter((r) => r.dateFrom && r.dateFrom.startsWith(targetMonth))
      .reduce((acc, r) => acc + calculateInclusiveDays(r.dateFrom, r.dateTo), 0);

    if (monthlyLimit && monthlyLimit > 0 && usedMonthDays + totalDays > monthlyLimit) {
      ruleWarnings.push(
        `Excede el tope mensual de ${monthlyLimit} días para ${licenseType.code} en ${targetMonth} (acumulados: ${usedMonthDays} días, solicitados: ${totalDays} días).`
      );
    }

    const reqsInYear = agentReqsSameType.filter((r) => r.dateFrom && r.dateFrom.startsWith(targetYear));
    usedYearSystemDays = reqsInYear.reduce(
      (acc, r) => acc + calculateInclusiveDays(r.dateFrom, r.dateTo),
      0
    );
    usedCountYear = reqsInYear.length;

    usedYearSisoDays = sisoLicenses
      .filter((s) => {
        const sEmp = String(s.nroEmpleado || s.nro_empleado || '').trim().toLowerCase();
        const sDni = String(s.dni || '').replace(/\D/g, '');
        const sameAgent =
          (agentEmp && sEmp === agentEmp) || (agentDniDigits && sDni === agentDniDigits);
        if (!sameAgent) return false;
        const sYear = normalizeDateStr(String(s.desde || s.fecha_desde || '')).slice(0, 4);
        const sCod = String(s.codLicencia || s.cod_licencia || '').trim().toLowerCase();
        return sYear === targetYear && Boolean(licenseType.code) && sCod === licenseType.code.toLowerCase();
      })
      .reduce((acc, s) => acc + (Number(s.dias) || 0), 0);

    const usedYearDays = usedYearSystemDays + usedYearSisoDays;

    if (annualLimit && annualLimit > 0 && usedYearDays + totalDays > annualLimit) {
      ruleWarnings.push(
        `Excede el cupo anual de ${annualLimit} días para ${licenseType.code} en ${targetYear} (utilizados: ${usedYearDays} días, solicitados: ${totalDays} días).`
      );
    }

    if (maxUsagePerYear && maxUsagePerYear > 0 && usedCountYear + 1 > maxUsagePerYear) {
      ruleWarnings.push(
        `Alcanzó el máximo de ${maxUsagePerYear} usos anuales permitidos para ${licenseType.code} en ${targetYear} (registrados: ${usedCountYear}).`
      );
    }
  }

  return {
    totalDays,
    usedMonthDays,
    usedYearDays: usedYearSystemDays + usedYearSisoDays,
    usedYearSystemDays,
    usedYearSisoDays,
    usedCountYear,
    annualLimit,
    monthlyLimit,
    maxConsecutiveDays,
    maxUsagePerYear,
    ruleError: ruleWarnings[0] || null,
    ruleWarnings,
  };
}
