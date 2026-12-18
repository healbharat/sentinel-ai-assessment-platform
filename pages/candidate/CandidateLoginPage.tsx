import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useCandidateAuth } from '../../contexts/CandidateAuthContext';
import { db } from '../../services/db';
import { GlobalSystemConfig, Invitation } from '../../types';
import { Button } from '../../components/ui/Button';
import {
    ShieldCheck,
    Mail,
    Lock,
    AlertCircle,
    AlertTriangle,
    ArrowRight,
    GraduationCap,
    CheckCircle2,
    ChevronRight,
    Eye,
    EyeOff,
    Calendar,
    Award,
    Briefcase,
    Wifi,
    WifiOff,
    Sparkles
} from 'lucide-react';

export const CandidateLoginPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useCandidateAuth();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [capsLockOn, setCapsLockOn] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Real-Time Firestore States
    const [systemConfig, setSystemConfig] = useState<GlobalSystemConfig | null>(null);
    const [invitations, setInvitations] = useState<Invitation[]>([]);
    const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const [cloudSynced, setCloudSynced] = useState(false);

    const from = (location.state as any)?.from?.pathname || '/candidate/dashboard';

    useEffect(() => {
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    useEffect(() => {
        const unsubCfg = db.subscribeToSystemConfig((cfg) => {
            setSystemConfig(cfg);
            setCloudSynced(true);
        });
        const unsubInv = db.subscribeToInvitations((invs) => {
            setInvitations(invs);
            setCloudSynced(true);
        }, undefined, true);
        return () => {
            unsubCfg();
            unsubInv();
        };
    }, []);

    const activeInvitesForEmail = useMemo(() => {
        const clean = email.trim().toLowerCase();
        if (!clean || !clean.includes('@')) return [];
        return invitations.filter(
            i => (i.candidateEmail || '').trim().toLowerCase() === clean && !i.used
        );
    }, [email, invitations]);

    const handlePasswordKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (typeof e.getModifierState === 'function') {
            setCapsLockOn(e.getModifierState('CapsLock'));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!email.trim() || !email.includes('@')) {
            setError('Please enter a valid email address.');
            return;
        }
        if (!password) {
            setError('Please enter your password.');
            return;
        }

        setLoading(true);
        try {
            await login(email.trim().toLowerCase(), password);
            navigate(from, { replace: true });
        } catch (err: any) {
            setError(err?.message || 'Invalid email or password.');
        } finally {
            setLoading(false);
        }
    };

    const announcement = systemConfig?.activeAnnouncementBanner;

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans selection:bg-blue-100 selection:text-blue-900">
            {/* Real-Time Announcement Banner */}
            {announcement?.enabled && announcement.text && (
                <div className={`px-4 py-2 text-xs font-medium text-center flex items-center justify-center gap-2 border-b ${
                    announcement.type === 'critical'
                        ? 'bg-red-600 text-white border-red-700'
                        : announcement.type === 'warning'
                            ? 'bg-amber-50 text-amber-900 border-amber-200'
                            : 'bg-blue-600 text-white border-blue-700'
                }`}>
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>{announcement.text}</span>
                </div>
            )}

            {/* Top Navigation Bar */}
            <header className="bg-white border-b border-slate-200 px-6 py-4">
                <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
                    <Link to="/" className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <span className="text-lg font-bold text-slate-900 block leading-tight">
                                Sentinel<span className="text-blue-600">AI</span>
                            </span>
                            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                                Candidate Portal 360°
                            </span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                        <Link
                            to="/login"
                            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold transition-colors"
                        >
                            Organization Sign In
                        </Link>
                        <div className="flex items-center gap-1.5">
                            <span className="hidden sm:inline">New candidate?</span>
                            <Link
                                to="/candidate/register"
                                className="font-bold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1"
                            >
                                Register here <ChevronRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="flex-1 flex items-center justify-center p-6 md:p-12">
                <div className="max-w-4xl w-full grid md:grid-cols-12 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    {/* Left Column: Candidate Portal Highlights */}
                    <div className="md:col-span-5 bg-gradient-to-b from-blue-50/70 via-slate-50 to-white p-8 md:p-10 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
                        <div>
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-100/70 text-blue-700 text-xs font-semibold mb-6">
                                <GraduationCap className="w-3.5 h-3.5" />
                                <span>Candidate Lifecycle 360°</span>
                            </div>

                            <h2 className="text-2xl font-bold text-slate-900 tracking-tight mb-3">
                                Your unified career portal
                            </h2>
                            <p className="text-sm text-slate-600 leading-relaxed mb-8">
                                Access all assigned assessments, published scorecards, interview slots, official offer letters, and onboarding tasks with one verified login.
                            </p>

                            <div className="space-y-4">
                                <div className="flex items-start gap-3">
                                    <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-xs flex-shrink-0 mt-0.5">
                                        <Award className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800">Verified Assessments</p>
                                        <p className="text-[11px] text-slate-500">Auto-saved exams with instant session recovery</p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-teal-600 shadow-xs flex-shrink-0 mt-0.5">
                                        <Calendar className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800">Real-Time Interview Booking</p>
                                        <p className="text-[11px] text-slate-500">Reserve exclusive slots across hiring teams</p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-purple-600 shadow-xs flex-shrink-0 mt-0.5">
                                        <Briefcase className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800">Offers &amp; Onboarding</p>
                                        <p className="text-[11px] text-slate-500">E-sign offers &amp; track document verification</p>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Live Connectivity Footer */}
                        <div className="mt-8 pt-5 border-t border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                            <span>Single Identity Auth</span>
                            {!isOnline ? (
                                <span className="text-red-600 font-semibold flex items-center gap-1">
                                    <WifiOff className="w-3.5 h-3.5" /> Offline
                                </span>
                            ) : cloudSynced ? (
                                <span className="text-emerald-600 font-semibold flex items-center gap-1.5">
                                    <span className="relative flex h-2 w-2">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                                    </span>
                                    Live Cloud Sync
                                </span>
                            ) : (
                                <span className="text-blue-600 font-semibold flex items-center gap-1">
                                    <Wifi className="w-3.5 h-3.5 animate-pulse" /> Connecting...
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Login Form */}
                    <div className="md:col-span-7 p-8 md:p-10 flex flex-col justify-center">
                        <div className="mb-6">
                            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                                Candidate Portal Login
                            </h1>
                            <p className="text-xs text-slate-500 mt-1">
                                Sign in with your registered candidate email and password.
                            </p>
                        </div>

                        {error && (
                            <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
                                <span>{error}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Email Address
                                </label>
                                <div className="relative">
                                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="email"
                                        required
                                        autoComplete="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="candidate@example.com"
                                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                                    />
                                </div>
                                {activeInvitesForEmail.length > 0 && (
                                    <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] flex items-center gap-2">
                                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                        <span>
                                            <strong>{activeInvitesForEmail.length}</strong> active assessment invitation{activeInvitesForEmail.length > 1 ? 's' : ''} ready in your portal.
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label className="block text-xs font-semibold text-slate-700">
                                        Password
                                    </label>
                                    <Link
                                        to="/candidate/forgot-password"
                                        className="text-xs text-blue-600 hover:text-blue-700 hover:underline font-medium"
                                    >
                                        Forgot password?
                                    </Link>
                                </div>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        onKeyUp={handlePasswordKeyEvent}
                                        onKeyDown={handlePasswordKeyEvent}
                                        placeholder="••••••••••••"
                                        className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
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
                                {capsLockOn && (
                                    <p className="mt-1.5 text-[11px] text-amber-600 font-medium flex items-center gap-1">
                                        <AlertTriangle className="w-3 h-3" />
                                        Caps Lock is turned on
                                    </p>
                                )}
                            </div>

                            <Button
                                type="submit"
                                variant="primary"
                                disabled={loading || !isOnline}
                                className="w-full mt-2 py-2.5 text-sm font-semibold flex items-center justify-center gap-2"
                            >
                                {loading ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                        <span>Verifying credentials...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Sign In to Candidate Portal</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </>
                                )}
                            </Button>
                        </form>

                        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
                            <div>
                                <p className="text-xs text-slate-500">
                                    Don&apos;t have a candidate account?
                                </p>
                                <Link
                                    to="/candidate/register"
                                    className="text-xs font-bold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 mt-0.5 hover:underline"
                                >
                                    Create your Candidate Account <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                            <Link
                                to="/login"
                                className="text-[11px] font-semibold text-slate-500 hover:text-blue-600 transition-colors shrink-0"
                            >
                                Organization Sign In →
                            </Link>
                        </div>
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
