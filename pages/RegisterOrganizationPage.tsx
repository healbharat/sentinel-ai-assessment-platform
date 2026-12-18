import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
    ShieldCheck,
    Building2,
    GraduationCap,
    BookOpen,
    Mail,
    Phone,
    User,
    Lock,
    Globe,
    MapPin,
    Check,
    CheckCircle2,
    AlertCircle,
    AlertTriangle,
    ArrowRight,
    Briefcase,
    ChevronRight,
    Eye,
    EyeOff,
    Sparkles,
    Clock,
    Wifi
} from 'lucide-react';
import { registerPublicOrganization, PublicOrgRegistrationForm } from '../services/authService';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../services/db';
import { GlobalSystemConfig, Organization } from '../types';
import { Button } from '../components/ui/Button';

export const RegisterOrganizationPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { refreshOrganization } = useAuth();

    const initialType = (searchParams.get('type')?.toUpperCase() || 'COMPANY') as 'COMPANY' | 'COLLEGE' | 'TRAINING_CENTER';
    const [selectedType, setSelectedType] = useState<'COMPANY' | 'COLLEGE' | 'TRAINING_CENTER'>(
        ['COMPANY', 'COLLEGE', 'TRAINING_CENTER'].includes(initialType) ? initialType : 'COMPANY'
    );

    const [form, setForm] = useState<PublicOrgRegistrationForm>({
        name: '',
        type: selectedType,
        email: '',
        phone: '',
        authPersonName: '',
        authPersonDesignation: '',
        address: '',
        city: '',
        state: '',
        country: 'India',
        website: '',
        registrationNumber: '',
        registrationProofUrl: '',
        logoUrl: '',
        password: '',
        termsAccepted: false
    });

    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [logoLoadError, setLogoLoadError] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Real-time Firestore state
    const [existingOrgs, setExistingOrgs] = useState<Organization[]>([]);
    const [systemConfig, setSystemConfig] = useState<GlobalSystemConfig | null>(null);
    const [cloudConnected, setCloudConnected] = useState(false);

    useEffect(() => {
        setForm(prev => ({ ...prev, type: selectedType }));
    }, [selectedType]);

    useEffect(() => {
        setLogoLoadError(false);
    }, [form.logoUrl]);

    useEffect(() => {
        const unsubOrgs = db.subscribeToOrganizations((orgs) => {
            setExistingOrgs(orgs);
            setCloudConnected(true);
        });
        const unsubCfg = db.subscribeToSystemConfig((cfg) => {
            setSystemConfig(cfg);
            setCloudConnected(true);
        });
        return () => {
            unsubOrgs();
            unsubCfg();
        };
    }, []);

    // Real-time email conflict & domain check
    const emailStatus = useMemo(() => {
        const clean = form.email.trim().toLowerCase();
        if (!clean || !clean.includes('@')) return null;

        const conflict = existingOrgs.find(o => (o.email || '').trim().toLowerCase() === clean);
        if (conflict) {
            return {
                type: 'error' as const,
                message: `An organization (${conflict.name}) is already registered with this email.`
            };
        }

        const domain = clean.split('@')[1] || '';
        const freeDomains = new Set(['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com']);
        if (freeDomains.has(domain)) {
            return {
                type: 'info' as const,
                message: 'Tip: Using an official work or institutional email speeds up verification.'
            };
        }

        return {
            type: 'available' as const,
            message: 'Work email is available for registration.'
        };
    }, [form.email, existingOrgs]);

    // Real-time password strength
    const passwordStrength = useMemo(() => {
        const p = form.password;
        if (!p) return { score: 0, label: '', color: 'bg-slate-200' };
        let score = 0;
        if (p.length >= 6) score += 1;
        if (p.length >= 10) score += 1;
        if (/[A-Z]/.test(p) && /[a-z]/.test(p)) score += 1;
        if (/\d/.test(p) || /[^A-Za-z0-9]/.test(p)) score += 1;

        if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-red-500' };
        if (score <= 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
        if (score === 3) return { score: 3, label: 'Good', color: 'bg-blue-500' };
        return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
    }, [form.password]);

    // Real-time section completion tracker
    const completion = useMemo(() => {
        const s1 = Boolean(form.name.trim() && form.email.trim() && form.phone.trim() && emailStatus?.type !== 'error');
        const s2 = Boolean(form.authPersonName.trim() && form.authPersonDesignation.trim());
        const s3 = Boolean(form.address.trim() && form.city.trim() && form.state.trim() && form.country.trim());
        const s4 = Boolean(form.password.length >= 6 && form.password === confirmPassword && form.termsAccepted);
        const doneCount = [s1, s2, s3, s4].filter(Boolean).length;
        return {
            s1,
            s2,
            s3,
            s4,
            percent: Math.round((doneCount / 4) * 100)
        };
    }, [form, confirmPassword, emailStatus]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            const checked = (e.target as HTMLInputElement).checked;
            setForm(prev => ({ ...prev, [name]: checked }));
        } else {
            setForm(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (systemConfig && systemConfig.publicRegistrationAllowed === false) {
            setError('Public organization registration is currently paused by the platform administrator.');
            return;
        }
        if (emailStatus?.type === 'error') {
            setError(emailStatus.message);
            return;
        }
        if (!form.termsAccepted) {
            setError('Please accept the Terms of Service and Privacy Policy to continue.');
            return;
        }
        if (form.password.length < 6) {
            setError('Password must be at least 6 characters in length.');
            return;
        }
        if (form.password !== confirmPassword) {
            setError('Passwords do not match. Please verify your password.');
            return;
        }

        setLoading(true);
        try {
            await registerPublicOrganization(form);
            await refreshOrganization();
            navigate('/organization-status', { replace: true });
        } catch (err: any) {
            setError(err.message || 'Registration failed. Please review your details and try again.');
        } finally {
            setLoading(false);
        }
    };

    const registrationDisabled = systemConfig ? systemConfig.publicRegistrationAllowed === false : false;
    const categoryLabel = selectedType === 'COMPANY' ? 'Company' : selectedType === 'COLLEGE' ? 'College / University' : 'Training Center';

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col justify-between">
            {/* Header / Navbar */}
            <header className="bg-white/95 backdrop-blur-xs border-b border-slate-200 sticky top-0 z-30">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                                Sentinel<span className="text-blue-600">AI</span>
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-xs font-medium text-slate-500">
                                Organization Onboarding
                            </span>
                        </div>
                    </Link>
                    <div className="flex items-center gap-4 text-xs text-slate-600">
                        <Link
                            to="/candidate/register"
                            className="hidden sm:inline-block text-slate-500 hover:text-slate-800 font-medium"
                        >
                            Student signup
                        </Link>
                        <div className="flex items-center gap-1.5">
                            <span className="hidden sm:inline">Already registered?</span>
                            <Link
                                to="/login"
                                className="font-semibold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-0.5"
                            >
                                <span>Sign in</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
                <div className="max-w-6xl mx-auto">
                    {/* Page Intro */}
                    <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div>
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-semibold mb-2.5">
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Dedicated Multi-Tenant Workspace</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                                Create your organization account
                            </h1>
                            <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
                                Set up your isolated workspace to conduct AI-proctored assessments, schedule interviews, and manage candidate onboarding.
                            </p>
                        </div>

                        {cloudConnected && (
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs text-slate-600 shadow-2xs self-start md:self-auto">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                </span>
                                <span className="font-medium">Live Verification Ready</span>
                            </div>
                        )}
                    </div>

                    {registrationDisabled && (
                        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2.5">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>Public organization self-registration is currently invite-only. Please contact platform support to provision a workspace.</span>
                        </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        {/* Left / Main Form Column */}
                        <div className="lg:col-span-8 space-y-6">
                            {/* Organization Category Selection */}
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6">
                                <div className="flex items-center justify-between mb-3.5">
                                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                                        1. Organization Category
                                    </label>
                                    <span className="text-[11px] text-slate-400 font-medium">
                                        Configures default workflows
                                    </span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                    {/* Card 1: Company */}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedType('COMPANY')}
                                        className={`w-full cursor-pointer rounded-xl p-4 border-2 transition-all text-left flex flex-col justify-between min-h-[132px] ${
                                            selectedType === 'COMPANY'
                                                ? 'bg-blue-50/70 border-blue-600 shadow-xs ring-2 ring-blue-600/15'
                                                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between w-full mb-3">
                                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                                                selectedType === 'COMPANY' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                                            }`}>
                                                <Building2 className="w-4 h-4" />
                                            </div>
                                            {selectedType === 'COMPANY' ? (
                                                <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                                                    <Check className="w-3 h-3 stroke-[3]" />
                                                </div>
                                            ) : (
                                                <div className="w-5 h-5 rounded-full border-2 border-slate-300" />
                                            )}
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-slate-900 text-sm">Company</h3>
                                            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                                Technical hiring & coding evaluations
                                            </p>
                                        </div>
                                    </button>

                                    {/* Card 2: College / University */}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedType('COLLEGE')}
                                        className={`w-full cursor-pointer rounded-xl p-4 border-2 transition-all text-left flex flex-col justify-between min-h-[132px] ${
                                            selectedType === 'COLLEGE'
                                                ? 'bg-blue-50/70 border-blue-600 shadow-xs ring-2 ring-blue-600/15'
                                                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between w-full mb-3">
                                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                                                selectedType === 'COLLEGE' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                                            }`}>
                                                <GraduationCap className="w-4 h-4" />
                                            </div>
                                            {selectedType === 'COLLEGE' ? (
                                                <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                                                    <Check className="w-3 h-3 stroke-[3]" />
                                                </div>
                                            ) : (
                                                <div className="w-5 h-5 rounded-full border-2 border-slate-300" />
                                            )}
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-slate-900 text-sm">College / University</h3>
                                            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                                Academic exams & campus placements
                                            </p>
                                        </div>
                                    </button>

                                    {/* Card 3: Training Center */}
                                    <button
                                        type="button"
                                        onClick={() => setSelectedType('TRAINING_CENTER')}
                                        className={`w-full cursor-pointer rounded-xl p-4 border-2 transition-all text-left flex flex-col justify-between min-h-[132px] ${
                                            selectedType === 'TRAINING_CENTER'
                                                ? 'bg-blue-50/70 border-blue-600 shadow-xs ring-2 ring-blue-600/15'
                                                : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between w-full mb-3">
                                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors ${
                                                selectedType === 'TRAINING_CENTER' ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                                            }`}>
                                                <BookOpen className="w-4 h-4" />
                                            </div>
                                            {selectedType === 'TRAINING_CENTER' ? (
                                                <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center">
                                                    <Check className="w-3 h-3 stroke-[3]" />
                                                </div>
                                            ) : (
                                                <div className="w-5 h-5 rounded-full border-2 border-slate-300" />
                                            )}
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-slate-900 text-sm">Training Center</h3>
                                            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                                                Batch certifications & skill tests
                                            </p>
                                        </div>
                                    </button>
                                </div>
                            </div>

                            {/* Form Card */}
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8">
                                {error && (
                                    <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                                        <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <form onSubmit={handleSubmit} className="space-y-8">
                                    {/* Section: Organization Details */}
                                    <div>
                                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
                                            <div className="flex items-center gap-2">
                                                <span className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 font-bold text-[11px] flex items-center justify-center border border-blue-100">
                                                    01
                                                </span>
                                                <h4 className="text-sm font-bold text-slate-900">
                                                    Organization details
                                                </h4>
                                            </div>
                                            {completion.s1 && (
                                                <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                                                </span>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="sm:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Legal organization name <span className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    name="name"
                                                    value={form.name}
                                                    onChange={handleChange}
                                                    placeholder="e.g. Acme Software Labs Pvt Ltd / St. Xavier's University"
                                                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Official work email <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                    <input
                                                        type="email"
                                                        required
                                                        name="email"
                                                        value={form.email}
                                                        onChange={handleChange}
                                                        placeholder="hr@organization.com"
                                                        className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/60 border rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                                                            emailStatus?.type === 'error'
                                                                ? 'border-red-300 focus:ring-red-500/20 focus:border-red-500'
                                                                : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                                                        }`}
                                                    />
                                                </div>
                                                {emailStatus && (
                                                    <p className={`mt-1.5 text-[11px] font-medium flex items-center gap-1 ${
                                                        emailStatus.type === 'error'
                                                            ? 'text-red-600'
                                                            : emailStatus.type === 'info'
                                                                ? 'text-amber-600'
                                                                : 'text-emerald-600'
                                                    }`}>
                                                        {emailStatus.type === 'error' ? <AlertCircle className="w-3 h-3 shrink-0" /> :
                                                         emailStatus.type === 'info' ? <AlertTriangle className="w-3 h-3 shrink-0" /> :
                                                         <CheckCircle2 className="w-3 h-3 shrink-0" />}
                                                        <span>{emailStatus.message}</span>
                                                    </p>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Contact phone number <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                    <input
                                                        type="tel"
                                                        required
                                                        name="phone"
                                                        value={form.phone}
                                                        onChange={handleChange}
                                                        placeholder="+91 98765 43210"
                                                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Official website URL (optional)
                                                </label>
                                                <div className="relative">
                                                    <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                    <input
                                                        type="url"
                                                        name="website"
                                                        value={form.website}
                                                        onChange={handleChange}
                                                        placeholder="https://organization.com"
                                                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Logo image URL (optional)
                                                </label>
                                                <input
                                                    type="url"
                                                    name="logoUrl"
                                                    value={form.logoUrl}
                                                    onChange={handleChange}
                                                    placeholder="https://.../logo.png"
                                                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Section: Authorized Representative */}
                                    <div>
                                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
                                            <div className="flex items-center gap-2">
                                                <span className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 font-bold text-[11px] flex items-center justify-center border border-blue-100">
                                                    02
                                                </span>
                                                <h4 className="text-sm font-bold text-slate-900">
                                                    Authorized representative
                                                </h4>
                                            </div>
                                            {completion.s2 && (
                                                <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                                                </span>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Representative name <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                    <input
                                                        type="text"
                                                        required
                                                        name="authPersonName"
                                                        value={form.authPersonName}
                                                        onChange={handleChange}
                                                        placeholder="e.g. Dr. Rajesh Sharma / Priya Nair"
                                                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Official designation / title <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                    <input
                                                        type="text"
                                                        required
                                                        name="authPersonDesignation"
                                                        value={form.authPersonDesignation}
                                                        onChange={handleChange}
                                                        placeholder="e.g. Head of Talent / Dean of Academics"
                                                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Section: Location & Registration Verification */}
                                    <div>
                                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
                                            <div className="flex items-center gap-2">
                                                <span className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 font-bold text-[11px] flex items-center justify-center border border-blue-100">
                                                    03
                                                </span>
                                                <h4 className="text-sm font-bold text-slate-900">
                                                    Location & registration details
                                                </h4>
                                            </div>
                                            {completion.s3 && (
                                                <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                                                </span>
                                            )}
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                            <div className="sm:col-span-3">
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Head office / campus address <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                    <input
                                                        type="text"
                                                        required
                                                        name="address"
                                                        value={form.address}
                                                        onChange={handleChange}
                                                        placeholder="Building, street address, or tech park landmark"
                                                        className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    City <span className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    name="city"
                                                    value={form.city}
                                                    onChange={handleChange}
                                                    placeholder="e.g. Bengaluru"
                                                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    State <span className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    name="state"
                                                    value={form.state}
                                                    onChange={handleChange}
                                                    placeholder="e.g. Karnataka"
                                                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                />
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Country <span className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    name="country"
                                                    value={form.country}
                                                    onChange={handleChange}
                                                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                />
                                            </div>

                                            <div className="sm:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Registration / accreditation no. (optional)
                                                </label>
                                                <input
                                                    type="text"
                                                    name="registrationNumber"
                                                    value={form.registrationNumber}
                                                    onChange={handleChange}
                                                    placeholder="CIN, AISHE, ISO, or trade license number"
                                                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                />
                                            </div>

                                            <div className="sm:col-span-1">
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Verification doc URL (optional)
                                                </label>
                                                <input
                                                    type="url"
                                                    name="registrationProofUrl"
                                                    value={form.registrationProofUrl}
                                                    onChange={handleChange}
                                                    placeholder="https://.../cert.pdf"
                                                    className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Section: Account Password & Terms */}
                                    <div>
                                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-5">
                                            <div className="flex items-center gap-2">
                                                <span className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 font-bold text-[11px] flex items-center justify-center border border-blue-100">
                                                    04
                                                </span>
                                                <h4 className="text-sm font-bold text-slate-900">
                                                    Administrator security & terms
                                                </h4>
                                            </div>
                                            {completion.s4 && (
                                                <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                                                </span>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Create password <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                    <input
                                                        type={showPassword ? 'text' : 'password'}
                                                        required
                                                        name="password"
                                                        value={form.password}
                                                        onChange={handleChange}
                                                        placeholder="Minimum 6 characters"
                                                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowPassword(p => !p)}
                                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                                    >
                                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                    </button>
                                                </div>
                                                {form.password && (
                                                    <div className="mt-2 flex items-center gap-2">
                                                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden flex gap-0.5">
                                                            {[1, 2, 3, 4].map(step => (
                                                                <div
                                                                    key={step}
                                                                    className={`flex-1 rounded-full transition-colors ${
                                                                        passwordStrength.score >= step ? passwordStrength.color : 'bg-slate-200'
                                                                    }`}
                                                                />
                                                            ))}
                                                        </div>
                                                        <span className="text-[11px] font-semibold text-slate-500">
                                                            {passwordStrength.label}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Confirm password <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                                    <input
                                                        type={showPassword ? 'text' : 'password'}
                                                        required
                                                        value={confirmPassword}
                                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                                        placeholder="Re-enter password"
                                                        className={`w-full pl-10 pr-3.5 py-2.5 bg-slate-50/60 border rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                                                            confirmPassword && confirmPassword !== form.password
                                                                ? 'border-red-300 focus:ring-red-500/20 focus:border-red-500'
                                                                : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                                                        }`}
                                                    />
                                                </div>
                                                {confirmPassword && confirmPassword !== form.password && (
                                                    <p className="mt-1.5 text-[11px] text-red-600 font-medium">
                                                        Passwords do not match
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="mt-5 pt-4 border-t border-slate-100">
                                            <label className="flex items-start gap-2.5 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    name="termsAccepted"
                                                    checked={form.termsAccepted}
                                                    onChange={handleChange}
                                                    className="mt-1 w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                                                />
                                                <span className="text-xs text-slate-600 leading-relaxed">
                                                    I confirm that I am authorized to register this organization, and I agree to Sentinel AI&apos;s{' '}
                                                    <span className="text-blue-600 font-semibold hover:underline">Terms of Service</span> and{' '}
                                                    <span className="text-blue-600 font-semibold hover:underline">Privacy Policy</span>.
                                                </span>
                                            </label>
                                        </div>
                                    </div>

                                    {/* Submit Button */}
                                    <div className="pt-2">
                                        <Button
                                            type="submit"
                                            variant="primary"
                                            disabled={loading || registrationDisabled || emailStatus?.type === 'error'}
                                            className="w-full py-3 px-6 text-sm flex items-center justify-center gap-2"
                                        >
                                            {loading ? (
                                                <>
                                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                    <span>Provisioning workspace...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span>Submit organization registration</span>
                                                    <ArrowRight className="w-4 h-4" />
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                </form>
                            </div>
                        </div>

                        {/* Right Sticky Live Preview & Progress Column */}
                        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
                            {/* Live Workspace Card Preview */}
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                        Live Workspace Preview
                                    </span>
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                        {categoryLabel}
                                    </span>
                                </div>

                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-3.5">
                                    {form.logoUrl && !logoLoadError ? (
                                        <img
                                            src={form.logoUrl}
                                            alt="Organization Logo"
                                            onError={() => setLogoLoadError(true)}
                                            className="w-11 h-11 rounded-xl object-cover border border-slate-200 bg-white shrink-0"
                                        />
                                    ) : (
                                        <div className="w-11 h-11 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-base shrink-0 shadow-xs">
                                            {String(form.name.trim() || 'S').charAt(0).toUpperCase()}
                                        </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold text-sm text-slate-900 truncate">
                                            {form.name.trim() || 'Your Organization Name'}
                                        </p>
                                        <p className="text-xs text-slate-500 truncate mt-0.5">
                                            {form.city.trim() && form.country.trim()
                                                ? `${form.city.trim()}, ${form.country.trim()}`
                                                : form.email.trim() || 'workspace@organization.com'}
                                        </p>
                                    </div>
                                </div>

                                {/* Real-Time Completion Meter */}
                                <div className="mt-4 pt-4 border-t border-slate-100">
                                    <div className="flex items-center justify-between text-xs mb-1.5">
                                        <span className="font-semibold text-slate-700">Application Readiness</span>
                                        <span className="font-bold text-blue-600">{completion.percent}%</span>
                                    </div>
                                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-blue-600 rounded-full transition-all duration-300"
                                            style={{ width: `${completion.percent}%` }}
                                        />
                                    </div>
                                    <ul className="mt-3.5 space-y-2 text-xs">
                                        {[
                                            { label: 'Organization profile & email', done: completion.s1 },
                                            { label: 'Authorized representative', done: completion.s2 },
                                            { label: 'Location & registration info', done: completion.s3 },
                                            { label: 'Password & policy consent', done: completion.s4 }
                                        ].map((item, idx) => (
                                            <li key={idx} className="flex items-center gap-2">
                                                <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${item.done ? 'text-emerald-500' : 'text-slate-300'}`} />
                                                <span className={item.done ? 'text-slate-800 font-medium' : 'text-slate-400'}>
                                                    {item.label}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            </div>

                            {/* What Happens Next Timeline */}
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
                                <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3.5 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                                    What happens after submission
                                </h5>
                                <div className="space-y-3.5 text-xs">
                                    <div className="flex items-start gap-2.5">
                                        <span className="w-5 h-5 rounded-full bg-blue-50 text-blue-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                                            1
                                        </span>
                                        <div>
                                            <p className="font-semibold text-slate-800">Admin Verification</p>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                Platform Super Admin reviews your organization details within 24 hours.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5">
                                        <span className="w-5 h-5 rounded-full bg-teal-50 text-teal-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                                            2
                                        </span>
                                        <div>
                                            <p className="font-semibold text-slate-800">Workspace & Email Setup</p>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                Connect your Gmail, Outlook, or custom SMTP mailbox in the Setup Wizard.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5">
                                        <span className="w-5 h-5 rounded-full bg-purple-50 text-purple-700 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                                            3
                                        </span>
                                        <div>
                                            <p className="font-semibold text-slate-800">Invite & Assess Candidates</p>
                                            <p className="text-[11px] text-slate-500 mt-0.5">
                                                Publish multi-round proctored exams and track candidates in real time.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="px-4 py-3 rounded-xl bg-slate-100/80 border border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between">
                                <span>{existingOrgs.length} organizations onboarded</span>
                                <span className="flex items-center gap-1 text-emerald-600 font-semibold">
                                    <Wifi className="w-3 h-3" /> Real-time sync
                                </span>
                            </div>
                        </aside>
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
                <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform. All rights reserved.</p>
            </footer>
        </div>
    );
};
