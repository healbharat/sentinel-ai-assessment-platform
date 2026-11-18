import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { getStoredOrganization, getSession } from '../services/authService';
import { UserRole } from '../types';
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
    ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';

export const LoginPage: React.FC = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const from = location.state?.from?.pathname || '/dashboard';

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

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans selection:bg-blue-100 selection:text-blue-900">
            {/* Top Navigation */}
            <header className="bg-white border-b border-slate-200 px-6 py-4">
                <div className="max-w-7xl mx-auto flex items-center justify-between">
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
                    <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                        <span>New organization?</span>
                        <Link 
                            to="/register" 
                            className="font-bold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-1"
                        >
                            Register here <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="flex-1 flex items-center justify-center p-6 md:p-12">
                <div className="max-w-4xl w-full grid md:grid-cols-12 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    {/* Left Column: Product Value Highlights */}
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
                        </div>

                        <div className="mt-8 pt-6 border-t border-slate-200/80 text-[11px] text-slate-500 flex items-center justify-between">
                            <span>Platform Version 2.4</span>
                            <span className="text-emerald-600 font-semibold flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                Systems Operational
                            </span>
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

                        {error && (
                            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Super Admin Quick Auto-Fill Helper */}
                        <div className="mb-5 p-3 rounded-xl bg-blue-50/80 border border-blue-200/80 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 text-slate-700">
                                <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0" />
                                <span>Super Admin: <code className="font-semibold text-blue-700">admin@sentinel.ai</code></span>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setEmail('admin@sentinel.ai');
                                    setPassword('password123');
                                }}
                                className="text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-white hover:bg-blue-100/60 px-2.5 py-1 rounded-md border border-blue-200 shadow-2xs transition-colors cursor-pointer"
                            >
                                Auto-fill
                            </button>
                        </div>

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
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="admin@sentinel.ai or admin"
                                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                                    />
                                </div>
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
                                        type="password" 
                                        required
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••••••"
                                        className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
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

                        {/* Public Onboarding Notice */}
                        <div className="mt-8 pt-6 border-t border-slate-100 text-center">
                            <p className="text-xs text-slate-500 mb-2">
                                Representing a Company, College, or Training Center?
                            </p>
                            <Link 
                                to="/register"
                                className="text-xs font-bold text-slate-800 hover:text-blue-600 inline-flex items-center gap-1 transition-colors"
                            >
                                Register your organization on Sentinel AI <ArrowRight className="w-3.5 h-3.5" />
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
