import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { db } from '../services/db';
import { getAssessments } from '../services/assessmentService';
import { 
    CandidateProfile, 
    CandidateResult, 
    Invitation, 
    Exam, 
    UserRole, 
    AutoScreenConfig, 
    AutoScreenResult 
} from '../types';
import { 
    addCandidate, 
    createInvitation, 
    resendCandidateInvitation, 
    revokeCandidateInvitation, 
    parseCsvFile, 
    bulkImportCandidates, 
    CsvParsedRow 
} from '../services/candidateService';
import { 
    runAutoScreenPipeline, 
    recordScreeningDecision 
} from '../services/hiringService';
import { Button } from '../components/ui/Button';
import { 
    UserPlus, 
    Mail, 
    Upload, 
    Search, 
    CheckCircle2, 
    Zap, 
    Link as LinkIcon, 
    Trash2, 
    X, 
    Filter, 
    Users, 
    Download, 
    RefreshCw, 
    Eye, 
    Clock, 
    AlertTriangle, 
    Check, 
    ChevronDown, 
    ChevronUp, 
    FileText, 
    Sparkles, 
    Shield, 
    XCircle, 
    ArrowUpDown, 
    Send, 
    AlertCircle, 
    Loader2 
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { HEAL_BHARAT_ORG_ID } from '../services/migrationService';
import { companyCandidateIntegrationService } from '../services/companyCandidateIntegrationService';

export const CandidatesPage: React.FC = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const tenantOrgId = user?.organizationId || HEAL_BHARAT_ORG_ID;
    const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;

    // Real-Time Data States
    const [candidates, setCandidates] = useState<CandidateProfile[]>([]);
    const [invitations, setInvitations] = useState<Invitation[]>([]);
    const [results, setResults] = useState<CandidateResult[]>([]);
    const [exams, setExams] = useState<Exam[]>([]);
    const [loading, setLoading] = useState(true);

    // Filter, Search & Sorting States
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [examFilter, setExamFilter] = useState('all');
    const [screeningFilter, setScreeningFilter] = useState('all');
    const [sortBy, setSortBy] = useState<'latest_invited' | 'oldest_invited' | 'name' | 'score' | 'activity'>('latest_invited');

    // UI Feedback & Processing
    const [isProcessing, setIsProcessing] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    // Modal States
    const [showInviteModal, setShowInviteModal] = useState(false);
    const [showCsvModal, setShowCsvModal] = useState(false);
    const [showAutoScreenModal, setShowAutoScreenModal] = useState(false);
    const [deleteConfirmCand, setDeleteConfirmCand] = useState<CandidateProfile | null>(null);

    // Invite Modal Form
    const [inviteName, setInviteName] = useState('');
    const [inviteEmail, setInviteEmail] = useState('');
    const [invitePhone, setInvitePhone] = useState('');
    const [inviteExamId, setInviteExamId] = useState('');
    const [inviteExpiryDays, setInviteExpiryDays] = useState(7);
    const [inviteAttemptLimit, setInviteAttemptLimit] = useState(1);
    const [inviteInstructions, setInviteInstructions] = useState('');
    const [inviteSendEmail, setInviteSendEmail] = useState(true);

    // CSV Modal Form
    const [csvFile, setCsvFile] = useState<File | null>(null);
    const [csvParsedRows, setCsvParsedRows] = useState<CsvParsedRow[]>([]);
    const [csvDefaultExamId, setCsvDefaultExamId] = useState('');
    const [csvSendInvites, setCsvSendInvites] = useState(true);
    const [csvImportProgress, setCsvImportProgress] = useState<string | null>(null);
    const [csvErrorReport, setCsvErrorReport] = useState<string | null>(null);
    const csvFileInputRef = useRef<HTMLInputElement>(null);

    // Auto-Screen Modal State
    const [screenExamId, setScreenExamId] = useState('all');
    const [screenMinTech, setScreenMinTech] = useState(65);
    const [screenMinAptitude, setScreenMinAptitude] = useState(55);
    const [screenMaxProctor, setScreenMaxProctor] = useState(25);
    const [screenIncludeProctor, setScreenIncludeProctor] = useState(true);
    const [isScreeningRunning, setIsScreeningRunning] = useState(false);
    const [screeningResults, setScreeningResults] = useState<AutoScreenResult[]>([]);
    const [screeningSummary, setScreeningSummary] = useState<{ total: number; recommended: number; review: number; below: number } | null>(null);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 4000);
    };

    // Subscriptions: Realtime Listeners for Candidates, Invitations, Results & Exams
    useEffect(() => {
        setLoading(true);

        // Load published assessments
        getAssessments(tenantOrgId, isSuperAdmin).then(loadedExams => {
            const published = loadedExams.filter(e => e.status === 'PUBLISHED' || e.status === 'active');
            setExams(published);
            if (published.length > 0) {
                setInviteExamId(published[0].id);
                setCsvDefaultExamId(published[0].id);
            }
        });

        // Realtime Candidates Listener
        const unsubCandidates = db.subscribeToCandidates((data) => {
            setCandidates(data);
            setLoading(false);
        }, tenantOrgId, isSuperAdmin);

        // Realtime Invitations Listener
        const unsubInvitations = db.subscribeToInvitations((data) => {
            setInvitations(data);
        }, tenantOrgId, isSuperAdmin);

        // Realtime Results Listener
        const unsubResults = db.subscribeToResults((data) => {
            setResults(data);
        }, tenantOrgId, isSuperAdmin);

        return () => {
            unsubCandidates();
            unsubInvitations();
            unsubResults();
        };
    }, [tenantOrgId, isSuperAdmin]);

    // Top Dashboard Analytics (Real-Time Aggregates)
    const analytics = useMemo(() => {
        const total = candidates.length;
        const invited = candidates.filter(c => c.status === 'INVITED' || c.status === 'Invited' || c.invitationStatus === 'SENT' || c.invitationStatus === 'DELIVERED').length;
        const delivered = candidates.filter(c => c.invitationStatus === 'DELIVERED').length;
        const notStarted = candidates.filter(c => !c.assessmentStatus || c.assessmentStatus === 'NOT_STARTED').length;
        const inProgress = candidates.filter(c => c.status === 'IN_PROGRESS' || c.status === 'In Progress' || c.assessmentStatus === 'IN_PROGRESS' || c.assessmentStatus === 'SYSTEM_CHECK').length;
        const completed = candidates.filter(c => c.status === 'COMPLETED' || c.status === 'Completed' || c.assessmentStatus === 'COMPLETED').length;
        const pendingReview = candidates.filter(c => c.screeningStatus === 'NEEDS_HUMAN_REVIEW').length;
        const shortlisted = candidates.filter(c => c.screeningStatus === 'SHORTLISTED' || c.status === 'SHORTLISTED').length;

        return { total, invited, delivered, notStarted, inProgress, completed, pendingReview, shortlisted };
    }, [candidates]);

    // Search, Filter and Sort
    const filteredCandidates = useMemo(() => {
        return candidates.filter(c => {
            // Search Query
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const matchesName = (c.name || '').toLowerCase().includes(q);
                const matchesEmail = (c.email || '').toLowerCase().includes(q);
                const matchesId = (c.id || '').toLowerCase().includes(q);
                const matchesExam = (c.assignedExamTitle || '').toLowerCase().includes(q);
                if (!matchesName && !matchesEmail && !matchesId && !matchesExam) return false;
            }

            // Status Filter
            if (statusFilter !== 'all') {
                if (statusFilter === 'INVITED' && (c.status !== 'INVITED' && c.status !== 'Invited')) return false;
                if (statusFilter === 'IN_PROGRESS' && (c.status !== 'IN_PROGRESS' && c.status !== 'In Progress')) return false;
                if (statusFilter === 'COMPLETED' && (c.status !== 'COMPLETED' && c.status !== 'Completed')) return false;
                if (statusFilter === 'NOT_INVITED' && c.status !== 'NOT_INVITED') return false;
            }

            // Exam Filter
            if (examFilter !== 'all' && c.assignedExamId !== examFilter) {
                return false;
            }

            // Screening Filter
            if (screeningFilter !== 'all' && c.screeningStatus !== screeningFilter) {
                return false;
            }

            return true;
        }).sort((a, b) => {
            if (sortBy === 'latest_invited') {
                return new Date(b.invitedAt || b.lastActivityAt || 0).getTime() - new Date(a.invitedAt || a.lastActivityAt || 0).getTime();
            }
            if (sortBy === 'oldest_invited') {
                return new Date(a.invitedAt || a.lastActivityAt || 0).getTime() - new Date(b.invitedAt || b.lastActivityAt || 0).getTime();
            }
            if (sortBy === 'name') {
                return (a.name || '').localeCompare(b.name || '');
            }
            if (sortBy === 'score') {
                return (b.score || 0) - (a.score || 0);
            }
            if (sortBy === 'activity') {
                return new Date(b.lastActivityAt || 0).getTime() - new Date(a.lastActivityAt || 0).getTime();
            }
            return 0;
        });
    }, [candidates, searchQuery, statusFilter, examFilter, screeningFilter, sortBy]);

    const handleResetFilters = () => {
        setSearchQuery('');
        setStatusFilter('all');
        setExamFilter('all');
        setScreeningFilter('all');
        setSortBy('latest_invited');
    };

    // Copy assessment link
    const handleCopyLink = (candidate: CandidateProfile) => {
        if (!candidate.activeInvitationToken) {
            alert("No active invitation link exists for this candidate. Send an invitation first.");
            return;
        }
        const link = `${window.location.origin}/start/${candidate.activeInvitationToken}`;
        navigator.clipboard.writeText(link);
        showToast("Assessment link copied to clipboard!");
    };

    // Resend Invitation
    const handleResend = async (candidate: CandidateProfile) => {
        setIsProcessing(true);
        try {
            const res = await resendCandidateInvitation(candidate.id, tenantOrgId, user?.name);
            if (res.success) {
                showToast(res.message);
            } else {
                alert(res.message);
            }
        } finally {
            setIsProcessing(false);
        }
    };

    // Revoke Invitation
    const handleRevoke = async (candidate: CandidateProfile) => {
        if (!candidate.activeInvitationToken) return;
        if (!confirm(`Revoke active invitation for ${candidate.name}? They will no longer be able to access the exam.`)) return;

        setIsProcessing(true);
        try {
            await revokeCandidateInvitation(candidate.id, candidate.activeInvitationToken, user?.name);
            showToast(`Invitation for ${candidate.name} has been revoked.`);
        } finally {
            setIsProcessing(false);
        }
    };

    // Delete Candidate
    const handleDeleteCandidate = async () => {
        if (!deleteConfirmCand) return;
        setIsProcessing(true);
        try {
            await db.deleteCandidate(deleteConfirmCand.id);
            showToast(`Candidate ${deleteConfirmCand.name} deleted.`);
            setDeleteConfirmCand(null);
        } finally {
            setIsProcessing(false);
        }
    };

    // Invite Modal Submit
    const handleInviteSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inviteEmail.trim() || !inviteName.trim() || !inviteExamId) {
            alert("Please complete required fields (Name, Email, Assessment).");
            return;
        }

        setIsProcessing(true);
        try {
            const examObj = exams.find(e => e.id === inviteExamId);

            // 1. Create or reuse candidate
            const cand = await addCandidate({
                name: inviteName.trim(),
                email: inviteEmail.trim(),
                phone: invitePhone.trim(),
                assignedExamId: inviteExamId,
                assignedExamTitle: examObj?.title,
                organizationId: tenantOrgId
            }, user?.name);

            // 2. Generate secure invitation and dispatch email
            const { invitation, emailResult } = await createInvitation({
                candidateId: cand.id,
                candidateEmail: cand.email,
                candidateName: cand.name,
                examId: inviteExamId,
                examTitle: examObj?.title,
                organizationId: tenantOrgId,
                expiryDays: inviteExpiryDays,
                attemptLimit: inviteAttemptLimit,
                instructions: inviteInstructions,
                sendEmailNow: inviteSendEmail
            }, user?.name);

            // 3. Authoritative Real-Time Data Integration: Link candidate portal assignment & tenant email
            await companyCandidateIntegrationService.onAssessmentAssigned({
                organizationId: tenantOrgId,
                candidateId: cand.id,
                candidateUid: cand.candidateUid,
                candidateEmail: cand.email,
                candidateName: cand.name,
                candidatePhone: cand.phone,
                examId: inviteExamId,
                examTitle: examObj?.title || 'Proctored Assessment',
                durationMinutes: examObj?.durationMinutes || 60,
                token: invitation.token,
                expiresAt: invitation.expiresAt,
                attemptLimit: inviteAttemptLimit,
                instructions: inviteInstructions,
                actor: user?.name
            }).catch(e => console.warn("Real-time assignment dispatch notice:", e));

            showToast(`Candidate added! ${emailResult.message}`);
            setShowInviteModal(false);
            setInviteName('');
            setInviteEmail('');
            setInvitePhone('');
            setInviteInstructions('');
        } catch (err: any) {
            alert(`Invitation failed: ${err.message || 'Database error'}`);
        } finally {
            setIsProcessing(false);
        }
    };

    // CSV File Select & Parse
    const handleCsvSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setCsvFile(file);
        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            const parsed = parseCsvFile(text);
            setCsvParsedRows(parsed);
        };
        reader.readAsText(file);
    };

    // CSV Bulk Import Submit
    const handleCsvImportSubmit = async () => {
        if (csvParsedRows.length === 0) return;

        setIsProcessing(true);
        setCsvImportProgress("Parsing & validating candidate batch...");
        try {
            const examObj = exams.find(e => e.id === csvDefaultExamId);
            const res = await bulkImportCandidates(
                csvParsedRows,
                tenantOrgId,
                csvSendInvites,
                examObj,
                user?.name
            );

            showToast(`Imported ${res.importedCount} of ${res.total} candidates. ${res.invitedCount} invitations generated.`);
            if (res.failedCount > 0) {
                setCsvErrorReport(res.errorReport);
            } else {
                setShowCsvModal(false);
                setCsvFile(null);
                setCsvParsedRows([]);
            }
        } catch (e: any) {
            alert(`Bulk import failed: ${e.message}`);
        } finally {
            setIsProcessing(false);
            setCsvImportProgress(null);
        }
    };

    // Download CSV Template
    const handleDownloadTemplate = () => {
        const headers = 'name,email,phone,assessmentId\n';
        const sample1 = 'Jane Doe,jane.doe@example.com,+919876543210,EXAM-001\n';
        const sample2 = 'John Smith,john.smith@example.com,+919876543211,\n';
        const blob = new Blob([headers + sample1 + sample2], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'sentinel_candidates_template.csv';
        a.click();
        URL.revokeObjectURL(url);
    };

    // Export Current Candidate List to CSV
    const handleExportCandidates = () => {
        if (filteredCandidates.length === 0) {
            alert("No candidate records to export.");
            return;
        }

        let csv = 'Candidate ID,Name,Email,Phone,Assigned Assessment,Status,Screening Status,Score,Invited Date,Last Activity\n';
        filteredCandidates.forEach(c => {
            const scoreStr = c.score !== undefined ? `${c.score}%` : 'N/A';
            csv += `"${c.id}","${c.name || ''}","${c.email || ''}","${c.phone || ''}","${c.assignedExamTitle || c.assignedExamId || ''}","${c.status}","${c.screeningStatus || 'PENDING'}","${scoreStr}","${c.invitedAt || ''}","${c.lastActivityAt || ''}"\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sentinel_candidates_export_${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    // Run AI Auto-Screen
    const handleRunAutoScreen = async () => {
        setIsScreeningRunning(true);
        try {
            const res = await runAutoScreenPipeline({
                assessmentId: screenExamId,
                minTechnicalScore: screenMinTech,
                minAptitudeScore: screenMinAptitude,
                maxProctoringRisk: screenMaxProctor,
                includeProctoringIncidents: screenIncludeProctor
            }, tenantOrgId, user?.name);

            setScreeningResults(res.all);
            setScreeningSummary({
                total: res.total,
                recommended: res.recommended.length,
                review: res.needsReview.length,
                below: res.belowThreshold.length
            });
            showToast(`Auto-Screen complete. Evaluated ${res.total} candidates.`);
        } catch (e: any) {
            alert(`Auto-Screen encountered error: ${e.message}`);
        } finally {
            setIsScreeningRunning(false);
        }
    };

    // Screening Human Decision
    const handleScreeningDecision = async (candidateId: string, decision: 'SHORTLIST' | 'REJECT' | 'RETEST') => {
        setIsProcessing(true);
        try {
            await recordScreeningDecision(candidateId, decision, 'Decided via Auto-Screen Review Panel', user?.name, tenantOrgId);
            showToast(`Candidate marked as ${decision === 'SHORTLIST' ? 'Shortlisted' : decision === 'REJECT' ? 'Rejected' : 'Retest Requested'}.`);
            setScreeningResults(prev => prev.map(r => r.candidateId === candidateId ? { ...r, reviewed: true, decision } : r));
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-16">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-6 sm:px-8 py-5 sticky top-0 z-20 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-7xl mx-auto w-full">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <Users className="w-5 h-5 text-blue-600" /> Candidate Directory & Invites
                            </h1>
                            <span className="text-[11px] font-bold bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full border border-blue-200">
                                Real-Time Synchronized
                            </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Real-time candidate tracking, assessment invitations, bulk imports, and AI screening
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                        {toastMessage && (
                            <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1 mr-2">
                                <Check className="w-4 h-4" /> {toastMessage}
                            </span>
                        )}

                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setShowAutoScreenModal(true)}
                            className="text-xs text-teal-700 border-teal-200 hover:bg-teal-50"
                        >
                            <Zap className="w-3.5 h-3.5 mr-1 text-teal-600" /> AI Auto-Screen
                        </Button>

                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setShowCsvModal(true)}
                            className="text-xs"
                        >
                            <Upload className="w-3.5 h-3.5 mr-1 text-slate-500" /> Upload CSV
                        </Button>

                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={handleExportCandidates}
                            className="text-xs"
                        >
                            <Download className="w-3.5 h-3.5 mr-1 text-slate-500" /> Export CSV
                        </Button>

                        <Button
                            variant="primary"
                            size="sm"
                            onClick={() => setShowInviteModal(true)}
                            className="text-xs shadow-xs"
                        >
                            <UserPlus className="w-3.5 h-3.5 mr-1" /> Invite Candidate
                        </Button>
                    </div>
                </div>

                {/* Real-time Analytics Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5 max-w-7xl mx-auto w-full mt-4 text-xs">
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Total</span>
                        <p className="text-sm font-bold text-slate-900 mt-0.5">{analytics.total}</p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Invited</span>
                        <p className="text-sm font-bold text-blue-600 mt-0.5">{analytics.invited}</p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Delivered</span>
                        <p className="text-sm font-bold text-emerald-600 mt-0.5">{analytics.delivered}</p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Not Started</span>
                        <p className="text-sm font-bold text-slate-700 mt-0.5">{analytics.notStarted}</p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">In Progress</span>
                        <p className="text-sm font-bold text-indigo-600 mt-0.5">{analytics.inProgress}</p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Completed</span>
                        <p className="text-sm font-bold text-emerald-700 mt-0.5">{analytics.completed}</p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Pending Review</span>
                        <p className="text-sm font-bold text-amber-600 mt-0.5">{analytics.pendingReview}</p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Shortlisted</span>
                        <p className="text-sm font-bold text-purple-600 mt-0.5">{analytics.shortlisted}</p>
                    </div>
                </div>

                {/* Filters & Search Toolbar */}
                <div className="flex flex-col sm:flex-row gap-2.5 max-w-7xl mx-auto w-full mt-4 text-xs">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                        <input
                            type="text"
                            placeholder="Search by candidate name, email, candidate ID, or assessment..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="all">All Statuses</option>
                        <option value="INVITED">Invited</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="NOT_INVITED">Not Invited</option>
                    </select>

                    <select
                        value={examFilter}
                        onChange={(e) => setExamFilter(e.target.value)}
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[180px]"
                    >
                        <option value="all">All Assessments</option>
                        {exams.map(e => (
                            <option key={e.id} value={e.id}>{e.title}</option>
                        ))}
                    </select>

                    <select
                        value={screeningFilter}
                        onChange={(e) => setScreeningFilter(e.target.value)}
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="all">All Screening</option>
                        <option value="RECOMMENDED_FOR_REVIEW">Recommended</option>
                        <option value="NEEDS_HUMAN_REVIEW">Needs Review</option>
                        <option value="BELOW_DEFINED_SCORE_THRESHOLD">Below Cutoff</option>
                        <option value="SHORTLISTED">Shortlisted</option>
                        <option value="REJECTED">Rejected</option>
                    </select>

                    <select
                        value={sortBy}
                        onChange={(e: any) => setSortBy(e.target.value)}
                        className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="latest_invited">Sort: Latest Invited</option>
                        <option value="oldest_invited">Sort: Oldest Invited</option>
                        <option value="name">Sort: Name (A-Z)</option>
                        <option value="score">Sort: Highest Score</option>
                        <option value="activity">Sort: Recent Activity</option>
                    </select>

                    {(searchQuery || statusFilter !== 'all' || examFilter !== 'all' || screeningFilter !== 'all') && (
                        <button
                            onClick={handleResetFilters}
                            className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1"
                        >
                            <X className="w-3.5 h-3.5" /> Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Candidates Table */}
            <main className="max-w-7xl mx-auto px-6 sm:px-8 pt-8">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs whitespace-nowrap">
                            <thead className="bg-slate-50/80 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                                <tr>
                                    <th className="px-5 py-3.5">Candidate Name</th>
                                    <th className="px-5 py-3.5">Email & Phone</th>
                                    <th className="px-5 py-3.5">Assigned Assessment</th>
                                    <th className="px-4 py-3.5 text-center">Invite Status</th>
                                    <th className="px-4 py-3.5 text-center">Exam Status</th>
                                    <th className="px-4 py-3.5 text-center">Score</th>
                                    <th className="px-4 py-3.5 text-center">Screening</th>
                                    <th className="px-5 py-3.5">Last Activity</th>
                                    <th className="px-5 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan={9} className="py-16 text-center text-slate-400">
                                            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                                            <span>Loading real-time candidate directory...</span>
                                        </td>
                                    </tr>
                                ) : filteredCandidates.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="py-16 text-center text-slate-400">
                                            <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                                            <p className="font-semibold text-slate-800 text-sm">No candidate records found</p>
                                            <p className="text-xs text-slate-400 mt-0.5">
                                                Click "Invite Candidate" or "Upload CSV" to begin sending assessments.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredCandidates.map(c => {
                                        const candidateResult = results.find(r => r.candidateId === c.id || (r as any).candidateEmail === c.email);
                                        const displayScore = candidateResult?.score ?? c.score;

                                        return (
                                            <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                                                {/* Candidate Name */}
                                                <td className="px-5 py-3.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
                                                            {String(c?.name || c?.email || 'C').charAt(0).toUpperCase()}
                                                        </div>
                                                        <div>
                                                            <Link 
                                                                to={`/candidates/${c.id}`} 
                                                                className="font-bold text-slate-900 hover:text-blue-600 hover:underline block"
                                                            >
                                                                {c.name || c.email || 'Candidate'}
                                                            </Link>
                                                            <span className="font-mono text-[10px] text-slate-400">
                                                                {c.id}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Email & Phone */}
                                                <td className="px-5 py-3.5 text-slate-600">
                                                    <div>{c.email}</div>
                                                    {c.phone && <div className="text-[11px] text-slate-400 mt-0.5">{c.phone}</div>}
                                                </td>

                                                {/* Assigned Assessment */}
                                                <td className="px-5 py-3.5 text-slate-700">
                                                    <p className="font-medium truncate max-w-[200px]">
                                                        {c.assignedExamTitle || exams.find(e => e.id === c.assignedExamId)?.title || <span className="text-slate-400 italic">None assigned</span>}
                                                    </p>
                                                </td>

                                                {/* Invite Status */}
                                                <td className="px-4 py-3.5 text-center">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        c.invitationStatus === 'DELIVERED' 
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : c.invitationStatus === 'SENT' || c.invitationStatus === 'QUEUED'
                                                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                                : c.invitationStatus === 'FAILED'
                                                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                                                    : 'bg-slate-100 text-slate-600'
                                                    }`}>
                                                        {c.invitationStatus || 'NOT_SENT'}
                                                    </span>
                                                </td>

                                                {/* Assessment Status */}
                                                <td className="px-4 py-3.5 text-center">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        c.status === 'COMPLETED' || c.status === 'Completed'
                                                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                            : c.status === 'IN_PROGRESS' || c.status === 'In Progress'
                                                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                                : c.status === 'INVITED' || c.status === 'Invited'
                                                                    ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                                                    : 'bg-slate-100 text-slate-600'
                                                    }`}>
                                                        {c.assessmentStatus || c.status || 'NOT_STARTED'}
                                                    </span>
                                                </td>

                                                {/* Score */}
                                                <td className="px-4 py-3.5 text-center font-bold">
                                                    {displayScore !== undefined ? (
                                                        <span className={displayScore >= 60 ? 'text-emerald-600' : 'text-red-600'}>
                                                            {displayScore}%
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-300 font-normal">—</span>
                                                    )}
                                                </td>

                                                {/* Screening Status */}
                                                <td className="px-4 py-3.5 text-center">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        c.screeningStatus === 'RECOMMENDED_FOR_REVIEW'
                                                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                                            : c.screeningStatus === 'SHORTLISTED'
                                                                ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                                                : c.screeningStatus === 'NEEDS_HUMAN_REVIEW'
                                                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                                                    : c.screeningStatus === 'BELOW_DEFINED_SCORE_THRESHOLD' || c.screeningStatus === 'REJECTED'
                                                                        ? 'bg-red-50 text-red-700 border border-red-200'
                                                                        : 'bg-slate-100 text-slate-500'
                                                    }`}>
                                                        {c.screeningStatus || 'PENDING'}
                                                    </span>
                                                </td>

                                                {/* Last Activity */}
                                                <td className="px-5 py-3.5 text-slate-500 text-[11px]">
                                                    {c.lastActivityAt ? new Date(c.lastActivityAt).toLocaleDateString() : '—'}
                                                </td>

                                                {/* Actions */}
                                                <td className="px-5 py-3.5 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <Link
                                                            to={`/candidates/${c.id}`}
                                                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors"
                                                            title="View Profile & Results"
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                        </Link>

                                                        {c.activeInvitationToken && (
                                                            <button
                                                                onClick={() => handleCopyLink(c)}
                                                                className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                                                                title="Copy Assessment Link"
                                                            >
                                                                <LinkIcon className="w-4 h-4" />
                                                            </button>
                                                        )}

                                                        <button
                                                            onClick={() => handleResend(c)}
                                                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg transition-colors"
                                                            title="Resend Invitation Email"
                                                        >
                                                            <Send className="w-4 h-4" />
                                                        </button>

                                                        <button
                                                            onClick={() => setDeleteConfirmCand(c)}
                                                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                            title="Delete Candidate"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>

            {/* MODAL 1: INVITE CANDIDATE */}
            {showInviteModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full border border-slate-200 overflow-hidden">
                        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
                            <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                                <UserPlus className="w-5 h-5 text-blue-600" /> Invite Candidate
                            </h3>
                            <button onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleInviteSubmit} className="p-6 space-y-4 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">
                                    Candidate Full Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    required
                                    type="text"
                                    value={inviteName}
                                    onChange={e => setInviteName(e.target.value)}
                                    placeholder="e.g. Rahul Sharma"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">
                                        Email Address <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        required
                                        type="email"
                                        value={inviteEmail}
                                        onChange={e => setInviteEmail(e.target.value)}
                                        placeholder="rahul@example.com"
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Contact Phone (Optional)</label>
                                    <input
                                        type="text"
                                        value={invitePhone}
                                        onChange={e => setInvitePhone(e.target.value)}
                                        placeholder="+91 98765 43210"
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">
                                    Assign Assessment <span className="text-red-500">*</span>
                                </label>
                                <select
                                    required
                                    value={inviteExamId}
                                    onChange={e => setInviteExamId(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="">Choose a published assessment...</option>
                                    {exams.map(e => (
                                        <option key={e.id} value={e.id}>{e.title} ({e.durationMinutes}m)</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Link Expiry (Days)</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={30}
                                        value={inviteExpiryDays}
                                        onChange={e => setInviteExpiryDays(Number(e.target.value))}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Attempt Limit</label>
                                    <input
                                        type="number"
                                        min={1}
                                        max={3}
                                        value={inviteAttemptLimit}
                                        onChange={e => setInviteAttemptLimit(Number(e.target.value))}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Candidate Instructions</label>
                                <textarea
                                    rows={2}
                                    value={inviteInstructions}
                                    onChange={e => setInviteInstructions(e.target.value)}
                                    placeholder="e.g. Please take this assessment in a quiet room with functioning webcam."
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs"
                                />
                            </div>

                            <label className="flex items-center gap-2 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={inviteSendEmail}
                                    onChange={e => setInviteSendEmail(e.target.checked)}
                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                <span className="text-slate-700">Dispatch invitation email immediately</span>
                            </label>

                            <div className="p-4 border-t border-slate-100 flex items-center justify-end gap-2 -mx-6 -mb-6 bg-slate-50 mt-4">
                                <Button type="button" variant="secondary" size="sm" onClick={() => setShowInviteModal(false)}>
                                    Cancel
                                </Button>
                                <Button type="submit" variant="primary" size="sm" disabled={isProcessing}>
                                    {isProcessing ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
                                    Send Invitation
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL 2: CSV BULK IMPORT */}
            {showCsvModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
                            <div>
                                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                                    <Upload className="w-5 h-5 text-blue-600" /> Bulk Candidate Import
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">Upload CSV file to import 10–500 candidates simultaneously</p>
                            </div>
                            <button onClick={() => setShowCsvModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
                            {/* Template Download Banner */}
                            <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between">
                                <div>
                                    <h4 className="font-bold text-blue-900">Need a sample format?</h4>
                                    <p className="text-blue-700 text-[11px] mt-0.5">Columns: <code>name,email,phone,assessmentId</code></p>
                                </div>
                                <Button variant="secondary" size="sm" onClick={handleDownloadTemplate} className="text-xs bg-white">
                                    <Download className="w-3.5 h-3.5 mr-1" /> Download Template
                                </Button>
                            </div>

                            {/* File Upload Box */}
                            <div 
                                onClick={() => csvFileInputRef.current?.click()}
                                className="border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-2xl p-6 text-center cursor-pointer bg-slate-50/50 hover:bg-blue-50/20 transition-all"
                            >
                                <input
                                    type="file"
                                    ref={csvFileInputRef}
                                    accept=".csv"
                                    onChange={handleCsvSelect}
                                    className="hidden"
                                />
                                <Upload className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                                <p className="font-bold text-slate-800 text-sm">
                                    {csvFile ? csvFile.name : 'Click to upload or drag & drop CSV'}
                                </p>
                                <p className="text-slate-500 text-[11px] mt-0.5">
                                    Supports UTF-8 CSV with quoted commas
                                </p>
                            </div>

                            {/* Options */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Default Assessment (for blank rows)</label>
                                    <select
                                        value={csvDefaultExamId}
                                        onChange={e => setCsvDefaultExamId(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    >
                                        <option value="">None (import without assessment)</option>
                                        {exams.map(e => (
                                            <option key={e.id} value={e.id}>{e.title}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex items-end pb-2">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={csvSendInvites}
                                            onChange={e => setCsvSendInvites(e.target.checked)}
                                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        <span className="font-semibold text-slate-700">Dispatch invitation emails immediately</span>
                                    </label>
                                </div>
                            </div>

                            {/* Preview Grid */}
                            {csvParsedRows.length > 0 && (
                                <div className="space-y-2">
                                    <div className="flex justify-between items-center">
                                        <span className="font-bold text-slate-900">
                                            Preview: {csvParsedRows.filter(r => r.isValid).length} Valid, {csvParsedRows.filter(r => !r.isValid).length} Invalid
                                        </span>
                                        <span className="text-[11px] text-slate-500">First 5 rows displayed</span>
                                    </div>

                                    <div className="border border-slate-200 rounded-xl overflow-hidden max-h-48 overflow-y-auto">
                                        <table className="w-full text-left text-[11px]">
                                            <thead className="bg-slate-100 font-semibold text-slate-600">
                                                <tr>
                                                    <th className="p-2">Status</th>
                                                    <th className="p-2">Name</th>
                                                    <th className="p-2">Email</th>
                                                    <th className="p-2">Validation Notes</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {csvParsedRows.slice(0, 8).map((row, idx) => (
                                                    <tr key={idx} className={row.isValid ? '' : 'bg-red-50/50'}>
                                                        <td className="p-2">
                                                            {row.isValid ? (
                                                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                                            ) : (
                                                                <AlertCircle className="w-4 h-4 text-red-600" />
                                                            )}
                                                        </td>
                                                        <td className="p-2 font-medium">{row.name}</td>
                                                        <td className="p-2 text-slate-600">{row.email}</td>
                                                        <td className="p-2 text-[10px] text-slate-500">
                                                            {row.isValid ? 'Ready to import' : row.errors.join(', ')}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}

                            {/* Error Report if any */}
                            {csvErrorReport && (
                                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 text-[11px] space-y-1">
                                    <p className="font-bold">Errors during import:</p>
                                    <pre className="whitespace-pre-wrap">{csvErrorReport}</pre>
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
                            <span className="text-slate-600">
                                {csvParsedRows.length > 0 && `${csvParsedRows.filter(r => r.isValid).length} ready to import`}
                            </span>
                            <div className="flex gap-2">
                                <Button variant="secondary" size="sm" onClick={() => setShowCsvModal(false)}>
                                    Cancel
                                </Button>
                                <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={csvParsedRows.filter(r => r.isValid).length === 0 || isProcessing}
                                    onClick={handleCsvImportSubmit}
                                >
                                    {isProcessing ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Upload className="w-3.5 h-3.5 mr-1" />}
                                    Confirm & Import Candidates
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 3: AI AUTO-SCREEN PANEL */}
            {showAutoScreenModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-3xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-teal-50 to-blue-50/50">
                            <div>
                                <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                                    <Zap className="w-5 h-5 text-teal-600" /> AI-Assisted Candidate Auto-Screening
                                </h3>
                                <p className="text-xs text-slate-600 mt-0.5">
                                    Evaluate completed results, surface borderline candidates, and inspect proctoring evidence
                                </p>
                            </div>
                            <button onClick={() => setShowAutoScreenModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-5 text-xs flex-1">
                            {/* Configuration Bar */}
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Target Assessment</label>
                                        <select
                                            value={screenExamId}
                                            onChange={e => setScreenExamId(e.target.value)}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs"
                                        >
                                            <option value="all">All Assessments</option>
                                            {exams.map(e => (
                                                <option key={e.id} value={e.id}>{e.title}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Min Tech Score (%)</label>
                                        <input
                                            type="number"
                                            value={screenMinTech}
                                            onChange={e => setScreenMinTech(Number(e.target.value))}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Min Aptitude Score (%)</label>
                                        <input
                                            type="number"
                                            value={screenMinAptitude}
                                            onChange={e => setScreenMinAptitude(Number(e.target.value))}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Max Proctor Risk (%)</label>
                                        <input
                                            type="number"
                                            value={screenMaxProctor}
                                            onChange={e => setScreenMaxProctor(Number(e.target.value))}
                                            className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs"
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center justify-between pt-1">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={screenIncludeProctor}
                                            onChange={e => setScreenIncludeProctor(e.target.checked)}
                                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        <span className="font-semibold text-slate-700">Flag candidates with suspicious proctoring signals for manual audit</span>
                                    </label>

                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={handleRunAutoScreen}
                                        disabled={isScreeningRunning}
                                        className="bg-teal-600 hover:bg-teal-700 text-white text-xs"
                                    >
                                        {isScreeningRunning ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Zap className="w-3.5 h-3.5 mr-1" />}
                                        Run Screening Engine
                                    </Button>
                                </div>
                            </div>

                            {/* Summary Pill Bar */}
                            {screeningSummary && (
                                <div className="grid grid-cols-4 gap-3 text-center">
                                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Processed</span>
                                        <p className="text-base font-bold text-slate-900 mt-0.5">{screeningSummary.total}</p>
                                    </div>
                                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                                        <span className="text-[10px] text-emerald-700 uppercase font-semibold">Recommended</span>
                                        <p className="text-base font-bold text-emerald-800 mt-0.5">{screeningSummary.recommended}</p>
                                    </div>
                                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl">
                                        <span className="text-[10px] text-amber-700 uppercase font-semibold">Needs Review</span>
                                        <p className="text-base font-bold text-amber-800 mt-0.5">{screeningSummary.review}</p>
                                    </div>
                                    <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                                        <span className="text-[10px] text-red-700 uppercase font-semibold">Below Cutoff</span>
                                        <p className="text-base font-bold text-red-800 mt-0.5">{screeningSummary.below}</p>
                                    </div>
                                </div>
                            )}

                            {/* Screening Results List */}
                            {screeningResults.length > 0 && (
                                <div className="space-y-3">
                                    <h4 className="font-bold text-slate-900 text-sm">
                                        Candidate Recommendations & Evidence
                                    </h4>

                                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                                        {screeningResults.map(res => (
                                            <div
                                                key={res.candidateId}
                                                className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-2 text-xs"
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <h5 className="font-bold text-slate-900">{res.candidateName}</h5>
                                                            <span className="text-slate-400">•</span>
                                                            <span className="text-slate-500">{res.email}</span>
                                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                                res.classification === 'RECOMMENDED_FOR_REVIEW'
                                                                    ? 'bg-emerald-100 text-emerald-800'
                                                                    : res.classification === 'NEEDS_HUMAN_REVIEW'
                                                                        ? 'bg-amber-100 text-amber-800'
                                                                        : 'bg-red-100 text-red-800'
                                                            }`}>
                                                                {res.classification.replace(/_/g, ' ')}
                                                            </span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                                            Score: <strong>{res.score}%</strong> • Proctor Risk: <strong>{res.cheatScore}%</strong>
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <Button
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => handleScreeningDecision(res.candidateId, 'RETEST')}
                                                            className="text-[11px] py-1 px-2"
                                                        >
                                                            Retest
                                                        </Button>
                                                        <Button
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => handleScreeningDecision(res.candidateId, 'REJECT')}
                                                            className="text-[11px] py-1 px-2 text-red-600 hover:bg-red-50"
                                                        >
                                                            Reject
                                                        </Button>
                                                        <Button
                                                            variant="primary"
                                                            size="sm"
                                                            onClick={() => handleScreeningDecision(res.candidateId, 'SHORTLIST')}
                                                            className="text-[11px] py-1 px-2 bg-purple-600 hover:bg-purple-700 text-white"
                                                        >
                                                            Shortlist
                                                        </Button>
                                                    </div>
                                                </div>

                                                {/* Evidence / Reasons */}
                                                <ul className="list-disc list-inside text-[11px] text-slate-600 pl-1 space-y-0.5">
                                                    {res.reasons.map((r, i) => (
                                                        <li key={i}>{r}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end">
                            <Button variant="secondary" size="sm" onClick={() => setShowAutoScreenModal(false)}>
                                Close Panel
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 4: DELETE CONFIRMATION */}
            {deleteConfirmCand && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full border border-slate-200 p-6 text-center space-y-3">
                        <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
                            <Trash2 className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold text-slate-900 text-base">Delete Candidate Profile?</h3>
                        <p className="text-xs text-slate-500">
                            Are you sure you want to delete <strong>{deleteConfirmCand.name}</strong> ({deleteConfirmCand.email})? This action cannot be undone.
                        </p>
                        <div className="flex justify-center gap-2 pt-2">
                            <Button variant="secondary" size="sm" onClick={() => setDeleteConfirmCand(null)}>
                                Cancel
                            </Button>
                            <Button variant="primary" size="sm" onClick={handleDeleteCandidate} className="bg-red-600 hover:bg-red-700 text-white">
                                Delete Candidate
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
