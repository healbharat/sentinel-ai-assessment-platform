import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
    ShieldCheck, 
    Clock, 
    AlertTriangle, 
    AlertCircle,
    XCircle, 
    CheckCircle2, 
    RefreshCw, 
    LogOut, 
    FileText, 
    Send, 
    HelpCircle,
    Building2,
    Lock,
    ExternalLink,
    ChevronRight,
    ArrowRight
} from 'lucide-react';
import { submitAdditionalInformation } from '../services/authService';

export const OrganizationStatusPage: React.FC = () => {
    const { user, organization, refreshOrganization, logout, isApprovedOrg } = useAuth();
    const navigate = useNavigate();

    const [additionalNotes, setAdditionalNotes] = useState('');
    const [proofLink, setProofLink] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitSuccess, setSubmitSuccess] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            await refreshOrganization();
            if (isApprovedOrg) {
                navigate('/dashboard', { replace: true });
            }
        } finally {
            setRefreshing(false);
        }
    };

    const handleMoreInfoSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!organization) return;
        setError('');
        setIsSubmitting(true);
        try {
            await submitAdditionalInformation(organization.id, additionalNotes, proofLink);
            setSubmitSuccess(true);
            setAdditionalNotes('');
            setProofLink('');
            await refreshOrganization();
        } catch (err: any) {
            setError(err.message || 'Failed to submit additional information.');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isApprovedOrg) {
        navigate('/dashboard', { replace: true });
        return null;
    }

    const status = organization?.status || 'PENDING_APPROVAL';

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between font-sans selection:bg-blue-100 selection:text-blue-900">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-6 py-4">
                <div className="max-w-4xl mx-auto flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <span className="text-lg font-bold text-slate-900 block leading-tight">
                                Sentinel<span className="text-blue-600">AI</span>
                            </span>
                            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                                Organization Verification
                            </span>
                        </div>
                    </Link>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleRefresh}
                            disabled={refreshing}
                            className="text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-3.5 py-2 rounded-lg transition-colors flex items-center gap-1.5"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-blue-600' : ''}`} />
                            <span>{refreshing ? 'Checking...' : 'Check Status'}</span>
                        </button>
                        <button
                            onClick={logout}
                            className="text-xs font-semibold text-slate-500 hover:text-red-600 px-3 py-2 rounded-lg transition-colors flex items-center gap-1.5"
                        >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="flex-1 flex items-center justify-center p-6 md:p-12">
                <div className="max-w-2xl w-full bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    {/* Organization Header Strip */}
                    <div className="bg-slate-50/80 px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm">
                                {organization?.name ? organization.name.charAt(0) : 'O'}
                            </div>
                            <div>
                                <h3 className="font-bold text-slate-900 text-sm leading-tight">
                                    {organization?.name || 'Your Organization'}
                                </h3>
                                <p className="text-xs text-slate-500 capitalize">
                                    {organization?.type?.toLowerCase().replace(/_/g, ' ') || 'Registered Organization'}
                                </p>
                            </div>
                        </div>

                        {/* Status Badge */}
                        <div>
                            {status === 'PENDING_APPROVAL' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200/80">
                                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Under Review</span>
                                </span>
                            )}
                            {status === 'MORE_INFORMATION_REQUIRED' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-800 border border-blue-200/80">
                                    <AlertTriangle className="w-3.5 h-3.5 text-blue-600" />
                                    <span>Clarification Needed</span>
                                </span>
                            )}
                            {status === 'REJECTED' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-800 border border-red-200/80">
                                    <XCircle className="w-3.5 h-3.5 text-red-600" />
                                    <span>Application Declined</span>
                                </span>
                            )}
                            {status === 'SUSPENDED' && (
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-300">
                                    <Lock className="w-3.5 h-3.5 text-slate-600" />
                                    <span>Account Suspended</span>
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Status Body */}
                    <div className="p-6 sm:p-8 space-y-6">
                        {/* CASE 1: PENDING APPROVAL */}
                        {status === 'PENDING_APPROVAL' && (
                            <div className="space-y-4">
                                <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-100 text-amber-900 text-xs leading-relaxed space-y-2">
                                    <p className="font-bold text-sm text-amber-950 flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-amber-600" />
                                        Your application is being verified
                                    </p>
                                    <p className="text-slate-600">
                                        To maintain assessment integrity and prevent fraudulent accounts, all new organizations must be approved by the Platform Super Admin before accessing the assessment workspace.
                                    </p>
                                </div>

                                <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        Application Information
                                    </h4>
                                    <div className="grid grid-cols-2 gap-3 text-xs">
                                        <div>
                                            <span className="text-slate-400 block">Registered Email</span>
                                            <span className="font-semibold text-slate-800">{organization?.email || user?.email}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 block">Authorized Contact</span>
                                            <span className="font-semibold text-slate-800">{organization?.authPersonName || 'N/A'}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 block">City / State</span>
                                            <span className="font-semibold text-slate-800">{organization?.city ? `${organization.city}, ${organization.state}` : 'N/A'}</span>
                                        </div>
                                        <div>
                                            <span className="text-slate-400 block">Review SLA</span>
                                            <span className="font-semibold text-emerald-600">Within 24 Hours</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="pt-2 text-center">
                                    <p className="text-xs text-slate-500 mb-3">
                                        Once approved, this page will automatically unlock your dashboard workspace.
                                    </p>
                                    <button
                                        onClick={handleRefresh}
                                        disabled={refreshing}
                                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2.5 rounded-lg text-xs shadow-xs transition-colors inline-flex items-center gap-2"
                                    >
                                        <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                                        <span>Refresh Approval Status</span>
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* CASE 2: MORE INFORMATION REQUIRED */}
                        {status === 'MORE_INFORMATION_REQUIRED' && (
                            <div className="space-y-6">
                                <div className="p-4 rounded-xl bg-blue-50 border border-blue-200/80 text-blue-900 text-xs space-y-2">
                                    <p className="font-bold text-sm text-blue-950 flex items-center gap-2">
                                        <AlertTriangle className="w-4 h-4 text-blue-600" />
                                        Additional information requested by admin
                                    </p>
                                    <p className="text-slate-700 bg-white p-3 rounded-lg border border-blue-100 font-medium">
                                        "{organization?.infoRequestNotes || 'Please provide updated accreditation or verification documents.'}"
                                    </p>
                                </div>

                                {submitSuccess && (
                                    <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>Information submitted successfully! Our team will review your updates.</span>
                                    </div>
                                )}

                                {error && (
                                    <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                                        <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <form onSubmit={handleMoreInfoSubmit} className="space-y-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Clarification Response / Notes <span className="text-red-500">*</span>
                                        </label>
                                        <textarea
                                            required
                                            rows={3}
                                            value={additionalNotes}
                                            onChange={(e) => setAdditionalNotes(e.target.value)}
                                            placeholder="Provide explanations or details requested by the admin team..."
                                            className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                            Document / Certificate URL (Optional)
                                        </label>
                                        <input
                                            type="url"
                                            value={proofLink}
                                            onChange={(e) => setProofLink(e.target.value)}
                                            placeholder="https://.../updated-proof.pdf"
                                            className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 px-4 rounded-lg text-xs shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                                    >
                                        {isSubmitting ? 'Submitting Updates...' : 'Submit Clarification'}
                                        <Send className="w-3.5 h-3.5" />
                                    </button>
                                </form>
                            </div>
                        )}

                        {/* CASE 3: REJECTED */}
                        {status === 'REJECTED' && (
                            <div className="space-y-4">
                                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs space-y-2">
                                    <p className="font-bold text-sm text-red-950 flex items-center gap-2">
                                        <XCircle className="w-4 h-4 text-red-600" />
                                        Application was not approved
                                    </p>
                                    <p className="text-slate-700 bg-white p-3 rounded-lg border border-red-100">
                                        Reason: {organization?.rejectionReason || 'The submitted registration documents or accreditation could not be validated.'}
                                    </p>
                                </div>
                                <div className="pt-2 flex items-center justify-between">
                                    <button
                                        onClick={logout}
                                        className="text-xs font-semibold text-slate-600 hover:text-slate-800"
                                    >
                                        Sign out
                                    </button>
                                    <button
                                        onClick={() => navigate('/register')}
                                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg text-xs transition-colors"
                                    >
                                        Submit New Application
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* CASE 4: SUSPENDED */}
                        {status === 'SUSPENDED' && (
                            <div className="space-y-4">
                                <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs space-y-2">
                                    <p className="font-bold text-sm text-slate-900 flex items-center gap-2">
                                        <Lock className="w-4 h-4 text-slate-600" />
                                        Workspace access has been suspended
                                    </p>
                                    <p className="text-slate-600">
                                        Reason: {organization?.rejectionReason || 'Administrative suspension or billing policy requirement.'}
                                    </p>
                                </div>
                                <div className="pt-2 text-center">
                                    <p className="text-xs text-slate-500 mb-3">
                                        If you believe this is in error, contact <a href="mailto:support.sentinelai@gmail.com" className="text-blue-600 hover:underline font-medium">support.sentinelai@gmail.com</a>.
                                    </p>
                                    <button
                                        onClick={logout}
                                        className="bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold px-5 py-2 rounded-lg text-xs transition-colors"
                                    >
                                        Sign Out
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="py-4 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
                <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform. All rights reserved.</p>
            </footer>
        </div>
    );
};
