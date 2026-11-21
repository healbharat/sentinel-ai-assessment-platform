import React, { useState } from 'react';
import { CandidateSupportTicket, CandidateSupportCategory } from '../../../types';
import { Button } from '../../ui/Button';
import { LifeBuoy, Plus, MessageCircle, Send, Clock, CheckCircle2, AlertCircle } from 'lucide-react';
import { db } from '../../../services/db';

interface SupportTabProps {
    tickets: CandidateSupportTicket[];
    candidateUid: string;
    candidateName: string;
    candidateEmail: string;
    onRefresh: () => void;
}

export const SupportTab: React.FC<SupportTabProps> = ({
    tickets,
    candidateUid,
    candidateName,
    candidateEmail,
    onRefresh
}) => {
    const [selectedTicket, setSelectedTicket] = useState<CandidateSupportTicket | null>(null);
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [category, setCategory] = useState<CandidateSupportCategory>('EXAM_TECHNICAL_ISSUE');
    const [subject, setSubject] = useState('');
    const [description, setDescription] = useState('');
    const [replyText, setReplyText] = useState('');
    const [loading, setLoading] = useState(false);

    const handleCreateTicket = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!subject.trim() || !description.trim()) return;
        setLoading(true);

        const newTicket: CandidateSupportTicket = {
            id: `tick_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
            ticketNumber: `TICK-${Math.floor(100000 + Math.random() * 900000)}`,
            candidateUid,
            candidateName,
            candidateEmail,
            category,
            subject: subject.trim(),
            description: description.trim(),
            priority: category === 'EXAM_TECHNICAL_ISSUE' ? 'HIGH' : 'MEDIUM',
            status: 'OPEN',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            messages: [
                {
                    id: `msg_${Date.now()}`,
                    senderName: candidateName,
                    senderUid: candidateUid,
                    isStaff: false,
                    text: description.trim(),
                    timestamp: new Date().toISOString()
                }
            ]
        };

        await db.addCandidateSupportTicket(newTicket);
        setCreateModalOpen(false);
        setSubject('');
        setDescription('');
        setLoading(false);
        onRefresh();
    };

    const handleSendReply = async () => {
        if (!selectedTicket || !replyText.trim()) return;

        const updatedMessages = [
            ...selectedTicket.messages,
            {
                id: `msg_${Date.now()}`,
                senderName: candidateName,
                senderUid: candidateUid,
                isStaff: false,
                text: replyText.trim(),
                timestamp: new Date().toISOString()
            }
        ];

        await db.updateCandidateSupportTicket(selectedTicket.id, {
            messages: updatedMessages,
            updatedAt: new Date().toISOString(),
            status: 'OPEN'
        });

        setSelectedTicket(prev => prev ? { ...prev, messages: updatedMessages } : null);
        setReplyText('');
        onRefresh();
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Student Support & Appeals</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Submit inquiries regarding technical proctoring, assessment access, result queries, or interview rescheduling.
                    </p>
                </div>

                <Button
                    variant="primary"
                    size="sm"
                    className="text-xs flex items-center gap-1.5"
                    onClick={() => setCreateModalOpen(true)}
                >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Create Support Ticket</span>
                </Button>
            </div>

            {/* Tickets List */}
            {tickets.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <LifeBuoy className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">No Support Tickets Created</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                        If you face any issues with an assessment, need to reschedule an interview, or wish to appeal an automated flag, submit a ticket for human review.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Left: Tickets List */}
                    <div className="md:col-span-1 bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden shadow-xs">
                        {tickets.map(t => (
                            <div
                                key={t.id}
                                onClick={() => setSelectedTicket(t)}
                                className={`p-4 cursor-pointer hover:bg-slate-50 transition-colors ${
                                    selectedTicket?.id === t.id ? 'bg-blue-50/50 border-l-4 border-l-blue-600' : ''
                                }`}
                            >
                                <div className="flex items-center justify-between text-[10px] font-bold uppercase mb-1">
                                    <span className="text-blue-600">{t.ticketNumber}</span>
                                    <span className={`px-2 py-0.5 rounded-full ${
                                        t.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                                    }`}>
                                        {t.status}
                                    </span>
                                </div>
                                <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{t.subject}</h4>
                                <span className="text-[10px] text-slate-400 mt-1 block">
                                    {new Date(t.createdAt).toLocaleDateString()}
                                </span>
                            </div>
                        ))}
                    </div>

                    {/* Right: Selected Ticket Thread */}
                    <div className="md:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between min-h-[400px]">
                        {selectedTicket ? (
                            <div className="space-y-4 flex flex-col justify-between h-full">
                                <div>
                                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                                        <div>
                                            <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">{selectedTicket.ticketNumber} • {selectedTicket.category.replace(/_/g, ' ')}</span>
                                            <h3 className="text-base font-bold text-slate-900 mt-0.5">{selectedTicket.subject}</h3>
                                        </div>
                                        <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                                            selectedTicket.status === 'RESOLVED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                                        }`}>
                                            {selectedTicket.status}
                                        </span>
                                    </div>

                                    {/* Messages list */}
                                    <div className="space-y-3 py-4 max-h-72 overflow-y-auto">
                                        {selectedTicket.messages.map(m => (
                                            <div 
                                                key={m.id} 
                                                className={`p-3.5 rounded-xl text-xs leading-relaxed max-w-xl ${
                                                    m.isStaff 
                                                        ? 'bg-blue-50/80 border border-blue-200 text-slate-800 ml-auto' 
                                                        : 'bg-slate-50 border border-slate-200 text-slate-700 mr-auto'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between gap-4 mb-1 text-[10px] font-bold">
                                                    <span className={m.isStaff ? 'text-blue-700' : 'text-slate-600'}>
                                                        {m.senderName} {m.isStaff && '(Staff Support)'}
                                                    </span>
                                                    <span className="text-slate-400">{new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                                <p>{m.text}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Reply Input */}
                                <div className="pt-3 border-t border-slate-100 flex gap-2">
                                    <input
                                        type="text"
                                        value={replyText}
                                        onChange={(e) => setReplyText(e.target.value)}
                                        placeholder="Type your response to the support team..."
                                        className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                                    />
                                    <Button
                                        variant="primary"
                                        size="sm"
                                        className="text-xs"
                                        onClick={handleSendReply}
                                    >
                                        <Send className="w-3.5 h-3.5" />
                                    </Button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full text-slate-400 text-xs">
                                <MessageCircle className="w-8 h-8 text-slate-300 mb-2" />
                                <span>Select a ticket from the left to view conversation history</span>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Create Ticket Modal */}
            {createModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="text-base font-bold text-slate-900">Create New Support Ticket</h3>
                            <button onClick={() => setCreateModalOpen(false)} className="text-slate-400 font-bold hover:text-slate-600">✕</button>
                        </div>

                        <form onSubmit={handleCreateTicket} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Category</label>
                                <select
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value as CandidateSupportCategory)}
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700"
                                >
                                    <option value="EXAM_TECHNICAL_ISSUE">Exam Technical Issue (Webcam, Network, Interruption)</option>
                                    <option value="ASSESSMENT_ACCESS_PROBLEM">Assessment Access Problem (Expired or Invalid Link)</option>
                                    <option value="RESULT_QUERY">Result Query & Proctoring Dispute</option>
                                    <option value="INTERVIEW_RESCHEDULE">Interview Slot Rescheduling</option>
                                    <option value="OFFER_CLARIFICATION">Offer Letter Clarification</option>
                                    <option value="DOCUMENT_ISSUE">Document Verification Inquiries</option>
                                    <option value="ONBOARDING_SUPPORT">Onboarding Logistics Support</option>
                                    <option value="OTHER">Other General Inquiry</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Subject</label>
                                <input
                                    type="text"
                                    required
                                    value={subject}
                                    onChange={(e) => setSubject(e.target.value)}
                                    placeholder="e.g. Browser crashed during Section B Coding question"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Description</label>
                                <textarea
                                    required
                                    rows={4}
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder="Provide detailed information regarding your issue or appeal..."
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs leading-relaxed"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCreateModalOpen(false)}>
                                    Cancel
                                </Button>
                                <Button variant="primary" size="sm" type="submit" disabled={loading}>
                                    {loading ? 'Submitting...' : 'Submit Support Ticket'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
