import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { db } from '../services/db';
import { 
    CandidateProfile, 
    CandidateResult, 
    Invitation, 
    Exam, 
    UserRole,
    CandidateOffer,
    CandidateDocumentItem,
    CandidateOnboardingCase
} from '../types';
import { useAuth } from '../contexts/AuthContext';
import { HEAL_BHARAT_ORG_ID } from '../services/migrationService';
import { 
    resendCandidateInvitation, 
    revokeCandidateInvitation 
} from '../services/candidateService';
import { recordScreeningDecision } from '../services/hiringService';
import { companyCandidateIntegrationService } from '../services/companyCandidateIntegrationService';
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
    Sparkles,
    Gift,
    FileCheck2,
    UploadCloud,
    CheckSquare,
    Eye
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

    const [activeTab, setActiveTab] = useState<'overview' | 'rounds' | 'proctoring' | 'timeline' | 'decision' | 'offers' | 'documents' | 'onboarding'>('overview');
    const [decisionNotes, setDecisionNotes] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [toastMessage, setToastMessage] = useState('');

    // Additional 360 Lifecycle State
    const [offers, setOffers] = useState<CandidateOffer[]>([]);
    const [documents, setDocuments] = useState<CandidateDocumentItem[]>([]);
    const [onboarding, setOnboarding] = useState<CandidateOnboardingCase | null>(null);

    // Offer Release Modal State
    const [showOfferModal, setShowOfferModal] = useState(false);
    const [offerPosition, setOfferPosition] = useState('');
    const [offerDepartment, setOfferDepartment] = useState('Engineering & Operations');
    const [offerCompensation, setOfferCompensation] = useState('₹12,00,000 / year');
    const [offerStartDate, setOfferStartDate] = useState('');
    const [offerWorkMode, setOfferWorkMode] = useState<'REMOTE' | 'HYBRID' | 'ON_SITE'>('HYBRID');
    const [offerWorkLocation, setOfferWorkLocation] = useState('Bangalore / Remote');
    const [offerDeadline, setOfferDeadline] = useState('');
    const [offerSignatoryName, setOfferSignatoryName] = useState(user?.name || 'Recruitment Director');
    const [offerSignatoryTitle, setOfferSignatoryTitle] = useState('Director of Talent Acquisition');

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

                    // Load candidate offers
                    const uidOrId = cand.candidateUid || cand.id;
                    const candOffers = await db.getCandidateOffers(uidOrId);
                    setOffers(candOffers.filter(o => o.organizationId === tenantOrgId || user?.role === UserRole.SUPER_ADMIN));

                    // Load candidate documents
                    const candDocs = await db.getCandidateDocuments(uidOrId);
                    setDocuments(candDocs);

                    // Load onboarding
                    const candOnb = await db.getCandidateOnboarding(uidOrId);
                    setOnboarding(candOnb);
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

    const handlePublishResult = async () => {
        if (!result?.id) return;
        setIsProcessing(true);
        try {
            const updatedRes = await companyCandidateIntegrationService.onResultPublished({
                resultId: result.id,
                organizationId: tenantOrgId,
                actor: user?.name
            });
            setResult(updatedRes);
            showToast("Official scorecard published to candidate portal!");
            if (candidate) {
                const updated = await db.getCandidateById(candidate.id);
                setCandidate(updated || null);
            }
        } catch (e: any) {
            alert("Failed to publish result: " + e.message);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleReleaseOfferSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!candidate || !offerPosition.trim() || !offerCompensation.trim()) {
            alert("Please specify designation and compensation.");
            return;
        }
        setIsProcessing(true);
        try {
            const newOffer = await companyCandidateIntegrationService.onOfferReleased({
                organizationId: tenantOrgId,
                candidateId: candidate.id,
                candidateUid: candidate.candidateUid || candidate.id,
                candidateEmail: candidate.email,
                candidateName: candidate.name,
                position: offerPosition,
                department: offerDepartment,
                compensation: offerCompensation,
                startDate: offerStartDate || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
                workMode: offerWorkMode,
                workLocation: offerWorkLocation || 'Bengaluru / Remote',
                acceptanceDeadline: offerDeadline || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
                signatoryName: offerSignatoryName || user?.name || 'Recruiter',
                signatoryTitle: offerSignatoryTitle || 'Talent Acquisition Partner',
                actor: user?.name
            });
            setOffers(prev => [newOffer, ...prev]);
            setShowOfferModal(false);
            showToast(`Offer for ${offerPosition} released to candidate portal!`);
            const updated = await db.getCandidateById(candidate.id);
            setCandidate(updated || null);
        } catch (e: any) {
            alert("Failed to release offer: " + e.message);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleReviewDocument = async (docId: string, status: 'VERIFIED' | 'REJECTED') => {
        if (!candidate) return;
        let remarks = '';
        if (status === 'REJECTED') {
            const input = prompt("Please provide reason for rejecting this document (visible to candidate):");
            if (!input) return;
            remarks = input;
        }
        setIsProcessing(true);
        try {
            await companyCandidateIntegrationService.onDocumentReviewed({
                documentId: docId,
                candidateUid: candidate.candidateUid || candidate.id,
                organizationId: tenantOrgId,
                status,
                reviewerName: user?.name,
                remarks
            });
            showToast(`Document ${status === 'VERIFIED' ? 'verified' : 'rejected'}.`);
            const updatedDocs = await db.getCandidateDocuments(candidate.candidateUid || candidate.id);
            setDocuments(updatedDocs);
            const updated = await db.getCandidateById(candidate.id);
            setCandidate(updated || null);
        } catch (e: any) {
            alert("Document review update failed: " + e.message);
        } finally {
            setIsProcessing(false);
        }
    };

    const handleCompleteOnboarding = async () => {
        if (!candidate) return;
        if (!confirm(`Mark onboarding 100% complete for ${candidate.name}? This confirms all Day-1 induction, IT accounts, and compliance steps.`)) return;
        setIsProcessing(true);
        try {
            await companyCandidateIntegrationService.onOnboardingCompleted({
                candidateUid: candidate.candidateUid || candidate.id,
                organizationId: tenantOrgId,
                actor: user?.name
            });
            showToast("Candidate marked Onboarding Complete!");
            const updatedCase = await db.getCandidateOnboarding(candidate.candidateUid || candidate.id);
            setOnboarding(updatedCase);
            const updated = await db.getCandidateById(candidate.id);
            setCandidate(updated || null);
        } catch (e: any) {
            alert("Onboarding update failed: " + e.message);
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

                        {result && !result.isPublished && (
                            <Button 
                                variant="primary" 
                                size="sm" 
                                onClick={handlePublishResult} 
                                disabled={isProcessing}
                                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Publish Result
                            </Button>
                        )}

                        {result?.isPublished && (
                            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full flex items-center gap-1">
                                <Check className="w-3 h-3 text-emerald-600" /> Scorecard Published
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
                <div className="max-w-6xl mx-auto flex gap-6 text-xs font-semibold mt-4 border-t border-slate-100 pt-3 overflow-x-auto">
                    <button
                        onClick={() => setActiveTab('overview')}
                        className={`pb-2 border-b-2 whitespace-nowrap transition-colors ${
                            activeTab === 'overview' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Overview & Metrics
                    </button>
                    <button
                        onClick={() => setActiveTab('rounds')}
                        className={`pb-2 border-b-2 whitespace-nowrap transition-colors ${
                            activeTab === 'rounds' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Round Performance
                    </button>
                    <button
                        onClick={() => setActiveTab('proctoring')}
                        className={`pb-2 border-b-2 whitespace-nowrap transition-colors ${
                            activeTab === 'proctoring' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Proctoring & Integrity
                    </button>
                    <button
                        onClick={() => setActiveTab('timeline')}
                        className={`pb-2 border-b-2 whitespace-nowrap transition-colors ${
                            activeTab === 'timeline' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Activity History
                    </button>
                    <button
                        onClick={() => setActiveTab('decision')}
                        className={`pb-2 border-b-2 whitespace-nowrap transition-colors ${
                            activeTab === 'decision' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Screening & HR Decision
                    </button>
                    <button
                        onClick={() => setActiveTab('offers')}
                        className={`pb-2 border-b-2 whitespace-nowrap transition-colors ${
                            activeTab === 'offers' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Offers & Contract ({offers.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('documents')}
                        className={`pb-2 border-b-2 whitespace-nowrap transition-colors ${
                            activeTab === 'documents' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Compliance & Docs ({documents.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('onboarding')}
                        className={`pb-2 border-b-2 whitespace-nowrap transition-colors ${
                            activeTab === 'onboarding' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        Onboarding ({onboarding ? `${onboarding.progressPercentage}%` : 'Pending'})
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

                {/* TAB 6: OFFERS & CONTRACT */}
                {activeTab === 'offers' && (
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <Gift className="w-4 h-4 text-emerald-600" /> Employment & Internship Offers
                                </h3>
                                <p className="text-slate-500 text-[11px] mt-0.5">
                                    Formal offer letters released to the candidate portal with legal signature timestamps.
                                </p>
                            </div>
                            <Button 
                                variant="primary" 
                                size="sm" 
                                onClick={() => {
                                    setOfferPosition(candidate.assignedExamTitle ? `${candidate.assignedExamTitle} Specialist` : 'Software Engineer');
                                    setShowOfferModal(true);
                                }}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                                <Gift className="w-3.5 h-3.5 mr-1" /> Extend Official Offer
                            </Button>
                        </div>

                        {offers.length === 0 ? (
                            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                                <p className="text-slate-500 font-semibold">No offer letters generated yet.</p>
                                <p className="text-slate-400 text-[11px]">Click "Extend Official Offer" to release a structured offer letter with digital acceptance tracking.</p>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {offers.map(offer => (
                                    <div key={offer.id} className="p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <h4 className="font-bold text-slate-900 text-sm">{offer.position}</h4>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                        offer.status === 'ACCEPTED'
                                                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                                            : offer.status === 'DECLINED'
                                                            ? 'bg-red-100 text-red-800 border border-red-200'
                                                            : 'bg-amber-100 text-amber-800 border border-amber-200'
                                                    }`}>
                                                        {offer.status}
                                                    </span>
                                                </div>
                                                <p className="text-slate-500 text-[11px] mt-0.5">
                                                    Compensation: <span className="font-semibold text-slate-800">{offer.compensation}</span> • Start Date: {new Date(offer.startDate).toLocaleDateString()}
                                                </p>
                                            </div>
                                            <span className="text-slate-400 text-[11px]">
                                                Released: {new Date(offer.releasedAt).toLocaleDateString()}
                                            </span>
                                        </div>

                                        {offer.electronicSignature && (
                                            <div className="p-3 bg-white rounded-xl border border-slate-200 text-[11px] space-y-1">
                                                <p className="font-semibold text-emerald-700 flex items-center gap-1">
                                                    <Check className="w-3.5 h-3.5" /> Electronically Signed by {offer.electronicSignature.signerName}
                                                </p>
                                                <p className="text-slate-500">
                                                    Timestamp: {new Date(offer.electronicSignature.signedAt).toLocaleString()} • Response: {offer.status}
                                                </p>
                                                {offer.responseComments && (
                                                    <p className="text-slate-600 italic">"{offer.responseComments}"</p>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 7: COMPLIANCE & DOCUMENTS */}
                {activeTab === 'documents' && (
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 text-xs">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                <FileCheck2 className="w-4 h-4 text-blue-600" /> Compliance & Verification Documents
                            </h3>
                            <p className="text-slate-500 text-[11px] mt-0.5">
                                Review uploaded academic credentials, government identification, and employer background verification files.
                            </p>
                        </div>

                        {documents.length === 0 ? (
                            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                                <p className="text-slate-500 font-semibold">No candidate documents uploaded yet.</p>
                                <p className="text-slate-400 text-[11px]">Candidate has not submitted required credentials in their Candidate Portal.</p>
                            </div>
                        ) : (
                            <div className="divide-y divide-slate-100">
                                {documents.map(doc => (
                                    <div key={doc.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <h4 className="font-bold text-slate-900">{doc.title}</h4>
                                                <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                    doc.status === 'VERIFIED'
                                                        ? 'bg-emerald-100 text-emerald-800'
                                                        : doc.status === 'REJECTED'
                                                        ? 'bg-red-100 text-red-800'
                                                        : doc.status === 'UPLOADED' || (doc.status as string) === 'UNDER_REVIEW'
                                                        ? 'bg-amber-100 text-amber-800'
                                                        : 'bg-slate-100 text-slate-600'
                                                }`}>
                                                    {doc.status}
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-slate-500">
                                                Type: {doc.documentType} {doc.fileName && `• File: ${doc.fileName}`} {doc.uploadedAt && `• Uploaded: ${new Date(doc.uploadedAt).toLocaleDateString()}`}
                                            </p>
                                            {doc.reviewerRemarks && (
                                                <p className="text-[11px] text-red-600 font-medium">Review Remarks: {doc.reviewerRemarks}</p>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                onClick={() => handleReviewDocument(doc.id, 'REJECTED')}
                                                disabled={isProcessing}
                                                className="text-red-700 border-red-200 hover:bg-red-50 text-[11px]"
                                            >
                                                <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                                            </Button>
                                            <Button
                                                variant="primary"
                                                size="sm"
                                                onClick={() => handleReviewDocument(doc.id, 'VERIFIED')}
                                                disabled={isProcessing}
                                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px]"
                                            >
                                                <Check className="w-3.5 h-3.5 mr-1" /> Verify & Approve
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {/* TAB 8: ONBOARDING PROGRESS */}
                {activeTab === 'onboarding' && (
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                                    <CheckSquare className="w-4 h-4 text-blue-600" /> Day-1 Onboarding Readiness
                                </h3>
                                <p className="text-slate-500 text-[11px] mt-0.5">
                                    Induction checklist, IT credentials, and final organizational clearance.
                                </p>
                            </div>
                            {onboarding && onboarding.status !== 'COMPLETED' && (
                                <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={handleCompleteOnboarding}
                                    disabled={isProcessing}
                                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Mark Onboarding 100% Complete
                                </Button>
                            )}
                        </div>

                        {!onboarding ? (
                            <div className="p-8 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                                <p className="text-slate-500 font-semibold">Onboarding case not yet initialized.</p>
                                <p className="text-slate-400 text-[11px]">Onboarding checklist is created automatically when candidate accepts their official offer.</p>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <p className="font-bold text-slate-900 text-sm">Role: {onboarding.role}</p>
                                        <p className="text-slate-500 text-[11px] mt-0.5">
                                            Joining Date: {new Date(onboarding.joiningDate).toLocaleDateString()} • Mentor: {onboarding.assignedMentorName} ({onboarding.assignedMentorEmail})
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="text-right">
                                            <span className="text-[10px] text-slate-400 uppercase font-semibold">Readiness</span>
                                            <p className="font-bold text-blue-600 text-base">{onboarding.progressPercentage}%</p>
                                        </div>
                                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                                            onboarding.status === 'COMPLETED'
                                                ? 'bg-emerald-100 text-emerald-800'
                                                : 'bg-blue-100 text-blue-800'
                                        }`}>
                                            {onboarding.status}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <h4 className="font-bold text-slate-800">Induction Checklist Tasks</h4>
                                    <div className="divide-y divide-slate-100">
                                        {(onboarding.tasks || []).map(task => (
                                            <div key={task.id} className="py-2.5 flex items-center justify-between">
                                                <div className="flex items-center gap-2.5">
                                                    <span className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold ${
                                                        task.isCompleted ? 'bg-emerald-600 text-white' : 'border border-slate-300'
                                                    }`}>
                                                        {task.isCompleted ? '✓' : ''}
                                                    </span>
                                                    <span className={`text-slate-800 ${task.isCompleted ? 'line-through text-slate-400' : ''}`}>
                                                        {task.title}
                                                    </span>
                                                </div>
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                                    {task.category}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </main>

            {/* EXTEND OFFICIAL OFFER MODAL */}
            {showOfferModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
                        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                <Gift className="w-5 h-5 text-emerald-600" /> Extend Official Offer
                            </h3>
                            <button onClick={() => setShowOfferModal(false)} className="text-slate-400 hover:text-slate-700">✕</button>
                        </div>

                        <form onSubmit={handleReleaseOfferSubmit} className="space-y-3.5 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Designation / Role *</label>
                                <input
                                    type="text"
                                    required
                                    value={offerPosition}
                                    onChange={e => setOfferPosition(e.target.value)}
                                    placeholder="e.g. Senior Backend Engineer / AI Research Intern"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Compensation / Package *</label>
                                    <input
                                        type="text"
                                        required
                                        value={offerCompensation}
                                        onChange={e => setOfferCompensation(e.target.value)}
                                        placeholder="e.g. ₹14,00,000 / year"
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Department</label>
                                    <input
                                        type="text"
                                        value={offerDepartment}
                                        onChange={e => setOfferDepartment(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Start Date</label>
                                    <input
                                        type="date"
                                        value={offerStartDate}
                                        onChange={e => setOfferStartDate(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Acceptance Deadline</label>
                                    <input
                                        type="date"
                                        value={offerDeadline}
                                        onChange={e => setOfferDeadline(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Work Mode</label>
                                    <select
                                        value={offerWorkMode}
                                        onChange={e => setOfferWorkMode(e.target.value as any)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                                    >
                                        <option value="HYBRID">Hybrid</option>
                                        <option value="REMOTE">Remote</option>
                                        <option value="ON_SITE">On-site</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Location</label>
                                    <input
                                        type="text"
                                        value={offerWorkLocation}
                                        onChange={e => setOfferWorkLocation(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                                <Button variant="secondary" size="sm" type="button" onClick={() => setShowOfferModal(false)}>
                                    Cancel
                                </Button>
                                <Button variant="primary" size="sm" type="submit" disabled={isProcessing} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                                    Release & Send Offer
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
