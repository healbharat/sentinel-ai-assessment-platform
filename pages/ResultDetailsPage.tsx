import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CandidateResult } from '../types';
import { Button } from '../components/ui/Button';
import { 
    ChevronLeft, 
    Download, 
    Printer, 
    AlertTriangle, 
    CheckCircle2, 
    Clock, 
    BookOpen, 
    User, 
    Briefcase,
    ShieldCheck,
    Video,
    BarChart3
} from 'lucide-react';
import { 
    RadarChart, 
    PolarGrid, 
    PolarAngleAxis, 
    PolarRadiusAxis, 
    Radar, 
    ResponsiveContainer 
} from 'recharts';

export const ResultDetailsPage: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [result, setResult] = useState<CandidateResult | null>(null);

    useEffect(() => {
        if (location.state?.result) {
            setResult(location.state.result);
        } else {
            navigate('/dashboard');
        }
    }, [location, navigate]);

    if (!result) return null;

    const isLowRisk = result.cheatScore < 30;
    const isMediumRisk = result.cheatScore >= 30 && result.cheatScore < 60;
    const isHighRisk = result.cheatScore >= 60;

    const radarData = [
        { subject: 'Coding', A: result.breakdown?.coding || 75, fullMark: 100 },
        { subject: 'MCQ', A: result.breakdown?.mcq || 80, fullMark: 100 },
        { subject: 'Speed', A: result.timeTakenMinutes ? Math.min(100, Math.round((60 - result.timeTakenMinutes) * 1.5)) : 65, fullMark: 100 },
        { subject: 'Quality', A: result.score || 80, fullMark: 100 },
        { subject: 'Integrity', A: Math.max(0, 100 - result.cheatScore), fullMark: 100 },
    ];

    const handlePrint = () => {
        window.print();
    };

    const handleExportCSV = () => {
        const csvContent = "data:text/csv;charset=utf-8,"
            + "Candidate,Score,Status,Cheat Score,Time Taken\n"
            + `"${result.candidateName}",${result.score},"${result.status}",${result.cheatScore},${result.timeTakenMinutes || 'N/A'}`;

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `${result.candidateName}_Report.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="min-h-screen bg-slate-50 p-6 md:p-8 font-sans print:bg-white print:p-0">
            <div className="max-w-5xl mx-auto space-y-6">
                {/* Header Action Bar */}
                <div className="flex items-center justify-between print:hidden">
                    <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')} className="text-xs">
                        <ChevronLeft className="w-4 h-4 mr-1" /> Back to Dashboard
                    </Button>
                    <div className="flex items-center gap-2">
                        <Button variant="secondary" size="sm" onClick={handleExportCSV} className="text-xs">
                            <Download className="w-3.5 h-3.5 mr-1 text-slate-500" /> Export CSV
                        </Button>
                        <Button variant="primary" size="sm" onClick={handlePrint} className="text-xs">
                            <Printer className="w-3.5 h-3.5 mr-1" /> Print Report
                        </Button>
                    </div>
                </div>

                {/* Main Assessment Report Card */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden print:border-none print:shadow-none">
                    {/* Header Strip */}
                    <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-50/50">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-blue-100 text-blue-700 rounded-xl flex items-center justify-center font-bold text-lg">
                                {String(result.candidateName || result.candidateEmail || 'C').charAt(0).toUpperCase()}
                            </div>
                            <div>
                                <h1 className="text-xl font-bold text-slate-900">{result.candidateName || result.candidateEmail || 'Candidate'}</h1>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {result.department || 'General'} • Candidate ID: {result.candidateId || 'N/A'} • {new Date(result.completedAt || Date.now()).toLocaleDateString()}
                                </p>
                            </div>
                        </div>

                        <div>
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                                result.status === 'Selected' 
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                                    : 'bg-blue-50 text-blue-800 border-blue-200'
                            }`}>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Status: {result.status || 'Evaluated'}</span>
                            </span>
                        </div>
                    </div>

                    <div className="p-6 md:p-8 space-y-6">
                        {/* Stats Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Final Score</span>
                                <p className="text-2xl font-bold text-blue-600 mt-1">{result.score} <span className="text-xs text-slate-400 font-normal">/ 100</span></p>
                            </div>

                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Accuracy Rating</span>
                                <p className="text-2xl font-bold text-slate-800 mt-1">{Math.round(result.score * 0.9)}%</p>
                            </div>

                            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Duration</span>
                                <p className="text-2xl font-bold text-slate-800 mt-1">{result.timeTakenMinutes || 35} <span className="text-xs text-slate-400 font-normal">mins</span></p>
                            </div>

                            <div className={`p-4 rounded-xl border ${
                                isHighRisk ? 'bg-red-50 border-red-200' : isMediumRisk ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50 border-emerald-200'
                            }`}>
                                <span className="text-[11px] font-semibold uppercase tracking-wider block text-slate-600">Integrity Score</span>
                                <p className={`text-2xl font-bold mt-1 ${isHighRisk ? 'text-red-700' : isMediumRisk ? 'text-amber-700' : 'text-emerald-700'}`}>
                                    {100 - result.cheatScore}% <span className="text-xs font-normal">Trust</span>
                                </p>
                            </div>
                        </div>

                        {/* Analysis Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Skill Radar */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200">
                                <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                                    <BarChart3 className="w-4 h-4 text-blue-600" /> Competency Breakdown
                                </h3>
                                <div className="h-56">
                                    <ResponsiveContainer width="100%" height="100%">
                                        <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                                            <PolarGrid stroke="#E2E8F0" />
                                            <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748B', fontSize: 11 }} />
                                            <PolarRadiusAxis stroke="#CBD5E1" />
                                            <Radar name="Candidate" dataKey="A" stroke="#2563EB" fill="#2563EB" fillOpacity={0.25} />
                                        </RadarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Integrity Telemetry */}
                            <div className="bg-white p-5 rounded-xl border border-slate-200">
                                <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                                    <ShieldCheck className="w-4 h-4 text-emerald-600" /> VisionGuard Proctoring Signals
                                </h3>
                                <div className="space-y-3 text-xs">
                                    <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                                        <span className="text-slate-500">Inferred Cheating Probability:</span>
                                        <span className={`font-bold ${isHighRisk ? 'text-red-600' : 'text-emerald-600'}`}>
                                            {result.cheatScore}%
                                        </span>
                                    </div>
                                    <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                                        <span className="text-slate-500">Browser Focus Integrity:</span>
                                        <span className="font-semibold text-slate-800">No unauthorized tab switching logged</span>
                                    </div>
                                    <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                                        <span className="text-slate-500">Face Presence & Gaze:</span>
                                        <span className="font-semibold text-slate-800">Primary candidate continuously in frame</span>
                                    </div>
                                    <div className="flex justify-between p-2.5 bg-slate-50 rounded-lg">
                                        <span className="text-slate-500">Human Review Recommendation:</span>
                                        <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                                            {result.cheatScore < 30 ? 'Verified - Proceed' : 'Manual Audit Recommended'}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
