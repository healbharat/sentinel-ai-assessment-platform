import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getStoredOrganization, getSession } from '../services/authService';
import { db } from '../services/db';
import { GlobalSystemConfig, Organization, UserRole, ExamAttemptState } from '../types';
import {
    ShieldCheck,
    Lock,
    Mail,
    ArrowRight,
    AlertCircle,
    CheckCircle2,
    Building2,
    Code2,
    Eye,
    EyeOff,
    ChevronRight,
    Wifi,
    WifiOff,
    Activity,
    AlertTriangle,
    GraduationCap,
    Sparkles
} from 'lucide-react';

export const LoginPage: React.FC = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [capsLockOn, setCapsLockOn] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    // Real-Time Firestore States
    const [systemConfig, setSystemConfig] = useState<GlobalSystemConfig | null>(null);
    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [liveAttempts, setLiveAttempts] = useState<ExamAttemptState[]>([]);
    const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
    const [cloudSynced, setCloudSynced] = useState(false);
    const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);

    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const from = location.state?.from?.pathname || '/dashboard';

    // Real-time network connectivity listener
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

    // Real-time Firestore subscriptions (System Config, Organizations, Live Exam Sessions)
    useEffect(() => {
        const unsubConfig = db.subscribeToSystemConfig((cfg) => {
            setSystemConfig(cfg);
            setCloudSynced(true);
            setLastSyncAt(new Date());
        });

        const unsubOrgs = db.subscribeToOrganizations((orgs) => {
            setOrganizations(orgs);
            setCloudSynced(true);
            setLastSyncAt(new Date());
        });

        const unsubAttempts = db.subscribeToLiveExamAttempts((attempts) => {
            setLiveAttempts(attempts);
        });

        return () => {
            unsubConfig();
            unsubOrgs();
            unsubAttempts();
        };
    }, []);

    // Real-time platform telemetry derived from live Firestore snapshots
    const liveStats = useMemo(() => {
        const activeOrgsCount = organizations.filter(
            o => o.status === 'APPROVED' || o.status === 'ACTIVE' || o.isInternal
        ).length;
        const activeExamsCount = liveAttempts.filter(
            a => a.status === 'IN_PROGRESS' || a.status === 'SYSTEM_CHECK'
        ).length;
        return { activeOrgsCount, activeExamsCount };
    }, [organizations, liveAttempts]);

    // Real-time workspace detection from entered work email / domain
    const detectedOrganization = useMemo(() => {
        const clean = email.trim().toLowerCase();
        if (!clean || clean.length < 3) return null;

        const domain = clean.includes('@') ? clean.split('@')[1] : '';
        const publicDomains = new Set(['gmail.com', 'yahoo.com', 'outlook.com', 'hotmail.com', 'icloud.com', 'proton.me']);

        return organizations.find(org => {
            const orgEmail = (org.email || '').trim().toLowerCase();
            if (orgEmail === clean) return true;
            if (domain && !publicDomains.has(domain)) {
                const orgDomain = orgEmail.includes('@') ? orgEmail.split('@')[1] : '';
                if (orgDomain === domain) return true;
                if (org.website && org.website.toLowerCase().includes(domain)) return true;
            }
            return false;
        }) || null;
    }, [email, organizations]);

    const handlePasswordKeyEvent = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (typeof e.getModifierState === 'function') {
            setCapsLockOn(e.getModifierState('CapsLock'));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);
        try {
            await login(email.trim(), password);
            const storedOrg = getStoredOrganization();
            const session = getSession();
            if (session?.role !== UserRole.SUPER_ADMIN && storedOrg && storedOrg.status !== 'APPROVED' && storedOrg.status !== 'ACTIVE') {
                navigate('/organization-status', { replace: true });
            } else {
                navigate(from, { replace: true });
            }
        } catch (err: any) {
            console.error('Login error:', err);
            setError(err?.message || 'Invalid credentials. Please verify your email and password.');
        } finally {
            setLoading(false);
        }
    };

    const maintenanceActive = Boolean(systemConfig?.maintenanceMode);
    const announcement = systemConfig?.activeAnnouncementBanner;
    const registrationOpen = systemConfig ? systemConfig.publicRegistrationAllowed !== false : true;

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans selection:bg-blue-100 selection:text-blue-900">
            {/* Real-Time Platform Announcement Banner (from Firestore system_config/global) */}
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

            {/* Top Navigation */}
            <header className="bg-white border-b border-slate-200 px-6 py-4">
                <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
                    <Link to="/" className="flex items-center gap-2.5 group">
                        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <span className="text-lg font-bold text-slate-900 block leading-tight">
                                Sentinel<span className="text-blue-600">AI</span>
                            </span>
                            <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                                Assessment Platform
                            </span>
                        </div>
                    </Link>

                    <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                        <Link
                            to="/candidate/login"
                            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold transition-colors"
                        >
                            <GraduationCap className="w-3.5 h-3.5 text-blue-600" />
                            Candidate Portal
                        </Link>
                        {registrationOpen && (
                            <div className="flex items-center gap-1.5">
                                <span className="hidden sm:inline">New organization?</span>
                                <Link
                                    to="/register"
                                    className="font-bold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1"
                                >
                                    Register here <ChevronRight className="w-3.5 h-3.5" />
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="flex-1 flex items-center justify-center p-6 md:p-12">
                <div className="max-w-4xl w-full grid md:grid-cols-12 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    {/* Left Column: Product Value Highlights & Real-Time Telemetry */}
                    <div className="md:col-span-5 bg-gradient-to-b from-blue-50/70 via-slate-50 to-white p-8 md:p-10 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
                        <div>
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-100/70 text-blue-700 text-xs font-semibold mb-6">
                                <Building2 className="w-3.5 h-3.5" />
                                <span>Multi-Tenant SaaS</span>
                            </div>

                            <h2 className="text-2xl font-bold text-slate-900 tracking-tight mb-3">
                                Sign in to your workspace
                            </h2>
                            <p className="text-sm text-slate-600 leading-relaxed mb-8">
                                Access your assessments, candidate databases, live proctoring monitors, and interview pipelines.
                            </p>

                            <div className="space-y-4">
                                <div className="flex items-start gap-3">
                                    <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-xs flex-shrink-0 mt-0.5">
                                        <Eye className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800">AI Proctoring Shield</p>
                                        <p className="text-[11px] text-slate-500">Real-time focus and gaze monitoring</p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-teal-600 shadow-xs flex-shrink-0 mt-0.5">
                                        <Code2 className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800">Coding Sandboxes</p>
                                        <p className="text-[11px] text-slate-500">In-browser code evaluations with hidden tests</p>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-purple-600 shadow-xs flex-shrink-0 mt-0.5">
                                        <CheckCircle2 className="w-4 h-4" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-slate-800">Strict Data Isolation</p>
                                        <p className="text-[11px] text-slate-500">Secure tenant workspaces with role-based access</p>
                                    </div>
                                </div>
                            </div>

                            {/* Live Platform Telemetry Strip */}
                            {cloudSynced && (
                                <div className="mt-7 grid grid-cols-2 gap-2.5">
                                    <div className="bg-white/90 border border-slate-200/90 rounded-xl p-2.5">
                                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                                            Active Workspaces
                                        </span>
                                        <span className="text-sm font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                                            <Building2 className="w-3.5 h-3.5 text-blue-600" />
                                            {liveStats.activeOrgsCount}
                                        </span>
                                    </div>
                                    <div className="bg-white/90 border border-slate-200/90 rounded-xl p-2.5">
                                        <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                                            Live Exams Now
                                        </span>
                                        <span className="text-sm font-bold text-slate-900 mt-0.5 flex items-center gap-1.5">
                                            <Activity className="w-3.5 h-3.5 text-teal-600" />
                                            {liveStats.activeExamsCount}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Real-Time System Connectivity Footer */}
                        <div className="mt-8 pt-5 border-t border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between gap-2">
                            <span>
                                {lastSyncAt
                                    ? `Synced ${lastSyncAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`
                                    : 'Connecting...'}
                            </span>
                            {!isOnline ? (
                                <span className="text-red-600 font-semibold flex items-center gap-1">
                                    <WifiOff className="w-3.5 h-3.5" />
                                    Offline
                                </span>
                            ) : maintenanceActive ? (
                                <span className="text-amber-600 font-semibold flex items-center gap-1">
                                    <AlertTriangle className="w-3.5 h-3.5" />
                                    Maintenance Mode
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
                                    <Wifi className="w-3.5 h-3.5 animate-pulse" />
                                    Syncing...
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Sign In Form */}
                    <div className="md:col-span-7 p-8 md:p-10 flex flex-col justify-center">
                        <div className="mb-6">
                            <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                                Organization Sign In
                            </h3>
                            <p className="text-xs text-slate-500 mt-1">
                                Enter your registered work email and account password.
                            </p>
                        </div>

                        {maintenanceActive && (
                            <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2.5">
                                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
                                <div>
                                    <span className="font-bold block">Scheduled Platform Maintenance</span>
                                    <span>{systemConfig?.maintenanceMessage || 'Workspace access is temporarily limited to platform administrators.'}</span>
                                </div>
                            </div>
                        )}

                        {error && (
                            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
                                <span>{error}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                                    Work Email or Username
                                </label>
                                <div className="relative">
                                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        type="text"
                                        required
                                        autoComplete="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="name@company.com"
                                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                                    />
                                </div>

                                {/* Real-Time Detected Workspace Card */}
                                {detectedOrganization && (
                                    <div className="mt-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                                        <div className="flex items-center gap-2 min-w-0">
                                            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                                                {String(detectedOrganization.name || 'O').charAt(0).toUpperCase()}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-bold text-slate-900 truncate">{detectedOrganization.name}</p>
                                                <p className="text-[10px] text-slate-500 uppercase tracking-wider">
                                                    {detectedOrganization.type?.replace(/_/g, ' ') || 'Organization'}
                                                </p>
                                            </div>
                                        </div>
                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                            detectedOrganization.status === 'APPROVED' || detectedOrganization.status === 'ACTIVE'
                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                : detectedOrganization.status.includes('PENDING') || detectedOrganization.status === 'MORE_INFORMATION_REQUIRED' || detectedOrganization.status === 'ON_HOLD'
                                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                                    : 'bg-red-50 text-red-700 border border-red-200'
                                        }`}>
                                            {detectedOrganization.status.replace(/_/g, ' ')}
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
                                        to="/forgot-password"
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
                                        onClick={() => setShowPassword(prev => !prev)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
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

                            <button
                                type="submit"
                                disabled={loading || !isOnline}
                                className="w-full mt-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold py-2.5 px-4 rounded-lg text-sm shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                            >
                                {loading ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        <span>Authenticating...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Sign In to Dashboard</span>
                                        <ArrowRight className="w-4 h-4" />
                                    </>
                                )}
                            </button>
                        </form>

                        {/* Portal Links & Onboarding Notice */}
                        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
                            <div>
                                <p className="text-xs text-slate-500">
                                    Representing a Company, College, or Training Center?
                                </p>
                                {registrationOpen ? (
                                    <Link
                                        to="/register"
                                        className="text-xs font-bold text-slate-800 hover:text-blue-600 inline-flex items-center gap-1 transition-colors mt-0.5"
                                    >
                                        Register your organization on Sentinel AI <ArrowRight className="w-3.5 h-3.5" />
                                    </Link>
                                ) : (
                                    <span className="text-xs font-semibold text-amber-600 mt-0.5 inline-block">
                                        New registrations are currently invite-only
                                    </span>
                                )}
                            </div>

                            <Link
                                to="/admin/login"
                                className="text-[11px] font-semibold text-slate-500 hover:text-blue-600 transition-colors shrink-0"
                            >
                                Platform Admin →
                            </Link>
                        </div>
                    </div>
                </div>
            </main>

            {/* Simple Footer */}
            <footer className="py-4 text-center text-xs text-slate-500 border-t border-slate-200 bg-white">
                <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform. All rights reserved.</p>
            </footer>
        </div>
    );
};
