import React, { useState } from 'react';
import { 
  RefreshCw, CheckCircle2, GitBranch, GitCommit, 
  ShieldCheck, ArrowUpRight, ToggleLeft, ToggleRight, AlertCircle 
} from 'lucide-react';
import { PlatformUpdateRelease } from '../../../types';

interface PlatformUpdatesTabProps {
  releases: PlatformUpdateRelease[];
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const PlatformUpdatesTab: React.FC<PlatformUpdatesTabProps> = ({
  releases,
  showToast
}) => {
  const current = releases[0] || {
    version: 'v2.4.0-enterprise',
    commitHash: '8ebbe20',
    environment: 'PRODUCTION',
    releaseDate: new Date().toISOString()
  };

  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({
    enableAiBulkGenerator: true,
    enableVisionGuardProctoring: true,
    enableMultiTenantSelfRegister: true,
    enableCandidateTokenInvites: true,
    enableRealtimeAuditLogging: true
  });

  const handleToggleFlag = (key: string) => {
    const next = !featureFlags[key];
    setFeatureFlags(prev => ({ ...prev, [key]: next }));
    showToast(`Feature flag "${key}" set to ${next ? 'ENABLED' : 'DISABLED'}.`, 'info');
  };

  return (
    <div className="space-y-6">
      {/* Current Release Banner */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white">
              CURRENT LIVE RELEASE
            </span>
            <span className="text-slate-400 font-mono text-[11px]">{current.commitHash}</span>
          </div>

          <h3 className="text-lg font-bold text-white tracking-tight">
            Sentinel AI Enterprise {current.version}
          </h3>
          <p className="text-slate-400 text-xs">
            Environment: <strong className="text-emerald-400">{current.environment}</strong> • Deployed: {new Date(current.releaseDate).toLocaleString()}
          </p>
        </div>

        <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 text-slate-300 space-y-1 text-right shrink-0">
          <span className="text-[10px] text-slate-400 block font-bold uppercase">Staging Test Validation</span>
          <span className="text-base font-bold text-emerald-400 block">57 / 57 Tests Passed</span>
          <span className="text-[10px] text-slate-400">100% Core Acceptance Rate</span>
        </div>
      </div>

      {/* Feature Flags Grid */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
              Controlled Feature Flags
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Enable or disable platform capabilities in real-time without modifying code.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {Object.entries(featureFlags).map(([key, enabled]) => (
            <div key={key} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-slate-800 text-xs block">{key}</span>
                <span className="text-[11px] text-slate-400 block mt-0.5">
                  {enabled ? 'Active for all tenant organizations' : 'Disabled platform-wide'}
                </span>
              </div>

              <button
                onClick={() => handleToggleFlag(key)}
                className={`w-10 h-5.5 rounded-full transition-colors relative p-0.5 shrink-0 ${enabled ? 'bg-blue-600' : 'bg-slate-300'}`}
              >
                <span className={`block w-4.5 h-4.5 bg-white rounded-full shadow-xs transform transition-transform ${enabled ? 'translate-x-4.5' : 'translate-x-0'}`} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Release History */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden text-xs">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Release Deployment History ({releases.length})
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {releases.map((rel, idx) => (
            <div key={idx} className="p-4 hover:bg-slate-50/60 transition-colors flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900 text-xs">{rel.version}</span>
                  <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                    {rel.commitHash}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {rel.status}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {rel.releaseNotes.join(' • ')}
                </div>
              </div>

              <div className="text-right text-[11px] text-slate-400 shrink-0">
                <span>{new Date(rel.releaseDate).toLocaleDateString()}</span>
                <span className="block font-semibold text-slate-700">Approved by {rel.approvedBy || 'Super Admin'}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PlatformUpdatesTab;
