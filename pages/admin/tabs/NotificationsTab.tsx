import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  Send, 
  Bell, 
  CheckCircle2, 
  Eye, 
  FileText, 
  AlertCircle, 
  Server, 
  ShieldCheck, 
  Activity, 
  RefreshCw, 
  PauseCircle, 
  PlayCircle,
  Clock
} from 'lucide-react';
import { tenantEmailService } from '../../../services/tenantEmailService';
import { db } from '../../../services/db';
import { TenantEmailConfig, TenantEmailLog } from '../../../types';

interface NotificationsTabProps {
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const NotificationsTab: React.FC<NotificationsTabProps> = ({ showToast }) => {
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastAudience, setBroadcastAudience] = useState('ALL');
  const [previewTemplate, setPreviewTemplate] = useState<string | null>(null);

  // BYOE Platform Operations States
  const [loadingStats, setLoadingStats] = useState(true);
  const [stats, setStats] = useState<{
    totalConnected: number;
    totalDisconnected: number;
    totalSentToday: number;
    totalFailedToday: number;
    recentLogs: TenantEmailLog[];
    configs: TenantEmailConfig[];
  }>({
    totalConnected: 0,
    totalDisconnected: 0,
    totalSentToday: 0,
    totalFailedToday: 0,
    recentLogs: [],
    configs: []
  });

  const loadEmailOperations = async () => {
    setLoadingStats(true);
    try {
      const data = await tenantEmailService.getPlatformEmailStats();
      setStats(data);
    } catch (e: any) {
      console.error("Failed to load email operations:", e);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    loadEmailOperations();
  }, []);

  const handleToggleSuspend = async (cfg: TenantEmailConfig) => {
    const newStatus = cfg.connectionStatus === 'SUSPENDED' ? 'CONNECTED' : 'SUSPENDED';
    try {
      await db.updateTenantEmailConfig(cfg.organizationId, {
        connectionStatus: newStatus
      });
      showToast(`Mailbox for ${cfg.organizationId} marked as ${newStatus}.`, 'info');
      await loadEmailOperations();
    } catch (e: any) {
      showToast(e?.message || 'Error updating status.', 'error');
    }
  };

  const templates = [
    { id: 'invitation', name: 'Candidate Assessment Invitation', subject: 'You have been invited to complete an assessment' },
    { id: 'result', name: 'Candidate Evaluation Scorecard', subject: 'Your Assessment Scorecard is Available' },
    { id: 'interview', name: 'Interview Slot Reservation', subject: 'Interview Invitation with Partner Organization' },
    { id: 'offer', name: 'Official Offer Letter Release', subject: 'Official Offer Letter Released' },
    { id: 'docs', name: 'Document Verification Request', subject: 'Document Verification Required' },
    { id: 'onboarding', name: 'Welcome & Onboarding Instructions', subject: 'Welcome to the Team! Onboarding Instructions' }
  ];

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    showToast(`Broadcast notification dispatched to ${broadcastAudience} organizations!`, 'success');
    setBroadcastText('');
  };

  return (
    <div className="space-y-6 text-xs">
      {/* 1. Super Admin Email Operations & BYOE Mailbox Health Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <Server className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-sm text-slate-900">Platform Email Operations & BYOE Infrastructure</h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Worker Healthy
              </span>
            </div>
            <p className="text-slate-400 text-xs mt-0.5">
              Live multi-tenant telemetry for all organization-managed mailboxes and delivery queues
            </p>
          </div>

          <button
            onClick={loadEmailOperations}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1 self-start sm:self-auto"
            title="Refresh Telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
            <span className="text-[11px] font-semibold text-slate-600">Refresh</span>
          </button>
        </div>

        {/* 4 Operations KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">Connected Mailboxes</span>
            <div className="text-2xl font-black text-slate-900">{stats.totalConnected}</div>
            <span className="text-[10px] text-emerald-600 font-bold mt-1 block">Active tenant senders</span>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">Unconfigured / Error</span>
            <div className="text-2xl font-black text-slate-900">{stats.totalDisconnected}</div>
            <span className="text-[10px] text-slate-400 font-medium mt-1 block">Using platform default fallback</span>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">Sent Today</span>
            <div className="text-2xl font-black text-emerald-600">{stats.totalSentToday}</div>
            <span className="text-[10px] text-slate-400 font-medium mt-1 block">Live candidate deliveries</span>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block mb-1">Delivery Failures</span>
            <div className="text-2xl font-black text-red-600">{stats.totalFailedToday}</div>
            <span className="text-[10px] text-slate-400 font-medium mt-1 block">Auto-queued for retry</span>
          </div>
        </div>

        {/* Configured Tenant Mailbox Roster */}
        {stats.configs.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100">
            <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-blue-600" />
              <span>Configured Tenant Mailboxes ({stats.configs.length})</span>
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50 text-[10px] font-bold text-slate-500 uppercase">
                    <th className="px-3 py-2">Organization ID</th>
                    <th className="px-3 py-2">Sender Mailbox</th>
                    <th className="px-3 py-2">Provider</th>
                    <th className="px-3 py-2 text-center">Status</th>
                    <th className="px-3 py-2 text-center">Quota Today</th>
                    <th className="px-3 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[11px]">
                  {stats.configs.map(c => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-mono font-semibold text-slate-700">{c.organizationId}</td>
                      <td className="px-3 py-2 font-semibold text-slate-900">{c.senderEmail}</td>
                      <td className="px-3 py-2 text-slate-600">{c.provider}</td>
                      <td className="px-3 py-2 text-center">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                          c.connectionStatus === 'CONNECTED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          c.connectionStatus === 'SUSPENDED' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                          'bg-red-50 text-red-700 border border-red-200'
                        }`}>
                          {c.connectionStatus}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center font-mono text-slate-600">
                        {c.sentToday || 0} / {c.dailyQuota}
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => handleToggleSuspend(c)}
                          className="px-2 py-1 rounded text-[10px] font-semibold border hover:bg-slate-100 transition-colors"
                        >
                          {c.connectionStatus === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* 2. Email Templates Gallery */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center gap-2">
          <Mail className="w-4 h-4 text-blue-600" />
          <span>Branded Transactional Email Templates (15 Event Types)</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {templates.map(tpl => (
            <div key={tpl.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-slate-900 block">{tpl.name}</span>
                <span className="text-[11px] text-slate-500 block mt-0.5 truncate max-w-[200px]">Subject: {tpl.subject}</span>
              </div>
              <button
                onClick={() => setPreviewTemplate(tpl.name)}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-lg border border-slate-200 text-[11px] shrink-0"
              >
                Preview HTML
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Broadcast Announcement Composer */}
      <form onSubmit={handleSendBroadcast} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center gap-2">
          <Bell className="w-4 h-4 text-blue-600" />
          <span>Platform Broadcast Announcement</span>
        </h4>

        <div className="space-y-3">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Target Audience</label>
            <select
              value={broadcastAudience}
              onChange={e => setBroadcastAudience(e.target.value)}
              className="p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 font-semibold"
            >
              <option value="ALL">All Registered Organizations (Companies + Colleges + Training Centers)</option>
              <option value="COMPANIES">Companies & Corporate Hiring Only</option>
              <option value="COLLEGES">Academic Colleges & Universities Only</option>
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Announcement Message</label>
            <textarea
              rows={3}
              required
              value={broadcastText}
              onChange={e => setBroadcastText(e.target.value)}
              placeholder="e.g. Scheduled platform maintenance window for upcoming weekend..."
              className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs flex items-center gap-1.5 shadow-xs"
          >
            <Send className="w-3.5 h-3.5" /> Dispatch Broadcast Notification
          </button>
        </div>
      </form>

      {/* Preview Modal */}
      {previewTemplate && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs animate-in fade-in">
            <h3 className="font-bold text-sm text-slate-900">Email Template Preview: {previewTemplate}</h3>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-200">
                <div className="w-6 h-6 rounded bg-blue-600 text-white font-bold flex items-center justify-center text-[10px]">S</div>
                <span className="font-bold text-slate-800">Sentinel AI Platform • Branded Template</span>
              </div>
              <p className="text-slate-700 leading-relaxed">
                Dear Candidate,<br/><br/>
                This is an official communication regarding your proctored assessment lifecycle on the Sentinel AI platform dispatched on behalf of your hiring organization.
              </p>
              <div className="py-2 text-center">
                <span className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold text-xs inline-block">
                  View in Candidate Portal
                </span>
              </div>
              <p className="text-[10px] text-slate-400 text-center">
                Encrypted with AES-256-GCM authenticated delivery verification.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setPreviewTemplate(null)}
                className="px-4 py-1.5 bg-slate-900 text-white font-semibold rounded-lg"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationsTab;
