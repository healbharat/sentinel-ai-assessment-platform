import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCandidateAuth } from '../../contexts/CandidateAuthContext';
import { Button } from '../../components/ui/Button';
import { ShieldCheck, MailCheck, RefreshCw, ArrowRight, CheckCircle2 } from 'lucide-react';

export const CandidateVerifyEmailPage: React.FC = () => {
    const navigate = useNavigate();
    const { candidateUser, candidateProfile, resendVerification, refreshProfile } = useCandidateAuth();
    const [sending, setSending] = useState(false);
    const [resendMessage, setResendMessage] = useState('');

    const handleResend = async () => {
        setSending(true);
        setResendMessage('');
        try {
            await resendVerification();
            setResendMessage('Verification email has been resent. Please check your inbox and spam folder.');
        } catch (e: any) {
            setResendMessage(e?.message || 'Failed to resend verification email.');
        } finally {
            setSending(false);
        }
    };

    const handleProceed = async () => {
        await refreshProfile();
        navigate('/candidate/dashboard');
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
            </div>

            <div className="mt-4 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-6 sm:px-10 border border-slate-200 rounded-2xl shadow-xs text-center space-y-5">
                    <div className="w-14 h-14 bg-blue-50 border border-blue-200 text-blue-600 rounded-2xl flex items-center justify-center mx-auto shadow-xs">
                        <MailCheck className="w-7 h-7" />
                    </div>

                    <div>
                        <h1 className="text-xl font-bold text-slate-900">Verify Your Email Address</h1>
                        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                            We have dispatched a verification link to{' '}
                            <span className="font-semibold text-slate-800">
                                {candidateProfile?.email || candidateUser?.email || 'your email'}
                            </span>
                            . Please click the link in your email to authenticate your candidate identity.
                        </p>
                    </div>

                    {resendMessage && (
                        <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
                            <span>{resendMessage}</span>
                        </div>
                    )}

                    <div className="space-y-3 pt-2">
                        <Button
                            variant="primary"
                            onClick={handleProceed}
                            className="w-full text-xs font-semibold py-2.5 flex items-center justify-center gap-2"
                        >
                            <span>I Have Verified, Proceed to Dashboard</span>
                            <ArrowRight className="w-4 h-4" />
                        </Button>

                        <Button
                            variant="secondary"
                            onClick={handleResend}
                            disabled={sending}
                            className="w-full text-xs font-medium py-2 flex items-center justify-center gap-2"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${sending ? 'animate-spin' : ''}`} />
                            <span>{sending ? 'Sending...' : 'Resend Verification Email'}</span>
                        </Button>
                    </div>

                    <div className="pt-4 border-t border-slate-100 text-center">
                        <Link to="/candidate/dashboard" className="text-xs text-slate-400 hover:text-slate-600">
                            Continue to dashboard later
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
};
