import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useCandidateAuth } from '../../contexts/CandidateAuthContext';
import { Button } from '../../components/ui/Button';
import { 
    ShieldCheck, 
    Mail, 
    Lock, 
    AlertCircle, 
    ArrowRight, 
    GraduationCap,
    CheckCircle2 
} from 'lucide-react';

export const CandidateLoginPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { login } = useCandidateAuth();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const from = (location.state as any)?.from?.pathname || '/candidate/dashboard';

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

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
            <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
                <Link to="/" className="inline-flex items-center gap-2 mb-4 group">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20 group-hover:bg-blue-700 transition-colors">
                        <ShieldCheck className="w-6 h-6" />
                    </div>
                    <span className="text-xl font-bold text-slate-900 tracking-tight">
                        Sentinel<span className="text-blue-600">AI</span>
                    </span>
                </Link>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-2">
                    <GraduationCap className="w-3.5 h-3.5 text-blue-600" />
                    <span>Candidate Authentication Gateway</span>
                </div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Candidate Portal Login
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                    Sign in to access your assigned assessments, interviews, scorecard, and offers.
                </p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-6 sm:px-10 border border-slate-200 rounded-2xl shadow-xs">
                    {error && (
                        <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5">
                            <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                            <span>{error}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {/* Email Address */}
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                Email Address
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
                                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                                />
                            </div>
                        </div>

                        {/* Password */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                                    Password
                                </label>
                                <Link
                                    to="/candidate/forgot-password"
                                    className="text-xs text-blue-600 hover:underline font-medium"
                                >
                                    Forgot password?
                                </Link>
                            </div>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                                    <Lock className="w-4 h-4" />
                                </div>
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                                />
                            </div>
                        </div>

                        {/* Submit Button */}
                        <Button
                            type="submit"
                            variant="primary"
                            disabled={loading}
                            className="w-full py-2.5 text-xs font-semibold flex items-center justify-center gap-2 mt-2"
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

                    <div className="mt-6 pt-5 border-t border-slate-100 text-center space-y-2">
                        <p className="text-xs text-slate-500">
                            Don't have a candidate account?{' '}
                            <Link to="/candidate/register" className="text-blue-600 font-semibold hover:underline">
                                Register Now
                            </Link>
                        </p>
                        <p className="text-[11px] text-slate-400">
                            Organization Admin or Recruiter?{' '}
                            <Link to="/login" className="text-slate-600 font-medium hover:underline">
                                Organization Sign In
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};
