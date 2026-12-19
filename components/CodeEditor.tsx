import React, { useEffect, useRef, useState } from 'react';
import Editor, { OnMount, loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from '../node_modules/monaco-editor/esm/vs/editor/editor.worker.js?worker';
import tsWorker from '../node_modules/monaco-editor/esm/vs/language/typescript/ts.worker.js?worker';
import jsonWorker from '../node_modules/monaco-editor/esm/vs/language/json/json.worker.js?worker';

if (typeof self !== 'undefined' && !(self as any).MonacoEnvironment) {
    (self as any).MonacoEnvironment = {
        getWorker(_: any, label: string) {
            if (label === 'typescript' || label === 'javascript') return new tsWorker();
            if (label === 'json') return new jsonWorker();
            return new editorWorker();
        }
    };
}
loader.config({ monaco });
import {
    Play,
    RotateCcw,
    Sun,
    Moon,
    AlignLeft,
    Maximize2,
    Minimize2,
    Loader2,
    Send,
    Square
} from 'lucide-react';
import { CodingLanguageSpec, CODING_LANGUAGE_REGISTRY } from '../services/codingRuntimeRegistry';

interface CodeEditorProps {
    initialCode: string;
    language: string;
    availableRuntimes?: CodingLanguageSpec[];
    sandboxEnabled?: boolean;
    onChange: (code: string) => void;
    onRun: () => void;
    onSubmit?: () => void;
    onCancel?: () => void;
    onLanguageChange: (lang: string) => void;
    onPasteDetected?: (charCount: number) => void;
    isRunning: boolean;
    isSubmitting?: boolean;
    starterCode?: string;
    allowCopyPaste?: boolean;
    isFullscreen?: boolean;
    onToggleFullscreen?: () => void;
    compileDiagnostics?: string;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
    initialCode,
    language,
    availableRuntimes,
    sandboxEnabled = false,
    onChange,
    onRun,
    onSubmit,
    onCancel,
    onLanguageChange,
    onPasteDetected,
    isRunning,
    isSubmitting = false,
    starterCode,
    allowCopyPaste = true,
    isFullscreen = false,
    onToggleFullscreen,
    compileDiagnostics
}) => {
    const editorRef = useRef<any>(null);
    const [theme, setTheme] = useState<'vs-dark' | 'vs-light'>('vs-dark');
    const [fontSize, setFontSize] = useState<number>(14);
    const [showMinimap, setShowMinimap] = useState<boolean>(false);
    const [confirmReset, setConfirmReset] = useState<boolean>(false);

    const registry = availableRuntimes && availableRuntimes.length > 0
        ? availableRuntimes
        : CODING_LANGUAGE_REGISTRY;
    const verifiedRuntimes = registry.filter(r => r.available);
    const displayRuntimes = verifiedRuntimes.length > 0 ? verifiedRuntimes : registry.filter(r => r.id === language);
    const activeSpec = registry.find(r => r.id === language) || registry[0];

    // Parse compiler/syntax error line numbers into Monaco model markers
    useEffect(() => {
        const editor = editorRef.current;
        if (!editor) return;
        const model = editor.getModel();
        if (!model) return;

        if (!compileDiagnostics) {
            monaco.editor.setModelMarkers(model, 'sentinel-compiler', []);
            return;
        }

        const markers: monaco.editor.IMarkerData[] = [];
        const lines = compileDiagnostics.split(/\r?\n/);
        for (const l of lines) {
            const match = l.match(/(?:line\s+|:)(\d+)(?::(\d+))?/i);
            if (match) {
                const lineNum = Math.max(1, Math.min(model.getLineCount(), Number(match[1])));
                const col = match[2] ? Math.max(1, Number(match[2])) : 1;
                markers.push({
                    severity: monaco.MarkerSeverity.Error,
                    startLineNumber: lineNum,
                    startColumn: col,
                    endLineNumber: lineNum,
                    endColumn: model.getLineMaxColumn(lineNum),
                    message: l.trim()
                });
            }
        }
        monaco.editor.setModelMarkers(model, 'sentinel-compiler', markers);
    }, [compileDiagnostics]);

    const handleMount: OnMount = (editor, monaco) => {
        editorRef.current = editor;

        // Keyboard shortcuts: Ctrl+Enter = Run, Ctrl+Shift+Enter = Submit
        editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
            onRun();
        });
        if (onSubmit) {
            editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => {
                onSubmit();
            });
        }

        // Large-paste / copy-paste monitoring (review indicator only)
        editor.onDidPaste((e: any) => {
            try {
                const model = editor.getModel();
                const pastedText = model?.getValueInRange(e.range) || '';
                if (pastedText.length > 0 && onPasteDetected) {
                    onPasteDetected(pastedText.length);
                }
            } catch {
                // Ignore range read error
            }
        });
    };

    const handleFormat = () => {
        editorRef.current?.getAction('editor.action.formatDocument')?.run();
    };

    const handleReset = () => {
        const fallback = starterCode || activeSpec?.starterCode || '';
        onChange(fallback);
        setConfirmReset(false);
    };

    return (
        <div className={`flex flex-col h-full border ${theme === 'vs-dark' ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}>
            {/* IDE Toolbar */}
            <div className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b text-xs ${theme === 'vs-dark' ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex items-center gap-2">
                    <select
                        aria-label="Programming Language"
                        value={language}
                        onChange={(e) => onLanguageChange(e.target.value)}
                        className={`px-2.5 py-1 rounded border text-xs font-medium focus:outline-none ${theme === 'vs-dark' ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                    >
                        {displayRuntimes.map(rt => (
                            <option key={rt.id} value={rt.id}>
                                {rt.label} {rt.available ? `(${rt.runtimeVersion})` : '(Unavailable)'}
                            </option>
                        ))}
                    </select>

                    {!sandboxEnabled && (
                        <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[11px] font-medium">
                            Sandbox Disabled
                        </span>
                    )}

                    <select
                        aria-label="Editor Font Size"
                        value={fontSize}
                        onChange={(e) => setFontSize(Number(e.target.value))}
                        className={`px-2 py-1 rounded border text-[11px] ${theme === 'vs-dark' ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-300 text-slate-700'}`}
                    >
                        {[12, 13, 14, 15, 16, 18].map(sz => (
                            <option key={sz} value={sz}>{sz}px</option>
                        ))}
                    </select>

                    <button
                        type="button"
                        onClick={() => setShowMinimap(m => !m)}
                        title="Toggle Minimap"
                        className={`px-2 py-1 rounded border text-[11px] ${showMinimap ? 'border-blue-500 text-blue-400' : theme === 'vs-dark' ? 'border-slate-700 text-slate-400' : 'border-slate-300 text-slate-600'}`}
                    >
                        Map
                    </button>

                    <button
                        type="button"
                        onClick={handleFormat}
                        title="Format Code"
                        className={`p-1.5 rounded border ${theme === 'vs-dark' ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'}`}
                    >
                        <AlignLeft className="w-3.5 h-3.5" />
                    </button>

                    <button
                        type="button"
                        onClick={() => setTheme(t => (t === 'vs-dark' ? 'vs-light' : 'vs-dark'))}
                        title="Toggle Editor Theme"
                        className={`p-1.5 rounded border ${theme === 'vs-dark' ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'}`}
                    >
                        {theme === 'vs-dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    </button>

                    <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        title="Reset to Starter Code"
                        className={`p-1.5 rounded border ${theme === 'vs-dark' ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'}`}
                    >
                        <RotateCcw className="w-3.5 h-3.5" />
                    </button>

                    {onToggleFullscreen && (
                        <button
                            type="button"
                            onClick={onToggleFullscreen}
                            title="Toggle Fullscreen IDE"
                            className={`p-1.5 rounded border ${theme === 'vs-dark' ? 'border-slate-700 hover:bg-slate-800 text-slate-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'}`}
                        >
                            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {isRunning && onCancel ? (
                        <button
                            type="button"
                            onClick={onCancel}
                            className="px-3 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-semibold text-xs flex items-center gap-1.5"
                        >
                            <Square className="w-3 h-3 fill-current" /> Cancel
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={onRun}
                            disabled={isRunning || isSubmitting}
                            className="px-3 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50"
                        >
                            {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                            Run Code
                        </button>
                    )}

                    {onSubmit && (
                        <button
                            type="button"
                            onClick={onSubmit}
                            disabled={isRunning || isSubmitting}
                            className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center gap-1.5 disabled:opacity-50"
                        >
                            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                            Submit Code
                        </button>
                    )}
                </div>
            </div>

            {!allowCopyPaste && (
                <div className="px-3 py-1 bg-amber-950/60 border-b border-amber-800/40 text-[11px] text-amber-300">
                    Copy-paste monitoring is active for this assessment. Large pastes are logged for evaluator review.
                </div>
            )}

            {/* Reset Confirmation Bar */}
            {confirmReset && (
                <div className="px-3 py-2 bg-amber-50 border-b border-amber-200 text-amber-900 flex items-center justify-between text-xs">
                    <span>Reset code in editor to starter template? Your current edits for this question will be replaced.</span>
                    <div className="flex items-center gap-2">
                        <button type="button" onClick={() => setConfirmReset(false)} className="px-2 py-0.5 rounded border border-amber-300 bg-white text-slate-700">
                            Cancel
                        </button>
                        <button type="button" onClick={handleReset} className="px-2 py-0.5 rounded bg-amber-600 text-white font-semibold">
                            Confirm Reset
                        </button>
                    </div>
                </div>
            )}

            {/* Monaco Editor Surface */}
            <div className="flex-1 min-h-0">
                <Editor
                    height="100%"
                    language={activeSpec?.monacoLanguage || 'javascript'}
                    theme={theme}
                    value={initialCode}
                    onChange={(val) => onChange(val ?? '')}
                    onMount={handleMount}
                    options={{
                        fontSize,
                        minimap: { enabled: showMinimap },
                        lineNumbers: 'on',
                        matchBrackets: 'always',
                        autoIndent: 'full',
                        formatOnPaste: true,
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                        tabSize: 4,
                        wordWrap: 'on',
                        quickSuggestions: true,
                        suggestOnTriggerCharacters: true
                    }}
                />
            </div>
        </div>
    );
};
