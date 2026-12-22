import React, { useMemo, useState } from 'react';
import {
  Users,
  Briefcase,
  Calendar,
  FileText,
  X,
  CheckCircle2,
  AlertTriangle,
  CalendarDays,
  FilePlus2,
} from 'lucide-react';
import { Agent, Cargo, DiaSemana, Horario, Puesto } from '../../types';
import { dataService, formatDMY } from '../../services/dataService';
import { authService } from '../../services/authService';
import { formatCargoCompactCode, getTurnoShortCode } from '../../utils/horariosUtils';
import { getRequestAdminLabel } from '../../utils/licenseDisplay';
import { AdminCreateLicenseModal } from './AdminCreateLicenseModal';

const DIAS_CRONOGRAMA: DiaSemana[] = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

const timeToMinutes = (hhmm: string): number => {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

interface AgentScheduleEntry {
  key: string;
  cargo: Cargo;
  horario: Horario;
  isArticulacion: boolean;
  situacionRevista: string;
  startMin: number;
  endMin: number;
  hasOverlap: boolean;
}

interface AgentProfileModalProps {
  agent: Agent;
  cargos: Cargo[];
  puestos: Puesto[];
  onClose: () => void;
}

export const AgentProfileModal: React.FC<AgentProfileModalProps> = ({
  agent,
  cargos,
  puestos,
  onClose,
}) => {
  const canManageRequests = authService.isAdminOrSuperadmin();
  const [showCreateLicenseModal, setShowCreateLicenseModal] = useState(false);
  const [createdLicenseMsg, setCreatedLicenseMsg] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const viewingAgentSchedule = useMemo(() => {
    const assignedPuestos = puestos.filter((p) =>
      p.agentesAsignados.some(
        (asig) =>
          asig.agenteId === agent.id ||
          (agent.agente_id && asig.agenteId === `ag-${agent.agente_id}`) ||
          (agent.agente_id && asig.agenteId === String(agent.agente_id))
      )
    );

    const byDay = new Map<DiaSemana, AgentScheduleEntry[]>();
    DIAS_CRONOGRAMA.forEach((d) => byDay.set(d, []));

    const seenCargoIds = new Set<string>();
    let hasSaturday = false;

    for (const p of assignedPuestos) {
      const cargo = cargos.find(
        (c) => c.id === p.cargoId || (p.cargo_id !== undefined && c.cargo_id === p.cargo_id)
      );
      if (!cargo || seenCargoIds.has(cargo.id)) continue;
      seenCargoIds.add(cargo.id);

      const asig = p.agentesAsignados.find(
        (as) =>
          as.agenteId === agent.id ||
          (agent.agente_id && as.agenteId === `ag-${agent.agente_id}`) ||
          (agent.agente_id && as.agenteId === String(agent.agente_id))
      );
      const situacionRevista = asig?.situacionRevista || 'Titular';

      const allHorarios: Array<{ horario: Horario; isArt: boolean }> = [];
      const seenHorarioKeys = new Set<string>();

      for (const h of cargo.horarios || []) {
        const key = `${h.dia}|${h.horaIngreso}|${h.horaSalida}|${Boolean(h.articulacion)}`;
        if (!seenHorarioKeys.has(key)) {
          seenHorarioKeys.add(key);
          allHorarios.push({ horario: h, isArt: Boolean(h.articulacion) });
        }
      }

      const artList =
        cargo.horariosArticulacion && cargo.horariosArticulacion.length > 0
          ? cargo.horariosArticulacion
          : cargo.horarioArticulacion
          ? [cargo.horarioArticulacion]
          : [];

      for (const h of artList) {
        const key = `${h.dia}|${h.horaIngreso}|${h.horaSalida}|true`;
        if (!seenHorarioKeys.has(key)) {
          seenHorarioKeys.add(key);
          allHorarios.push({ horario: h, isArt: true });
        }
      }

      for (let i = 0; i < allHorarios.length; i++) {
        const { horario, isArt } = allHorarios[i];
        const dia = horario.dia;
        if (dia === 'Sábado') hasSaturday = true;
        const startMin = timeToMinutes(horario.horaIngreso);
        const endMin = timeToMinutes(horario.horaSalida);
        const list = byDay.get(dia) || [];
        list.push({
          key: `${cargo.id}-${horario.id || i}-${isArt ? 'art' : 'reg'}`,
          cargo,
          horario,
          isArticulacion: isArt,
          situacionRevista,
          startMin,
          endMin,
          hasOverlap: false,
        });
        byDay.set(dia, list);
      }
    }

    let totalEntries = 0;
    let overlapCount = 0;
    const overlapDays = new Set<DiaSemana>();
    const conflictSummaries: string[] = [];

    for (const [dia, list] of byDay.entries()) {
      list.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
      totalEntries += list.length;

      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          if (a.startMin < b.endMin && b.startMin < a.endMin) {
            a.hasOverlap = true;
            b.hasOverlap = true;
            overlapCount++;
            overlapDays.add(dia);
            conflictSummaries.push(
              `${dia}: ${a.cargo.descripcion} (${formatCargoCompactCode(a.cargo)}, ${a.horario.horaIngreso}-${a.horario.horaSalida}) y ${b.cargo.descripcion} (${formatCargoCompactCode(b.cargo)}, ${b.horario.horaIngreso}-${b.horario.horaSalida})`
            );
          }
        }
      }
    }

    return {
      dias: hasSaturday ? DIAS_CRONOGRAMA : DIAS_CRONOGRAMA.slice(0, 5),
      byDay,
      totalEntries,
      overlapCount,
      overlapDays,
      conflictSummaries,
    };
  }, [agent, puestos, cargos]);

  const resolvedPosts = useMemo(() => {
    if (agent.posts && agent.posts.length > 0) return agent.posts;
    return puestos
      .filter((p) =>
        p.agentesAsignados.some(
          (asig) =>
            asig.agenteId === agent.id ||
            (agent.agente_id && asig.agenteId === `ag-${agent.agente_id}`) ||
            (agent.agente_id && asig.agenteId === String(agent.agente_id))
        )
      )
      .map((p) => {
        const c = cargos.find((cargo) => cargo.id === p.cargoId || cargo.cargo_id === p.cargo_id);
        const asig = p.agentesAsignados.find(
          (as) =>
            as.agenteId === agent.id ||
            (agent.agente_id && as.agenteId === `ag-${agent.agente_id}`) ||
            (agent.agente_id && as.agenteId === String(agent.agente_id))
        );
        return {
          id: p.id,
          cargo: c?.descripcion || 'Cargo',
          curso: formatCargoCompactCode(c) || c?.turno || '',
          situacionRevista: asig?.situacionRevista || 'Titular',
        };
      });
  }, [agent, puestos, cargos]);

  const empLower = (agent.employeeNumber || '').trim().toLowerCase();
  const dniDigits = (agent.dni || '').replace(/\D/g, '');

  const agentReqs = useMemo(() => {
    void refreshTick;
    return empLower
      ? dataService
          .getRequests()
          .filter((r) => (r.employeeNumber || '').trim().toLowerCase() === empLower)
      : [];
  }, [empLower, refreshTick]);

  const sisoList =
    empLower || dniDigits
      ? dataService.getSisoLicenses().filter((s) => {
          const sEmp = (s.nroEmpleado || '').trim().toLowerCase();
          const sDni = (s.dni || '').replace(/\D/g, '');
          return (empLower !== '' && sEmp === empLower) || (dniDigits !== '' && sDni === dniDigits);
        })
      : [];

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4"
        onClick={onClose}
      >
        <div
          className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header (Fijo) */}
          <div className="shrink-0 flex items-center justify-between gap-3 border-b border-slate-100 px-4 sm:px-6 py-3.5 sm:py-4 bg-white">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-lg shrink-0">
                {agent.fullName.charAt(0)}
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-base sm:text-lg text-slate-900 leading-tight truncate">
                  {agent.fullName}
                </h3>
                <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                  <span>Legajo: {agent.employeeNumber}</span>
                  <span>DNI: {agent.dni}</span>
                  <span className={agent.activo ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                    {agent.activo ? '● Activo' : '● Inactivo'}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {canManageRequests && (
                <button
                  type="button"
                  onClick={() => {
                    setCreatedLicenseMsg(null);
                    setShowCreateLicenseModal(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-sm transition-colors cursor-pointer"
                  title="Cargar nueva licencia para este agente"
                >
                  <FilePlus2 className="w-4 h-4" />
                  <span>Cargar Licencia</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
                title="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-5">
            {createdLicenseMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-2 text-xs sm:text-sm text-emerald-900">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="font-semibold">{createdLicenseMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCreatedLicenseMsg(null)}
                  className="text-emerald-700 hover:text-emerald-900 p-0.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          {/* Datos Personales */}
          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              <span>Datos Personales</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 sm:p-4 rounded-xl border border-slate-100 text-xs">
              <div>
                <span className="text-slate-400 block font-medium">Legajo / N° Empleado:</span>
                <span className="font-semibold font-mono text-slate-800 select-text">
                  {agent.employeeNumber || '-'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">DNI:</span>
                <span className="font-semibold font-mono text-slate-800 select-text">
                  {agent.dni || '-'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Email:</span>
                <span className="font-semibold text-slate-800 break-all">{agent.email || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Teléfono:</span>
                <span className="font-semibold text-slate-800">{agent.telefono || '-'}</span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Fecha de Nacimiento:</span>
                <span className="font-semibold text-slate-800">
                  {formatDMY(agent.fechaNacimiento) || '-'}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block font-medium">Lugar de Nacimiento:</span>
                <span className="font-semibold text-slate-800">
                  {agent.lugarNacimiento || '-'}
                </span>
              </div>
              {agent.domicilio && (
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-slate-400 block font-medium">Domicilio:</span>
                  <span className="font-semibold text-slate-800">{agent.domicilio}</span>
                </div>
              )}
              {agent.titulo && (
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-slate-400 block font-medium">Título:</span>
                  <span className="font-semibold text-slate-800">{agent.titulo}</span>
                </div>
              )}
            </div>
          </div>

          {/* Cronograma Semanal de Horarios (sin bloques, compacto) */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-blue-600" />
                <span>Cronograma Semanal de Horarios</span>
              </h4>
              <div className="flex items-center gap-2 text-[11px]">
                {viewingAgentSchedule.totalEntries > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                    {viewingAgentSchedule.totalEntries}{' '}
                    {viewingAgentSchedule.totalEntries === 1 ? 'horario' : 'horarios'}
                  </span>
                )}
                {viewingAgentSchedule.overlapCount > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-red-100 text-red-800 border border-red-300 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
                    <span>
                      {viewingAgentSchedule.overlapCount}{' '}
                      {viewingAgentSchedule.overlapCount === 1
                        ? 'superposición horaria'
                        : 'superposiciones horarias'}
                    </span>
                  </span>
                ) : viewingAgentSchedule.totalEntries > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>Sin incompatibilidades</span>
                  </span>
                ) : null}
              </div>
            </div>

            {viewingAgentSchedule.overlapCount > 0 && (
              <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-xs text-red-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-red-800">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>
                    Incompatibilidad detectada: el agente posee horarios superpuestos en el mismo día
                  </span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-red-800">
                  {viewingAgentSchedule.conflictSummaries.map((msg, idx) => (
                    <li key={idx}>{msg}</li>
                  ))}
                </ul>
              </div>
            )}

            {resolvedPosts.length === 0 ? (
              <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                El agente no posee cargos asignados para mostrar su cronograma.
              </p>
            ) : viewingAgentSchedule.totalEntries === 0 ? (
              <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                Los cargos asignados a este agente aún no tienen horarios cargados.
              </p>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[660px] table-fixed">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                        {viewingAgentSchedule.dias.map((dia) => {
                          const dayHasConflict = viewingAgentSchedule.overlapDays.has(dia);
                          return (
                            <th
                              key={dia}
                              className={`py-2 px-2.5 text-center border-r border-slate-200 last:border-r-0 ${
                                dayHasConflict ? 'bg-red-100 text-red-900' : ''
                              }`}
                            >
                              <span>{dia}</span>
                              {dayHasConflict && (
                                <span
                                  className="ml-1 inline-block w-1.5 h-1.5 rounded-full bg-red-600 align-middle"
                                  title="Superposición en este día"
                                />
                              )}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        {viewingAgentSchedule.dias.map((dia) => {
                          const entries = viewingAgentSchedule.byDay.get(dia) || [];
                          const dayHasConflict = viewingAgentSchedule.overlapDays.has(dia);
                          return (
                            <td
                              key={dia}
                              className={`p-1.5 align-top border-r border-slate-200 last:border-r-0 ${
                                dayHasConflict ? 'bg-red-50/30' : 'bg-slate-50/30'
                              }`}
                            >
                              {entries.length === 0 ? (
                                <div className="py-4 text-center text-[11px] text-slate-300 italic">
                                  Libre
                                </div>
                              ) : (
                                <div className="space-y-1.5">
                                  {entries.map((entry) => {
                                    const cursoSeccion = formatCargoCompactCode(entry.cargo);
                                    return (
                                      <div
                                        key={entry.key}
                                        className={`p-1.5 rounded-lg border text-[11px] space-y-0.5 transition-colors ${
                                          entry.hasOverlap
                                            ? 'bg-red-50 border-red-500 ring-1 ring-red-400 text-red-950'
                                            : entry.isArticulacion
                                            ? 'bg-purple-50/70 border-purple-200 text-slate-900'
                                            : 'bg-white border-slate-200 text-slate-900 shadow-2xs'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-1 flex-wrap">
                                          <span
                                            className={`font-mono font-bold text-[10px] px-1.5 py-0.2 rounded ${
                                              entry.hasOverlap
                                                ? 'bg-red-600 text-white'
                                                : entry.isArticulacion
                                                ? 'bg-purple-700 text-white'
                                                : 'bg-slate-900 text-white'
                                            }`}
                                          >
                                            {entry.horario.horaIngreso} - {entry.horario.horaSalida}
                                          </span>
                                          {entry.hasOverlap ? (
                                            <span className="text-[9px] font-black uppercase text-red-700">
                                              Superp.
                                            </span>
                                          ) : entry.isArticulacion ? (
                                            <span className="text-[9px] font-bold uppercase text-purple-700">
                                              Art.
                                            </span>
                                          ) : null}
                                        </div>
                                        <div
                                          className={`font-bold leading-tight line-clamp-2 ${
                                            entry.hasOverlap ? 'text-red-950' : 'text-slate-900'
                                          }`}
                                          title={entry.cargo.descripcion}
                                        >
                                          {entry.cargo.descripcion}
                                        </div>
                                        <div
                                          className={`text-[10px] font-semibold flex items-center justify-between gap-1 ${
                                            entry.hasOverlap ? 'text-red-800' : 'text-slate-600'
                                          }`}
                                        >
                                          <span className="truncate">
                                            {cursoSeccion || getTurnoShortCode(entry.cargo.turno, entry.cargo.turno_codigo)}
                                          </span>
                                          {entry.cargo.secuencia && (
                                            <span className="font-mono text-[9px] opacity-75 shrink-0">
                                              S.{entry.cargo.secuencia}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Cargos y puestos que ocupa */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-blue-600" />
              <span>Cargos y Puestos Ocupados ({resolvedPosts.length})</span>
            </h4>

            {resolvedPosts.length === 0 ? (
              <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                El agente no posee cargos asignados actualmente.
              </p>
            ) : (
              <div className="space-y-2">
                {resolvedPosts.map((p, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between text-xs sm:text-sm"
                  >
                    <div>
                      <span className="font-bold text-slate-900 block">{p.cargo}</span>
                      <span className="text-slate-500 text-xs">{p.curso}</span>
                    </div>
                    <span className="px-2.5 py-0.5 bg-blue-100 text-blue-800 font-semibold text-xs rounded-md shrink-0">
                      {p.situacionRevista}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Solicitudes de licencias del agente */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-600" />
              <span>Solicitudes de Licencias Realizadas</span>
            </h4>

            {agentReqs.length === 0 ? (
              <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                No hay solicitudes registradas para este agente.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-2 divide-y divide-slate-100">
                {agentReqs.map((r, rIdx) => (
                  <div key={`${r.id}-${rIdx}`} className="pt-2 first:pt-0 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-slate-800">
                        {getRequestAdminLabel(
                          r,
                          dataService.getLicenseTypeById(r.licenseTypeId)
                        ).full}{' '}
                        ({r.id})
                      </div>
                      <div className="text-slate-500 text-[11px]">
                        {formatDMY(r.dateFrom)} al {formatDMY(r.dateTo)} • {r.postDescription}
                      </div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Licencias provenientes de SISO */}
          <div className="space-y-2.5">
            <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              <span>Licencias Registradas en SISO</span>
            </h4>

            {sisoList.length === 0 ? (
              <p className="text-xs text-slate-400 italic bg-slate-50 p-3 rounded-xl border border-slate-100">
                No se registran licencias importadas de SISO para este agente.
              </p>
            ) : (
              <div className="max-h-48 overflow-y-auto space-y-2">
                {sisoList.map((s, sIdx) => (
                  <div
                    key={`siso-${s.siso_id ?? s.id}-${sIdx}`}
                    className="p-2.5 bg-emerald-50/50 border border-emerald-100 rounded-xl flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-emerald-950">
                        {s.codLicencia} - {s.tipo}
                      </div>
                      <div className="text-emerald-700 text-[11px]">
                        {formatDMY(s.desde)} al {formatDMY(s.hasta)} ({s.dias} días) • Auditor:{' '}
                        {s.auditor || 'N/A'}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
                      {s.id}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

          {/* Modal Footer (Fijo) */}
          <div className="shrink-0 px-4 sm:px-6 py-3 border-t border-slate-100 bg-slate-50/70 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="py-2 px-5 rounded-xl bg-slate-200/80 hover:bg-slate-300/80 text-slate-800 font-semibold text-xs sm:text-sm transition-colors"
            >
              Cerrar Legajo
            </button>
          </div>
        </div>
      </div>

      {canManageRequests && (
        <AdminCreateLicenseModal
          isOpen={showCreateLicenseModal}
          initialAgent={agent}
          onClose={() => setShowCreateLicenseModal(false)}
          onCreated={(created) => {
            setRefreshTick((t) => t + 1);
            setCreatedLicenseMsg(
              `Licencia ${created.id} registrada correctamente (${created.status}).`
            );
          }}
          adminEmail={authService.getCurrentUser()?.email || 'admin@cpem.edu.ar'}
        />
      )}
    </>
  );
};
