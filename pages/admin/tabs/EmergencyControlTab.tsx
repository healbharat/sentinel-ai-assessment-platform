import React, { useState } from 'react';
import { 
  AlertTriangle, ShieldAlert, Lock, RotateCcw, 
  CheckCircle2, X, AlertCircle, Database, Power, UserX, PauseCircle 
} from 'lucide-react';
import { EmergencyActionLog, EmergencyActionType, AdminRole } from '../../../types';
import { adminPlatformService } from '../../../services/adminPlatformService';

interface EmergencyControlTabProps {
  emergencyLogs: EmergencyActionLog[];
  adminRole: AdminRole;
  adminName: string;
  onRefresh: () => void;
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const EmergencyControlTab: React.FC<EmergencyControlTabProps> = ({
  emergencyLogs,
  adminRole,
  adminName,
  onRefresh,
  showToast
}) => {
  const [selectedAction, setSelectedAction] = useState<{
    type: EmergencyActionType;
    label: string;
    description: string;
    affected: string[];
    isCritical: boolean;
  } | null>(null);

  const [reason, setReason] = useState('');
  const [incidentId, setIncidentId] = useState('');
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [executing, setExecuting] = useState(false);

  const emergencyActions: Array<{
    type: EmergencyActionType;
    label: string;
    description: string;
    affected: string[];
    isCritical: boolean;
  }> = [
    {
      type: 'MAINTENANCE_MODE',
      label: 'Enable Global Maintenance Mode',
      description: 'Activates platform-wide maintenance banner. Active candidate exams remain running without interruption; new exams are queued.',
      affected: ['Public Portal', 'New Assessment Starts', 'Organization Registration'],
      isCritical: true
    },
    {
      type: 'DISABLE_PUBLIC_REGISTRATION',
      label: 'Temporarily Halt Public Registration',
      description: 'Blocks new self-registration attempts at /register to mitigate DDoS or registration abuse attacks.',
      affected: ['/register', '/register-organization'],
      isCritical: false
    },
    {
      type: 'PAUSE_CANDIDATE_INVITATIONS',
      label: 'Pause Outgoing Assessment Invites',
      description: 'Pauses outbound email dispatches and invitation link tokens across all tenant organizations.',
      affected: ['Candidate Invitation Queue', 'Transactional Emails'],
      isCritical: false
    },
    {
      type: 'PAUSE_AI_GENERATION',
      label: 'Pause AI Question Generation',
      description: 'Temporarily stops Gemini API question generation requests to manage quota overflow or provider latency.',
      affected: ['Dynamic Assessment Builder', 'AI Question Generator Drawer'],
      isCritical: false
    },
    {
      type: 'REVOKE_ADMINISTRATOR_SESSIONS',
      label: 'Revoke All Active Administrator Sessions',
      description: 'Immediately invalidates all active session tokens forcing re-authentication across all operators.',
      affected: ['All Admin Users', 'Platform Admin Console'],
      isCritical: true
    },
    {
      type: 'TRIGGER_DATABASE_BACKUP',
      label: 'Trigger Emergency Firestore Backup',
      description: 'Initiates immediate snapshot export of Firestore collections to secure Google Cloud Storage bucket.',
      affected: ['Google Cloud Storage', 'Firestore Export API'],
      isCritical: false
    }
  ];

  const handleExecuteEmergency = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAction) return;

    if (selectedAction.isCritical && confirmPhrase !== 'CONFIRM EMERGENCY') {
      showToast('Please type "CONFIRM EMERGENCY" to authorize this high-impact action.', 'error');
      return;
    }

    if (!reason.trim() || !incidentId.trim()) {
      showToast('Mandatory justification and Incident Reference ID are required.', 'error');
      return;
    }

    setExecuting(true);
    try {
      await adminPlatformService.executeEmergencyAction({
        actionType: selectedAction.type,
        reason,
        incidentId,
        affectedServices: selectedAction.affected,
        initiatedBy: adminName,
        initiatorRole: adminRole,
        newState: true
      });

      showToast(`Emergency control "${selectedAction.label}" successfully engaged!`, 'success');
      setSelectedAction(null);
      setReason('');
      setIncidentId('');
      setConfirmPhrase('');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Emergency execution failed', 'error');
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Warning Alert Banner */}
      <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3.5 text-xs">
        <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="font-bold text-red-900 block">Restricted Emergency Operations Center</span>
          <p className="text-red-700 leading-relaxed">
            All actions executed here are cryptographically audited with incident reference IDs. Maintenance mode strictly preserves active candidate examination sessions and never erases production records.
          </p>
        </div>
      </div>

      {/* Emergency Control Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {emergencyActions.map(action => (
          <div
            key={action.type}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4 text-xs"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  action.isCritical ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}>
                  {action.isCritical ? 'HIGH IMPACT' : 'CONTROL OVERRIDE'}
                </span>
                <AlertTriangle className={`w-4 h-4 ${action.isCritical ? 'text-red-600' : 'text-amber-500'}`} />
              </div>

              <h4 className="font-bold text-slate-900 text-xs">{action.label}</h4>
              <p className="text-slate-500 text-[11px] leading-relaxed">{action.description}</p>
            </div>

            <button
              onClick={() => setSelectedAction(action)}
              className="w-full py-2 bg-slate-900 hover:bg-black text-white font-semibold rounded-xl text-xs transition-colors shadow-xs"
            >
              Engage Action
            </button>
          </div>
        ))}
      </div>

      {/* Emergency Action Audit Feed */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Emergency Incident Audit Log ({emergencyLogs.length})
          </span>
        </div>

        <div className="p-4 space-y-3">
          {emergencyLogs.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <span>No emergency overrides currently active. All platform systems operating under standard policy.</span>
            </div>
          ) : (
            emergencyLogs.map(log => (
              <div key={log.id} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{log.actionType}</span>
                  <span className="text-[10px] text-slate-400">{new Date(log.timestamp).toLocaleString()}</span>
                </div>
                <p className="text-[11px] text-slate-600 font-medium">Incident: {log.incidentId} • Reason: {log.reason}</p>
                <div className="text-[10px] text-slate-400">Initiated by: {log.initiatedBy} ({log.initiatorRole})</div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Emergency Action Modal */}
      {selectedAction && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <form onSubmit={handleExecuteEmergency} className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs animate-in fade-in">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2 text-red-600 font-bold text-sm">
                <AlertTriangle className="w-4 h-4" />
                <span>Confirm Emergency Override</span>
              </div>
              <button type="button" onClick={() => setSelectedAction(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-red-50/70 border border-red-200 rounded-xl space-y-1">
              <span className="font-bold text-red-900 block">{selectedAction.label}</span>
              <p className="text-red-700 text-[11px] leading-relaxed">{selectedAction.description}</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Incident Reference ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={incidentId}
                  onChange={e => setIncidentId(e.target.value)}
                  placeholder="e.g. INC-2026-0518"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">
                  Explicit Operational Justification <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="Describe reason and verified incident context..."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
                />
              </div>

              {selectedAction.isCritical && (
                <div>
                  <label className="font-semibold text-red-700 block mb-1">
                    Type "CONFIRM EMERGENCY" to authorize <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={confirmPhrase}
                    onChange={e => setConfirmPhrase(e.target.value)}
                    placeholder="CONFIRM EMERGENCY"
                    className="w-full p-2 bg-red-50 border border-red-200 rounded-lg text-red-900 font-mono font-bold"
                  />
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedAction(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={executing}
                className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold shadow-xs"
              >
                {executing ? 'Executing Protocol...' : 'Authorize Emergency Protocol'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default EmergencyControlTab;
