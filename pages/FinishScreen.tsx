import React from 'react';
import { ShieldCheck, CheckCircle2, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';

export const FinishScreen: React.FC = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <div className="bg-white p-8 md:p-10 rounded-2xl border border-slate-200 shadow-sm text-center max-w-lg w-full">
                <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto mb-6 text-emerald-600">
                    <ShieldCheck className="w-9 h-9" />
                </div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-3">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Assessment completed
                </span>
                <h2 className="text-2xl font-bold text-slate-900 mb-3">Submission received</h2>
                <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                    Your responses and proctoring telemetry have been securely recorded. The evaluation report is being generated and queued for administrator review.
                </p>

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
