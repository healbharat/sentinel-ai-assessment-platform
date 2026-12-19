import React, { useEffect, useState } from 'react';
import {
    Code2,
    CheckCircle2,
    XCircle,
    Download,
    RefreshCw,
    Clock,
    Cpu,
    MessageSquare
} from 'lucide-react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db as firestoreDb, auth } from '../../services/firebase';
import { useAuth } from '../../contexts/AuthContext';
import { CodingSubmissionRecord } from '../../types';
import { apiUrl } from '../../services/apiConfig';

export const CodingEvaluationDashboard: React.FC = () => {
    const { user } = useAuth();
    const [submissions, setSubmissions] = useState<CodingSubmissionRecord[]>([]);
    const [selected, setSelected] = useState<CodingSubmissionRecord | null>(null);
    const [manualMarks, setManualMarks] = useState<number>(0);
    const [comment, setComment] = useState<string>('');
    const [decision, setDecision] = useState<string>('SHORTLISTED');
    const [saving, setSaving] = useState<boolean>(false);
    const [statusMsg, setStatusMsg] = useState<string>('');

    useEffect(() => {
        if (!user?.organizationId) return;
        const q = query(
            collection(firestoreDb, 'coding_submissions'),
            where('organizationId', '==', user.organizationId)
        );
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as CodingSubmissionRecord))
                .sort((a, b) => (b.submittedAt || '').localeCompare(a.submittedAt || ''));
            setSubmissions(list);
        }, (err) => {
            console.error('Coding submissions listener error:', err);
        });
    }, [user?.organizationId]);

    const handleSelect = (sub: CodingSubmissionRecord) => {
        setSelected(sub);
        setManualMarks(sub.earnedMarks);
        setComment((sub as any).evaluatorComment || '');
        setDecision((sub as any).decision || 'SHORTLISTED');
        setStatusMsg('');
    };

    const handleSaveReview = async () => {
        if (!selected) return;
        setSaving(true);
        setStatusMsg('');
        try {
            const token = await auth.currentUser?.getIdToken();
            const resp = await fetch(apiUrl('/api/exam/code/reevaluate'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    submissionId: selected.id,
                    manualMarks,
                    evaluatorComment: comment,
                    decision
                })
            });
            const data = await resp.json();
            if (!resp.ok || !data.success) throw new Error(data.error || 'Failed to save review');
            setStatusMsg('Manual review & audited decision saved.');
        } catch (err: any) {
            setStatusMsg(err?.message || 'Review update failed.');
        } finally {
            setSaving(false);
        }
    };

    const handleExportCsv = () => {
        const headers = ['SubmissionID', 'CandidateUID', 'QuestionID', 'Language', 'Verdict', 'Passed', 'Total', 'Marks', 'MaxMarks', 'RuntimeMs', 'SubmittedAt'];
        const rows = submissions.map(s => [
            s.id, s.candidateUid, s.questionId, s.language, s.verdict, s.passedCount, s.totalCount, s.earnedMarks, s.maxMarks, s.runtimeMs, s.submittedAt
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `coding-evaluations-${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-5 text-xs">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-xl font-bold text-slate-900">Coding Assessment Evaluation Console</h1>
                    <p className="text-slate-500">Tenant-isolated source code review, test case breakdown, and audited human re-evaluation</p>
                </div>
                <button
                    type="button"
                    onClick={handleExportCsv}
                    className="px-3 py-1.5 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold inline-flex items-center gap-1.5"
                >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Submissions Table */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 font-bold text-slate-800 flex items-center justify-between">
                        <span>Candidate Submissions ({submissions.length})</span>
                        <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
                        {submissions.length === 0 ? (
                            <div className="p-6 text-center text-slate-400">No coding submissions recorded for your organization yet.</div>
                        ) : (
                            submissions.map(sub => (
                                <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => handleSelect(sub)}
                                    className={`w-full text-left p-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between ${selected?.id === sub.id ? 'bg-blue-50/70' : ''}`}
                                >
                                    <div className="space-y-0.5 min-w-0">
                                        <div className="font-semibold text-slate-900 truncate">{sub.questionId} · {sub.language}</div>
                                        <div className="text-[11px] text-slate-500 font-mono truncate">UID: {sub.candidateUid}</div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${sub.verdict === 'ACCEPTED' ? 'bg-emerald-50 text-emerald-700' : sub.verdict === 'PENDING_EVALUATION' ? 'bg-amber-50 text-amber-800' : 'bg-red-50 text-red-700'}`}>
                                            {sub.verdict}
                                        </span>
                                        <div className="text-[11px] text-slate-600 mt-0.5 font-semibold">{sub.earnedMarks}/{sub.maxMarks} pts</div>
                                    </div>
                                </button>
                            ))
                        )}
                    </div>
                </div>

                {/* Source Code & Review Panel */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                    {!selected ? (
                        <div className="py-20 text-center text-slate-400">
                            <Code2 className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                            Select a coding submission to inspect source code, test cases, and record an audited review.
                        </div>
                    ) : (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                                <div>
                                    <h2 className="font-bold text-sm text-slate-900">{selected.questionId} ({selected.language})</h2>
                                    <span className="text-[11px] text-slate-500 font-mono">Submission: {selected.id}</span>
                                </div>
                                <div className="flex items-center gap-3 text-[11px] text-slate-600">
                                    <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {selected.runtimeMs} ms</span>
                                    <span className="inline-flex items-center gap-1"><Cpu className="w-3.5 h-3.5" /> {selected.memoryKb} KB</span>
                                </div>
                            </div>

                            <div>
                                <span className="font-bold text-slate-700 block mb-1">Submitted Source Code</span>
                                <pre className="p-3 rounded bg-slate-950 text-slate-100 font-mono text-[11px] overflow-x-auto max-h-64">{selected.code}</pre>
                            </div>

                            <div className="space-y-1.5">
                                <span className="font-bold text-slate-700 block">Test Case Breakdown ({selected.passedCount}/{selected.totalCount} passed)</span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                                    {(selected.testCaseResults || []).map((tc, i) => (
                                        <div key={i} className="p-2 rounded border border-slate-200 bg-slate-50 flex items-center justify-between">
                                            <span className="inline-flex items-center gap-1.5 font-medium">
                                                {tc.passed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <XCircle className="w-3.5 h-3.5 text-red-600" />}
                                                Case #{i + 1} {tc.isHidden ? '(Hidden)' : '(Sample)'}
                                            </span>
                                            <span className="text-[10px] text-slate-500">{tc.verdict}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="pt-3 border-t border-slate-200 space-y-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Override Marks (Max {selected.maxMarks})</label>
                                        <input type="number" min={0} max={selected.maxMarks} value={manualMarks} onChange={e => setManualMarks(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded" />
                                    </div>
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Human Review Decision</label>
                                        <select value={decision} onChange={e => setDecision(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white">
                                            <option value="SHORTLISTED">Shortlist</option>
                                            <option value="RETEST">Retest</option>
                                            <option value="CLEARED">Clear Proctoring Flag</option>
                                            <option value="REJECTED">Reject (Human Reviewed)</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1 inline-flex items-center gap-1"><MessageSquare className="w-3.5 h-3.5" /> Evaluator Comment</label>
                                    <textarea rows={2} value={comment} onChange={e => setComment(e.target.value)} placeholder="Add audited review notes..." className="w-full p-2 border border-slate-300 rounded" />
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-emerald-700 font-medium">{statusMsg}</span>
                                    <button type="button" onClick={handleSaveReview} disabled={saving} className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50">
                                        {saving ? 'Saving...' : 'Save Audited Review'}
                                    </button>
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};
