import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { trackCandidateLifecycle } from '../services/candidateService';
import { examRecoveryService, RecoveryCheckResult } from '../services/examRecoveryService';
import { Button } from '../components/ui/Button';
import { 
  ShieldCheck, 
  AlertTriangle, 
  Monitor, 
  Globe, 
  CheckCircle2, 
  ArrowRight, 
  RotateCcw, 
  Timer, 
  Laptop, 
  FileCheck2, 
  User, 
  Lock 
} from 'lucide-react';
import { Invitation, Exam } from '../types';

export const ExamEntryPage: React.FC = () => {
    const { token } = useParams<{ token: string }>();
    const navigate = useNavigate();
    const [invite, setInvite] = useState<Invitation | null>(null);
    const [exam, setExam] = useState<Exam | null>(null);
    const [recoveryInfo, setRecoveryInfo] = useState<RecoveryCheckResult | null>(null);
    const [error, setError] = useState<string>('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const verifyInvite = async () => {
            if (!token) {
                setError('Invalid or missing assessment invitation link.');
                setLoading(false);
                return;
            }

            try {
                const check = await examRecoveryService.checkRecoveryEligibility(token);
                setRecoveryInfo(check);

                if (check.status === 'INVALID_TOKEN') {
                    setError(check.message);
                    setLoading(false);
                    return;
                }

                if (check.invitation) {
                    setInvite(check.invitation);
                    // Real-time lifecycle transition: Candidate has opened the link
                    if (check.invitation.candidateId) {
                        trackCandidateLifecycle(check.invitation.candidateId, 'INVITE_OPENED', token).catch(e => 
                            console.warn("Failed tracking link opened:", e)
                        );
                    }
                }

                if (check.exam) {
                    setExam(check.exam);
                }
            } catch (err) {
                console.error("Exam entry error:", err);
                setError('System error verifying assessment credentials.');
            } finally {
                setLoading(false);
            }
        };

        verifyInvite();
    }, [token]);

    const handleStart = (bypassCheck = false) => {
        const candidateId = invite?.candidateId || invite?.candidateEmail || 'candidate@exam.com';
        const candidateName = invite?.candidateName || 'Candidate';
        const candidateEmail = invite?.candidateEmail || candidateId;
        const examId = invite?.examId || exam?.id;
        const examTitle = exam?.title || invite?.examTitle || 'Proctored Assessment';

        if (bypassCheck && recoveryInfo?.canResume) {
            // Direct resume into exam interface
            navigate('/exam', {
                state: {
                    token,
                    candidateName,
                    candidateId,
                    candidateEmail,
                    examId,
                    examTitle,
                    isResuming: true
                }
            });
        } else {
            // Route through System Readiness Center
            navigate('/system-check', {
                state: {
                    token,
                    candidateName,
                    candidateId,
                    candidateEmail,
                    examId,
                    examTitle,
                    isResuming: recoveryInfo?.canResume || false
                }
            });
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center font-sans text-xs text-slate-500">
                <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"></div>
                <span className="font-medium text-slate-600">Verifying secure candidate authorization...</span>
                <span className="text-[11px] text-slate-400 mt-1">Sentinel AI Cryptographic Handshake</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50 text-center font-sans">
                <div className="w-14 h-14 bg-red-50 rounded-2xl flex items-center justify-center mb-4 border border-red-200 shadow-xs">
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

    // Attempt already submitted
    if (recoveryInfo?.status === 'SUBMITTED') {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans text-slate-900">
                <header className="bg-white border-b border-slate-200 h-16 px-6 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-slate-900 text-sm">
                            Sentinel<span className="text-blue-600">AI</span> Exam Engine 4.0
                        </span>
                    </div>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                        Exam Finalized
                    </span>
                </header>

                <main className="flex-1 flex items-center justify-center p-6">
                    <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center space-y-5">
                        <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto border border-emerald-200">
                            <FileCheck2 className="w-8 h-8" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">Assessment Already Submitted</h2>
                            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                {recoveryInfo.message}
                            </p>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-left text-xs space-y-1.5">
                            <div className="flex justify-between text-slate-600">
                                <span>Candidate:</span>
                                <span className="font-semibold text-slate-900">{invite?.candidateName || 'Candidate'}</span>
                            </div>
                            <div className="flex justify-between text-slate-600">
                                <span>Assessment:</span>
                                <span className="font-semibold text-slate-900">{exam?.title || invite?.examTitle}</span>
                            </div>
                            <div className="flex justify-between text-slate-600">
                                <span>Status:</span>
                                <span className="font-semibold text-emerald-600">Evaluated & Recorded</span>
                            </div>
                        </div>
                        <p className="text-[11px] text-slate-400">
                            If you believe this is an error or require a re-take, please contact your test administrator or institution HR.
                        </p>
                    </div>
                </main>

                <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
                    <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform. All rights reserved.</p>
                </footer>
            </div>
        );
    }

    // Time window expired
    if (recoveryInfo?.status === 'EXPIRED') {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans text-slate-900">
                <header className="bg-white border-b border-slate-200 h-16 px-6 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-slate-900 text-sm">
                            Sentinel<span className="text-blue-600">AI</span> Exam Engine 4.0
                        </span>
                    </div>
                </header>

                <main className="flex-1 flex items-center justify-center p-6">
                    <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 shadow-sm p-8 text-center space-y-5">
                        <div className="w-16 h-16 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto border border-rose-200">
                            <Lock className="w-8 h-8" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">Assessment Time Expired</h2>
                            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                                {recoveryInfo.message}
                            </p>
                        </div>
                        <Button variant="secondary" size="sm" onClick={() => navigate('/')}>
                            Return to Portal
                        </Button>
                    </div>
                </main>

                <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
                    <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform. All rights reserved.</p>
                </footer>
            </div>
        );
    }

    // Active session found — Recovery Flow
    const isResumable = recoveryInfo?.status === 'RESUMABLE';
    const remainingMins = Math.max(1, Math.ceil((recoveryInfo?.timeRemainingSeconds || 0) / 60));
    const savedAnswersCount = recoveryInfo?.attempt?.answers ? Object.keys(recoveryInfo.attempt.answers).length : 0;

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
                    {/* Welcome Banner */}
                    <div>
                        <span className="inline-block px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold mb-3 border border-blue-100">
                            {isResumable ? 'Session Recovery Available' : 'Candidate Welcome'}
                        </span>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                            Welcome, {invite?.candidateName || 'Candidate'}
                        </h1>
                        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
                            {isResumable 
                                ? 'An existing attempt session was located. You can resume your examination seamlessly without losing previously saved answers.'
                                : 'You have been invited to participate in a proctored assessment. Please review requirements and verify your hardware before entering.'}
                        </p>
                    </div>

                    {/* Resumption Banner if active session */}
                    {isResumable && (
                        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 text-left space-y-2">
                            <div className="flex items-center gap-2 text-amber-900 font-bold text-xs">
                                <RotateCcw className="w-4 h-4 text-amber-600" />
                                <span>Active Examination In-Progress</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2 text-xs text-amber-800">
                                <div className="flex items-center gap-1.5">
                                    <Timer className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Time Left: <strong>~{remainingMins} minutes</strong></span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <FileCheck2 className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Saved Answers: <strong>{savedAnswersCount} recorded</strong></span>
                                </div>
                            </div>
                            <p className="text-[11px] text-amber-700 leading-relaxed">
                                Your question positions, code drafts, and timer have been securely preserved in the cloud.
                            </p>
                        </div>
                    )}

                    {/* Assessment Details & Rules */}
                    <div className="bg-slate-50 rounded-xl p-5 border border-slate-200 text-left space-y-3.5 text-xs">
                        <h3 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                            Assessment Specifications
                        </h3>

                        <div className="flex items-start gap-3">
                            <Laptop className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-slate-800">Laptop Integrated Camera Preferred</p>
                                <p className="text-slate-500 text-[11px]">Sentinel AI prefers the built-in webcam. Multi-screen setups are monitored.</p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <Globe className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-slate-800">Continuous Real-Time Cloud Save</p>
                                <p className="text-slate-500 text-[11px]">Every MCQ click and code edit is immediately autosaved and backed up offline.</p>
                            </div>
                        </div>

                        <div className="flex items-start gap-3">
                            <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold text-slate-800">AI Integrity Assurance</p>
                                <p className="text-slate-500 text-[11px]">Suspicious behaviors flag an audit incident for human HR review. You will not be auto-disqualified.</p>
                            </div>
                        </div>
                    </div>

                    {/* Launch Action */}
                    <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
                        {isResumable ? (
                            <>
                                <Button 
                                    onClick={() => handleStart(true)}
                                    className="text-xs font-semibold py-2.5 px-6 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                    <RotateCcw className="w-4 h-4" />
                                    <span>Resume Assessment Now</span>
                                </Button>
                                <Button 
                                    variant="secondary"
                                    onClick={() => handleStart(false)}
                                    className="text-xs font-semibold py-2.5 px-5 flex items-center justify-center gap-2"
                                >
                                    <span>Re-check Hardware</span>
                                </Button>
                            </>
                        ) : (
                            <Button 
                                onClick={() => handleStart(false)}
                                className="w-full text-xs font-semibold py-2.5 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white"
                            >
                                <span>Proceed to System Readiness Check</span>
                                <ArrowRight className="w-4 h-4" />
                            </Button>
                        )}
                    </div>
                </div>
            </main>

            <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
                <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform • Enterprise Proctored Examination</p>
            </footer>
        </div>
    );
};
