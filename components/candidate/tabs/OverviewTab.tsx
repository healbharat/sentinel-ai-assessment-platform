import React from 'react';
import { 
    CandidateAssignment, 
    CandidateOffer, 
    CandidateNotification, 
    InterviewSession, 
    CandidateDocumentItem, 
    CandidateOnboardingCase 
} from '../../../types';
import { Button } from '../../ui/Button';
import { 
    BookOpen, 
    Calendar, 
    Gift, 
    FileCheck2, 
    CheckSquare, 
    ArrowRight, 
    AlertCircle, 
    CheckCircle2, 
    Clock, 
    Building2,
    Sparkles,
    ShieldCheck
} from 'lucide-react';
import { CandidatePortalTab } from '../CandidatePortalLayout';

interface OverviewTabProps {
    candidateName: string;
    candidateEmail: string;
    assignments: CandidateAssignment[];
    interviews: InterviewSession[];
    offers: CandidateOffer[];
    documents: CandidateDocumentItem[];
    onboardingCase: CandidateOnboardingCase | null;
    notifications: CandidateNotification[];
    onNavigateTab: (tab: CandidatePortalTab) => void;
    onStartAssessment: (assignment: CandidateAssignment) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
    candidateName,
    candidateEmail,
    assignments,
    interviews,
    offers,
    documents,
    onboardingCase,
    notifications,
    onNavigateTab,
    onStartAssessment
}) => {
    // Determine active pending actions
    const pendingAssessment = assignments.find(a => a.status === 'ASSIGNED' || a.status === 'IN_PROGRESS');
    const pendingOffer = offers.find(o => o.status === 'RELEASED');
    const pendingDocs = documents.filter(d => d.status === 'NOT_UPLOADED' || d.status === 'RESUBMISSION_REQUIRED');
    const completedAssignments = assignments.filter(a => a.status === 'COMPLETED');
    const unreadNotifications = notifications.filter(n => !n.isRead);

    return (
        <div className="space-y-6">
            {/* Welcome Banner */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs relative overflow-hidden">
                <div className="relative z-10 max-w-2xl">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-3">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                        <span>Welcome Back, {candidateName}</span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                        Your Sentinel AI Recruitment & Assessment Hub
                    </h1>
                    <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Track verified assessments from all partner companies, colleges, and training centers in one secure control center.
                    </p>
                </div>
            </div>

            {/* "What do I need to do next?" Prominent Action Banner */}
            {(pendingAssessment || pendingOffer || pendingDocs.length > 0) ? (
                <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-6 text-white shadow-md">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                            <span className="text-xs font-bold text-blue-200 uppercase tracking-wider flex items-center gap-1.5">
                                <Clock className="w-3.5 h-3.5" /> Action Required
                            </span>
                            <h2 className="text-lg font-bold">
                                {pendingAssessment 
                                    ? `Assessment Assigned: ${pendingAssessment.examTitle}`
                                    : pendingOffer
                                    ? `Official Offer Received from ${pendingOffer.organizationName}`
                                    : `${pendingDocs.length} Verification Documents Pending Upload`}
                            </h2>
                            <p className="text-xs text-blue-100 max-w-xl">
                                {pendingAssessment 
                                    ? `Assigned by ${pendingAssessment.organizationName}. Complete before ${new Date(pendingAssessment.deadlineAt).toLocaleDateString()}.`
                                    : pendingOffer
                                    ? `Review your compensation, start date, and terms before ${new Date(pendingOffer.acceptanceDeadline).toLocaleDateString()}.`
                                    : `Upload required identity and academic credentials for employer verification.`}
                            </p>
                        </div>

                        <div>
                            {pendingAssessment ? (
                                <Button 
                                    variant="secondary" 
                                    className="bg-white text-blue-700 hover:bg-blue-50 text-xs font-bold px-5 py-2.5 shadow-sm"
                                    onClick={() => onStartAssessment(pendingAssessment)}
                                >
                                    <span>{pendingAssessment.status === 'IN_PROGRESS' ? 'Resume Assessment' : 'Start Assessment'}</span>
                                    <ArrowRight className="w-4 h-4 ml-1.5" />
                                </Button>
                            ) : pendingOffer ? (
                                <Button 
                                    variant="secondary" 
                                    className="bg-white text-blue-700 hover:bg-blue-50 text-xs font-bold px-5 py-2.5 shadow-sm"
                                    onClick={() => onNavigateTab('offers')}
                                >
                                    <span>Review Offer</span>
                                    <ArrowRight className="w-4 h-4 ml-1.5" />
                                </Button>
                            ) : (
                                <Button 
                                    variant="secondary" 
                                    className="bg-white text-blue-700 hover:bg-blue-50 text-xs font-bold px-5 py-2.5 shadow-sm"
                                    onClick={() => onNavigateTab('documents')}
                                >
                                    <span>Upload Credentials</span>
                                    <ArrowRight className="w-4 h-4 ml-1.5" />
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            ) : null}

            {/* Quick Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div 
                    onClick={() => onNavigateTab('assessments')}
                    className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs hover:border-blue-400 cursor-pointer transition-all"
                >
                    <div className="flex items-center justify-between text-slate-400 mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Assessments</span>
                        <BookOpen className="w-4 h-4 text-blue-600" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900">{assignments.length}</div>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                        {assignments.filter(a => a.status === 'ASSIGNED').length} active pending
                    </span>
                </div>

                <div 
                    onClick={() => onNavigateTab('interviews')}
                    className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs hover:border-blue-400 cursor-pointer transition-all"
                >
                    <div className="flex items-center justify-between text-slate-400 mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Interviews</span>
                        <Calendar className="w-4 h-4 text-purple-600" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900">{interviews.length}</div>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">Scheduled slots</span>
                </div>

                <div 
                    onClick={() => onNavigateTab('offers')}
                    className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs hover:border-blue-400 cursor-pointer transition-all"
                >
                    <div className="flex items-center justify-between text-slate-400 mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Offers</span>
                        <Gift className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900">{offers.length}</div>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">
                        {offers.filter(o => o.status === 'RELEASED').length} awaiting decision
                    </span>
                </div>

                <div 
                    onClick={() => onNavigateTab('notifications')}
                    className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs hover:border-blue-400 cursor-pointer transition-all"
                >
                    <div className="flex items-center justify-between text-slate-400 mb-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Notifications</span>
                        <Clock className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="text-2xl font-bold text-slate-900">{unreadNotifications.length}</div>
                    <span className="text-[11px] text-slate-500 mt-0.5 block">Unread updates</span>
                </div>
            </div>

            {/* Two Column Layout: Active Assessments & Recent Updates */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Active Assigned Assessments (2 cols) */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Assigned Assessments</h3>
                            <p className="text-xs text-slate-500">Directly authorized by your recruiters and faculties</p>
                        </div>
                        <button 
                            onClick={() => onNavigateTab('assessments')}
                            className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
                        >
                            <span>View All</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                    </div>

                    {assignments.length === 0 ? (
                        <div className="py-12 text-center text-slate-400 space-y-2">
                            <BookOpen className="w-8 h-8 mx-auto text-slate-300" />
                            <p className="text-xs font-medium">No assessments assigned yet.</p>
                            <p className="text-[11px] text-slate-400">When an organization invites you, it will appear here immediately.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {assignments.slice(0, 3).map((asgn) => (
                                <div 
                                    key={asgn.id} 
                                    className="p-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                                {asgn.organizationName}
                                            </span>
                                            <span className="text-xs text-slate-400">• {asgn.durationMinutes} mins</span>
                                        </div>
                                        <h4 className="text-xs font-bold text-slate-900">{asgn.examTitle}</h4>
                                        <p className="text-[11px] text-slate-500">
                                            Deadline: {new Date(asgn.deadlineAt).toLocaleDateString()} • {asgn.attemptsUsed}/{asgn.attemptLimit} attempts
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {asgn.status === 'COMPLETED' ? (
                                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Submitted
                                            </span>
                                        ) : (
                                            <Button 
                                                variant="primary" 
                                                size="sm"
                                                className="text-xs"
                                                onClick={() => onStartAssessment(asgn)}
                                            >
                                                {asgn.status === 'IN_PROGRESS' ? 'Resume' : 'Start Exam'}
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Right Side: Onboarding & Documents Preview */}
                <div className="space-y-6">
                    {/* Document Status Card */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                        <div className="flex items-center gap-2 mb-3">
                            <FileCheck2 className="w-4 h-4 text-teal-600" />
                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Credential Verification</h3>
                        </div>
                        <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                            {pendingDocs.length === 0 
                                ? "All mandatory verification documents have been submitted."
                                : `${pendingDocs.length} documents require your attention.`}
                        </p>
                        <Button 
                            variant="secondary" 
                            size="sm"
                            className="w-full text-xs font-semibold"
                            onClick={() => onNavigateTab('documents')}
                        >
                            Open Document Verification
                        </Button>
                    </div>

                    {/* Support Card */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
                        <div className="flex items-center gap-2 mb-2">
                            <ShieldCheck className="w-4 h-4 text-blue-600" />
                            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Need Assistance?</h3>
                        </div>
                        <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                            Have questions regarding an assessment link, technical proctoring, or interview slot?
                        </p>
                        <Button 
                            variant="secondary" 
                            size="sm"
                            className="w-full text-xs font-semibold"
                            onClick={() => onNavigateTab('support')}
                        >
                            Open Support Center
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
};
