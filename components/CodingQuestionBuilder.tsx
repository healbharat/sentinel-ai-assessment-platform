import React, { useState } from 'react';
import {
    Plus,
    Trash2,
    CheckCircle2,
    AlertTriangle,
    Download,
    Upload,
    Play,
    Eye,
    EyeOff
} from 'lucide-react';
import {
    Question,
    QuestionType,
    QuestionDifficulty,
    QuestionCategory,
    TestCase,
    CodingEvaluationMode,
    CodingIoMode
} from '../types';
import { CODING_LANGUAGE_REGISTRY } from '../services/codingRuntimeRegistry';
import { auth } from '../services/firebase';
import { apiUrl } from '../services/apiConfig';

interface CodingQuestionBuilderProps {
    initialQuestion?: Partial<Question>;
    onSave: (question: Question) => void;
    onCancel: () => void;
}

export const CodingQuestionBuilder: React.FC<CodingQuestionBuilderProps> = ({
    initialQuestion,
    onSave,
    onCancel
}) => {
    const [title, setTitle] = useState(initialQuestion?.title || '');
    const [text, setText] = useState(initialQuestion?.text || '');
    const [difficulty, setDifficulty] = useState<QuestionDifficulty>(initialQuestion?.difficulty || QuestionDifficulty.MEDIUM);
    const [topic, setTopic] = useState(initialQuestion?.topic || 'Algorithms');
    const [tagsInput, setTagsInput] = useState((initialQuestion?.tags || ['arrays']).join(', '));
    const [inputFormat, setInputFormat] = useState(initialQuestion?.inputFormat || '');
    const [outputFormat, setOutputFormat] = useState(initialQuestion?.outputFormat || '');
    const [constraints, setConstraints] = useState(initialQuestion?.constraints || '1 <= N <= 10^5');
    const [points, setPoints] = useState(initialQuestion?.points || 20);
    const [timeLimitSeconds, setTimeLimitSeconds] = useState(initialQuestion?.timeLimitSeconds || 2);
    const [memoryLimitMB, setMemoryLimitMB] = useState(initialQuestion?.memoryLimitMB || 128);
    const [maxSubmissions, setMaxSubmissions] = useState(initialQuestion?.maxSubmissions || 10);
    const [ioMode, setIoMode] = useState<CodingIoMode>(initialQuestion?.ioMode || 'STDIN_STDOUT');
    const [evaluationMode, setEvaluationMode] = useState<CodingEvaluationMode>(initialQuestion?.evaluationMode || 'WHITESPACE_INSENSITIVE');
    const [editorial, setEditorial] = useState(initialQuestion?.editorial || '');
    const [selectedLang, setSelectedLang] = useState('python');
    const [starterCodeMap, setStarterCodeMap] = useState<Record<string, string>>(
        initialQuestion?.starterCodeMap || {
            python: CODING_LANGUAGE_REGISTRY.find(r => r.id === 'python')?.starterCode || '',
            javascript: CODING_LANGUAGE_REGISTRY.find(r => r.id === 'javascript')?.starterCode || '',
            java: CODING_LANGUAGE_REGISTRY.find(r => r.id === 'java')?.starterCode || ''
        }
    );
    const [referenceSolution, setReferenceSolution] = useState<Record<string, string>>(initialQuestion?.referenceSolution || {});
    const [testCases, setTestCases] = useState<TestCase[]>(
        initialQuestion?.testCases || [
            { input: '5\n', output: '5', hidden: false, weight: 1, explanation: 'Sample case' },
            { input: '42\n', output: '42', hidden: true, weight: 2 }
        ]
    );
    const [validationMsg, setValidationMsg] = useState<string | null>(null);

    const handleAddTestCase = (hidden: boolean) => {
        setTestCases(prev => [...prev, { input: '', output: '', hidden, weight: hidden ? 2 : 1 }]);
    };

    const handleValidateReference = async () => {
        const refCode = referenceSolution[selectedLang];
        if (!refCode?.trim()) {
            setValidationMsg(`Enter a reference solution for ${selectedLang} first.`);
            return;
        }
        try {
            const token = await auth.currentUser?.getIdToken().catch(() => null);
            const resp = await fetch(apiUrl('/api/exam/code/run'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(token ? { Authorization: `Bearer ${token}` } : {})
                },
                body: JSON.stringify({
                    code: refCode,
                    language: selectedLang,
                    visibleTestCases: testCases.filter(tc => !tc.hidden)
                })
            });
            const data = await resp.json().catch(() => ({}));
            if (resp.status === 503) {
                setValidationMsg('Sandbox worker is currently disabled (503). Reference code saved without live validation.');
                return;
            }
            setValidationMsg(data.success ? `Reference passed ${data.passed}/${data.total} sample cases.` : `Reference failed: ${data.error || data.verdict}`);
        } catch (err: any) {
            setValidationMsg(`Validation error: ${err?.message}`);
        }
    };

    const handleExportJson = () => {
        const blob = new Blob([JSON.stringify({ title, text, difficulty, topic, inputFormat, outputFormat, constraints, points, testCases, starterCodeMap, editorial }, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${(title || 'coding-question').toLowerCase().replace(/\s+/g, '-')}.json`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result || '{}'));
                if (parsed.title) setTitle(parsed.title);
                if (parsed.text) setText(parsed.text);
                if (parsed.inputFormat) setInputFormat(parsed.inputFormat);
                if (parsed.outputFormat) setOutputFormat(parsed.outputFormat);
                if (parsed.constraints) setConstraints(parsed.constraints);
                if (Array.isArray(parsed.testCases)) setTestCases(parsed.testCases);
                setValidationMsg('Imported question JSON.');
            } catch {
                setValidationMsg('Invalid JSON file.');
            }
        };
        reader.readAsText(file);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() || !text.trim() || testCases.length === 0) {
            setValidationMsg('Title, problem statement, and at least 1 test case are required.');
            return;
        }
        const q: Question = {
            id: initialQuestion?.id || `q_code_${Date.now()}`,
            type: QuestionType.CODING,
            category: QuestionCategory.CODING,
            title: title.trim(),
            text: text.trim(),
            difficulty,
            topic: topic.trim(),
            tags: tagsInput.split(',').map(s => s.trim()).filter(Boolean),
            inputFormat,
            outputFormat,
            constraints,
            points: Number(points) || 20,
            timeLimitSeconds: Number(timeLimitSeconds) || 2,
            memoryLimitMB: Number(memoryLimitMB) || 128,
            maxSubmissions: Number(maxSubmissions) || 10,
            ioMode,
            evaluationMode,
            supportedLanguages: Object.keys(starterCodeMap),
            starterCodeMap,
            starterCode: starterCodeMap[selectedLang] || '',
            referenceSolution,
            editorial,
            testCases,
            version: (initialQuestion?.version || 0) + 1
        };
        onSave(q);
    };

    return (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-lg p-5 space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                    <h3 className="text-sm font-bold text-slate-900">Enterprise Coding Question Builder</h3>
                    <p className="text-[11px] text-slate-500">Version {(initialQuestion?.version || 0) + 1} • Hidden test cases are stored server-side only</p>
                </div>
                <div className="flex items-center gap-2">
                    <label className="px-2.5 py-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 cursor-pointer inline-flex items-center gap-1 font-medium text-slate-700">
                        <Upload className="w-3.5 h-3.5" /> Import JSON
                        <input type="file" accept="application/json" onChange={handleImportJson} className="hidden" />
                    </label>
                    <button type="button" onClick={handleExportJson} className="px-2.5 py-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 inline-flex items-center gap-1 font-medium text-slate-700">
                        <Download className="w-3.5 h-3.5" /> Export JSON
                    </button>
                </div>
            </div>

            {validationMsg && (
                <div className="px-3 py-2 rounded border border-amber-200 bg-amber-50 text-amber-900 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>{validationMsg}</span>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">Question Title *</label>
                    <input value={title} onChange={e => setTitle(e.target.value)} required placeholder="e.g. Two Sum / Balanced Brackets" className="w-full px-3 py-1.5 border border-slate-300 rounded" />
                </div>
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Difficulty</label>
                    <select value={difficulty} onChange={e => setDifficulty(e.target.value as QuestionDifficulty)} className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white">
                        {Object.values(QuestionDifficulty).map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Max Marks</label>
                    <input type="number" min={1} value={points} onChange={e => setPoints(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded" />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Topic</label>
                    <input value={topic} onChange={e => setTopic(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 rounded" />
                </div>
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Skill Tags (comma-separated)</label>
                    <input value={tagsInput} onChange={e => setTagsInput(e.target.value)} className="w-full px-3 py-1.5 border border-slate-300 rounded" />
                </div>
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">I/O Mode</label>
                    <select value={ioMode} onChange={e => setIoMode(e.target.value as CodingIoMode)} className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white">
                        <option value="STDIN_STDOUT">Standard I/O (STDIN / STDOUT)</option>
                        <option value="FUNCTION">Function Harness (JS)</option>
                    </select>
                </div>
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Judge Matching</label>
                    <select value={evaluationMode} onChange={e => setEvaluationMode(e.target.value as CodingEvaluationMode)} className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white">
                        <option value="WHITESPACE_INSENSITIVE">Whitespace Insensitive</option>
                        <option value="EXACT">Exact Character Match</option>
                        <option value="FLOAT_TOLERANCE">Floating-Point Tolerance</option>
                    </select>
                </div>
            </div>

            <div>
                <label className="block font-semibold text-slate-700 mb-1">Problem Statement *</label>
                <textarea rows={4} value={text} onChange={e => setText(e.target.value)} required className="w-full p-2.5 border border-slate-300 rounded" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Input Format</label>
                    <textarea rows={2} value={inputFormat} onChange={e => setInputFormat(e.target.value)} className="w-full p-2 border border-slate-300 rounded" />
                </div>
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Output Format</label>
                    <textarea rows={2} value={outputFormat} onChange={e => setOutputFormat(e.target.value)} className="w-full p-2 border border-slate-300 rounded" />
                </div>
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Constraints</label>
                    <textarea rows={2} value={constraints} onChange={e => setConstraints(e.target.value)} className="w-full p-2 border border-slate-300 rounded font-mono" />
                </div>
            </div>

            {/* Limits */}
            <div className="grid grid-cols-3 gap-3">
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Time Limit (sec)</label>
                    <input type="number" min={1} max={10} value={timeLimitSeconds} onChange={e => setTimeLimitSeconds(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded" />
                </div>
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Memory Limit (MB)</label>
                    <input type="number" min={64} max={512} value={memoryLimitMB} onChange={e => setMemoryLimitMB(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded" />
                </div>
                <div>
                    <label className="block font-semibold text-slate-700 mb-1">Max Submissions</label>
                    <input type="number" min={1} max={50} value={maxSubmissions} onChange={e => setMaxSubmissions(Number(e.target.value))} className="w-full px-3 py-1.5 border border-slate-300 rounded" />
                </div>
            </div>

            {/* Language Starter Code & Reference Solution */}
            <div className="border border-slate-200 rounded p-3 space-y-3 bg-slate-50">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">Language Template & Reference:</span>
                        <select value={selectedLang} onChange={e => setSelectedLang(e.target.value)} className="px-2 py-1 border border-slate-300 rounded bg-white">
                            {CODING_LANGUAGE_REGISTRY.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                        </select>
                    </div>
                    <button type="button" onClick={handleValidateReference} className="px-2.5 py-1 rounded bg-slate-800 text-white font-semibold inline-flex items-center gap-1">
                        <Play className="w-3 h-3" /> Validate Reference
                    </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                        <label className="block font-semibold text-slate-600 mb-1">Starter Code ({selectedLang})</label>
                        <textarea
                            rows={5}
                            value={starterCodeMap[selectedLang] || ''}
                            onChange={e => setStarterCodeMap(prev => ({ ...prev, [selectedLang]: e.target.value }))}
                            className="w-full p-2 border border-slate-300 rounded font-mono bg-white"
                        />
                    </div>
                    <div>
                        <label className="block font-semibold text-slate-600 mb-1">Reference Solution ({selectedLang})</label>
                        <textarea
                            rows={5}
                            value={referenceSolution[selectedLang] || ''}
                            onChange={e => setReferenceSolution(prev => ({ ...prev, [selectedLang]: e.target.value }))}
                            placeholder="Optional reference solution for evaluator verification"
                            className="w-full p-2 border border-slate-300 rounded font-mono bg-white"
                        />
                    </div>
                </div>
            </div>

            {/* Test Cases */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">Test Cases ({testCases.length})</span>
                    <div className="flex items-center gap-2">
                        <button type="button" onClick={() => handleAddTestCase(false)} className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 inline-flex items-center gap-1 font-medium">
                            <Plus className="w-3 h-3" /> Add Public Case
                        </button>
                        <button type="button" onClick={() => handleAddTestCase(true)} className="px-2.5 py-1 rounded border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 inline-flex items-center gap-1 font-medium">
                            <Plus className="w-3 h-3" /> Add Hidden Case
                        </button>
                    </div>
                </div>
                <div className="space-y-2">
                    {testCases.map((tc, idx) => (
                        <div key={idx} className="p-2.5 border border-slate-200 rounded bg-slate-50 grid grid-cols-1 md:grid-cols-12 gap-2 items-start">
                            <div className="md:col-span-4">
                                <span className="text-[10px] font-semibold text-slate-500 block">Input #{idx + 1}</span>
                                <textarea rows={2} value={tc.input} onChange={e => setTestCases(prev => prev.map((item, i) => i === idx ? { ...item, input: e.target.value } : item))} className="w-full p-1.5 border border-slate-300 rounded font-mono bg-white" />
                            </div>
                            <div className="md:col-span-4">
                                <span className="text-[10px] font-semibold text-slate-500 block">Expected Output</span>
                                <textarea rows={2} value={tc.output} onChange={e => setTestCases(prev => prev.map((item, i) => i === idx ? { ...item, output: e.target.value } : item))} className="w-full p-1.5 border border-slate-300 rounded font-mono bg-white" />
                            </div>
                            <div className="md:col-span-2">
                                <span className="text-[10px] font-semibold text-slate-500 block">Weight</span>
                                <input type="number" min={1} value={tc.weight || 1} onChange={e => setTestCases(prev => prev.map((item, i) => i === idx ? { ...item, weight: Number(e.target.value) } : item))} className="w-full px-2 py-1 border border-slate-300 rounded bg-white" />
                            </div>
                            <div className="md:col-span-2 flex items-center justify-end gap-1.5 pt-4">
                                <button type="button" onClick={() => setTestCases(prev => prev.map((item, i) => i === idx ? { ...item, hidden: !item.hidden } : item))} className={`px-2 py-1 rounded border text-[10px] font-semibold inline-flex items-center gap-1 ${tc.hidden ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-700 border-slate-300'}`}>
                                    {tc.hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />} {tc.hidden ? 'Hidden' : 'Public'}
                                </button>
                                <button type="button" onClick={() => setTestCases(prev => prev.filter((_, i) => i !== idx))} className="p-1 text-red-600 hover:bg-red-50 rounded">
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div>
                <label className="block font-semibold text-slate-700 mb-1">Editorial Explanation (Evaluator Reference)</label>
                <textarea rows={2} value={editorial} onChange={e => setEditorial(e.target.value)} className="w-full p-2 border border-slate-300 rounded" />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button type="button" onClick={onCancel} className="px-3 py-1.5 rounded border border-slate-300 text-slate-700 font-medium">Cancel</button>
                <button type="submit" className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Save Coding Question
                </button>
            </div>
        </form>
    );
};
