import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { validateToken, trackCandidateLifecycle } from '../services/candidateService';
import { Button } from '../components/ui/Button';
import { ShieldCheck, AlertTriangle, Monitor, Globe, CheckCircle2, ArrowRight } from 'lucide-react';
import { Invitation } from '../types';

export const ExamEntryPage: React.FC = () => {
    const { token } = useParams<{ token: string }>();
    const navigate = useNavigate();
    const [invite, setInvite] = useState<Invitation | null>(null);
    const [error, setError] = useState<string>('');
    const [loading, setLoading] = useState(true);
    const [checkingSystem, setCheckingSystem] = useState(false);

    useEffect(() => {
        const verifyInvite = async () => {
            if (!token) {
                setError('Invalid or missing assessment invitation link.');
                setLoading(false);
                return;
            }

            try {
                const validInvite = await validateToken(token);
                if (validInvite) {
                    setInvite(validInvite);
                    // Real-time lifecycle transition: Candidate has opened the link
                    if (validInvite.candidateId) {
                        trackCandidateLifecycle(validInvite.candidateId, 'INVITE_OPENED', token).catch(e => 
                            console.warn("Failed tracking link opened:", e)
                        );
                    }
                } else {
                    setError('This assessment link has expired or has already been used.');
                }
            } catch (err) {
                console.error(err);
                setError('System error verifying assessment credentials.');
            } finally {
                setLoading(false);
            }
        };

        verifyInvite();
    }, [token]);

    const handleStart = () => {
        setCheckingSystem(true);
        setTimeout(() => {
            navigate('/system-check', {
                state: {
                    token,
                    candidateName: invite?.candidateName,
                    candidateId: invite?.candidateId || invite?.candidateEmail,
                    candidateEmail: invite?.candidateEmail,
                    examId: invite?.examId,
                    examTitle: invite?.examTitle
                }
            });
        }, 150);
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center font-sans text-xs text-slate-500">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mr-3"></div>
                <span>Verifying candidate invitation token...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 text-center font-sans">
                <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center mb-4 border border-red-200">
                    <AlertTriangle className="w-7 h-7 text-red-600" />
                </div>
                <h1 className="text-xl font-bold text-slate-900 mb-1">Access Restricted</h1>
                <p className="text-xs text-slate-500 max-w-sm mb-6 leading-relaxed">{error}</p>
                <Button variant="secondary" size="sm" onClick={() => navigate('/')}>
                    Return to Home
                </Button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900 justify-between">
            <header className="bg-white border-b border-slate-200 h-16 px-6 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold">
                        <ShieldCheck className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-slate-900 text-sm">
                        Sentinel<span className="text-blue-600">AI</span> Exam Portal
                    </span>
                </div>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    Invitation Verified
                </span>
            </header>

            <main className="flex-1 flex flex-col items-center justify-center p-6">
                <div className="max-w-xl w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-6">
                    <div>
                        <span className="inline-block px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-3 border border-blue-100">
                            Candidate Welcome
                        </span>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                            Welcome, {invite?.candidateName || 'Candidate'}
                        </h1>
                        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                            You have been invited to participate in a proctored assessment. Please verify your hardware and testing environment before entering.
                        </p>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 text-left space-y-3.5 text-xs">
                        <h3 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                            Assessment Requirements
                        </h3>

                        <div className="flex items-start gap-3">
                            <Monitor className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-slate-800">Working Webcam & Microphone</p>
                                <p className="text-slate-500 text-[11px]">VisionGuard will periodically monitor your presence during the test.</p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <Globe className="w-4 h-4 text-teal-600 flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-slate-800">Stable Internet Connection</p>
                                <p className="text-slate-500 text-[11px]">Responses and code compiles are synchronized in real-time.</p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <ShieldCheck className="w-4 h-4 text-purple-600 flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-slate-800">Fullscreen Focus Mode</p>
                                <p className="text-slate-500 text-[11px]">Exiting fullscreen or switching browser tabs logs an integrity warning.</p>
                            </div>
                        </div>
                    </div>

                    <div className="pt-2">
                        <Button 
                            onClick={handleStart} 
                            disabled={checkingSystem} 
                            variant="primary" 
                            size="lg"
                            className="w-full text-sm font-semibold"
                        >
                            <span>Proceed to Hardware Check</span>
                            <ArrowRight className="w-4 h-4 ml-1.5" />
                        </Button>
                        <p className="text-[11px] text-slate-400 mt-2">
                            Token: {token?.substring(0, 12)}... • 1 Attempt Permitted
                        </p>
                    </div>
                </div>
            </main>

            <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
                <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform. All rights reserved.</p>
            </footer>
        </div>
    );
};
