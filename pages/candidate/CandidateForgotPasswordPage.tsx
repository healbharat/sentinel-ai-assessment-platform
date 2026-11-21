import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCandidateAuth } from '../../contexts/CandidateAuthContext';
import { Button } from '../../components/ui/Button';
import { ShieldCheck, Mail, ArrowLeft, CheckCircle2, AlertCircle, KeyRound } from 'lucide-react';

export const CandidateForgotPasswordPage: React.FC = () => {
    const { sendPasswordReset } = useCandidateAuth();
    const [email, setEmail] = useState('');
    const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const [message, setMessage] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email.trim() || !email.includes('@')) {
            setStatus('error');
            setMessage('Please enter a valid email address.');
            return;
        }

        setStatus('loading');
        try {
            await sendPasswordReset(email.trim().toLowerCase());
            setStatus('success');
            setMessage(`Password reset instructions have been dispatched to ${email}. Please check your inbox.`);
        } catch (err: any) {
            setStatus('error');
            setMessage(err?.message || 'Failed to dispatch password reset email. Please try again.');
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
                    <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                    <span>Candidate Password Recovery</span>
                </div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Reset Candidate Password
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                    Enter the email registered with your candidate account to receive a secure recovery link.
                </p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-6 sm:px-10 border border-slate-200 rounded-2xl shadow-xs">
                    {status === 'success' ? (
                        <div className="text-center space-y-4">
                            <div className="w-12 h-12 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto">
                                <CheckCircle2 className="w-6 h-6" />
                            </div>
                            <h2 className="text-base font-bold text-slate-900">Check Your Email</h2>
                            <p className="text-xs text-slate-600 leading-relaxed">{message}</p>
                            <Link to="/candidate/login">
                                <Button variant="primary" className="w-full text-xs mt-2">
                                    Return to Sign In
                                </Button>
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            {status === 'error' && (
                                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2.5">
                                    <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                                    <span>{message}</span>
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Registered Email Address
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

                            <Button
                                type="submit"
                                variant="primary"
                                disabled={status === 'loading'}
                                className="w-full py-2.5 text-xs font-semibold"
                            >
                                {status === 'loading' ? 'Dispatching Recovery Link...' : 'Send Recovery Link'}
                            </Button>

                            <div className="pt-3 text-center">
                                <Link
                                    to="/candidate/login"
                                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-600"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    <span>Back to Candidate Sign In</span>
                                </Link>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};
