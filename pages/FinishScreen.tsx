import React from 'react';
import { 
  ShieldCheck, 
  CheckCircle2, 
  ArrowRight, 
  Award, 
  Clock, 
  Printer, 
  FileText, 
  Laptop, 
  CheckCircle, 
  AlertCircle 
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/Button';

export const FinishScreen: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const result: any = location.state?.result;

    const referenceId = result?.submissionReferenceId || `SENTINEL-SUB-${Math.floor(100000 + Math.random() * 900000)}`;

    const handlePrint = () => {
        window.print();
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6 font-sans text-slate-900">
            <div className="bg-white p-6 sm:p-10 rounded-2xl border border-slate-200 shadow-sm text-center max-w-xl w-full space-y-6">
                {/* Header Icon */}
                <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto text-emerald-600 shadow-xs">
                    <ShieldCheck className="w-9 h-9" />
                </div>

                {/* Status Pill & Title */}
                <div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-3">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Examination Finalized & Sealed
                    </span>
                    <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Submission Received</h2>
                    {result && (
                        <p className="text-xs sm:text-sm font-semibold text-slate-700 mt-1">
                            {result.candidateName} • {result.examTitle || 'Proctored Assessment'}
                        </p>
                    )}
                    <p className="text-xs text-slate-500 mt-1">
                        Submission Ref: <span className="font-mono font-bold text-slate-700">{referenceId}</span>
                    </p>
                </div>

                {/* Score & Status Summary Cards */}
                {result && (
                    <div className="grid grid-cols-2 gap-3 text-left">
                        <div className="p-4 bg-blue-50/70 rounded-xl border border-blue-200">
                            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider block">
                                Calculated Evaluation Score
                            </span>
                            <div className="flex items-baseline gap-1 mt-1">
                                <span className="text-2xl sm:text-3xl font-extrabold text-blue-900">
                                    {result.score}%
                                </span>
                                <span className="text-xs text-blue-600 font-semibold">Overall</span>
                            </div>
                        </div>

                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                                Assessment Status
                            </span>
                            <div className="mt-1">
                                <span className={`text-xs font-bold inline-block px-2.5 py-1 rounded-full border ${
                                    result.status === 'Selected' || result.status === 'Shortlisted'
                                        ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                        : 'text-slate-700 bg-slate-100 border-slate-200'
                                }`}>
                                    {result.status || 'Under Review'}
                                </span>
                            </div>
                        </div>
                    </div>
                )}

                {/* Per-Round Breakdown Table if available */}
                {result?.roundScores && result.roundScores.length > 0 && (
                    <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 text-left space-y-2">
                        <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider block">
                            Round Performance Breakdown
                        </span>
                        <div className="divide-y divide-slate-200 text-xs">
                            {result.roundScores.map((rs: any, idx: number) => (
                                <div key={idx} className="py-2 flex items-center justify-between">
                                    <div>
                                        <p className="font-semibold text-slate-800">{rs.title || `Round ${idx + 1}`}</p>
                                        <p className="text-[10px] text-slate-400">{rs.type || 'Standard Section'}</p>
                                    </div>
                                    <div className="text-right">
                                        <span className="font-mono font-bold text-slate-900">{rs.score}%</span>
                                        <span className={`text-[10px] block font-semibold ${rs.passed ? 'text-emerald-600' : 'text-slate-500'}`}>
                                            {rs.passed ? 'Passed' : 'Evaluated'}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Next Steps Card */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-left space-y-2.5 text-xs">
                    <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">What happens next?</p>
                    <ul className="text-slate-600 space-y-2 text-[11px]">
                        <li className="flex items-center gap-2">
                            <CheckCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span>Deterministic scoring & test cases have been sealed into your permanent candidate record.</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <CheckCircle className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                            <span>Proctoring telemetry and webcam audit log are preserved for your organization's hiring team.</span>
                        </li>
                        <li className="flex items-center gap-2">
                            <CheckCircle className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                            <span>Your official scorecard and outcome notification will be sent to your registered email.</span>
                        </li>
                    </ul>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
                    <Button
                        variant="secondary"
                        onClick={handlePrint}
                        className="w-full sm:w-1/2 flex items-center justify-center gap-2 text-xs font-semibold py-2.5"
                    >
                        <Printer className="w-4 h-4" />
                        <span>Print Receipt</span>
                    </Button>

                    <Button
                        variant="primary"
                        onClick={() => {
                            window.close();
                            navigate('/');
                        }}
                        className="w-full sm:w-1/2 flex items-center justify-center gap-2 text-xs font-semibold py-2.5 bg-blue-600 hover:bg-blue-700 text-white"
                    >
                        <span>Exit Assessment</span>
                        <ArrowRight className="w-4 h-4" />
                    </Button>
                </div>
            </div>
        </div>
    );
};
