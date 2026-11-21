import React from 'react';
import { Button } from '../../ui/Button';
import { 
    Award, 
    Download, 
    CheckCircle2, 
    AlertCircle, 
    Building2, 
    Calendar, 
    BarChart3,
    FileCheck2
} from 'lucide-react';
import { candidatePortalService } from '../../../services/candidatePortalService';

interface ResultsTabProps {
    results: any[];
    candidateName: string;
}

export const ResultsTab: React.FC<ResultsTabProps> = ({ results, candidateName }) => {
    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">My Results & Scorecards</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                    Official verified examination results and feedback published by authorized hiring teams and academic faculties.
                </p>
            </div>

            {results.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <Award className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">No Published Results Yet</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                        Once you complete an assessment and the organization reviews and publishes the scorecard, your score, passing status, and round-wise breakdown will appear here.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {results.map((res) => (
                        <div 
                            key={res.id} 
                            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5"
                        >
                            {/* Card Header */}
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-200">
                                            {res.organizationName}
                                        </span>
                                        <span className="text-xs text-slate-400 flex items-center gap-1">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {new Date(res.completedAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <h3 className="text-lg font-bold text-slate-900">{res.assessmentTitle}</h3>
                                </div>

                                <div className="flex items-center gap-3">
                                    <div className="text-right">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Total Score</span>
                                        <span className={`text-xl font-bold ${res.passed ? 'text-emerald-600' : 'text-red-600'}`}>
                                            {res.totalScore}%
                                        </span>
                                    </div>
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        className="text-xs font-semibold flex items-center gap-1.5"
                                        onClick={() => candidatePortalService.downloadScorecardPdf(res, candidateName)}
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>Download Scorecard</span>
                                    </Button>
                                </div>
                            </div>

                            {/* Round-wise Breakdown Table */}
                            <div>
                                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Round Performance</h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    {(res.roundScores || []).map((round: any, idx: number) => (
                                        <div key={idx} className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                                            <div className="space-y-0.5">
                                                <span className="text-xs font-bold text-slate-900 block">{round.title}</span>
                                                <span className="text-[11px] text-slate-500">Max Score: {round.maxScore} pts</span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-sm font-bold text-slate-900 block">{round.score} pts</span>
                                                <span className={`text-[10px] font-bold uppercase ${round.passed ? 'text-emerald-600' : 'text-amber-600'}`}>
                                                    {round.passed ? 'Passed' : 'Review'}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Feedback & Decision */}
                            <div className="p-4 bg-blue-50/40 rounded-xl border border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                                <div>
                                    <span className="font-bold text-slate-900 block">Recruitment Decision:</span>
                                    <span className="font-medium text-slate-700 mt-0.5 block">
                                        {res.recruitmentStatus === 'Selected' 
                                            ? 'Selected for Next Stage / Interview'
                                            : res.recruitmentStatus === 'Rejected'
                                            ? 'Not Selected'
                                            : 'Under Evaluator Review'}
                                    </span>
                                    {res.publishedFeedback && (
                                        <p className="text-slate-500 mt-1 italic leading-relaxed">
                                            "{res.publishedFeedback}"
                                        </p>
                                    )}
                                </div>
                                <div className="flex-shrink-0">
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-100/80 text-emerald-800 border border-emerald-200">
                                        <FileCheck2 className="w-3.5 h-3.5" /> Verified Evaluation
                                    </span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
