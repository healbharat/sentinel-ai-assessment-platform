import React, { useState, useEffect, useMemo } from 'react';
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
    CheckCircle2, 
    FileDown, 
    ChevronDown, 
    ChevronUp, 
    UserPlus, 
    RefreshCw,
    X,
    Video,
    Check,
    Copy,
    ExternalLink,
    Search,
    Filter,
    Sparkles,
    ShieldCheck,
    AlertCircle,
    KeyRound,
    UserCheck,
    XCircle,
    Layers,
    SlidersHorizontal,
    Phone
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const SLOT_DURATION_PRESETS = [15, 30, 45, 60];
const BUFFER_PRESETS = [0, 5, 10];
const CATEGORIES: Array<'Technical' | 'HR' | 'Coding' | 'System Design' | 'General'> = [
    'Technical',
    'HR',
    'Coding',
    'System Design',
    'General'
];

export const AdminInterviewPage: React.FC = () => {
    const { user } = useAuth();
    const [sessions, setSessions] = useState<InterviewSession[]>([]);
    const [showModal, setShowModal] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'All' | 'Selected' | 'Rejected' | 'Booked' | 'Available'>('All');
    const [copiedToken, setCopiedToken] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [timeframeFilter, setTimeframeFilter] = useState<'all' | 'upcoming' | 'today' | 'past'>('all');
    const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);

    // HR Evaluator Modal State
    const [showHrModal, setShowHrModal] = useState<string | null>(null);
    const [hrName, setHrName] = useState('');
    const [hrEmail, setHrEmail] = useState('');
    const [hrPin, setHrPin] = useState('');

    // Session Creation Form State
    const [sessionTitle, setSessionTitle] = useState('');
    const [category, setCategory] = useState<'Technical' | 'HR' | 'Coding' | 'System Design' | 'General'>('Technical');
    const [date, setDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        return d.toISOString().split('T')[0];
    });
    const [startTime, setStartTime] = useState('10:00');
    const [endTime, setEndTime] = useState('13:00');
    const [slotDuration, setSlotDuration] = useState(30);
    const [bufferMinutes, setBufferMinutes] = useState(5);
    const [meetLink, setMeetLink] = useState('https://meet.google.com/');
    const [instructions, setInstructions] = useState('');
    const [evaluatorName, setEvaluatorName] = useState('');
    const [evaluatorEmail, setEvaluatorEmail] = useState('');
    const [evaluatorPin, setEvaluatorPin] = useState('');
    const [isSaving, setIsSaving] = useState(false);

    // Toast feedback helper
    const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
        setToastMessage({ text, type });
        setTimeout(() => setToastMessage(null), 3500);
    };

    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        setCopiedToken(text);
        showToast(`${label} copied to clipboard!`, 'success');
        setTimeout(() => setCopiedToken(null), 2000);
    };

    // Firestore Real-Time Subscription
    useEffect(() => {
        const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
        const orgId = user?.organizationId;
        const unsub = db.subscribeToInterviewSessions(setSessions, orgId, isSuperAdmin);
        return () => unsub();
    }, [user]);

    // Calculate dynamic slots in real-time for live preview and submission
    const computedPreviewSlots = useMemo(() => {
        if (!startTime || !endTime || slotDuration <= 0) return [];
        const [sH, sM] = startTime.split(':').map(Number);
        const [eH, eM] = endTime.split(':').map(Number);

        let currentMin = sH * 60 + sM;
        const endMin = eH * 60 + eM;
        if (endMin <= currentMin) return [];

        const generated: Array<{ timeLabel: string; startH: number; startM: number; endH: number; endM: number }> = [];

        while (currentMin + slotDuration <= endMin) {
            const startHour = Math.floor(currentMin / 60);
            const startMinute = currentMin % 60;
            const endHour = Math.floor((currentMin + slotDuration) / 60);
            const endMinute = (currentMin + slotDuration) % 60;

            const format12 = (h: number, m: number) => {
                const period = h >= 12 ? 'PM' : 'AM';
                const displayH = h % 12 === 0 ? 12 : h % 12;
                return `${String(displayH).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
            };

            const timeLabel = `${format12(startHour, startMinute)} - ${format12(endHour, endMinute)}`;
            generated.push({ timeLabel, startH: startHour, startM: startMinute, endH: endHour, endM: endMinute });

            currentMin += slotDuration + bufferMinutes;
        }

        return generated;
    }, [startTime, endTime, slotDuration, bufferMinutes]);

    // Aggregate Metrics
    const metrics = useMemo(() => {
        const totalSessions = sessions.length;
        let totalSlots = 0;
        let bookedSlots = 0;
        let selectedCount = 0;
        let rejectedCount = 0;

        sessions.forEach(s => {
            totalSlots += s.totalSlots || s.slots.length;
            s.slots.forEach(slot => {
                if (slot.isBooked) {
                    bookedSlots++;
                    if (slot.bookedBy?.status === 'Selected') selectedCount++;
                    if (slot.bookedBy?.status === 'Rejected') rejectedCount++;
                }
            });
        });

        const fillRate = totalSlots > 0 ? Math.round((bookedSlots / totalSlots) * 100) : 0;
        return { totalSessions, totalSlots, bookedSlots, fillRate, selectedCount, rejectedCount };
    }, [sessions]);

    // Filtered Sessions
    const filteredSessions = useMemo(() => {
        const todayStr = new Date().toISOString().split('T')[0];
        return sessions.filter(session => {
            // Search query
            const matchesQuery = 
                session.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                (session.category && session.category.toLowerCase().includes(searchQuery.toLowerCase())) ||
                session.slots.some(s => s.bookedBy?.name.toLowerCase().includes(searchQuery.toLowerCase()) || s.bookedBy?.email.toLowerCase().includes(searchQuery.toLowerCase()));

            if (!matchesQuery) return false;

            // Timeframe
            if (timeframeFilter === 'upcoming') return session.date > todayStr;
            if (timeframeFilter === 'today') return session.date === todayStr;
            if (timeframeFilter === 'past') return session.date < todayStr;
            return true;
        });
    }, [sessions, searchQuery, timeframeFilter]);

    // Create New Session
    const handleCreateSession = async (e: React.FormEvent) => {
        e.preventDefault();
        if (computedPreviewSlots.length === 0) {
            alert("No interview slots could be generated with the specified start and end times. Please adjust your time window.");
            return;
        }

        setIsSaving(true);
        try {
            const finalTitle = sessionTitle.trim() || `${category} Interview Session - ${date}`;
            const tenantOrgId = user?.organizationId || HEAL_BHARAT_ORG_ID;
            const sessionId = `sess-${Date.now()}`;

            const slots: InterviewSlot[] = computedPreviewSlots.map((s, idx) => ({
                id: `slot-${Date.now()}-${idx}`,
                timeLabel: s.timeLabel,
                isBooked: false
            }));

            // Detect platform
            let meetingPlatform: 'google_meet' | 'zoom' | 'teams' | 'in_person' | 'other' = 'google_meet';
            if (meetLink.includes('zoom.us')) meetingPlatform = 'zoom';
            else if (meetLink.includes('teams.microsoft')) meetingPlatform = 'teams';
            else if (meetLink.toLowerCase().includes('office') || meetLink.toLowerCase().includes('room')) meetingPlatform = 'in_person';

            const newSession: InterviewSession = {
                id: sessionId,
                title: finalTitle,
                category,
                date,
                startTime,
                endTime,
                slotDuration,
                bufferMinutes,
                totalSlots: slots.length,
                meetLink,
                meetingPlatform,
                instructions: instructions.trim() || undefined,
                slots,
                createdAt: new Date().toISOString(),
                organizationId: tenantOrgId,
                evaluatorName: evaluatorName.trim() || undefined,
                evaluatorEmail: evaluatorEmail.trim() || undefined,
                evaluatorPin: evaluatorPin.trim() || undefined
            };

            await db.addInterviewSession(newSession);

            // If evaluator credentials provided directly in modal, create access record
            if (evaluatorName.trim() && evaluatorPin.trim()) {
                const accessId = `hr-${Date.now()}`;
                const newAccess: InterviewAccess = {
                    id: accessId,
                    sessionId: newSession.id,
                    hrName: evaluatorName.trim(),
                    hrEmail: evaluatorEmail.trim() || 'evaluator@sentinel.ai',
                    accessPin: evaluatorPin.trim(),
                    createdAt: new Date().toISOString(),
                    organizationId: tenantOrgId
                };
                await db.createInterviewAccess(newAccess);
            }

            setShowModal(false);
            showToast(`Interview Session "${finalTitle}" created with ${slots.length} booking slots!`, 'success');

            // Reset modal state
            setSessionTitle('');
            setInstructions('');
            setEvaluatorName('');
            setEvaluatorEmail('');
            setEvaluatorPin('');
        } catch (error) {
            console.error(error);
            showToast("Failed to create interview session.", 'error');
        } finally {
            setIsSaving(false);
        }
    };

    // Assign HR Evaluator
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
        const link = `${window.location.origin}/interviewer-login/${accessId}`;
        copyToClipboard(link, "HR Evaluator Portal Link");
        
        setShowHrModal(null);
        setHrName('');
        setHrEmail('');
        setHrPin('');
        showToast(`HR Evaluator assigned! Portal link copied with PIN: ${hrPin}`, 'success');
    };

    // Delete Session
    const handleDeleteSession = async (sessionId: string) => {
        if (window.confirm("Are you sure you want to delete this interview session and all its slots?")) {
            await db.deleteInterviewSession(sessionId);
            showToast("Interview session deleted.", 'info');
        }
    };

    // Update Slot Status (Select / Reject / Pending / Clear)
    const handleStatusUpdate = async (session: InterviewSession, slotId: string, status: 'Selected' | 'Rejected' | 'Pending') => {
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
            showToast(`Candidate ${slot.bookedBy.name} marked Selected and synced to Onboarding!`, 'success');
        } else if (status === 'Rejected') {
            await db.deleteSelectedStudent(studentId);
            showToast(`Candidate ${slot.bookedBy.name} marked Rejected.`, 'info');
        }
    };

    // Clear Slot Booking (Free up slot)
    const handleCancelBooking = async (session: InterviewSession, slotId: string) => {
        if (!window.confirm("Cancel this candidate booking and make the slot available again?")) return;
        const updatedSlots = session.slots.map(s => {
            if (s.id === slotId) {
                return {
                    id: s.id,
                    timeLabel: s.timeLabel,
                    isBooked: false
                };
            }
            return s;
        });
        await db.updateInterviewSession(session.id, { slots: updatedSlots });
        showToast("Booking cancelled. Slot is now available.", 'info');
    };

    // Sync All Selected to Onboarding
    const handleSyncSelected = async () => {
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
            showToast(`Sync complete: ${count} selected candidates synchronized to Onboarding.`, 'success');
        } catch (error) {
            console.error(error);
            showToast("Error syncing candidates to onboarding.", 'error');
        } finally {
            setIsSyncing(false);
        }
    };

    // PDF Roster Export
    const downloadPDF = (session: InterviewSession, filterStatus?: 'Selected' | 'Rejected') => {
        const doc = new jsPDF();
        const title = filterStatus ? `${filterStatus} Candidates` : 'Interview Schedule & Roster';

        doc.setFontSize(16);
        doc.text(`${title} - ${session.title}`, 14, 20);
        doc.setFontSize(10);
        doc.text(`Date: ${session.date} | Window: ${session.startTime} - ${session.endTime} | Slot: ${session.slotDuration}m`, 14, 28);

        const tableColumn = ["Slot Time", "Candidate Name", "Email", "Status"];
        let candidates = session.slots.filter(s => s.isBooked && s.bookedBy);
        if (filterStatus) {
            candidates = candidates.filter(s => s.bookedBy?.status === filterStatus);
        }

        const tableRows = candidates.map(slot => [
            slot.timeLabel,
            slot.bookedBy?.name || 'N/A',
            slot.bookedBy?.email || 'N/A',
            slot.bookedBy?.status || 'Pending Review'
        ]);

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 35,
            theme: 'grid',
            headStyles: { fillColor: filterStatus === 'Selected' ? [22, 163, 74] : filterStatus === 'Rejected' ? [220, 38, 38] : [37, 99, 235] },
        });

        doc.save(`${session.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${session.date}.pdf`);
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-6 font-sans bg-slate-50 min-h-screen text-slate-900">
            {/* Toast Notification */}
            {toastMessage && (
                <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 ${
                    toastMessage.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
                    toastMessage.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
                    'bg-blue-50 border-blue-200 text-blue-800'
                }`}>
                    {toastMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-blue-600" />}
                    <span>{toastMessage.text}</span>
                </div>
            )}

            {/* Header Section */}
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
                <div>
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                            <Calendar className="w-5 h-5" />
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                                Interview Scheduling & HR Slots
                            </h1>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Generate candidate time slots, assign evaluator PINs, and sync hires directly to onboarding.
                            </p>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2.5">
                    <Button 
                        onClick={handleSyncSelected} 
                        variant="secondary" 
                        size="sm" 
                        disabled={isSyncing} 
                        className="text-xs border-slate-200 hover:bg-slate-100"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 mr-1.5 text-slate-500 ${isSyncing ? 'animate-spin' : ''}`} />
                        <span>{isSyncing ? 'Syncing...' : 'Sync to Onboarding'}</span>
                    </Button>
                    <Button 
                        onClick={() => setShowModal(true)} 
                        variant="primary" 
                        size="sm" 
                        className="text-xs bg-blue-600 hover:bg-blue-700 shadow-xs"
                    >
                        <Plus className="w-4 h-4 mr-1.5" />
                        <span>New Interview Session</span>
                    </Button>
                </div>
            </header>

            {/* Metric KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Sessions</span>
                        <span className="text-2xl font-bold text-slate-900 mt-1 block">{metrics.totalSessions}</span>
                        <span className="text-[11px] text-slate-400">Scheduled drives</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Layers className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Capacity</span>
                        <span className="text-2xl font-bold text-slate-900 mt-1 block">{metrics.totalSlots}</span>
                        <span className="text-[11px] text-slate-400">Slots created</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                        <Clock className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Candidate Bookings</span>
                        <div className="flex items-baseline gap-2 mt-1">
                            <span className="text-2xl font-bold text-slate-900">{metrics.bookedSlots}</span>
                            <span className="text-xs font-semibold text-blue-600">({metrics.fillRate}% fill)</span>
                        </div>
                        <span className="text-[11px] text-slate-400">{metrics.totalSlots - metrics.bookedSlots} slots available</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                        <Users className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Selected Candidates</span>
                        <div className="flex items-baseline gap-2 mt-1">
                            <span className="text-2xl font-bold text-emerald-600">{metrics.selectedCount}</span>
                            <span className="text-xs text-red-500">({metrics.rejectedCount} rejected)</span>
                        </div>
                        <span className="text-[11px] text-slate-400">Ready for onboarding</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
                <div className="relative w-full md:w-80">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Search session, category, or candidate..."
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    {searchQuery && (
                        <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-1.5 self-start md:self-auto text-xs">
                    {(['all', 'upcoming', 'today', 'past'] as const).map(f => (
                        <button
                            key={f}
                            onClick={() => setTimeframeFilter(f)}
                            className={`px-3 py-1.5 rounded-lg font-semibold transition-colors capitalize ${
                                timeframeFilter === f 
                                    ? 'bg-blue-600 text-white shadow-xs' 
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            {f === 'all' ? 'All Sessions' : f}
                        </button>
                    ))}
                </div>
            </div>

            {/* Sessions List */}
            <div className="space-y-4">
                {filteredSessions.length === 0 ? (
                    <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-slate-300 space-y-3">
                        <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
                            <Calendar className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold text-slate-800 text-sm">
                            {sessions.length === 0 ? "No interview sessions created yet" : "No sessions match your filter"}
                        </h3>
                        <p className="text-xs text-slate-400 max-w-sm mx-auto">
                            {sessions.length === 0 
                                ? "Configure your first interview drive to generate candidate booking slots and evaluator links." 
                                : "Try clearing your search query or switching the timeframe filter above."}
                        </p>
                        {sessions.length === 0 && (
                            <Button onClick={() => setShowModal(true)} size="sm" variant="primary" className="text-xs mt-2">
                                <Plus className="w-4 h-4 mr-1.5" /> Create First Session
                            </Button>
                        )}
                    </div>
                ) : (
                    filteredSessions.map(session => {
                        const bookedCount = session.slots.filter(s => s.isBooked).length;
                        const totalCount = session.totalSlots || session.slots.length;
                        const fillPercent = totalCount > 0 ? Math.round((bookedCount / totalCount) * 100) : 0;
                        const candidateBookingUrl = `${window.location.origin}/book-interview/${session.id}`;

                        // Determine category badge styling
                        const categoryColors = {
                            Technical: 'bg-blue-50 text-blue-700 border-blue-200',
                            HR: 'bg-purple-50 text-purple-700 border-purple-200',
                            Coding: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                            'System Design': 'bg-teal-50 text-teal-700 border-teal-200',
                            General: 'bg-slate-100 text-slate-700 border-slate-200'
                        };
                        const categoryPillClass = categoryColors[session.category || 'Technical'] || categoryColors.Technical;

                        return (
                            <div key={session.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all p-5 space-y-4">
                                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                    <div className="space-y-1.5">
                                        <div className="flex items-center flex-wrap gap-2">
                                            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${categoryPillClass}`}>
                                                {session.category || 'Technical'}
                                            </span>
                                            <h3 className="text-base font-bold text-slate-900">
                                                {session.title}
                                            </h3>
                                        </div>

                                        <div className="flex items-center flex-wrap gap-3 text-xs text-slate-500">
                                            <span className="flex items-center gap-1.5 font-medium text-slate-700">
                                                <Calendar className="w-3.5 h-3.5 text-blue-600" /> 
                                                {new Date(session.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                                            </span>
                                            <span className="text-slate-300">•</span>
                                            <span className="flex items-center gap-1.5 font-medium text-slate-700">
                                                <Clock className="w-3.5 h-3.5 text-teal-600" /> 
                                                {session.startTime} - {session.endTime} ({session.slotDuration} min slots)
                                            </span>
                                            <span className="text-slate-300">•</span>
                                            <span className="flex items-center gap-1.5 font-medium text-slate-700">
                                                <Users className="w-3.5 h-3.5 text-purple-600" /> 
                                                {bookedCount} of {totalCount} booked ({fillPercent}%)
                                            </span>
                                        </div>

                                        {session.meetLink && (
                                            <div className="flex items-center gap-2 pt-1 text-[11px]">
                                                <a 
                                                    href={session.meetLink} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer"
                                                    className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 font-medium hover:underline"
                                                >
                                                    <Video className="w-3.5 h-3.5 text-blue-600" />
                                                    <span>Join Room: {session.meetLink.replace(/^https?:\/\//, '').slice(0, 30)}...</span>
                                                    <ExternalLink className="w-3 h-3 ml-0.5" />
                                                </a>
                                            </div>
                                        )}
                                    </div>

                                    {/* Action buttons */}
                                    <div className="flex items-center flex-wrap gap-2">
                                        <button
                                            onClick={() => copyToClipboard(candidateBookingUrl, "Candidate Booking Link")}
                                            className="px-3 py-1.5 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                                            title="Copy public booking link for candidates"
                                        >
                                            {copiedToken === candidateBookingUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <LinkIcon className="w-3.5 h-3.5 text-slate-500" />}
                                            <span>Candidate Link</span>
                                        </button>

                                        <button
                                            onClick={() => setShowHrModal(session.id)}
                                            className="px-3 py-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors border border-blue-200"
                                            title="Assign HR Evaluator Portal Access"
                                        >
                                            <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                                            <span>{session.evaluatorName ? 'Evaluator Access' : 'Assign HR'}</span>
                                        </button>

                                        <Button 
                                            variant="secondary" 
                                            size="sm" 
                                            onClick={() => downloadPDF(session)} 
                                            className="text-xs border-slate-200"
                                        >
                                            <FileDown className="w-3.5 h-3.5 mr-1 text-slate-500" /> PDF Roster
                                        </Button>

                                        <button
                                            onClick={() => setExpandedSessionId(expandedSessionId === session.id ? null : session.id)}
                                            className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1 border transition-colors ${
                                                expandedSessionId === session.id 
                                                    ? 'bg-blue-50 border-blue-200 text-blue-700' 
                                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                            }`}
                                            title="View individual slots"
                                        >
                                            <span>Slots ({totalCount})</span>
                                            {expandedSessionId === session.id ? <ChevronUp className="w-3.5 h-3.5 ml-0.5" /> : <ChevronDown className="w-3.5 h-3.5 ml-0.5" />}
                                        </button>

                                        <button
                                            onClick={() => handleDeleteSession(session.id)}
                                            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                            title="Delete Session"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>

                                {/* Booking Progress Bar */}
                                <div className="space-y-1">
                                    <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                                        <div 
                                            className={`h-full transition-all duration-300 ${
                                                fillPercent >= 100 ? 'bg-emerald-600' :
                                                fillPercent >= 50 ? 'bg-blue-600' :
                                                'bg-amber-500'
                                            }`}
                                            style={{ width: `${Math.min(100, fillPercent)}%` }}
                                        />
                                    </div>
                                </div>

                                {/* Collapsible Detailed Slots Drawer */}
                                {expandedSessionId === session.id && (
                                    <div className="pt-4 border-t border-slate-100 space-y-3.5 animate-in fade-in duration-150">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                            <div className="flex flex-wrap gap-1.5">
                                                {(['All', 'Booked', 'Available', 'Selected', 'Rejected'] as const).map(tab => {
                                                    const count = 
                                                        tab === 'All' ? session.slots.length :
                                                        tab === 'Booked' ? session.slots.filter(s => s.isBooked).length :
                                                        tab === 'Available' ? session.slots.filter(s => !s.isBooked).length :
                                                        session.slots.filter(s => s.bookedBy?.status === tab).length;

                                                    return (
                                                        <button
                                                            key={tab}
                                                            onClick={() => setActiveTab(tab)}
                                                            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                                                                activeTab === tab 
                                                                    ? 'bg-blue-600 text-white shadow-xs' 
                                                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                                            }`}
                                                        >
                                                            <span>{tab}</span>
                                                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                                                activeTab === tab ? 'bg-blue-700 text-white' : 'bg-slate-200 text-slate-700'
                                                            }`}>
                                                                {count}
                                                            </span>
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            {session.slots.filter(s => s.isBooked && s.bookedBy?.status === 'Selected').length > 0 && (
                                                <Button 
                                                    size="sm" 
                                                    variant="secondary" 
                                                    onClick={() => downloadPDF(session, 'Selected')} 
                                                    className="text-xs self-start sm:self-auto text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100"
                                                >
                                                    <FileDown className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Export Selected ({session.slots.filter(s => s.isBooked && s.bookedBy?.status === 'Selected').length})
                                                </Button>
                                            )}
                                        </div>

                                        <div className="overflow-x-auto rounded-xl border border-slate-200">
                                            <table className="w-full text-left text-xs">
                                                <thead className="bg-slate-50 text-[11px] text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-200">
                                                    <tr>
                                                        <th className="px-4 py-3">Slot Window</th>
                                                        <th className="px-4 py-3">Candidate / Booking Details</th>
                                                        <th className="px-4 py-3">Evaluation Status</th>
                                                        <th className="px-4 py-3 text-right">Recruiter Actions</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 bg-white">
                                                    {session.slots
                                                        .filter(s => {
                                                            if (activeTab === 'All') return true;
                                                            if (activeTab === 'Booked') return s.isBooked;
                                                            if (activeTab === 'Available') return !s.isBooked;
                                                            return s.bookedBy?.status === activeTab;
                                                        })
                                                        .map(slot => (
                                                            <tr key={slot.id} className="hover:bg-slate-50/70 transition-colors">
                                                                <td className="px-4 py-3">
                                                                    <span className="font-mono font-semibold text-slate-800 bg-slate-100 px-2 py-1 rounded border border-slate-200 inline-block">
                                                                        {slot.timeLabel}
                                                                    </span>
                                                                </td>
                                                                <td className="px-4 py-3">
                                                                    {slot.isBooked && slot.bookedBy ? (
                                                                        <div>
                                                                            <span className="font-bold text-slate-900 block">{slot.bookedBy.name}</span>
                                                                            <span className="text-[11px] text-slate-500 block">{slot.bookedBy.email}</span>
                                                                            {slot.bookedAt && (
                                                                                <span className="text-[10px] text-slate-400">
                                                                                    Booked: {new Date(slot.bookedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                    ) : (
                                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 border-dashed">
                                                                            Available for booking
                                                                        </span>
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-3">
                                                                    {slot.isBooked && slot.bookedBy ? (
                                                                        slot.bookedBy.status === 'Selected' ? (
                                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Selected (Hired)
                                                                            </span>
                                                                        ) : slot.bookedBy.status === 'Rejected' ? (
                                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
                                                                                <XCircle className="w-3.5 h-3.5 text-red-600" /> Rejected
                                                                            </span>
                                                                        ) : (
                                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                                                                Pending Evaluation
                                                                            </span>
                                                                        )
                                                                    ) : (
                                                                        <span className="text-slate-400 text-xs italic">—</span>
                                                                    )}
                                                                </td>
                                                                <td className="px-4 py-3 text-right">
                                                                    {slot.isBooked && slot.bookedBy ? (
                                                                        <div className="flex items-center justify-end gap-1.5">
                                                                            <button
                                                                                onClick={() => handleStatusUpdate(session, slot.id, 'Selected')}
                                                                                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                                                                                    slot.bookedBy.status === 'Selected'
                                                                                        ? 'bg-emerald-600 text-white'
                                                                                        : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200'
                                                                                }`}
                                                                                title="Mark candidate as Selected (Hired)"
                                                                            >
                                                                                Select
                                                                            </button>
                                                                            <button
                                                                                onClick={() => handleStatusUpdate(session, slot.id, 'Rejected')}
                                                                                className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                                                                                    slot.bookedBy.status === 'Rejected'
                                                                                        ? 'bg-red-600 text-white'
                                                                                        : 'text-red-700 bg-red-50 hover:bg-red-100 border border-red-200'
                                                                                }`}
                                                                                title="Mark candidate as Rejected"
                                                                            >
                                                                                Reject
                                                                            </button>
                                                                            <button
                                                                                onClick={() => handleCancelBooking(session, slot.id)}
                                                                                className="px-2 py-1 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded text-xs"
                                                                                title="Cancel booking and free slot"
                                                                            >
                                                                                Cancel
                                                                            </button>
                                                                        </div>
                                                                    ) : (
                                                                        <button
                                                                            onClick={() => copyToClipboard(candidateBookingUrl, "Session Booking Link")}
                                                                            className="text-blue-600 hover:text-blue-800 text-[11px] font-semibold hover:underline"
                                                                        >
                                                                            Copy Invite Link
                                                                        </button>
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
                        );
                    })
                )}
            </div>

            {/* CREATE INTERVIEW SESSION MODAL */}
            {showModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full border border-slate-200 my-8 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        {/* Modal Header */}
                        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-xs">
                                    <Calendar className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-900 text-base">Create Interview Session</h3>
                                    <p className="text-[11px] text-slate-500">Configure round details, automated time slots, and meeting platform.</p>
                                </div>
                            </div>
                            <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 p-1 rounded-lg">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Modal Form */}
                        <form onSubmit={handleCreateSession} className="p-6 space-y-5 text-xs max-h-[80vh] overflow-y-auto">
                            {/* Session Title */}
                            <div>
                                <label className="block font-semibold text-slate-800 mb-1">Session Title</label>
                                <input
                                    type="text"
                                    value={sessionTitle}
                                    onChange={e => setSessionTitle(e.target.value)}
                                    placeholder="e.g. Senior Frontend Developer - Technical Interview Round"
                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                <span className="text-[11px] text-slate-400 mt-0.5 block">
                                    Leave blank to use default: "{category} Interview Session - {date}"
                                </span>
                            </div>

                            {/* Category Selection */}
                            <div>
                                <label className="block font-semibold text-slate-800 mb-1.5">Interview Category</label>
                                <div className="flex flex-wrap gap-2">
                                    {CATEGORIES.map(cat => (
                                        <button
                                            type="button"
                                            key={cat}
                                            onClick={() => setCategory(cat)}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                                                category === cat
                                                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                            }`}
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Session Date */}
                            <div>
                                <label className="block font-semibold text-slate-800 mb-1">Session Date *</label>
                                <input
                                    required
                                    type="date"
                                    value={date}
                                    onChange={e => setDate(e.target.value)}
                                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                {date && (
                                    <span className="text-[11px] text-blue-600 font-medium mt-1 block">
                                        📅 {new Date(date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
                                    </span>
                                )}
                            </div>

                            {/* Start and End Times */}
                            <div className="grid grid-cols-2 gap-3.5">
                                <div>
                                    <label className="block font-semibold text-slate-800 mb-1">Start Time *</label>
                                    <input
                                        required
                                        type="time"
                                        value={startTime}
                                        onChange={e => setStartTime(e.target.value)}
                                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-800 mb-1">End Time *</label>
                                    <input
                                        required
                                        type="time"
                                        value={endTime}
                                        onChange={e => setEndTime(e.target.value)}
                                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                            </div>

                            {/* Duration & Buffer Selection */}
                            <div className="grid grid-cols-2 gap-3.5">
                                <div>
                                    <label className="block font-semibold text-slate-800 mb-1">Duration per Slot (mins) *</label>
                                    <div className="flex gap-1.5 mb-1.5">
                                        {SLOT_DURATION_PRESETS.map(preset => (
                                            <button
                                                type="button"
                                                key={preset}
                                                onClick={() => setSlotDuration(preset)}
                                                className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                                                    slotDuration === preset 
                                                        ? 'bg-blue-50 text-blue-700 border-blue-500' 
                                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                                }`}
                                            >
                                                {preset}m
                                            </button>
                                        ))}
                                    </div>
                                    <input
                                        required
                                        type="number"
                                        min={5}
                                        max={180}
                                        value={slotDuration}
                                        onChange={e => setSlotDuration(Number(e.target.value))}
                                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-800 mb-1">Break Between Slots (mins)</label>
                                    <div className="flex gap-1.5 mb-1.5">
                                        {BUFFER_PRESETS.map(preset => (
                                            <button
                                                type="button"
                                                key={preset}
                                                onClick={() => setBufferMinutes(preset)}
                                                className={`px-2 py-1 rounded text-[11px] font-semibold border ${
                                                    bufferMinutes === preset 
                                                        ? 'bg-teal-50 text-teal-700 border-teal-500' 
                                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                                }`}
                                            >
                                                {preset === 0 ? 'None' : `${preset}m`}
                                            </button>
                                        ))}
                                    </div>
                                    <input
                                        required
                                        type="number"
                                        min={0}
                                        max={60}
                                        value={bufferMinutes}
                                        onChange={e => setBufferMinutes(Number(e.target.value))}
                                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                            </div>

                            {/* Live Slot Calculation Card & Preview */}
                            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="font-bold text-blue-900 flex items-center gap-1.5 text-xs">
                                        <Sparkles className="w-4 h-4 text-blue-600" />
                                        <span>Automated Slot Capacity</span>
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-600 text-white">
                                        {computedPreviewSlots.length} Candidate Slots
                                    </span>
                                </div>
                                <p className="text-[11px] text-blue-800 leading-relaxed">
                                    Fitting <strong>{slotDuration} min</strong> interviews with <strong>{bufferMinutes} min</strong> breaks between <strong>{startTime}</strong> and <strong>{endTime}</strong>.
                                </p>

                                {computedPreviewSlots.length > 0 && (
                                    <div className="max-h-24 overflow-y-auto bg-white/80 rounded-lg p-2 border border-blue-100 divide-y divide-slate-100 text-[11px]">
                                        {computedPreviewSlots.map((s, idx) => (
                                            <div key={idx} className="py-1 flex items-center justify-between text-slate-700">
                                                <span className="font-semibold text-slate-900">Slot {idx + 1}</span>
                                                <span className="font-mono text-blue-700">{s.timeLabel}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Meeting / Video Link */}
                            <div>
                                <label className="block font-semibold text-slate-800 mb-1">Meeting / Video Conference Link *</label>
                                <div className="relative">
                                    <Video className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        required
                                        type="url"
                                        value={meetLink}
                                        onChange={e => setMeetLink(e.target.value)}
                                        placeholder="https://meet.google.com/abc-defg-hij or Zoom link"
                                        className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                                <span className="text-[11px] text-slate-400 mt-0.5 block">
                                    Supported: Google Meet, Zoom, MS Teams, or custom URL.
                                </span>
                            </div>

                            {/* Optional Evaluator Assignment */}
                            <div className="border-t border-slate-200 pt-4 space-y-3">
                                <div>
                                    <span className="font-bold text-slate-800 block text-xs">HR / Technical Evaluator Access (Optional)</span>
                                    <span className="text-[11px] text-slate-500">Assign an interviewer now to auto-generate their evaluation portal link and PIN.</span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1 text-[11px]">Evaluator Name</label>
                                        <input
                                            type="text"
                                            value={evaluatorName}
                                            onChange={e => setEvaluatorName(e.target.value)}
                                            placeholder="e.g. Rahul Verma"
                                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                                        />
                                    </div>
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1 text-[11px]">Evaluator Email</label>
                                        <input
                                            type="email"
                                            value={evaluatorEmail}
                                            onChange={e => setEvaluatorEmail(e.target.value)}
                                            placeholder="rahul@company.com"
                                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                                        />
                                    </div>
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="font-semibold text-slate-700 text-[11px]">4-Digit PIN</label>
                                            <button
                                                type="button"
                                                onClick={() => setEvaluatorPin(String(Math.floor(1000 + Math.random() * 9000)))}
                                                className="text-[10px] text-blue-600 hover:underline"
                                            >
                                                Generate
                                            </button>
                                        </div>
                                        <input
                                            type="text"
                                            maxLength={6}
                                            value={evaluatorPin}
                                            onChange={e => setEvaluatorPin(e.target.value)}
                                            placeholder="e.g. 4821"
                                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Modal Actions */}
                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs font-semibold"
                                >
                                    Cancel
                                </button>
                                <Button 
                                    type="submit" 
                                    variant="primary" 
                                    size="sm" 
                                    disabled={isSaving || computedPreviewSlots.length === 0} 
                                    className="text-xs bg-blue-600 hover:bg-blue-700 font-semibold"
                                >
                                    {isSaving ? 'Creating Session...' : `Create Session (${computedPreviewSlots.length} Slots)`}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ASSIGN HR EVALUATOR MODAL */}
            {showHrModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                <KeyRound className="w-5 h-5 text-blue-600" />
                                <h3 className="font-bold text-slate-900 text-base">Assign HR Evaluator</h3>
                            </div>
                            <button onClick={() => setShowHrModal(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleAssignHr} className="space-y-3.5 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Evaluator Full Name *</label>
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
                                <label className="block font-semibold text-slate-700 mb-1">Evaluator Official Email *</label>
                                <input
                                    required
                                    type="email"
                                    value={hrEmail}
                                    onChange={e => setHrEmail(e.target.value)}
                                    placeholder="ramesh@company.com"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
                                />
                            </div>
                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="font-semibold text-slate-700">Access PIN (Numeric) *</label>
                                    <button
                                        type="button"
                                        onClick={() => setHrPin(String(Math.floor(1000 + Math.random() * 9000)))}
                                        className="text-[11px] text-blue-600 hover:underline font-semibold"
                                    >
                                        Auto-Generate PIN
                                    </button>
                                </div>
                                <input
                                    required
                                    type="text"
                                    maxLength={6}
                                    value={hrPin}
                                    onChange={e => setHrPin(e.target.value)}
                                    placeholder="e.g. 1234"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-sm"
                                />
                            </div>

                            <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                                Generating this access link will copy the portal URL to your clipboard. The evaluator can sign in using their PIN without creating a Sentinel AI account.
                            </p>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setShowHrModal(null)}
                                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs"
                                >
                                    Cancel
                                </button>
                                <Button type="submit" variant="primary" size="sm" className="text-xs bg-blue-600 hover:bg-blue-700 font-semibold">
                                    Generate Evaluator Portal Link
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
