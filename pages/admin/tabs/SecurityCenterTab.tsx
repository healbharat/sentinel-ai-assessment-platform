import React, { useState } from 'react';
import { 
  ShieldCheck, AlertTriangle, ShieldAlert, CheckCircle2, 
  Lock, KeyRound, Globe, Eye, Filter, Plus, X 
} from 'lucide-react';
import { SecurityIncident, SecuritySeverity } from '../../../types';
import { adminPlatformService } from '../../../services/adminPlatformService';

interface SecurityCenterTabProps {
  incidents: SecurityIncident[];
  onRefresh: () => void;
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const SecurityCenterTab: React.FC<SecurityCenterTabProps> = ({
  incidents,
  onRefresh,
  showToast
}) => {
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [selectedIncident, setSelectedIncident] = useState<SecurityIncident | null>(null);

  const filtered = incidents.filter(i => {
    if (severityFilter !== 'ALL' && i.severity !== severityFilter) return false;
    return true;
  });

  const handleResolve = (inc: SecurityIncident) => {
    inc.status = 'RESOLVED';
    inc.resolutionNotes = 'Investigated and marked as mitigated by Security Officer.';
    showToast(`Incident ${inc.id} marked as resolved!`, 'success');
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* 4 SOC Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Critical Breaches</span>
            <span className="text-2xl font-bold text-red-600 mt-1 block">
              {incidents.filter(i => i.severity === 'CRITICAL' && i.status !== 'RESOLVED').length}
            </span>
            <span className="text-[10px] text-slate-400">Zero active critical</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">High Severity</span>
            <span className="text-2xl font-bold text-amber-600 mt-1 block">
              {incidents.filter(i => i.severity === 'HIGH' && i.status !== 'RESOLVED').length}
            </span>
            <span className="text-[10px] text-slate-400">Rate-limit anomalies</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Resolved Incidents</span>
            <span className="text-2xl font-bold text-emerald-600 mt-1 block">
              {incidents.filter(i => i.status === 'RESOLVED').length}
            </span>
            <span className="text-[10px] text-slate-400">Mitigated and documented</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">VisionGuard Shield</span>
            <span className="text-2xl font-bold text-teal-700 mt-1 block">Active</span>
            <span className="text-[10px] text-teal-600 font-semibold">WebRTC Mesh Online</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Incidents Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Security Incidents & Telemetry Alerts ({filtered.length})
          </span>

          <select
            value={severityFilter}
            onChange={e => setSeverityFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">Critical</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Severity & ID</th>
                <th className="py-3 px-4">Incident Title</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Affected Entity</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(inc => (
                <tr key={inc.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        inc.severity === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                        inc.severity === 'HIGH' ? 'bg-amber-100 text-amber-800' :
                        inc.severity === 'MEDIUM' ? 'bg-blue-100 text-blue-800' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {inc.severity}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{inc.id}</span>
                    </div>
                  </td>

                  <td className="py-3 px-4 font-semibold text-slate-900 max-w-xs truncate">
                    {inc.title}
                  </td>

                  <td className="py-3 px-4 text-slate-600 font-mono text-[10px]">
                    {inc.category}
                  </td>

                  <td className="py-3 px-4 text-slate-700">
                    {inc.affectedOrgName || inc.affectedUserEmail || inc.ipAddress || 'System Platform'}
                  </td>

                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      inc.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                      inc.status === 'OPEN' ? 'bg-red-50 text-red-700 border border-red-200' :
                      'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}>
                      {inc.status}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-slate-500">
                    {new Date(inc.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </td>

                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setSelectedIncident(inc)}
                        className="p-1.5 text-slate-400 hover:text-blue-600 rounded"
                        title="View Incident Evidence"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {inc.status !== 'RESOLVED' && (
                        <button
                          onClick={() => handleResolve(inc)}
                          className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold"
                        >
                          Resolve
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Incident Detail Modal */}
      {selectedIncident && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs animate-in fade-in">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-sm text-slate-900">Security Incident Details</h3>
              <button onClick={() => setSelectedIncident(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="font-bold text-slate-900 block">{selectedIncident.title}</span>
              <p className="text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-200">
                {selectedIncident.description}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <span className="text-slate-400 block font-bold">Severity</span>
                <span className="font-bold text-slate-800">{selectedIncident.severity}</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg">
                <span className="text-slate-400 block font-bold">Category</span>
                <span className="font-mono text-slate-800">{selectedIncident.category}</span>
              </div>
            </div>

            {selectedIncident.resolutionNotes && (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-900 space-y-1">
                <span className="font-bold block">Resolution Notes:</span>
                <p>{selectedIncident.resolutionNotes}</p>
              </div>
            )}

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedIncident(null)}
                className="px-4 py-1.5 bg-slate-900 text-white rounded-lg font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SecurityCenterTab;
