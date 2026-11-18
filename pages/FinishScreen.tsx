import React from 'react';
import { ShieldCheck, CheckCircle2, ArrowRight, Award, Clock } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { CandidateResult } from '../types';

export const FinishScreen: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const result: CandidateResult | undefined = location.state?.result;

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <div className="bg-white p-8 md:p-10 rounded-2xl border border-slate-200 shadow-sm text-center max-w-lg w-full">
                <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto mb-6 text-emerald-600">
                    <ShieldCheck className="w-9 h-9" />
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-3">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Assessment completed
                </span>
                <h2 className="text-2xl font-bold text-slate-900 mb-2">Submission received</h2>
                {result && (
                    <p className="text-sm font-semibold text-slate-700 mb-2">
                        {result.candidateName} • {result.examTitle || 'Proctored Assessment'}
                    </p>
                )}
                <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                    Your responses and proctoring telemetry have been securely recorded. The evaluation report is being generated and queued for administrator review.
                </p>

                {result && (
                    <div className="grid grid-cols-2 gap-3 mb-6">
                        <div className="p-3.5 bg-blue-50/60 rounded-xl border border-blue-100 text-center">
                            <span className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider block">Calculated Score</span>
                            <span className="text-2xl font-bold text-blue-900">{result.score}%</span>
                        </div>
                        <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-center">
                            <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider block">Submission Status</span>
                            <span className={`text-sm font-bold mt-1 inline-block px-2.5 py-0.5 rounded-full ${
                                result.status === 'Selected' ? 'text-emerald-700 bg-emerald-50 border border-emerald-200' : 'text-slate-700 bg-slate-100'
                            }`}>
                                {result.status}
                            </span>
                        </div>
                    </div>
                )}

                <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 mb-6 text-left">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Next steps</p>
                    <ul className="text-xs text-slate-700 space-y-2.5">
                        <li className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                            <span>Automated code scoring & AI metrics compilation</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-teal-600"></span>
                            <span>Integrity audit log verification by host organization</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                            <span>Final status notification delivered to your registered email</span>
                        </li>
                    </ul>
                </div>

                <Button
                    variant="primary"
                    onClick={() => {
                        window.close();
                        navigate('/');
                    }}
                    className="w-full flex items-center justify-center gap-2"
                >
                    <span>Exit assessment</span>
                    <ArrowRight className="w-4 h-4" />
                </Button>
            </div>
        </div>
    );
};
