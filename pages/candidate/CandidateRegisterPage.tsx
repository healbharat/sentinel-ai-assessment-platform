import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCandidateAuth } from '../../contexts/CandidateAuthContext';
import { db } from '../../services/db';
import { Invitation } from '../../types';
import { Button } from '../../components/ui/Button';
import {
    ShieldCheck,
    User,
    Mail,
    Lock,
    Phone,
    GraduationCap,
    Sparkles,
    CheckCircle2,
    AlertCircle,
    ArrowRight,
    Eye,
    EyeOff,
    ChevronRight,
    FileText,
    Calendar,
    Award,
    Briefcase,
    Wifi
} from 'lucide-react';

export const CandidateRegisterPage: React.FC = () => {
    const navigate = useNavigate();
    const { register } = useCandidateAuth();

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [phone, setPhone] = useState('');
    const [college, setCollege] = useState('');
    const [degree, setDegree] = useState('');
    const [graduationYear, setGraduationYear] = useState('');
    const [skills, setSkills] = useState('');
    const [resumeUrl, setResumeUrl] = useState('');
    const [termsAccepted, setTermsAccepted] = useState(false);

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Real-time invitations lookup to detect pre-existing invites for entered email
    const [allInvites, setAllInvites] = useState<Invitation[]>([]);
    const [cloudSynced, setCloudSynced] = useState(false);

    useEffect(() => {
        const unsub = db.subscribeToInvitations((invites) => {
            setAllInvites(invites);
            setCloudSynced(true);
        }, undefined, true);
        return () => unsub();
    }, []);

    const matchingInvites = useMemo(() => {
        const clean = email.trim().toLowerCase();
        if (!clean || !clean.includes('@')) return [];
        return allInvites.filter(
            inv => (inv.candidateEmail || '').trim().toLowerCase() === clean && !inv.used
        );
    }, [email, allInvites]);

    const parsedSkills = useMemo(() => {
        return skills
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
            .slice(0, 8);
    }, [skills]);

    const passwordStrength = useMemo(() => {
        if (!password) return { score: 0, label: '', color: 'bg-slate-200' };
        let score = 0;
        if (password.length >= 6) score += 1;
        if (password.length >= 10) score += 1;
        if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
        if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

        if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-red-500' };
        if (score <= 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
        if (score === 3) return { score: 3, label: 'Good', color: 'bg-blue-500' };
        return { score: 4, label: 'Strong', color: 'bg-emerald-500' };
    }, [password]);

    const completionPercent = useMemo(() => {
        const checks = [
            Boolean(name.trim()),
            Boolean(email.trim() && email.includes('@')),
            Boolean(password.length >= 6 && password === confirmPassword),
            Boolean(college.trim() || degree.trim()),
            Boolean(parsedSkills.length > 0),
            termsAccepted
        ];
        const done = checks.filter(Boolean).length;
        return Math.round((done / checks.length) * 100);
    }, [name, email, password, confirmPassword, college, degree, parsedSkills, termsAccepted]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!name.trim()) {
            setError('Please provide your full legal name.');
            return;
        }
        if (!email.trim() || !email.includes('@')) {
            setError('Please provide a valid email address.');
            return;
        }
        if (password.length < 6) {
            setError('Password must be at least 6 characters long.');
            return;
        }
        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        if (!termsAccepted) {
            setError('You must accept the Terms of Service & Privacy Policy to create a candidate profile.');
            return;
        }

        setLoading(true);
        try {
            await register({
                name: name.trim(),
                email: email.trim().toLowerCase(),
                password,
                phone: phone.trim() || undefined,
                education: {
                    college: college.trim() || undefined,
                    degree: degree.trim() || undefined,
                    graduationYear: graduationYear.trim() || undefined
                },
                skills: skills ? skills.split(',').map(s => s.trim()).filter(Boolean) : [],
                resumeUrl: resumeUrl.trim() || undefined,
                termsAccepted
            });

            navigate('/candidate/verify-email');
        } catch (err: any) {
            setError(err?.message || 'Failed to create candidate account.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col justify-between">
            {/* Top Navigation Bar */}
            <header className="bg-white/95 backdrop-blur-xs border-b border-slate-200 sticky top-0 z-30">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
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
                                Candidate Portal 360°
                            </span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-4 text-xs text-slate-600">
                        <Link
                            to="/login"
                            className="hidden sm:inline-block text-slate-500 hover:text-slate-800 font-medium"
                        >
                            Organization sign in
                        </Link>
                        <div className="flex items-center gap-1.5">
                            <span className="hidden sm:inline">Already have an account?</span>
                            <Link
                                to="/candidate/login"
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
                    {/* Hero Intro */}
                    <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div>
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-2.5">
                                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                                <span>Unified Candidate Identity</span>
                            </div>
                            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                                Create your Candidate Account
                            </h1>
                            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-xl">
                                One personal Sentinel AI account to take proctored assessments, view published results, book interviews, and accept offers across all partner organizations.
                            </p>
                        </div>

                        {cloudSynced && (
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs text-slate-600 shadow-2xs self-start md:self-auto">
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                </span>
                                <span className="font-medium">Invitation Auto-Linking Active</span>
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        {/* Left Column: Registration Form */}
                        <div className="lg:col-span-7 bg-white py-7 px-6 sm:px-8 border border-slate-200 rounded-2xl shadow-xs">
                            {error && (
                                <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5">
                                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                                    <span>{error}</span>
                                </div>
                            )}

                            <form onSubmit={handleSubmit} className="space-y-6">
                                {/* Section 1: Personal & Account Info */}
                                <div>
                                    <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 mb-4">
                                        <span className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 font-bold text-[11px] flex items-center justify-center border border-blue-100">
                                            01
                                        </span>
                                        <h2 className="text-sm font-bold text-slate-900">
                                            Personal &amp; Account Details
                                        </h2>
                                    </div>

                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                Full Name <span className="text-red-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                                    <User className="w-4 h-4" />
                                                </div>
                                                <input
                                                    type="text"
                                                    required
                                                    value={name}
                                                    onChange={(e) => setName(e.target.value)}
                                                    placeholder="e.g. Om Sonawane"
                                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Email Address <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                                        <Mail className="w-4 h-4" />
                                                    </div>
                                                    <input
                                                        type="email"
                                                        required
                                                        value={email}
                                                        onChange={(e) => setEmail(e.target.value)}
                                                        placeholder="candidate@example.com"
                                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    />
                                                </div>
                                                <span className="text-[11px] text-slate-400 mt-1 block">
                                                    Use the email you received invitations at.
                                                </span>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Phone Number (Optional)
                                                </label>
                                                <div className="relative">
                                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                                        <Phone className="w-4 h-4" />
                                                    </div>
                                                    <input
                                                        type="tel"
                                                        value={phone}
                                                        onChange={(e) => setPhone(e.target.value)}
                                                        placeholder="+91 98765 43210"
                                                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        {/* Real-Time Invitation Auto-Detection Banner */}
                                        {matchingInvites.length > 0 && (
                                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5">
                                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                                <div>
                                                    <span className="font-bold block">
                                                        {matchingInvites.length} Pending Assessment Invitation{matchingInvites.length > 1 ? 's' : ''} Found!
                                                    </span>
                                                    <span className="text-[11px] text-emerald-700">
                                                        Complete registration with this email to automatically unlock{' '}
                                                        <strong>{matchingInvites[0].examTitle || 'your assigned assessment'}</strong>.
                                                    </span>
                                                </div>
                                            </div>
                                        )}

                                        {/* Password & Confirm */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Password <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                                        <Lock className="w-4 h-4" />
                                                    </div>
                                                    <input
                                                        type={showPassword ? 'text' : 'password'}
                                                        required
                                                        value={password}
                                                        onChange={(e) => setPassword(e.target.value)}
                                                        placeholder="Min 6 characters"
                                                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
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
                                                {password && (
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
                                                        <span className="text-[10px] font-semibold text-slate-500">
                                                            {passwordStrength.label}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                    Confirm Password <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                                        <Lock className="w-4 h-4" />
                                                    </div>
                                                    <input
                                                        type={showPassword ? 'text' : 'password'}
                                                        required
                                                        value={confirmPassword}
                                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                                        placeholder="Re-enter password"
                                                        className={`w-full pl-10 pr-4 py-2.5 bg-slate-50/60 border rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 transition-all ${
                                                            confirmPassword && confirmPassword !== password
                                                                ? 'border-red-300 focus:ring-red-500/20 focus:border-red-500'
                                                                : 'border-slate-200 focus:ring-blue-600/20 focus:border-blue-600'
                                                        }`}
                                                    />
                                                </div>
                                                {confirmPassword && confirmPassword !== password && (
                                                    <p className="mt-1.5 text-[11px] text-red-600 font-medium">
                                                        Passwords do not match
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Section 2: Education, Skills & Resume */}
                                <div className="pt-2 border-t border-slate-100">
                                    <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 mb-4">
                                        <span className="w-6 h-6 rounded-md bg-blue-50 text-blue-700 font-bold text-[11px] flex items-center justify-center border border-blue-100">
                                            02
                                        </span>
                                        <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                                            <span>Academic &amp; Skills Profile</span>
                                            <span className="text-[11px] font-normal text-slate-400">(Optional)</span>
                                        </h2>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div className="sm:col-span-2">
                                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                College / University
                                            </label>
                                            <input
                                                type="text"
                                                value={college}
                                                onChange={(e) => setCollege(e.target.value)}
                                                placeholder="e.g. Pune Institute of Computer Technology"
                                                className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                Graduation Year
                                            </label>
                                            <input
                                                type="text"
                                                value={graduationYear}
                                                onChange={(e) => setGraduationYear(e.target.value)}
                                                placeholder="2026"
                                                className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                Degree / Qualification
                                            </label>
                                            <input
                                                type="text"
                                                value={degree}
                                                onChange={(e) => setDegree(e.target.value)}
                                                placeholder="e.g. B.Tech Computer Science"
                                                className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                                Resume / Portfolio Link
                                            </label>
                                            <div className="relative">
                                                <FileText className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                                <input
                                                    type="url"
                                                    value={resumeUrl}
                                                    onChange={(e) => setResumeUrl(e.target.value)}
                                                    placeholder="https://drive.google.com/..."
                                                    className="w-full pl-9 pr-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-3">
                                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                            Primary Skills (Comma separated)
                                        </label>
                                        <input
                                            type="text"
                                            value={skills}
                                            onChange={(e) => setSkills(e.target.value)}
                                            placeholder="Python, React, TypeScript, SQL, Node.js"
                                            className="w-full px-3.5 py-2.5 bg-slate-50/60 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>
                                </div>

                                {/* Terms and conditions */}
                                <div className="pt-3 border-t border-slate-100">
                                    <label className="flex items-start gap-2.5 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={termsAccepted}
                                            onChange={(e) => setTermsAccepted(e.target.checked)}
                                            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                                        />
                                        <span className="text-xs text-slate-600 leading-relaxed">
                                            I agree to the <span className="text-blue-600 font-semibold">Terms of Service</span> and{' '}
                                            <span className="text-blue-600 font-semibold">Privacy Policy</span>. I acknowledge that proctored examinations may require webcam and microphone authorization.
                                        </span>
                                    </label>
                                </div>

                                {/* Submit Button */}
                                <Button
                                    type="submit"
                                    variant="primary"
                                    disabled={loading}
                                    className="w-full py-3 text-xs font-semibold flex items-center justify-center gap-2"
                                >
                                    {loading ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                            <span>Creating your candidate profile...</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>Create Candidate Profile</span>
                                            <ArrowRight className="w-4 h-4" />
                                        </>
                                    )}
                                </Button>
                            </form>
                        </div>

                        {/* Right Column: Live Candidate Card & 360° Portal Benefits */}
                        <aside className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
                            {/* Live Candidate Profile Preview */}
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5">
                                <div className="flex items-center justify-between mb-3.5">
                                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                        Live Candidate Passport
                                    </span>
                                    <span className="text-[11px] font-bold text-blue-600">
                                        {completionPercent}% Ready
                                    </span>
                                </div>

                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                                    <div className="flex items-center gap-3">
                                        <div className="w-11 h-11 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-base shrink-0 shadow-xs">
                                            {String(name.trim() || email.trim() || 'C').charAt(0).toUpperCase()}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="font-bold text-sm text-slate-900 truncate">
                                                {name.trim() || 'Your Full Name'}
                                            </p>
                                            <p className="text-xs text-slate-500 truncate">
                                                {email.trim() || 'candidate@example.com'}
                                            </p>
                                        </div>
                                    </div>

                                    {(college.trim() || degree.trim() || graduationYear.trim()) && (
                                        <div className="pt-2.5 border-t border-slate-200/70 text-[11px] text-slate-600 flex items-center gap-1.5">
                                            <GraduationCap className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                            <span className="truncate">
                                                {[degree.trim(), college.trim(), graduationYear.trim()].filter(Boolean).join(' • ')}
                                            </span>
                                        </div>
                                    )}

                                    {parsedSkills.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 pt-1">
                                            {parsedSkills.map((skill, idx) => (
                                                <span
                                                    key={idx}
                                                    className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700"
                                                >
                                                    {skill}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="mt-3.5 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-blue-600 rounded-full transition-all duration-300"
                                        style={{ width: `${completionPercent}%` }}
                                    />
                                </div>
                            </div>

                            {/* Single Account 360° Benefits */}
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-3.5">
                                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                                    One Account • Complete Lifecycle
                                </h3>
                                <div className="space-y-3 text-xs">
                                    <div className="flex items-start gap-2.5">
                                        <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                                            <Award className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-slate-800">Multi-Organization Assessments</p>
                                            <p className="text-[11px] text-slate-500">
                                                Take exams from companies, colleges, and training centers using one verified login.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5">
                                        <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                                            <Calendar className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-slate-800">Self-Service Interview Booking</p>
                                            <p className="text-[11px] text-slate-500">
                                                Reserve interview slots in real time with instant calendar confirmation.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-start gap-2.5">
                                        <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                                            <Briefcase className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-slate-800">Offers, Documents &amp; Onboarding</p>
                                            <p className="text-[11px] text-slate-500">
                                                Accept official offer letters, upload verification documents, and complete Day-1 tasks.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="px-4 py-3 rounded-xl bg-slate-100/80 border border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between">
                                <span>Protected by Firebase Auth</span>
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
