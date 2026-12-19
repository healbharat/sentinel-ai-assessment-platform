import React, { useState } from 'react';
import { 
  HelpCircle, Search, Filter, MessageSquare, 
  Clock, CheckCircle2, User, Send, X, AlertCircle 
} from 'lucide-react';
import { PlatformSupportTicket } from '../../../types';
import { adminPlatformService } from '../../../services/adminPlatformService';

interface SupportTicketsTabProps {
  tickets: PlatformSupportTicket[];
  onRefresh: () => void;
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const SupportTicketsTab: React.FC<SupportTicketsTabProps> = ({
  tickets,
  onRefresh,
  showToast
}) => {
  const [selectedTicket, setSelectedTicket] = useState<PlatformSupportTicket | null>(null);
  const [replyText, setReplyText] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const safeTickets = Array.isArray(tickets) ? tickets : [];
  const filteredTickets = safeTickets.filter(t => {
    if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
    return true;
  });

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;

    if (!Array.isArray(selectedTicket.messages)) selectedTicket.messages = [];
    selectedTicket.messages.push({
      id: 'm_' + Date.now(),
      sender: 'Super Admin',
      isStaff: true,
      text: replyText.trim(),
      timestamp: new Date().toISOString()
    });
    selectedTicket.updatedAt = new Date().toISOString();
    selectedTicket.status = 'IN_PROGRESS';

    adminPlatformService.saveSupportTicket(selectedTicket);
    showToast(`Reply sent for ${selectedTicket.ticketNumber}!`, 'success');
    setReplyText('');
    onRefresh();
  };

  const handleResolveTicket = (ticket: PlatformSupportTicket) => {
    ticket.status = 'RESOLVED';
    ticket.updatedAt = new Date().toISOString();
    adminPlatformService.saveSupportTicket(ticket);
    showToast(`Ticket ${ticket.ticketNumber} marked as resolved!`, 'success');
    onRefresh();
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Tickets List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Tenant Support Tickets ({filteredTickets.length})
          </span>

          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">All Categories</option>
            <option value="VERIFICATION">Verification</option>
            <option value="ASSESSMENT">Assessment</option>
            <option value="PAYMENT">Payment</option>
            <option value="TECHNICAL">Technical</option>
          </select>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredTickets.map(t => (
            <div 
              key={t.id} 
              onClick={() => setSelectedTicket(t)}
              className="p-4 hover:bg-slate-50/60 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-slate-900">{t.ticketNumber}</span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">
                    {t.category}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    t.priority === 'HIGH' || t.priority === 'URGENT' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {t.priority}
                  </span>
                </div>

                <h4 className="font-bold text-slate-900 text-xs truncate">{t.subject}</h4>
                <p className="text-[11px] text-slate-400 truncate">
                  {t.organizationName} • Requester: {t.requesterName} ({t.requesterEmail})
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                  t.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700' :
                  t.status === 'IN_PROGRESS' ? 'bg-blue-50 text-blue-700' :
                  'bg-amber-50 text-amber-700'
                }`}>
                  {t.status}
                </span>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleResolveTicket(t);
                  }}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-[10px]"
                >
                  Resolve
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Ticket Drawer Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 text-xs animate-in fade-in flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div>
                <span className="font-mono font-bold text-blue-600 block">{selectedTicket.ticketNumber}</span>
                <h3 className="font-bold text-sm text-slate-900">{selectedTicket.subject}</h3>
              </div>
              <button onClick={() => setSelectedTicket(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Conversation Messages */}
            <div className="flex-1 overflow-y-auto space-y-3 p-3 bg-slate-50 rounded-xl border border-slate-200 max-h-72">
              <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1">
                <span className="font-bold text-slate-900 text-[11px] block">{selectedTicket.requesterName} (Client)</span>
                <p className="text-slate-700 leading-relaxed">{selectedTicket.description}</p>
                <span className="text-[10px] text-slate-400 block pt-1">{new Date(selectedTicket.createdAt).toLocaleString()}</span>
              </div>

              {(selectedTicket.messages || []).map(m => (
                <div 
                  key={m.id} 
                  className={`p-3 rounded-lg border text-xs space-y-1 ${
                    m.isStaff ? 'bg-blue-50 border-blue-200 ml-6 text-blue-900' : 'bg-white border-slate-200 mr-6 text-slate-800'
                  }`}
                >
                  <span className="font-bold text-[10px] block">{m.sender}</span>
                  <p className="leading-relaxed">{m.text}</p>
                  <span className="text-[9px] text-slate-400 block pt-0.5">{new Date(m.timestamp).toLocaleTimeString()}</span>
                </div>
              ))}
            </div>

            {/* Reply Form */}
            <form onSubmit={handleSendReply} className="space-y-2">
              <textarea
                rows={3}
                required
                value={replyText}
                onChange={e => setReplyText(e.target.value)}
                placeholder="Type your official administrative response..."
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => handleResolveTicket(selectedTicket)}
                  className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg font-semibold text-[11px]"
                >
                  Mark as Resolved
                </button>

                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs flex items-center gap-1.5 shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" /> Send Reply
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SupportTicketsTab;
