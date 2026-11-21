import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { db } from '../services/db';
import { 
    CandidateProfile, 
    CandidateResult, 
    Invitation, 
    Exam, 
    UserRole 
} from '../types';
import { useAuth } from '../contexts/AuthContext';
import { HEAL_BHARAT_ORG_ID } from '../services/migrationService';
import { 
    resendCandidateInvitation, 
    revokeCandidateInvitation 
} from '../services/candidateService';
import { recordScreeningDecision } from '../services/hiringService';
import { Button } from '../components/ui/Button';
import { 
    ArrowLeft, 
    User, 
    Mail, 
    Phone, 
    Calendar, 
    Clock, 
    Award, 
    Shield, 
    CheckCircle2, 
    XCircle, 
    AlertTriangle, 
    FileText, 
    Link as LinkIcon, 
    Send, 
    RefreshCw, 
    Layers, 
    Check, 
    Trash2, 
    Sparkles 
} from 'lucide-react';

export const CandidateDetailPage: React.FC = () => {
    const { candidateId } = useParams<{ candidateId: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();
    const tenantOrgId = user?.organizationId || HEAL_BHARAT_ORG_ID;

    const [candidate, setCandidate] = useState<CandidateProfile | null>(null);
    const [result, setResult] = useState<CandidateResult | null>(null);
    const [invitations, setInvitations] = useState<Invitation[]>([]);
    const [assignedExam, setAssignedExam] = useState<Exam | null>(null);
    const [loading, setLoading] = useState(true);

    const [activeTab, setActiveTab] = useState<'overview' | 'rounds' | 'proctoring' | 'timeline' | 'decision'>('overview');
    const [decisionNotes, setDecisionNotes] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [toastMessage, setToastMessage] = useState('');

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(''), 4000);
    };

    useEffect(() => {
        const loadCandidateData = async () => {
            if (!candidateId) return;
            setLoading(true);
            try {
                const cand = await db.getCandidateById(candidateId);
                setCandidate(cand || null);

                if (cand) {
                    // Load results
                    const allResults = await db.getResults(tenantOrgId, user?.role === UserRole.SUPER_ADMIN);
                    const matchedResult = allResults.find(r => r.candidateId === cand.id || (r as any).candidateEmail === cand.email);
                    setResult(matchedResult || null);

                    // Load invitations
                    const allInvites = await db.getInvitations(tenantOrgId, user?.role === UserRole.SUPER_ADMIN);
                    const matchedInvites = allInvites.filter(i => i.candidateId === cand.id || i.candidateEmail === cand.email);
                    setInvitations(matchedInvites);

                    // Load assigned exam
                    if (cand.assignedExamId) {
                        const exam = await db.getExamById(cand.assignedExamId);
                        setAssignedExam(exam || null);
                    }
                }
            } catch (e) {
                console.error("Error loading candidate details:", e);
            } finally {
                setLoading(false);
            }
        };

        loadCandidateData();
    }, [candidateId, tenantOrgId, user]);

    const handleCopyInviteLink = () => {
        if (!candidate?.activeInvitationToken) {
            alert("No active invitation link found. Generate an invitation first.");
            return;
        }
        const link = `${window.location.origin}/start/${candidate.activeInvitationToken}`;
        navigator.clipboard.writeText(link);
        showToast("Assessment link copied to clipboard!");
    };

    const handleResendInvite = async () => {
        if (!candidate) return;
        setIsProcessing(true);
        try {
            const res = await resendCandidateInvitation(candidate.id, tenantOrgId, user?.name);
            if (res.success) {
                showToast(res.message);
                // Refresh
                const updated = await db.getCandidateById(candidate.id);
                setCandidate(updated || null);
            } else {
                alert(res.message);
            }
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDecision = async (decision: 'SHORTLIST' | 'REJECT' | 'RETEST') => {
        if (!candidate) return;
        const confirmMsg = decision === 'SHORTLIST' 
            ? `Shortlist candidate ${candidate.name}?` 
            : decision === 'REJECT' 
                ? `Mark candidate ${candidate.name} as Rejected?` 
                : `Request assessment retest for ${candidate.name}?`;

        if (!confirm(confirmMsg)) return;

        setIsProcessing(true);
        try {
            await recordScreeningDecision(candidate.id, decision, decisionNotes, user?.name, tenantOrgId);
            showToast(`Candidate marked as ${decision === 'SHORTLIST' ? 'Shortlisted' : decision === 'REJECT' ? 'Rejected' : 'Retest Requested'}.`);
            // Refresh
            const updated = await db.getCandidateById(candidate.id);
            setCandidate(updated || null);
            setDecisionNotes('');
        } finally {
            setIsProcessing(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center font-sans text-xs text-slate-500">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mr-3" />
                <span>Loading candidate profile & assessment history...</span>
            </div>
        );
    }

    if (!candidate) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center font-sans">
                <div className="w-14 h-14 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mb-3 border border-red-200">
                    <AlertTriangle className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">Candidate Not Found</h2>
                <p className="text-xs text-slate-500 mt-1 mb-6">The requested candidate profile does not exist or belongs to another organization.</p>
                <Button variant="secondary" size="sm" onClick={() => navigate('/candidates')}>
                    Return to Candidate Directory
                </Button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-16">
            {/* Header Banner */}
            <div className="bg-white border-b border-slate-200 px-6 sm:px-8 py-5 sticky top-0 z-20 shadow-xs">
                <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate('/candidates')}
                            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
                            title="Back to Directory"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>

                        <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-base shadow-xs">
                            {String(candidate.name || candidate.email || 'C').charAt(0).toUpperCase()}
                        </div>

                        <div>
                            <div className="flex items-center gap-2.5">
                                <h1 className="text-lg font-bold text-slate-900">{candidate.name || candidate.email || 'Candidate'}</h1>
                                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    candidate.status === 'COMPLETED' || candidate.status === 'Completed'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : candidate.status === 'IN_PROGRESS' || candidate.status === 'In Progress'
                                            ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                            : candidate.status === 'SHORTLISTED'
                                                ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                                : candidate.status === 'REJECTED'
                                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                                    : 'bg-slate-100 text-slate-700'
                                }`}>
                                    {candidate.status}
                                </span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                                <span className="flex items-center gap-1">
                                    <Mail className="w-3.5 h-3.5 text-slate-400" /> {candidate.email}
                                </span>
                                {candidate.phone && (
                                    <>
                                        <span>•</span>
                                        <span className="flex items-center gap-1">
                                            <Phone className="w-3.5 h-3.5 text-slate-400" /> {candidate.phone}
                                        </span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="flex items-center gap-2">
                        {toastMessage && (
                            <span className="text-xs text-emerald-600 font-semibold flex items-center gap-1 mr-2">
                                <Check className="w-4 h-4" /> {toastMessage}
                            </span>
                        )}

                        {candidate.activeInvitationToken && (
                            <Button variant="secondary" size="sm" onClick={handleCopyInviteLink} className="text-xs">
                                <LinkIcon className="w-3.5 h-3.5 mr-1" /> Copy Link
                            </Button>
                        )}

                        <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={handleResendInvite} 
                            disabled={isProcessing}
                            className="text-xs"
                        >
                            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Resend Invite
                        </Button>
                    </div>
                </div>

                {/* Sub-Navigation Tabs */}
                <div className="max-w-6xl mx-auto flex gap-6 text-xs font-semibold mt-4 border-t border-slate-100 pt-3">
                    <button
                        onClick={() => setActiveTab('overview')}
                        className={`pb-2 border-b-2 transition-colors ${
                            activeTab === 'overview' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Overview & Metrics
                    </button>
                    <button
                        onClick={() => setActiveTab('rounds')}
                        className={`pb-2 border-b-2 transition-colors ${
                            activeTab === 'rounds' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Round Performance
                    </button>
                    <button
                        onClick={() => setActiveTab('proctoring')}
                        className={`pb-2 border-b-2 transition-colors ${
                            activeTab === 'proctoring' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Proctoring & Integrity
                    </button>
                    <button
                        onClick={() => setActiveTab('timeline')}
                        className={`pb-2 border-b-2 transition-colors ${
                            activeTab === 'timeline' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Activity History
                    </button>
                    <button
                        onClick={() => setActiveTab('decision')}
                        className={`pb-2 border-b-2 transition-colors ${
                            activeTab === 'decision' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Screening & HR Decision
                    </button>
                </div>
            </div>

            {/* Main Content Area */}
            <main className="max-w-6xl mx-auto px-6 sm:px-8 pt-8">
                {/* TAB 1: OVERVIEW */}
                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        {/* Summary Metrics Cards */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                                <span className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">Assigned Exam</span>
                                <p className="text-sm font-bold text-slate-900 mt-1 truncate">
                                    {assignedExam?.title || candidate.assignedExamTitle || 'None'}
                                </p>
                            </div>
                            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                                <span className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">Overall Score</span>
                                <p className="text-xl font-bold text-blue-600 mt-1">
                                    {result ? `${result.score}%` : 'Pending'}
                                </p>
                            </div>
                            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                                <span className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">Proctoring Risk</span>
                                <p className={`text-xl font-bold mt-1 ${
                                    (result?.cheatScore || 0) > 30 ? 'text-red-600' : 'text-emerald-600'
                                }`}>
                                    {result?.cheatScore ?? 0}%
                                </p>
                            </div>
                            <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
                                <span className="text-[11px] text-slate-500 uppercase tracking-wider font-semibold">Screening State</span>
                                <p className="text-sm font-bold text-slate-800 mt-1">
                                    {candidate.screeningStatus || 'PENDING'}
                                </p>
                            </div>
                        </div>

                        {/* Assessment Information Card */}
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4 text-xs">
                            <h3 className="text-sm font-bold text-slate-900">Assessment Details</h3>
                            {assignedExam ? (
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                                    <div>
                                        <span className="text-slate-500 font-medium">Exam Name:</span>
                                        <p className="font-bold text-slate-900">{assignedExam.title}</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-500 font-medium">Duration:</span>
                                        <p className="font-bold text-slate-900">{assignedExam.durationMinutes} Minutes</p>
                                    </div>
                                    <div>
                                        <span className="text-slate-500 font-medium">Passing Cutoff:</span>
                                        <p className="font-bold text-slate-900">{assignedExam.passingScore || 60}%</p>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-slate-500">No published assessment is currently assigned to this candidate.</p>
                            )}
                        </div>

                        {/* Recent Invitation Tokens */}
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-3 text-xs">
                            <h3 className="text-sm font-bold text-slate-900">Invitation History ({invitations.length})</h3>
                            {invitations.length === 0 ? (
                                <p className="text-slate-400">No invitations generated yet.</p>
                            ) : (
                                <div className="divide-y divide-slate-100">
                                    {invitations.map(inv => (
                                        <div key={inv.token} className="py-2.5 flex items-center justify-between">
                                            <div>
                                                <p className="font-mono text-slate-700">{inv.token}</p>
                                                <p className="text-[11px] text-slate-500">
                                                    Created: {new Date(inv.createdAt || '').toLocaleString()} • Expires: {new Date(inv.expiresAt).toLocaleDateString()}
                                                </p>
                                            </div>
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                inv.used ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                            }`}>
                                                {inv.used ? 'COMPLETED' : 'ACTIVE'}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* TAB 2: ROUND PERFORMANCE */}
                {activeTab === 'rounds' && (
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4 text-xs">
                        <h3 className="text-sm font-bold text-slate-900">Round Breakdown & Scoring</h3>
                        {result?.roundScores && result.roundScores.length > 0 ? (
                            <div className="space-y-3">
                                {result.roundScores.map((r, i) => (
                                    <div key={i} className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                                        <div>
                                            <h4 className="font-bold text-slate-900">{r.title}</h4>
                                            <p className="text-slate-500 text-[11px]">Score: {r.score} / {r.maxScore} marks</p>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded text-xs font-bold ${
                                            r.passed ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                                        }`}>
                                            {r.passed ? 'PASSED' : 'FAILED'}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : result ? (
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                                <p className="font-bold text-slate-900">Overall Score: {result.score}%</p>
                                <p className="text-slate-600">MCQ Marks: {result.breakdown?.mcq || 0} • Coding Marks: {result.breakdown?.coding || 0}</p>
                            </div>
                        ) : (
                            <p className="text-slate-400 py-6 text-center">Candidate has not completed any assessment rounds yet.</p>
                        )}
                    </div>
                )}

                {/* TAB 3: PROCTORING & INTEGRITY */}
                {activeTab === 'proctoring' && (
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4 text-xs">
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                            <Shield className="w-4 h-4 text-blue-600" /> Proctoring Integrity Audit
                        </h3>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                            <div className="flex justify-between items-center">
                                <span className="font-semibold text-slate-700">Calculated Proctor Risk:</span>
                                <span className={`font-bold text-sm ${
                                    (result?.cheatScore || 0) > 25 ? 'text-red-600' : 'text-emerald-600'
                                }`}>
                                    {result?.cheatScore ?? 0}% Risk
                                </span>
                            </div>
                            <p className="text-[11px] text-slate-500">
                                Evaluated from webcam gaze alignment, face detection consistency, tab-switching limits, and clipboard integrity.
                            </p>
                        </div>
                    </div>
                )}

                {/* TAB 4: ACTIVITY TIMELINE */}
                {activeTab === 'timeline' && (
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4 text-xs">
                        <h3 className="text-sm font-bold text-slate-900">Activity History</h3>
                        {candidate.history && candidate.history.length > 0 ? (
                            <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                                {candidate.history.map((log, idx) => (
                                    <div key={idx} className="relative">
                                        <div className="absolute -left-6 top-0.5 w-3 h-3 rounded-full bg-blue-600 ring-4 ring-white" />
                                        <p className="font-bold text-slate-900">{log.event}</p>
                                        <p className="text-[11px] text-slate-500">{new Date(log.timestamp).toLocaleString()} • Actor: {log.actor || 'System'}</p>
                                        {log.details && <p className="text-slate-600 mt-0.5">{log.details}</p>}
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-slate-400">No activity history recorded.</p>
                        )}
                    </div>
                )}

                {/* TAB 5: SCREENING & HR DECISION */}
                {activeTab === 'decision' && (
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 text-xs">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Human Recruiter Decision & Notes</h3>
                            <p className="text-slate-500 text-[11px] mt-0.5">
                                Review evidence, add interview notes, and make authorized candidate selection decisions.
                            </p>
                        </div>

                        <div>
                            <label className="block font-semibold text-slate-700 mb-1.5">Recruiter Review Notes</label>
                            <textarea
                                rows={4}
                                value={decisionNotes}
                                onChange={e => setDecisionNotes(e.target.value)}
                                placeholder="Enter technical impressions, proctoring playback audit observations, or next steps..."
                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                            <span className="text-slate-600 font-medium">Final Decision Action:</span>
                            <div className="flex gap-2">
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => handleDecision('RETEST')}
                                    disabled={isProcessing}
                                    className="text-amber-700 border-amber-200 hover:bg-amber-50"
                                >
                                    Request Retest
                                </Button>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => handleDecision('REJECT')}
                                    disabled={isProcessing}
                                    className="text-red-700 border-red-200 hover:bg-red-50"
                                >
                                    <XCircle className="w-3.5 h-3.5 mr-1" /> Reject Candidate
                                </Button>
                                <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => handleDecision('SHORTLIST')}
                                    disabled={isProcessing}
                                    className="bg-purple-600 hover:bg-purple-700 text-white"
                                >
                                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Shortlist Candidate
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
};
