import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../services/db';
import { Organization, User, UserRole, OrganizationQuota } from '../../types';
import { tenantEmailService } from '../../services/tenantEmailService';
import { companyCandidateIntegrationService } from '../../services/companyCandidateIntegrationService';
import { Button } from '../ui/Button';
import { 
    CheckCircle2, 
    Circle, 
    ArrowRight, 
    ArrowLeft, 
    Building2, 
    UserCheck, 
    Palette, 
    Mail, 
    Send, 
    ShieldCheck, 
    Users, 
    FileText, 
    UserPlus, 
    ExternalLink, 
    Sparkles, 
    AlertCircle,
    Check,
    Lock
} from 'lucide-react';

export const PilotCompanyOnboardingWizard: React.FC = () => {
    const { user, organization, refreshOrganization } = useAuth();
    const navigate = useNavigate();

    const [currentStep, setCurrentStep] = useState<number>(1);
    const [isSaving, setIsSaving] = useState(false);
    const [toastMessage, setToastMessage] = useState<string | null>(null);

    // Step 2: Profile Form
    const [orgName, setOrgName] = useState(organization?.name || '');
    const [website, setWebsite] = useState(organization?.website || '');
    const [phone, setPhone] = useState(organization?.phone || '');
    const [address, setAddress] = useState(organization?.address || '');
    const [city, setCity] = useState(organization?.city || '');

    // Step 4: Branding Form
    const [logoUrl, setLogoUrl] = useState(organization?.logoUrl || '');
    const [primaryColor, setPrimaryColor] = useState('#2563eb');

    // Step 5 & 6: Email Config & Test
    const [emailSenderName, setEmailSenderName] = useState(organization?.name || 'Recruitment Team');
    const [emailAddress, setEmailAddress] = useState(organization?.email || '');
    const [emailProvider, setEmailProvider] = useState<'GMAIL_APP_PASSWORD' | 'CUSTOM_SMTP'>('GMAIL_APP_PASSWORD');
    const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
    const [smtpPort, setSmtpPort] = useState(465);
    const [smtpUsername, setSmtpUsername] = useState(organization?.email || '');
    const [smtpPassword, setSmtpPassword] = useState('');
    const [testRecipient, setTestRecipient] = useState(user?.email || '');
    const [testEmailResult, setTestEmailResult] = useState<{ success: boolean; message: string } | null>(null);

    // Step 8: Invite HR Team
    const [teamMemberEmail, setTeamMemberEmail] = useState('');
    const [teamMemberName, setTeamMemberName] = useState('');
    const [invitedStaff, setInvitedStaff] = useState<Array<{ name: string; email: string }>>([]);

    // Step 9: First Assessment
    const [assessmentTitle, setAssessmentTitle] = useState('Software Engineering Foundations');
    const [durationMinutes, setDurationMinutes] = useState(60);
    const [createdExamId, setCreatedExamId] = useState<string | null>(null);

    // Step 10: First Candidate
    const [candidateName, setCandidateName] = useState('');
    const [candidateEmail, setCandidateEmail] = useState('');
    const [assignedToken, setAssignedToken] = useState<string | null>(null);

    const showToast = (msg: string) => {
        setToastMessage(msg);
        setTimeout(() => setToastMessage(null), 3500);
    };

    const orgId = organization?.id || 'org_pilot_company_a';

    const steps = [
        { id: 1, title: 'Welcome', icon: Sparkles },
        { id: 2, title: 'Company Profile', icon: Building2 },
        { id: 3, title: 'Verify Admin', icon: UserCheck },
        { id: 4, title: 'Branding', icon: Palette },
        { id: 5, title: 'Connect Email', icon: Mail },
        { id: 6, title: 'Test Email', icon: Send },
        { id: 7, title: 'Confirm Plan', icon: ShieldCheck },
        { id: 8, title: 'Invite HR Team', icon: Users },
        { id: 9, title: 'First Assessment', icon: FileText },
        { id: 10, title: 'Invite Candidate', icon: UserPlus },
        { id: 11, title: 'Verify Portal', icon: ExternalLink },
        { id: 12, title: 'Activate Workspace', icon: CheckCircle2 }
    ];

    // Handlers
    const handleSaveProfile = async () => {
        setIsSaving(true);
        try {
            await db.updateOrganization(orgId, {
                name: orgName,
                website,
                phone,
                address,
                city
            });
            await refreshOrganization();
            showToast('Profile updated successfully.');
            setCurrentStep(3);
        } catch (e: any) {
            alert('Failed to save profile: ' + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveBranding = async () => {
        setIsSaving(true);
        try {
            await db.updateOrganization(orgId, {
                logoUrl
            });
            await refreshOrganization();
            showToast('Branding preferences saved.');
            setCurrentStep(5);
        } catch (e: any) {
            alert('Failed to save branding: ' + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleSaveEmail = async () => {
        setIsSaving(true);
        try {
            await tenantEmailService.saveEmailConfig(orgId, {
                provider: emailProvider,
                senderDisplayName: emailSenderName,
                senderEmail: emailAddress,
                smtpHost,
                smtpPort,
                smtpUsername,
                secretCredential: smtpPassword
            });
            showToast('Email credentials encrypted & stored.');
            setCurrentStep(6);
        } catch (e: any) {
            alert('Failed to connect email: ' + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleSendTest = async () => {
        setIsSaving(true);
        try {
            const res = await tenantEmailService.sendTestEmail(orgId, testRecipient);
            setTestEmailResult(res);
            if (res.success) {
                showToast('Test handshake completed successfully!');
            }
        } catch (e: any) {
            setTestEmailResult({ success: false, message: e.message || 'Connection failed' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleInviteTeam = async () => {
        if (!teamMemberEmail.trim()) return;
        setInvitedStaff(prev => [...prev, { name: teamMemberName || teamMemberEmail, email: teamMemberEmail }]);
        setTeamMemberEmail('');
        setTeamMemberName('');
        showToast('Team member added to invitation list.');
    };

    const handleCreateAssessment = async () => {
        setIsSaving(true);
        try {
            const examId = `exam_pilot_${Date.now()}`;
            await db.saveExam({
                id: examId,
                title: assessmentTitle,
                description: 'Pilot recruitment assessment created via onboarding wizard',
                durationMinutes,
                passingScore: 60,
                questionCount: 10,
                status: 'PUBLISHED',
                organizationId: orgId,
                rounds: []
            });
            setCreatedExamId(examId);
            showToast('Assessment created and published!');
            setCurrentStep(10);
        } catch (e: any) {
            alert('Failed to create assessment: ' + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleInviteCandidate = async () => {
        if (!candidateEmail.trim() || !candidateName.trim() || !createdExamId) {
            alert('Please specify candidate details and assessment.');
            return;
        }
        setIsSaving(true);
        try {
            const token = `tok_pilot_${Date.now().toString(36)}`;
            const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();

            await companyCandidateIntegrationService.onAssessmentAssigned({
                organizationId: orgId,
                candidateEmail,
                candidateName,
                examId: createdExamId,
                examTitle: assessmentTitle,
                token,
                expiresAt,
                actor: user?.name || 'Company Admin'
            });

            setAssignedToken(token);
            showToast('Candidate assigned & invitation dispatched!');
            setCurrentStep(11);
        } catch (e: any) {
            alert('Failed to invite candidate: ' + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleActivateWorkspace = async () => {
        setIsSaving(true);
        try {
            await db.updateOrganization(orgId, {
                status: 'APPROVED',
                plan: organization?.plan || 'CONTROLLED_PILOT'
            });
            await refreshOrganization();
            showToast('Workspace fully activated!');
            navigate('/dashboard', { replace: true });
        } catch (e: any) {
            alert('Failed to activate workspace: ' + e.message);
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-16">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
                <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-sm shadow-xs">
                            <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                            <h1 className="text-sm font-bold text-slate-900">Pilot Organization Onboarding Wizard</h1>
                            <p className="text-[11px] text-slate-500">{organization?.name || 'Company Setup'} • Step {currentStep} of 12</p>
                        </div>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => navigate('/dashboard')} className="text-xs">
                        Exit to Dashboard
                    </Button>
                </div>
            </header>

            {/* Stepper Indicator */}
            <div className="bg-white border-b border-slate-200 px-6 py-3 overflow-x-auto">
                <div className="max-w-5xl mx-auto flex items-center gap-2 text-xs">
                    {steps.map(s => {
                        const Icon = s.icon;
                        const isDone = s.id < currentStep;
                        const isCurrent = s.id === currentStep;
                        return (
                            <button
                                key={s.id}
                                onClick={() => setCurrentStep(s.id)}
                                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg whitespace-nowrap text-[11px] font-semibold transition-colors ${
                                    isCurrent 
                                        ? 'bg-blue-50 text-blue-700 border border-blue-200' 
                                        : isDone 
                                        ? 'text-emerald-700 hover:bg-slate-50' 
                                        : 'text-slate-400 hover:text-slate-600'
                                }`}
                            >
                                <Icon className={`w-3.5 h-3.5 ${isCurrent ? 'text-blue-600' : isDone ? 'text-emerald-600' : 'text-slate-400'}`} />
                                <span>{s.id}. {s.title}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Wizard Body */}
            <main className="max-w-3xl mx-auto px-6 pt-8">
                {toastMessage && (
                    <div className="mb-4 p-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-2">
                        <Check className="w-4 h-4" /> {toastMessage}
                    </div>
                )}

                <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-6">
                    {/* STEP 1: WELCOME */}
                    {currentStep === 1 && (
                        <div className="space-y-4 text-center py-4">
                            <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto shadow-xs border border-blue-100">
                                <Sparkles className="w-7 h-7" />
                            </div>
                            <h2 className="text-xl font-bold text-slate-900">Welcome to Sentinel AI Enterprise Pilot</h2>
                            <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
                                This guided onboarding wizard will help you configure your organization profile, connect your Bring-Your-Own-Email (BYOE) account, create your first dynamic assessment, and invite your initial candidate group in minutes.
                            </p>
                            <div className="pt-4">
                                <Button variant="primary" size="sm" onClick={() => setCurrentStep(2)}>
                                    Begin Setup <ArrowRight className="w-3.5 h-3.5 ml-1" />
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: PROFILE */}
                    {currentStep === 2 && (
                        <div className="space-y-4 text-xs">
                            <h3 className="text-base font-bold text-slate-900">Organization Profile Details</h3>
                            <p className="text-slate-500 text-[11px]">Ensure your registered company name and official contact address are up to date.</p>
                            
                            <div className="space-y-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Company / Organization Name *</label>
                                    <input type="text" value={orgName} onChange={e => setOrgName(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Website URL</label>
                                        <input type="text" value={website} onChange={e => setWebsite(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                    </div>
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Contact Phone</label>
                                        <input type="text" value={phone} onChange={e => setPhone(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                    </div>
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Corporate Address</label>
                                    <input type="text" value={address} onChange={e => setAddress(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                </div>
                            </div>

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(1)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={handleSaveProfile} disabled={isSaving}>Save & Continue <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 3: ADMIN VERIFY */}
                    {currentStep === 3 && (
                        <div className="space-y-4 text-xs">
                            <h3 className="text-base font-bold text-slate-900">Verify Administrator Account</h3>
                            <p className="text-slate-500 text-[11px]">Primary administrator credentials for managing team members and subscriptions.</p>

                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Administrator Name:</span>
                                    <span className="font-bold text-slate-900">{user?.name || organization?.authPersonName}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Email Address:</span>
                                    <span className="font-bold text-slate-900">{user?.email || organization?.email}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Role:</span>
                                    <span className="font-bold text-blue-600">{user?.role || 'COMPANY_HR'}</span>
                                </div>
                            </div>

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(2)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={() => setCurrentStep(4)}>Confirm & Next <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 4: BRANDING */}
                    {currentStep === 4 && (
                        <div className="space-y-4 text-xs">
                            <h3 className="text-base font-bold text-slate-900">Custom Branding</h3>
                            <p className="text-slate-500 text-[11px]">Set your logo URL to display on candidate invitation emails and test headers.</p>

                            <div className="space-y-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Company Logo URL (PNG/SVG)</label>
                                    <input type="text" value={logoUrl} onChange={e => setLogoUrl(e.target.value)} placeholder="https://company.com/logo.png" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                </div>
                            </div>

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(3)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={handleSaveBranding} disabled={isSaving}>Save & Continue <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 5: CONNECT EMAIL */}
                    {currentStep === 5 && (
                        <div className="space-y-4 text-xs">
                            <h3 className="text-base font-bold text-slate-900">Connect Organization Mailbox (BYOE)</h3>
                            <p className="text-slate-500 text-[11px]">Send assessment invites from your own approved business email address without third-party API costs.</p>

                            <div className="space-y-3">
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Sender Display Name *</label>
                                        <input type="text" value={emailSenderName} onChange={e => setEmailSenderName(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                    </div>
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Sender Email Address *</label>
                                        <input type="email" value={emailAddress} onChange={e => setEmailAddress(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Provider Method</label>
                                        <select value={emailProvider} onChange={e => setEmailProvider(e.target.value as any)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl">
                                            <option value="GMAIL_APP_PASSWORD">Gmail / Google Workspace (App Password)</option>
                                            <option value="CUSTOM_SMTP">Custom Enterprise SMTP</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">App Password / Secret *</label>
                                        <input type="password" value={smtpPassword} onChange={e => setSmtpPassword(e.target.value)} placeholder="••••••••••••••••" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                    </div>
                                </div>
                            </div>

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(4)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={handleSaveEmail} disabled={isSaving}>Save & Encrypt <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 6: TEST EMAIL */}
                    {currentStep === 6 && (
                        <div className="space-y-4 text-xs">
                            <h3 className="text-base font-bold text-slate-900">Send Test Email</h3>
                            <p className="text-slate-500 text-[11px]">Perform a real-time SMTP handshake and dispatch a test message to verify delivery.</p>

                            <div className="flex gap-2">
                                <input type="email" value={testRecipient} onChange={e => setTestRecipient(e.target.value)} placeholder="recipient@example.com" className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs" />
                                <Button variant="secondary" size="sm" onClick={handleSendTest} disabled={isSaving}>
                                    <Send className="w-3.5 h-3.5 mr-1" /> Send Test
                                </Button>
                            </div>

                            {testEmailResult && (
                                <div className={`p-3 rounded-xl border text-xs font-semibold ${testEmailResult.success ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                                    {testEmailResult.message}
                                </div>
                            )}

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(5)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={() => setCurrentStep(7)}>Next Step <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 7: PLAN CONFIRM */}
                    {currentStep === 7 && (
                        <div className="space-y-4 text-xs">
                            <h3 className="text-base font-bold text-slate-900">Approved Subscription Plan</h3>
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Selected Plan:</span>
                                    <span className="font-bold text-purple-700">{organization?.plan || 'CONTROLLED_PILOT'}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Assessments Quota:</span>
                                    <span className="font-bold text-slate-900">250 assessments</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Candidate Quota:</span>
                                    <span className="font-bold text-slate-900">1,000 candidates</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Live AI Proctoring:</span>
                                    <span className="font-bold text-emerald-600">Enabled</span>
                                </div>
                            </div>

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(6)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={() => setCurrentStep(8)}>Confirm Quotas <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 8: INVITE HR TEAM */}
                    {currentStep === 8 && (
                        <div className="space-y-4 text-xs">
                            <h3 className="text-base font-bold text-slate-900">Invite HR Team</h3>
                            <p className="text-slate-500 text-[11px]">Add recruiters or coordinators who will create tests and review submissions.</p>

                            <div className="flex gap-2">
                                <input type="text" placeholder="Recruiter Name" value={teamMemberName} onChange={e => setTeamMemberName(e.target.value)} className="w-1/3 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs" />
                                <input type="email" placeholder="recruiter@company.com" value={teamMemberEmail} onChange={e => setTeamMemberEmail(e.target.value)} className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs" />
                                <Button variant="secondary" size="sm" onClick={handleInviteTeam}><UserPlus className="w-3.5 h-3.5 mr-1" /> Add</Button>
                            </div>

                            {invitedStaff.length > 0 && (
                                <div className="divide-y divide-slate-100 bg-slate-50 p-3 rounded-xl border border-slate-200">
                                    {invitedStaff.map((s, i) => (
                                        <div key={i} className="py-1.5 flex justify-between">
                                            <span className="font-semibold text-slate-800">{s.name}</span>
                                            <span className="text-slate-500">{s.email}</span>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(7)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={() => setCurrentStep(9)}>Next Step <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 9: CREATE ASSESSMENT */}
                    {currentStep === 9 && (
                        <div className="space-y-4 text-xs">
                            <h3 className="text-base font-bold text-slate-900">Create Initial Assessment</h3>
                            <p className="text-slate-500 text-[11px]">Set up your first recruitment assessment test.</p>

                            <div className="space-y-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Assessment Title *</label>
                                    <input type="text" value={assessmentTitle} onChange={e => setAssessmentTitle(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Duration (Minutes)</label>
                                    <input type="number" value={durationMinutes} onChange={e => setDurationMinutes(Number(e.target.value))} className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                </div>
                            </div>

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(8)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={handleCreateAssessment} disabled={isSaving}>Create & Publish <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 10: INVITE CANDIDATE */}
                    {currentStep === 10 && (
                        <div className="space-y-4 text-xs">
                            <h3 className="text-base font-bold text-slate-900">Invite First Candidate</h3>
                            <p className="text-slate-500 text-[11px]">Assign the assessment to a pilot candidate or student.</p>

                            <div className="space-y-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Candidate Full Name *</label>
                                    <input type="text" value={candidateName} onChange={e => setCandidateName(e.target.value)} placeholder="e.g. Om Sonawane" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Candidate Email Address *</label>
                                    <input type="email" value={candidateEmail} onChange={e => setCandidateEmail(e.target.value)} placeholder="e.g. student@example.com" className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl" />
                                </div>
                            </div>

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(9)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={handleInviteCandidate} disabled={isSaving}>Dispatch Invitation <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 11: VERIFY PORTAL */}
                    {currentStep === 11 && (
                        <div className="space-y-4 text-xs text-center py-4">
                            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto border border-emerald-100">
                                <CheckCircle2 className="w-6 h-6" />
                            </div>
                            <h3 className="text-base font-bold text-slate-900">Candidate Portal Assignment Live</h3>
                            <p className="text-slate-500 text-[11px] max-w-md mx-auto">
                                The assessment has been linked in real time. The student can now access it at their unified Candidate Portal or via the direct secure start link.
                            </p>
                            {assignedToken && (
                                <div className="p-3 bg-slate-50 rounded-xl font-mono text-slate-700 break-all border border-slate-200">
                                    {window.location.origin}/start/{assignedToken}
                                </div>
                            )}

                            <div className="flex justify-between pt-4 border-t border-slate-100">
                                <Button variant="secondary" size="sm" onClick={() => setCurrentStep(10)}><ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back</Button>
                                <Button variant="primary" size="sm" onClick={() => setCurrentStep(12)}>Next: Final Activation <ArrowRight className="w-3.5 h-3.5 ml-1" /></Button>
                            </div>
                        </div>
                    )}

                    {/* STEP 12: ACTIVATE WORKSPACE */}
                    {currentStep === 12 && (
                        <div className="space-y-4 text-xs text-center py-4">
                            <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-2xl flex items-center justify-center mx-auto">
                                <ShieldCheck className="w-7 h-7" />
                            </div>
                            <h2 className="text-xl font-bold text-slate-900">Setup 100% Complete!</h2>
                            <p className="text-slate-600 text-xs max-w-md mx-auto leading-relaxed">
                                Your organization workspace is now configured, email channel verified, and first assessment pipeline active.
                            </p>
                            <div className="pt-4">
                                <Button variant="primary" size="sm" onClick={handleActivateWorkspace} disabled={isSaving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                                    Activate & Go to HR Dashboard <Check className="w-4 h-4 ml-1" />
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
};
