import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { db } from '../services/db';
import { useAuth } from '../contexts/AuthContext';
import { Exam, QuestionType } from '../types';
import { Button } from '../components/ui/Button';
import {
    CheckCircle2,
    Clock,
    Layers,
    FileCode2,
    Edit3,
    Send,
    Play,
    ArrowLeft,
    AlertTriangle,
    Shield,
    Award,
    Loader2
} from 'lucide-react';

export const AssessmentDetailsPage: React.FC = () => {
    const { examId } = useParams<{ examId: string }>();
    const navigate = useNavigate();
    const location = useLocation();
    const { user, isSuperAdmin } = useAuth();
    const [exam, setExam] = useState<Exam | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const justPublished = Boolean((location.state as any)?.justPublished);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            if (!examId) {
                setError('Missing assessment ID.');
                setLoading(false);
                return;
            }
            setLoading(true);
            try {
                const fetched = await db.getExamById(examId);
                if (!mounted) return;
                if (!fetched) {
                    setError('Assessment not found.');
                } else if (!isSuperAdmin && fetched.organizationId && user?.organizationId && fetched.organizationId !== user.organizationId) {
                    setError('Access denied: This assessment belongs to another organization.');
                } else {
                    setExam(fetched);
                }
            } catch (err: any) {
                if (mounted) setError(err?.message || 'Failed to load assessment details.');
            } finally {
                if (mounted) setLoading(false);
            }
        };
        load();
        return () => { mounted = false; };
    }, [examId, isSuperAdmin, user?.organizationId]);

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 mr-2 animate-spin text-blue-600" /> Loading assessment details...
            </div>
        );
    }

    if (error || !exam) {
        return (
            <div className="max-w-3xl mx-auto p-8">
                <div className="bg-white rounded-xl border border-red-200 p-6 text-center space-y-3">
                    <AlertTriangle className="w-8 h-8 text-red-500 mx-auto" />
                    <h2 className="text-base font-bold text-slate-900">{error || 'Assessment unavailable'}</h2>
                    <Button variant="secondary" size="sm" onClick={() => navigate('/dashboard')}>
                        <ArrowLeft className="w-3.5 h-3.5 mr-1.5" /> Back to Dashboard
                    </Button>
                </div>
            </div>
        );
    }

    const rounds = exam.rounds || [];
    const totalQuestions = rounds.reduce((acc, r) => acc + (r.questions?.length || 0), 0) || exam.questionCount || 0;
    const totalMarks = rounds.reduce(
        (acc, r) => acc + ((r.questions || []).reduce((qs, q) => qs + (Number(q.points) || 0), 0) || r.totalMarks || 0),
        0
    );

    return (
        <div className="max-w-6xl mx-auto p-6 sm:p-8 space-y-6 font-sans">
            {justPublished && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900 flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                        <strong>Assessment Published Successfully:</strong> "{exam.title}" is now active and ready for candidate invitations and scheduling.
                    </span>
                </div>
            )}

            {/* Header */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                        <button
                            type="button"
                            onClick={() => navigate('/dashboard')}
                            className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 mr-1"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
                        </button>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                            exam.status === 'PUBLISHED' || exam.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                        }`}>
                            {exam.status}
                        </span>
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                            exam.codingMode === 'ENTERPRISE'
                                ? 'bg-slate-900 text-white'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                        }`}>
                            {exam.codingMode === 'ENTERPRISE' ? 'Enterprise Coding Mode' : 'Standard Coding Mode (Manual Review)'}
                        </span>
                    </div>
                    <h1 className="text-xl font-bold text-slate-900">{exam.title}</h1>
                    <p className="text-xs text-slate-500">{exam.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(`/create-assessment?examId=${exam.id}`)}
                        className="text-xs"
                    >
                        <Edit3 className="w-3.5 h-3.5 mr-1.5" /> Edit Pipeline
                    </Button>
                    <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => navigate(`/candidates?examId=${exam.id}`)}
                        className="text-xs"
                    >
                        <Send className="w-3.5 h-3.5 mr-1.5" /> Invite Candidates
                    </Button>
                    <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                            navigate('/exam', {
                                state: {
                                    examId: exam.id,
                                    candidateName: user?.name || 'Admin Preview',
                                    candidateEmail: user?.email || 'preview@sentinel.ai',
                                    previewMode: true
                                }
                            })
                        }
                        className="text-xs"
                    >
                        <Play className="w-3.5 h-3.5 mr-1.5" /> Preview Candidate Experience
                    </Button>
                </div>
            </div>

            {/* Summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <span className="text-slate-500 flex items-center gap-1.5"><Layers className="w-3.5 h-3.5 text-blue-600" /> Active Rounds</span>
                    <p className="text-lg font-bold text-slate-900 mt-1">{rounds.length}</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <span className="text-slate-500 flex items-center gap-1.5"><FileCode2 className="w-3.5 h-3.5 text-indigo-600" /> Total Questions</span>
                    <p className="text-lg font-bold text-slate-900 mt-1">{totalQuestions}</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <span className="text-slate-500 flex items-center gap-1.5"><Award className="w-3.5 h-3.5 text-emerald-600" /> Total Marks</span>
                    <p className="text-lg font-bold text-slate-900 mt-1">{totalMarks}</p>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 p-4">
                    <span className="text-slate-500 flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-amber-600" /> Duration &amp; Security</span>
                    <p className="text-lg font-bold text-slate-900 mt-1">{exam.durationMinutes} mins</p>
                    <span className="text-[10px] text-slate-400 uppercase flex items-center gap-1 mt-0.5"><Shield className="w-3 h-3" /> {exam.securityLevel || 'high'}</span>
                </div>
            </div>

            {/* Rounds & Questions Breakdown */}
            <div className="space-y-4">
                {rounds.map((r, rIdx) => {
                    const qs = r.questions || [];
                    const roundMarks = qs.reduce((s, q) => s + (Number(q.points) || 0), 0) || r.totalMarks || 0;
                    return (
                        <div key={r.id || rIdx} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-[11px]">
                                        {rIdx + 1}
                                    </span>
                                    <h3 className="font-bold text-slate-900 text-sm">{r.title}</h3>
                                    <span className="px-2 py-0.5 rounded bg-slate-200/70 text-slate-700 text-[10px] font-semibold">
                                        {String(r.type).replace(/_/g, ' ')}
                                    </span>
                                </div>
                                <div className="text-slate-600 font-semibold">
                                    {qs.length} Questions • {roundMarks} Marks • {r.durationMinutes} mins
                                </div>
                            </div>
                            <div className="p-4 space-y-2.5">
                                {qs.map((q, qIdx) => (
                                    <div key={q.id || qIdx} className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-slate-500">Q{qIdx + 1}</span>
                                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-bold">{q.type}</span>
                                                <span className="text-slate-500">{q.difficulty || 'Medium'}</span>
                                            </div>
                                            <span className="font-bold text-slate-800">{q.points} Marks</span>
                                        </div>
                                        <p className="text-slate-900 font-medium">{q.text}</p>
                                        {q.type === QuestionType.MCQ && q.options && (
                                            <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                                                {q.options.map((opt, oIdx) => (
                                                    <span
                                                        key={oIdx}
                                                        className={`px-2 py-1 rounded ${oIdx === q.correctOptionIndex ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200' : 'bg-slate-50 text-slate-600'}`}
                                                    >
                                                        {String.fromCharCode(65 + oIdx)}. {opt}
                                                    </span>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};
