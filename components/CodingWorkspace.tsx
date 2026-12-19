import React, { useState } from 'react';
import {
    Terminal,
    CheckCircle2,
    XCircle,
    AlertTriangle,
    Clock,
    Cpu,
    Copy,
    Trash2,
    Play,
    ChevronDown,
    ChevronUp,
    History,
    FileCode2,
    PanelLeftClose,
    PanelLeftOpen
} from 'lucide-react';
import { CodeEditor } from './CodeEditor';
import {
    Question,
    CodingExecutionVerdict,
    CodingTestCaseResult,
    CodingSubmissionRecord,
    CodingAssessmentMode
} from '../types';
import { CodingLanguageSpec } from '../services/codingRuntimeRegistry';
import { isBrowserPracticeSupported } from '../services/browserPracticeRunner';

export interface ConsoleExecutionState {
    verdict?: CodingExecutionVerdict;
    stdout: string;
    stderr: string;
    compileOutput: string;
    exitCode?: number | null;
    runtimeMs?: number;
    memoryKb?: number;
    testCaseResults: CodingTestCaseResult[];
    message?: string;
}

export interface CodingWorkspaceProps {
    question: Question;
    code: string;
    language: string;
    availableRuntimes: CodingLanguageSpec[];
    sandboxEnabled: boolean;
    codingMode?: CodingAssessmentMode;
    customInput: string;
    onCustomInputChange: (val: string) => void;
    onCodeChange: (code: string) => void;
    onLanguageChange: (lang: string) => void;
    onRunCode: () => void;
    onRunCustomInput: () => void;
    onSubmitCode: () => void;
    onCancelExecution: () => void;
    onClearConsole: () => void;
    onPasteDetected?: (charCount: number) => void;
    isRunning: boolean;
    isSubmitting: boolean;
    executionState: ConsoleExecutionState;
    submissions: CodingSubmissionRecord[];
    saveStatus?: string;
    allowCopyPaste?: boolean;
}

type ConsoleTab = 'stdin' | 'stdout' | 'stderr' | 'compiler' | 'testcases' | 'details' | 'history' | 'preview';

interface ConsoleTabPanelProps {
    activeTab: ConsoleTab;
    customInput: string;
    onCustomInputChange: (val: string) => void;
    onRunCustomInput: () => void;
    isRunning: boolean;
    executionState: ConsoleExecutionState;
    visibleTestCases: any[];
    submissions: CodingSubmissionRecord[];
    verdictColor: (v?: CodingExecutionVerdict) => string;
    previewSrcDoc: string;
}

const ConsoleTabPanel: React.FC<ConsoleTabPanelProps> = ({
    activeTab,
    customInput,
    onCustomInputChange,
    onRunCustomInput,
    isRunning,
    executionState,
    visibleTestCases,
    submissions,
    verdictColor,
    previewSrcDoc
}) => {
    switch (activeTab) {
        case 'stdin':
            return (
                <div className="space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-slate-400 text-[11px]">Standard Input (STDIN) for Custom Execution:</span>
                        <button
                            type="button"
                            onClick={onRunCustomInput}
                            disabled={isRunning}
                            className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-sans font-semibold text-[11px] inline-flex items-center gap-1 disabled:opacity-50"
                        >
                            <Play className="w-3 h-3" /> Run Custom Input
                        </button>
                    </div>
                    <textarea
                        rows={5}
                        value={customInput}
                        onChange={(e) => onCustomInputChange(e.target.value)}
                        placeholder="Enter custom stdin lines here..."
                        className="w-full p-2 rounded bg-slate-900 border border-slate-700 text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                </div>
            );
        case 'stdout':
            return <pre className="whitespace-pre-wrap text-emerald-300">{executionState.stdout || 'No standard output.'}</pre>;
        case 'stderr':
            return <pre className="whitespace-pre-wrap text-red-300">{executionState.stderr || 'No standard error.'}</pre>;
        case 'compiler':
            return <pre className="whitespace-pre-wrap text-amber-300">{executionState.compileOutput || 'No compiler diagnostics.'}</pre>;
        case 'testcases':
            return (
                <div className="space-y-2 font-sans">
                    {executionState.testCaseResults.length > 0 ? (
                        executionState.testCaseResults.map((tc, idx) => (
                            <div key={idx} className="p-2.5 rounded bg-slate-900 border border-slate-800 space-y-1">
                                <div className="flex items-center justify-between">
                                    <span className="font-semibold text-slate-200 inline-flex items-center gap-1.5">
                                        {tc.passed ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}
                                        {tc.isHidden ? `Hidden Test Case #${idx + 1}` : `Sample Test Case #${idx + 1}`}
                                    </span>
                                    <span className="text-[11px] text-slate-400">{tc.verdict} {tc.runtimeMs ? `• ${tc.runtimeMs}ms` : ''}</span>
                                </div>
                                {!tc.isHidden && (
                                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono pt-1">
                                        <div>
                                            <span className="text-slate-500 block">Expected:</span>
                                            <pre className="text-slate-200 bg-slate-950 p-1.5 rounded">{String(tc.expected ?? '')}</pre>
                                        </div>
                                        <div>
                                            <span className="text-slate-500 block">Actual:</span>
                                            <pre className="text-slate-200 bg-slate-950 p-1.5 rounded">{String(tc.actual ?? tc.error ?? '')}</pre>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))
                    ) : visibleTestCases.length > 0 ? (
                        visibleTestCases.map((tc, idx) => (
                            <div key={idx} className="p-2 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono">
                                <span className="text-slate-400 block mb-1">Sample #{idx + 1} Input: {tc.input}</span>
                                <span className="text-slate-400 block">Expected Output: {tc.output}</span>
                            </div>
                        ))
                    ) : (
                        <p className="text-slate-400">No sample test cases configured. Use Custom Input or Run Code.</p>
                    )}
                </div>
            );
        case 'details':
            return (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-sans">
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Verdict</span>
                        <strong className="text-slate-100">{executionState.verdict || 'N/A'}</strong>
                    </div>
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Exit Code</span>
                        <strong className="text-slate-100">{executionState.exitCode ?? 'N/A'}</strong>
                    </div>
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Execution Time</span>
                        <strong className="text-slate-100">{executionState.runtimeMs ?? 0} ms</strong>
                    </div>
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                        <span className="text-[10px] text-slate-400 block">Peak Memory</span>
                        <strong className="text-slate-100">{executionState.memoryKb ?? 0} KB</strong>
                    </div>
                </div>
            );
        case 'history':
            return (
                <div className="space-y-1.5 font-sans">
                    {submissions.length === 0 ? (
                        <p className="text-slate-400">No submissions recorded yet for this question.</p>
                    ) : (
                        submissions.map(sub => (
                            <div key={sub.id} className="p-2 rounded bg-slate-900 border border-slate-800 flex items-center justify-between text-[11px]">
                                <div className="flex items-center gap-2">
                                    <FileCode2 className="w-3.5 h-3.5 text-blue-400" />
                                    <span className="font-semibold text-slate-200">{sub.language}</span>
                                    <span className="text-slate-400">{sub.passedCount}/{sub.totalCount} cases • {sub.earnedMarks}/{sub.maxMarks} marks</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${verdictColor(sub.verdict)}`}>{sub.verdict}</span>
                                    <span className="text-slate-500 flex items-center gap-1"><History className="w-3 h-3" /> {new Date(sub.submittedAt).toLocaleTimeString()}</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            );
        case 'preview':
            return (
                <div className="h-44 rounded overflow-hidden border border-slate-700 bg-white">
                    <iframe
                        title="Isolated HTML/CSS/JS Preview"
                        sandbox="allow-scripts"
                        srcDoc={previewSrcDoc}
                        className="w-full h-full border-0"
                    />
                </div>
            );
        default:
            return null;
    }
};

export const CodingWorkspace: React.FC<CodingWorkspaceProps> = ({
    question,
    code,
    language,
    availableRuntimes,
    sandboxEnabled,
    codingMode = 'STANDARD',
    customInput,
    onCustomInputChange,
    onCodeChange,
    onLanguageChange,
    onRunCode,
    onRunCustomInput,
    onSubmitCode,
    onCancelExecution,
    onClearConsole,
    onPasteDetected,
    isRunning,
    isSubmitting,
    executionState,
    submissions,
    saveStatus = 'Saved',
    allowCopyPaste = true
}) => {
    const [activeTab, setActiveTab] = useState<ConsoleTab>('testcases');
    const [problemCollapsed, setProblemCollapsed] = useState(false);
    const [consoleCollapsed, setConsoleCollapsed] = useState(false);
    const [isFullscreenIde, setIsFullscreenIde] = useState(false);
    const [leftPanePct, setLeftPanePct] = useState(38);
    const [consoleHeightPx, setConsoleHeightPx] = useState(230);
    const [projectFiles, setProjectFiles] = useState<Record<string, string>>({});
    const [activeFileName, setActiveFileName] = useState<string>('main');
    const [newFileName, setNewFileName] = useState<string>('');

    const activeSpec = availableRuntimes.find(r => r.id === language);
    const primaryFileLabel = `solution${activeSpec?.extension || '.txt'}`;
    const currentEditorValue = activeFileName === 'main' ? code : (projectFiles[activeFileName] ?? '');
    const handleActiveFileChange = (val: string) => {
        if (activeFileName === 'main') onCodeChange(val);
        else setProjectFiles(prev => ({ ...prev, [activeFileName]: val }));
    };
    const handleAddProjectFile = () => {
        const clean = newFileName.trim().replace(/[^a-zA-Z0-9._-]/g, '');
        if (!clean || clean === primaryFileLabel || projectFiles[clean] !== undefined) return;
        setProjectFiles(prev => ({ ...prev, [clean]: '' }));
        setActiveFileName(clean);
        setNewFileName('');
    };

    const visibleTestCases = (question.testCases || []).filter(tc => !tc.hidden && !tc.isHidden);

    const buildPreviewSrcDoc = (): string => {
        const safeCss = (projectFiles['styles.css'] || '').replace(/<\/style/gi, '<\\/style');
        const safeHtml =
            projectFiles['index.html'] ||
            (language === 'html'
                ? code
                : '<p style="font-family:sans-serif;padding:12px;color:#475569">Add index.html to preview HTML/CSS/JS output.</p>');
        const safeJs = (language === 'javascript' ? code : projectFiles['app.js'] || '').replace(/<\/script/gi, '<\\/script');
        return [
            '<!DOCTYPE html><html><head>',
            '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:; font-src data:;" />',
            `<style>${safeCss}</style>`,
            '</head><body>',
            safeHtml,
            `<script>${safeJs}</script>`,
            '</body></html>'
        ].join('');
    };

    const verdictColor = (v?: CodingExecutionVerdict) => {
        if (!v) return 'bg-slate-100 text-slate-700 border-slate-200';
        if (v === 'ACCEPTED') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
        if (v === 'PENDING_EVALUATION' || v === 'INFRASTRUCTURE_UNAVAILABLE') return 'bg-amber-50 text-amber-800 border-amber-200';
        return 'bg-red-50 text-red-700 border-red-200';
    };

    const handleCopyConsole = () => {
        const text = [
            executionState.compileOutput,
            executionState.stdout,
            executionState.stderr,
            executionState.message
        ].filter(Boolean).join('\n');
        if (text) navigator.clipboard?.writeText(text).catch(() => {});
    };

    return (
        <div className={`${isFullscreenIde ? 'fixed inset-0 z-50 bg-white' : 'h-[680px] rounded-lg border border-slate-200 bg-white'} flex flex-col overflow-hidden`}>
            {/* Workspace Status Bar */}
            <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] text-slate-600">
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setProblemCollapsed(p => !p)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-medium"
                    >
                        {problemCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
                        {problemCollapsed ? 'Show Problem' : 'Hide Problem'}
                    </button>
                    {!problemCollapsed && (
                        <input
                            type="range"
                            min={25}
                            max={55}
                            value={leftPanePct}
                            onChange={(e) => setLeftPanePct(Number(e.target.value))}
                            title="Resize Problem Panel Width"
                            className="w-20 accent-blue-600 hidden md:inline-block"
                        />
                    )}
                    <span className="font-semibold text-slate-800 truncate max-w-xs">
                        {question.title || 'Coding Problem'}
                    </span>
                </div>

                <div className="flex items-center gap-3">
                    <span className={`px-2 py-0.5 rounded border font-semibold ${
                        sandboxEnabled
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : codingMode === 'STANDARD'
                                ? 'bg-blue-50 text-blue-700 border-blue-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                        {sandboxEnabled
                            ? 'Enterprise Sandbox Ready'
                            : codingMode === 'STANDARD'
                                ? 'Standard Mode • Browser Practice (Unverified)'
                                : 'Enterprise Compiler Offline'}
                    </span>
                    <span className="text-slate-500">Sync: <strong className="text-slate-700">{saveStatus}</strong></span>
                </div>
            </div>

            {/* Split Workspace (stacks cleanly on mobile/tablet, side-by-side on desktop) */}
            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
                {/* Left Pane: Problem Statement */}
                {!problemCollapsed && (
                    <aside
                        style={{ ['--pane-w' as any]: `${leftPanePct}%` }}
                        className="w-full lg:w-[var(--pane-w)] max-h-56 lg:max-h-none border-b lg:border-b-0 lg:border-r border-slate-200 overflow-y-auto p-4 space-y-4 bg-white text-xs shrink-0"
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            {question.difficulty && (
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-semibold">
                                    {question.difficulty}
                                </span>
                            )}
                            {question.topic && (
                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium">
                                    {question.topic}
                                </span>
                            )}
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                                {question.points} Marks
                            </span>
                        </div>

                        <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">
                            {question.text}
                        </div>

                        {question.inputFormat && (
                            <div>
                                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[10px] mb-1">Input Format</h4>
                                <p className="text-slate-700 whitespace-pre-wrap bg-slate-50 p-2.5 rounded border border-slate-200">{question.inputFormat}</p>
                            </div>
                        )}

                        {question.outputFormat && (
                            <div>
                                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[10px] mb-1">Output Format</h4>
                                <p className="text-slate-700 whitespace-pre-wrap bg-slate-50 p-2.5 rounded border border-slate-200">{question.outputFormat}</p>
                            </div>
                        )}

                        {question.constraints && (
                            <div>
                                <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[10px] mb-1">Constraints</h4>
                                <pre className="text-slate-700 font-mono text-[11px] bg-slate-50 p-2.5 rounded border border-slate-200 whitespace-pre-wrap">{question.constraints}</pre>
                            </div>
                        )}

                        {(question.examples && question.examples.length > 0 ? question.examples : (question.sampleInput || question.sampleOutput ? [{ input: question.sampleInput || '', output: question.sampleOutput || '' }] : [])).map((ex, i) => (
                            <div key={i} className="border border-slate-200 rounded p-2.5 bg-slate-50 space-y-1.5">
                                <span className="font-bold text-[10px] uppercase text-slate-500 block">Example {i + 1}</span>
                                <div>
                                    <span className="text-[10px] font-semibold text-slate-500">Input:</span>
                                    <pre className="font-mono text-[11px] bg-white p-1.5 rounded border border-slate-200 mt-0.5 whitespace-pre-wrap">{ex.input}</pre>
                                </div>
                                <div>
                                    <span className="text-[10px] font-semibold text-slate-500">Output:</span>
                                    <pre className="font-mono text-[11px] bg-white p-1.5 rounded border border-slate-200 mt-0.5 whitespace-pre-wrap">{ex.output}</pre>
                                </div>
                                {ex.explanation && <p className="text-[11px] text-slate-600">{ex.explanation}</p>}
                            </div>
                        ))}

                        <div className="flex items-center gap-4 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                            <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> Time: {question.timeLimitSeconds || 2}s</span>
                            <span className="inline-flex items-center gap-1"><Cpu className="w-3 h-3" /> Memory: {question.memoryLimitMB || 128} MB</span>
                        </div>
                    </aside>
                )}

                {/* Right Pane: File Explorer + Monaco Editor + Integrated Console */}
                <div className="flex-1 flex flex-col min-w-0 min-h-0">
                    {/* Multi-File Explorer Strip */}
                    <div className="px-2 py-1 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 text-[11px] overflow-x-auto">
                        <div className="flex items-center gap-1">
                            <button
                                type="button"
                                onClick={() => setActiveFileName('main')}
                                className={`px-2 py-0.5 rounded font-mono ${activeFileName === 'main' ? 'bg-white border border-slate-300 text-slate-900 font-semibold' : 'text-slate-600 hover:bg-slate-200/60'}`}
                            >
                                {primaryFileLabel}
                            </button>
                            {Object.keys(projectFiles).map(fname => (
                                <button
                                    key={fname}
                                    type="button"
                                    onClick={() => setActiveFileName(fname)}
                                    className={`px-2 py-0.5 rounded font-mono ${activeFileName === fname ? 'bg-white border border-slate-300 text-slate-900 font-semibold' : 'text-slate-600 hover:bg-slate-200/60'}`}
                                >
                                    {fname}
                                </button>
                            ))}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                            <input
                                value={newFileName}
                                onChange={(e) => setNewFileName(e.target.value)}
                                placeholder="add file (e.g. index.html)"
                                className="px-2 py-0.5 border border-slate-300 rounded bg-white text-[10px] w-32"
                            />
                            <button type="button" onClick={handleAddProjectFile} className="px-2 py-0.5 rounded bg-slate-700 text-white text-[10px] font-semibold">
                                + File
                            </button>
                        </div>
                    </div>

                    <div className="flex-1 min-h-0">
                        <CodeEditor
                            initialCode={currentEditorValue}
                            language={activeFileName.endsWith('.html') ? 'html' : activeFileName.endsWith('.css') ? 'css' : language}
                            availableRuntimes={availableRuntimes}
                            sandboxEnabled={sandboxEnabled || (codingMode === 'STANDARD' && isBrowserPracticeSupported(language))}
                            onChange={handleActiveFileChange}
                            onRun={onRunCode}
                            onSubmit={onSubmitCode}
                            onCancel={onCancelExecution}
                            onLanguageChange={onLanguageChange}
                            onPasteDetected={onPasteDetected}
                            isRunning={isRunning}
                            isSubmitting={isSubmitting}
                            starterCode={question.starterCodeMap?.[language] || question.starterCode}
                            allowCopyPaste={allowCopyPaste}
                            isFullscreen={isFullscreenIde}
                            onToggleFullscreen={() => setIsFullscreenIde(f => !f)}
                            compileDiagnostics={executionState.compileOutput || executionState.stderr}
                        />
                    </div>

                    {/* Integrated Execution Console */}
                    <div
                        style={{ height: consoleCollapsed ? '34px' : `${consoleHeightPx}px` }}
                        className="border-t border-slate-300 bg-slate-950 text-slate-100 flex flex-col shrink-0"
                    >
                        {/* Console Tabs Header */}
                        <div className="flex items-center justify-between px-2 py-1 bg-slate-900 border-b border-slate-800 text-[11px]">
                            <div className="flex items-center gap-1 overflow-x-auto">
                                <Terminal className="w-3.5 h-3.5 text-slate-400 mr-1 shrink-0" />
                                {(
                                    [
                                        ['testcases', 'Test Cases'],
                                        ['stdin', 'Custom Input'],
                                        ['stdout', 'STDOUT'],
                                        ['stderr', 'STDERR'],
                                        ['compiler', 'Compiler'],
                                        ['details', 'Execution Details'],
                                        ['history', `Submissions (${submissions.length})`],
                                        ['preview', 'HTML Preview']
                                    ] as [ConsoleTab, string][]
                                ).map(([id, label]) => (
                                    <button
                                        key={id}
                                        type="button"
                                        onClick={() => { setActiveTab(id); setConsoleCollapsed(false); }}
                                        className={`px-2 py-0.5 rounded font-medium whitespace-nowrap ${
                                            activeTab === id && !consoleCollapsed
                                                ? 'bg-blue-600 text-white'
                                                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                                {executionState.verdict && (
                                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${verdictColor(executionState.verdict)}`}>
                                        {executionState.verdict.replace(/_/g, ' ')}
                                    </span>
                                )}
                                <button type="button" onClick={handleCopyConsole} title="Copy Output" className="p-1 text-slate-400 hover:text-white">
                                    <Copy className="w-3 h-3" />
                                </button>
                                <button type="button" onClick={onClearConsole} title="Clear Console" className="p-1 text-slate-400 hover:text-white">
                                    <Trash2 className="w-3 h-3" />
                                </button>
                                <button type="button" onClick={() => setConsoleCollapsed(c => !c)} title="Expand/Collapse Console" className="p-1 text-slate-400 hover:text-white">
                                    {consoleCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                                </button>
                            </div>
                        </div>

                        {/* Console Body */}
                        {!consoleCollapsed && (
                            <div className="flex-1 overflow-y-auto p-3 font-mono text-xs space-y-2">
                                {executionState.message && (
                                    <div className="px-2.5 py-1.5 rounded bg-amber-950/70 border border-amber-700/60 text-amber-200 flex items-center gap-2">
                                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                        <span>{executionState.message}</span>
                                    </div>
                                )}

                                <ConsoleTabPanel
                                    activeTab={activeTab}
                                    customInput={customInput}
                                    onCustomInputChange={onCustomInputChange}
                                    onRunCustomInput={onRunCustomInput}
                                    isRunning={isRunning}
                                    executionState={executionState}
                                    visibleTestCases={visibleTestCases}
                                    submissions={submissions}
                                    verdictColor={verdictColor}
                                    previewSrcDoc={activeTab === 'preview' ? buildPreviewSrcDoc() : ''}
                                />
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
