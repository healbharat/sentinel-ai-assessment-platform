import React, { useState, useEffect } from 'react';
import { db } from '../services/db';
import { InterviewSession, InterviewSlot, UserRole, InterviewAccess } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { HEAL_BHARAT_ORG_ID } from '../services/migrationService';
import { Button } from '../components/ui/Button';
import { 
    Calendar, 
    Clock, 
    Plus, 
    Trash2, 
    Link as LinkIcon, 
    Users, 
    CheckCircle, 
    FileDown, 
    ChevronDown, 
    ChevronUp, 
    UserPlus, 
    RefreshCw,
    X,
    Video
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const AdminInterviewPage: React.FC = () => {
    const { user } = useAuth();
    const [sessions, setSessions] = useState<InterviewSession[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'All' | 'Selected' | 'Rejected'>('All');

    // HR Modal State
    const [showHrModal, setShowHrModal] = useState<string | null>(null);
    const [hrName, setHrName] = useState('');
    const [hrEmail, setHrEmail] = useState('');
    const [hrPin, setHrPin] = useState('');

    // Form
    const [date, setDate] = useState('');
    const [startTime, setStartTime] = useState('14:00');
    const [endTime, setEndTime] = useState('17:00');
    const [slotDuration, setSlotDuration] = useState(6);
    const [studentCount, setStudentCount] = useState(32);
    const [meetLink, setMeetLink] = useState('https://meet.google.com/abc-defg-hij');
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
        const orgId = user?.organizationId;
        const unsub = db.subscribeToInterviewSessions(setSessions, orgId, isSuperAdmin);
        return () => unsub();
    }, [user]);

    const handleSyncSelected = async () => {
        if (!window.confirm("Scan all sessions and ensure all 'Selected' candidates are synced into Onboarding?")) return;

        setIsSyncing(true);
        try {
            let count = 0;
            for (const session of sessions) {
                const selectedSlots = session.slots.filter(s => s.isBooked && s.bookedBy?.status === 'Selected');
                for (const slot of selectedSlots) {
                    if (!slot.bookedBy) continue;
                    const studentId = slot.bookedBy.email.toLowerCase().replace(/[^a-z0-9]/g, '_');

                    const existing = await db.getSelectedStudent(studentId);
                    if (!existing) {
                        await db.addSelectedStudent({
                            id: studentId,
                            name: slot.bookedBy.name,
                            email: slot.bookedBy.email,
                            interviewSessionId: session.id,
                            selectedAt: new Date().toISOString(),
                            status: 'PENDING_DOCS',
                            documents: {}
                        });
                        count++;
                    }
                }
            }
            alert(`Sync complete: Added ${count} candidates to onboarding.`);
        } catch (error) {
            console.error(error);
            alert("Error syncing candidates.");
        } finally {
            setIsSyncing(false);
        }
    };

    const generateSlots = () => {
        const slots: InterviewSlot[] = [];
        const startParts = startTime.split(':').map(Number);
        let currentMinutes = startParts[0] * 60 + startParts[1];

        for (let i = 0; i < studentCount; i++) {
            const startH = Math.floor(currentMinutes / 60);
            const startM = currentMinutes % 60;
            const endH = Math.floor((currentMinutes + slotDuration) / 60);
            const endM = (currentMinutes + slotDuration) % 60;

            const timeLabel = `${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')} - ${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

            slots.push({
                id: `slot-${Date.now()}-${i}`,
                timeLabel,
                isBooked: false
            });

            currentMinutes += slotDuration;
        }

        return slots;
    };

    const handleCreateSession = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);

        try {
            const slots = generateSlots();
            const tenantOrgId = user?.organizationId || HEAL_BHARAT_ORG_ID;

            const session: InterviewSession = {
                id: `sess-${Date.now()}`,
                title: `Interview Session - ${date}`,
                date,
                startTime,
                endTime,
                slotDuration,
                totalSlots: slots.length,
                meetLink,
                slots,
                createdAt: new Date().toISOString(),
                organizationId: tenantOrgId
            };

            await db.addInterviewSession(session);
            setShowModal(false);
            alert("Interview session created successfully!");
        } catch (error) {
            console.error(error);
            alert("Error creating session.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleAssignHr = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!showHrModal) return;

        const accessId = `hr-${Date.now()}`;
        const newAccess: InterviewAccess = {
            id: accessId,
            sessionId: showHrModal,
            hrName,
            hrEmail,
            accessPin: hrPin,
            createdAt: new Date().toISOString()
        };

        await db.createInterviewAccess(newAccess);
        setShowHrModal(null);
        setHrName('');
        setHrEmail('');
        setHrPin('');

        const link = `${window.location.origin}/interviewer-login/${accessId}`;
        navigator.clipboard.writeText(link);
        alert(`HR Evaluator Access Created!\nLink copied to clipboard:\n${link}\nPIN: ${hrPin}`);
    };

    const handleDeleteSession = async (sessionId: string) => {
        if (window.confirm("Are you sure you want to delete this interview session?")) {
            await db.deleteInterviewSession(sessionId);
        }
    };

    const handleStatusUpdate = async (session: InterviewSession, slotId: string, status: 'Selected' | 'Rejected') => {
        const slot = session.slots.find(s => s.id === slotId);
        if (!slot || !slot.bookedBy) return;

        const updatedSlots = session.slots.map(s => {
            if (s.id === slotId && s.bookedBy) {
                return { ...s, bookedBy: { ...s.bookedBy, status } };
            }
            return s;
        });

        await db.updateInterviewSession(session.id, { slots: updatedSlots });

        const studentId = slot.bookedBy.email.toLowerCase().replace(/[^a-z0-9]/g, '_');
        if (status === 'Selected') {
            await db.addSelectedStudent({
                id: studentId,
                name: slot.bookedBy.name,
                email: slot.bookedBy.email,
                interviewSessionId: session.id,
                selectedAt: new Date().toISOString(),
                status: 'PENDING_DOCS',
                documents: {}
            });
        } else if (status === 'Rejected') {
            await db.deleteSelectedStudent(studentId);
        }
    };

    const downloadPDF = (session: InterviewSession, filterStatus?: 'Selected' | 'Rejected') => {
        const doc = new jsPDF();
        const title = filterStatus ? `${filterStatus} Candidates` : 'Interview Schedule';

        doc.setFontSize(16);
        doc.text(`${title} - ${session.title}`, 14, 20);
        doc.setFontSize(10);
        doc.text(`Date: ${session.date} | Time: ${session.startTime} - ${session.endTime}`, 14, 28);

        const tableColumn = ["Candidate Name", "Email", "Time Slot", "Status"];
        let candidates = session.slots.filter(s => s.isBooked && s.bookedBy);
        if (filterStatus) {
            candidates = candidates.filter(s => s.bookedBy?.status === filterStatus);
        }

        const tableRows = candidates.map(slot => [
            slot.bookedBy?.name || 'N/A',
            slot.bookedBy?.email || 'N/A',
            slot.timeLabel,
            slot.bookedBy?.status || 'Pending'
        ]);

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 35,
            theme: 'grid',
            headStyles: { fillColor: filterStatus === 'Selected' ? [22, 163, 74] : filterStatus === 'Rejected' ? [220, 38, 38] : [37, 99, 235] },
        });

        doc.save(`${title.toLowerCase().replace(' ', '_')}_${session.date}.pdf`);
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-6 font-sans bg-slate-50 min-h-full text-slate-900">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-blue-600" />
                        Interview Scheduling & HR Slots
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Manage time slots, candidate bookings, and evaluator PINs
                    </p>
                </div>
                <div className="flex items-center gap-2.5">
                    <Button onClick={handleSyncSelected} variant="secondary" size="sm" disabled={isSyncing} className="text-xs">
                        <RefreshCw className={`w-3.5 h-3.5 mr-1 text-slate-500 ${isSyncing ? 'animate-spin' : ''}`} />
                        {isSyncing ? 'Syncing...' : 'Sync to Onboarding'}
                    </Button>
                    <Button onClick={() => setShowModal(true)} variant="primary" size="sm" className="text-xs">
                        <Plus className="w-3.5 h-3.5 mr-1" /> New Session
                    </Button>
                </div>
            </header>

            <div className="space-y-4">
                {sessions.length === 0 ? (
                    <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-slate-300">
                        <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                        <h3 className="font-semibold text-slate-800 text-sm">No interview sessions</h3>
                        <p className="text-xs text-slate-400 mt-0.5 mb-4">Create a session to generate booking slots for candidates.</p>
                        <Button onClick={() => setShowModal(true)} size="sm" variant="primary" className="text-xs">
                            Create First Session
                        </Button>
                    </div>
                ) : (
                    sessions.map(session => (
                        <div key={session.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                        {session.title}
                                    </h3>
                                    <div className="flex items-center gap-3 text-xs text-slate-500 mt-1">
                                        <span className="flex items-center gap-1">
                                            <Calendar className="w-3.5 h-3.5" /> {session.date}
                                        </span>
                                        <span>•</span>
                                        <span className="flex items-center gap-1">
                                            <Clock className="w-3.5 h-3.5" /> {session.startTime} - {session.endTime}
                                        </span>
                                        <span>•</span>
                                        <span className="flex items-center gap-1">
                                            <Users className="w-3.5 h-3.5" /> {session.slots.filter(s => s.isBooked).length} of {session.totalSlots} booked
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => {
                                            navigator.clipboard.writeText(`${window.location.origin}/book-interview/${session.id}`);
                                            alert("Candidate booking link copied!");
                                        }}
                                        className="px-2.5 py-1 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded text-xs font-semibold flex items-center gap-1"
                                        title="Copy Booking Link"
                                    >
                                        <LinkIcon className="w-3.5 h-3.5 text-slate-500" />
                                        <span>Candidate Link</span>
                                    </button>

                                    <button
                                        onClick={() => setShowHrModal(session.id)}
                                        className="px-2.5 py-1 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded text-xs font-semibold flex items-center gap-1"
                                        title="Assign HR Evaluator"
                                    >
                                        <UserPlus className="w-3.5 h-3.5" />
                                        <span>Assign HR</span>
                                    </button>

                                    <Button variant="secondary" size="sm" onClick={() => downloadPDF(session)} className="text-xs">
                                        <FileDown className="w-3.5 h-3.5 mr-1 text-slate-500" /> PDF
                                    </Button>

                                    <button
                                        onClick={() => setExpandedSessionId(expandedSessionId === session.id ? null : session.id)}
                                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
                                    >
                                        {expandedSessionId === session.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                    </button>

                                    <button
                                        onClick={() => handleDeleteSession(session.id)}
                                        className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                                        title="Delete Session"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Collapsible Slots Drawer */}
                            {expandedSessionId === session.id && (
                                <div className="pt-4 border-t border-slate-100 space-y-3">
                                    <div className="flex gap-2">
                                        {['All', 'Selected', 'Rejected'].map(tab => (
                                            <button
                                                key={tab}
                                                onClick={() => setActiveTab(tab as any)}
                                                className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
                                                    activeTab === tab 
                                                        ? 'bg-blue-600 text-white' 
                                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                }`}
                                            >
                                                {tab} Slots
                                            </button>
                                        ))}
                                    </div>

                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs">
                                            <thead className="bg-slate-50 text-[11px] text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                                                <tr>
                                                    <th className="px-4 py-2.5">Slot Time</th>
                                                    <th className="px-4 py-2.5">Candidate</th>
                                                    <th className="px-4 py-2.5">Status</th>
                                                    <th className="px-4 py-2.5 text-right">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {session.slots
                                                    .filter(s => activeTab === 'All' || s.bookedBy?.status === activeTab)
                                                    .map(slot => (
                                                        <tr key={slot.id} className="hover:bg-slate-50/70">
                                                            <td className="px-4 py-2.5 font-mono text-slate-600">{slot.timeLabel}</td>
                                                            <td className="px-4 py-2.5">
                                                                {slot.isBooked && slot.bookedBy ? (
                                                                    <div>
                                                                        <span className="font-semibold text-slate-900 block">{slot.bookedBy.name}</span>
                                                                        <span className="text-[11px] text-slate-400">{slot.bookedBy.email}</span>
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-slate-400 italic">Available</span>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-2.5">
                                                                {slot.bookedBy?.status ? (
                                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                                        slot.bookedBy.status === 'Selected' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                                                                    }`}>
                                                                        {slot.bookedBy.status}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-slate-400">Pending</span>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-2.5 text-right">
                                                                {slot.isBooked && (
                                                                    <div className="flex items-center justify-end gap-1.5">
                                                                        <button
                                                                            onClick={() => handleStatusUpdate(session, slot.id, 'Selected')}
                                                                            className="px-2 py-0.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded text-[11px] font-semibold"
                                                                        >
                                                                            Select
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleStatusUpdate(session, slot.id, 'Rejected')}
                                                                            className="px-2 py-0.5 text-red-700 bg-red-50 hover:bg-red-100 rounded text-[11px] font-semibold"
                                                                        >
                                                                            Reject
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>

            {/* Create Session Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 p-6 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="font-bold text-slate-900 text-base">Create Interview Session</h3>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateSession} className="space-y-3.5 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Session Date</label>
                                <input
                                    required
                                    type="date"
                                    value={date}
                                    onChange={e => setDate(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Start Time</label>
                                    <input
                                        required
                                        type="time"
                                        value={startTime}
                                        onChange={e => setStartTime(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">End Time</label>
                                    <input
                                        required
                                        type="time"
                                        value={endTime}
                                        onChange={e => setEndTime(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Duration per Slot (mins)</label>
                                    <input
                                        required
                                        type="number"
                                        value={slotDuration}
                                        onChange={e => setSlotDuration(Number(e.target.value))}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Expected Candidates</label>
                                    <input
                                        required
                                        type="number"
                                        value={studentCount}
                                        onChange={e => setStudentCount(Number(e.target.value))}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Google Meet / Video Link</label>
                                <input
                                    required
                                    type="url"
                                    value={meetLink}
                                    onChange={e => setMeetLink(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs"
                                >
                                    Cancel
                                </button>
                                <Button type="submit" variant="primary" size="sm" disabled={isSaving} className="text-xs">
                                    {isSaving ? 'Generating...' : 'Create Session'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Assign HR Modal */}
            {showHrModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 p-6 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="font-bold text-slate-900 text-base">Assign HR Evaluator</h3>
                            <button onClick={() => setShowHrModal(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleAssignHr} className="space-y-3.5 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Evaluator Full Name</label>
                                <input
                                    required
                                    type="text"
                                    value={hrName}
                                    onChange={e => setHrName(e.target.value)}
                                    placeholder="e.g. Ramesh Kumar"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Evaluator Email</label>
                                <input
                                    required
                                    type="email"
                                    value={hrEmail}
                                    onChange={e => setHrEmail(e.target.value)}
                                    placeholder="evaluator@company.com"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                                />
                            </div>
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Access PIN (Numeric)</label>
                                <input
                                    required
                                    type="text"
                                    maxLength={6}
                                    value={hrPin}
                                    onChange={e => setHrPin(e.target.value)}
                                    placeholder="e.g. 1234"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
                                />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setShowHrModal(null)}
                                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs"
                                >
                                    Cancel
                                </button>
                                <Button type="submit" variant="primary" size="sm" className="text-xs">
                                    Generate Evaluator Link
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
