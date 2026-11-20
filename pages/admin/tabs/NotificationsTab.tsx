import React, { useState } from 'react';
import { Mail, Send, Bell, CheckCircle2, Eye, FileText, AlertCircle } from 'lucide-react';

interface NotificationsTabProps {
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const NotificationsTab: React.FC<NotificationsTabProps> = ({ showToast }) => {
  const [broadcastText, setBroadcastText] = useState('');
  const [broadcastAudience, setBroadcastAudience] = useState('ALL');
  const [previewTemplate, setPreviewTemplate] = useState<string | null>(null);

  const templates = [
    { id: 'invitation', name: 'Candidate Assessment Invitation', subject: 'You have been invited to complete an assessment' },
    { id: 'approval', name: 'Organization Approval Notification', subject: 'Your organization access to Sentinel AI has been approved' },
    { id: 'receipt', name: 'Subscription Payment Receipt', subject: 'Sentinel AI Platform Invoice & Receipt' },
    { id: 'security', name: 'Urgent Security Incident Alert', subject: 'Action Required: Security Alert for your workspace' }
  ];

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastText.trim()) return;
    showToast(`Broadcast notification dispatched to ${broadcastAudience} organizations!`, 'success');
    setBroadcastText('');
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Email Templates Gallery */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center gap-2">
          <Mail className="w-4 h-4 text-blue-600" />
          <span>Branded Transactional Email Templates</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {templates.map(tpl => (
            <div key={tpl.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
              <div>
                <span className="font-bold text-slate-900 block">{tpl.name}</span>
                <span className="text-[11px] text-slate-500 block mt-0.5">Subject: {tpl.subject}</span>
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

      {/* Broadcast Announcement Composer */}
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
                <span className="font-bold text-slate-800">Sentinel AI Platform</span>
              </div>
              <p className="text-slate-700 leading-relaxed">
                Dear Administrator / Candidate,<br/><br/>
                This is an official communication regarding your proctored assessment lifecycle on the Sentinel AI platform.
              </p>
              <div className="py-2 text-center">
                <span className="px-4 py-2 bg-blue-600 text-white rounded-lg font-bold text-xs inline-block">
                  Launch Assessment
                </span>
              </div>
              <p className="text-[10px] text-slate-400 text-center">
                Encrypted with 24-byte entropy token verification.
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
