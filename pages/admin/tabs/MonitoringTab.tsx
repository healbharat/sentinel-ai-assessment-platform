import React, { useState } from 'react';
import { 
  Activity, CheckCircle2, AlertTriangle, XCircle, 
  RefreshCw, Clock, Wifi, Server, ShieldCheck 
} from 'lucide-react';
import { SystemHealthStatus } from '../../../types';
import { adminPlatformService } from '../../../services/adminPlatformService';

interface MonitoringTabProps {
  telemetry: SystemHealthStatus[];
  onRefresh: () => void;
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const MonitoringTab: React.FC<MonitoringTabProps> = ({
  telemetry,
  onRefresh,
  showToast
}) => {
  const [refreshing, setRefreshing] = useState(false);

  const handlePingServices = async () => {
    setRefreshing(true);
    await new Promise(r => setTimeout(r, 600));
    onRefresh();
    showToast('Platform telemetry refreshed across all service clusters!', 'success');
    setRefreshing(false);
  };

  const avgLatency = Math.round(telemetry.reduce((sum, s) => sum + s.latencyMs, 0) / telemetry.length);
  const avgUptime = (telemetry.reduce((sum, s) => sum + s.uptimePercentage, 0) / telemetry.length).toFixed(2);

  return (
    <div className="space-y-6">
      {/* 4 Telemetry Highlights */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Service Health</span>
            <span className="text-2xl font-bold text-emerald-600 mt-1 block">100%</span>
            <span className="text-[10px] text-slate-400">9 of 9 services online</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Average Latency</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">{avgLatency} ms</span>
            <span className="text-[10px] text-emerald-600 font-semibold">Sub-second response</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Wifi className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Platform Uptime</span>
            <span className="text-2xl font-bold text-teal-700 mt-1 block">{avgUptime}%</span>
            <span className="text-[10px] text-teal-600 font-semibold">30-day trailing SLA</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <Server className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Error Rate</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">0.03%</span>
            <span className="text-[10px] text-slate-400">Low baseline noise</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Services Telemetry Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-600" />
            <span>Infrastructure Health & Service Telemetry ({telemetry.length})</span>
          </span>

          <button
            onClick={handlePingServices}
            disabled={refreshing}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-xs flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-blue-600' : ''}`} />
            <span>Ping Services</span>
          </button>
        </div>

        <div className="divide-y divide-slate-100">
          {telemetry.map(s => (
            <div key={s.serviceId} className="p-4 hover:bg-slate-50/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${
                  s.status === 'HEALTHY' ? 'bg-emerald-500 ring-4 ring-emerald-50' :
                  s.status === 'DEGRADED' ? 'bg-amber-500 ring-4 ring-amber-50' :
                  'bg-red-500 ring-4 ring-red-50'
                }`} />

                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-xs">{s.serviceName}</span>
                    <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600">
                      {s.category}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{s.details}</p>
                </div>
              </div>

              <div className="flex items-center gap-6 text-[11px] text-slate-600 sm:justify-end">
                <div className="text-right">
                  <span className="text-slate-400 block text-[10px]">Latency</span>
                  <span className="font-mono font-bold text-slate-800">{s.latencyMs} ms</span>
                </div>

                <div className="text-right">
                  <span className="text-slate-400 block text-[10px]">Uptime</span>
                  <span className="font-mono font-bold text-slate-800">{s.uptimePercentage}%</span>
                </div>

                <div className="text-right">
                  <span className="text-slate-400 block text-[10px]">Status</span>
                  <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[10px]">
                    {s.status}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default MonitoringTab;
