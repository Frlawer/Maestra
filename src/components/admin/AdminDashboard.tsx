import React, { useState, useEffect } from 'react';
import {
  Users,
  Briefcase,
  CalendarCheck,
  Clock,
  FileSpreadsheet,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { dataService, formatDMY, formatDateTimeDMY } from '../../services/dataService';
import { LicenseRequest } from '../../types';
import { getRequestAdminLabel } from '../../utils/licenseDisplay';

interface AdminDashboardProps {
  onNavigateTab: (tabId: string) => void;
  onOpenRequestModal: (req: LicenseRequest) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onNavigateTab,
  onOpenRequestModal,
}) => {
  const [, setTick] = useState(0);

  useEffect(() => {
    const unsub = dataService.subscribe(() => {
      setTick((t) => t + 1);
    });
    return unsub;
  }, []);

  const metrics = dataService.getDashboardMetrics();
  const pendingRequests = dataService.getRequests().filter((r) => r.status === 'Pendiente');

  return (
    <div className="space-y-6">
      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        {/* Card 1: Agentes Activos */}
        <div 
          onClick={() => onNavigateTab('agentes')}
          className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Agentes Activos</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 font-mono tabular-nums">{metrics.activeAgents}</span>
            <span className="text-xs text-slate-400 font-medium">personal registrado</span>
          </div>
          <div className="mt-2 text-xs text-blue-600 font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>Gestionar agentes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Card 2: Cargos Institucionales */}
        <div 
          onClick={() => onNavigateTab('cargos')}
          className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-indigo-400 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Cargos y Puestos</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Briefcase className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 font-mono tabular-nums">{metrics.activeCargos}</span>
            <span className="text-xs text-slate-400 font-medium">cargos activos</span>
          </div>
          <div className="mt-2 text-xs text-indigo-600 font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>Ver planta funcional</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Card 3: Solicitudes Pendientes */}
        <div 
          onClick={() => onNavigateTab('solicitudes')}
          className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-amber-400 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Pendientes Revisión</span>
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform ${
              metrics.pendingRequests > 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
            }`}>
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-amber-600 font-mono tabular-nums">{metrics.pendingRequests}</span>
            <span className="text-xs text-slate-400 font-medium">solicitudes</span>
          </div>
          <div className="mt-2 text-xs text-amber-600 font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>{metrics.pendingRequests > 0 ? 'Requieren dictamen' : 'Al día'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Card 4: Licencias Vigentes Hoy */}
        <div 
          onClick={() => onNavigateTab('solicitudes')}
          className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-400 hover:shadow-md transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Ausencias Hoy</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition-transform">
              <CalendarCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-emerald-600 font-mono tabular-nums">{metrics.activeLicensesToday}</span>
            <span className="text-xs text-slate-400 font-medium">agentes ausentes</span>
          </div>
          <div className="mt-2 text-xs text-emerald-600 font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            <span>SISO + Solicitudes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>

      {/* Main Row: Pending Requests Attention & Long Licenses Alert */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Pending Requests requiring Secretariat action */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              <h2 className="font-bold text-base text-slate-900">
                Solicitudes Pendientes de Dictamen
              </h2>
            </div>
            <button
              onClick={() => onNavigateTab('solicitudes')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800 transition-colors"
            >
              Ver todas ({metrics.totalRequests})
            </button>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="py-8 text-center text-slate-400 space-y-2">
              <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500" />
              <p className="text-sm font-medium text-slate-700">No hay solicitudes pendientes de revisión.</p>
              <p className="text-xs text-slate-400">Todas las licencias han sido procesadas o dictaminadas.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingRequests.slice(0, 5).map((req) => (
                <div key={req.id} className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 rounded-xl px-2 transition-colors">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm text-slate-900">{req.agentName}</span>
                      <span className="text-[10px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                        Leg. {req.employeeNumber}
                      </span>
                    </div>
                    <p className="text-xs text-blue-700 font-semibold">
                      {getRequestAdminLabel(
                        req,
                        dataService.getLicenseTypeById(req.licenseTypeId)
                      ).full}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Período: {formatDMY(req.dateFrom)} al {formatDMY(req.dateTo)} • {req.postDescription}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onOpenRequestModal(req)}
                      className="px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-bold transition-colors"
                    >
                      Evaluar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: SISO Import Status & Long Licenses Alert */}
        <div className="space-y-6">
          {/* SISO Quick Status */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Integración SISO</span>
              </h3>
              <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                Sincronizado
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Licencias médicas y justificaciones importadas directamente desde los reportes oficiales de SISO.
            </p>
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">Total registros SISO:</span>
                <span className="font-mono font-bold text-slate-800 tabular-nums">{metrics.totalSisoLicenses}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Última importación:</span>
                <span className="font-semibold text-slate-700 font-mono tabular-nums">
                  {metrics.lastSisoImportDate ? formatDateTimeDMY(metrics.lastSisoImportDate) : 'Sin registros'}
                </span>
              </div>
            </div>
            <button
              onClick={() => onNavigateTab('siso')}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Importar nuevo CSV de SISO</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Long Licenses Quick Box */}
          <div className="bg-amber-50/60 rounded-2xl border border-amber-200/80 p-5 space-y-3">
            <div className="flex items-center gap-2 text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              <h3 className="font-bold text-sm">Licencias de Larga Duración</h3>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed">
              Hay <strong>{metrics.longLicensesCount}</strong> licencias vigentes que superan los 15 días continuos de ausencia y requieren designación o seguimiento de suplentes.
            </p>
            <button
              onClick={() => onNavigateTab('solicitudes')}
              className="text-xs font-bold text-amber-900 underline underline-offset-2 hover:text-amber-950 block"
            >
              Ver nómina de licencias largas →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
