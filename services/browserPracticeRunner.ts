/**
 * Isolated Browser Practice Runner (Standard Coding Mode)
 *
 * Security boundaries:
 *  - Runs inside an `<iframe sandbox="allow-scripts">` (opaque origin, no `allow-same-origin`).
 *  - Enforces `Content-Security-Policy: default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:;`.
 *  - Executes code inside a disposable Blob Web Worker with network/storage APIs shadowed.
 *  - Hard wall-clock timeout (`worker.terminate()`) + bounded stdout/stderr.
 *  - Practice-only & unverified: never used for official assessment scoring.
 */

import type { CodingExecutionVerdict, CodingTestCaseResult, TestCase } from '../types';

export const BROWSER_PRACTICE_LANGUAGES = ['javascript', 'python'] as const;
export type BrowserPracticeLanguage = (typeof BROWSER_PRACTICE_LANGUAGES)[number];

export function isBrowserPracticeSupported(language: string): language is BrowserPracticeLanguage {
    return BROWSER_PRACTICE_LANGUAGES.includes(language as BrowserPracticeLanguage);
}

export interface BrowserPracticeResult {
    practiceOnly: true;
    unverified: true;
    verdict: CodingExecutionVerdict;
    stdout: string;
    stderr: string;
    exitCode: number;
    runtimeMs: number;
    message: string;
}

const MAX_OUTPUT_CHARS = 16000;
let cachedSkulptScripts: Promise<[string, string]> | null = null;

async function loadSelfHostedSkulpt(): Promise<[string, string]> {
    if (!cachedSkulptScripts) {
        cachedSkulptScripts = Promise.all([
            fetch('/vendor/skulpt/skulpt.min.js').then((r) => {
                if (!r.ok) throw new Error('Failed to load offline Python runtime (skulpt.min.js).');
                return r.text();
            }),
            fetch('/vendor/skulpt/skulpt-stdlib.js').then((r) => {
                if (!r.ok) throw new Error('Failed to load offline Python stdlib (skulpt-stdlib.js).');
                return r.text();
            })
        ]);
    }
    return cachedSkulptScripts;
}

function buildWorkerScript(language: BrowserPracticeLanguage, timeoutMs: number): string {
    const lockdownPrelude = `
      const __blocked = () => { throw new Error('Network and storage APIs are blocked in the practice sandbox.'); };
      for (const k of ['fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'openDatabase']) {
        try { Object.defineProperty(self, k, { value: __blocked, configurable: false, writable: false }); } catch (_) { self[k] = __blocked; }
      }
      const MAX_OUT = ${MAX_OUTPUT_CHARS};
      let outBuf = '';
      let errBuf = '';
      const appendOut = (s) => { if (outBuf.length < MAX_OUT) outBuf += String(s).slice(0, MAX_OUT - outBuf.length); };
      const appendErr = (s) => { if (errBuf.length < MAX_OUT) errBuf += String(s).slice(0, MAX_OUT - errBuf.length); };
    `;

    if (language === 'javascript') {
        return `
          ${lockdownPrelude}
          self.onmessage = (ev) => {
            const { code, stdin } = ev.data;
            const lines = String(stdin || '').split(/\\r?\\n/);
            let lineIdx = 0;
            const readline = () => (lineIdx < lines.length ? lines[lineIdx++] : '');
            const console = {
              log: (...args) => appendOut(args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ') + '\\n'),
              info: (...args) => appendOut(args.map(a => String(a)).join(' ') + '\\n'),
              warn: (...args) => appendErr(args.map(a => String(a)).join(' ') + '\\n'),
              error: (...args) => appendErr(args.map(a => String(a)).join(' ') + '\\n')
            };
            const t0 = performance.now();
            try {
              const fn = new Function('console', 'readline', 'readLine', 'STDIN', '"use strict";\\n' + String(code || ''));
              fn(console, readline, readline, String(stdin || ''));
              self.postMessage({ ok: true, stdout: outBuf, stderr: errBuf, exitCode: 0, runtimeMs: Math.round(performance.now() - t0) });
            } catch (err) {
              appendErr((err && err.stack) ? err.stack : String(err));
              self.postMessage({ ok: false, stdout: outBuf, stderr: errBuf, exitCode: 1, runtimeMs: Math.round(performance.now() - t0) });
            }
          };
        `;
    }

    return `
      ${lockdownPrelude}
      self.onmessage = async (ev) => {
        const { code, stdin, skulptCore, skulptStdlib } = ev.data;
        const t0 = performance.now();
        try {
          (0, eval)(skulptCore);
          (0, eval)(skulptStdlib);
          const lines = String(stdin || '').split(/\\r?\\n/);
          let lineIdx = 0;
          Sk.configure({
            output: (text) => appendOut(text),
            read: (x) => {
              if (Sk.builtinFiles === undefined || Sk.builtinFiles['files'][x] === undefined) {
                throw new Error("File not found: '" + x + "'");
              }
              return Sk.builtinFiles['files'][x];
            },
            inputfun: () => (lineIdx < lines.length ? lines[lineIdx++] : ''),
            inputfunTakesPrompt: false,
            __future__: Sk.python3
          });
          Sk.execLimit = ${timeoutMs};
          await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody('<stdin>', false, String(code || ''), true));
          self.postMessage({ ok: true, stdout: outBuf, stderr: errBuf, exitCode: 0, runtimeMs: Math.round(performance.now() - t0) });
        } catch (err) {
          const msg = String(err && err.toString ? err.toString() : err);
          const timedOut = /TimeLimitError/i.test(msg);
          appendErr(msg);
          self.postMessage({ ok: false, timedOut, stdout: outBuf, stderr: errBuf, exitCode: 1, runtimeMs: Math.round(performance.now() - t0) });
        }
      };
    `;
}

export async function runInBrowserPracticeSandbox(params: {
    code: string;
    language: string;
    customInput?: string;
    timeoutMs?: number;
}): Promise<BrowserPracticeResult> {
    const { code, language, customInput = '', timeoutMs = 2500 } = params;

    if (!isBrowserPracticeSupported(language)) {
        return {
            practiceOnly: true,
            unverified: true,
            verdict: 'INFRASTRUCTURE_UNAVAILABLE',
            stdout: '',
            stderr: `Browser practice execution supports JavaScript and Python only. ${language} requires Enterprise Coding Mode with an external Linux compiler.`,
            exitCode: 1,
            runtimeMs: 0,
            message: 'Practice-only browser runtime is available for JavaScript and Python only. Submit your code for manual evaluator review.'
        };
    }

    let skulptCore = '';
    let skulptStdlib = '';
    if (language === 'python') {
        try {
            [skulptCore, skulptStdlib] = await loadSelfHostedSkulpt();
        } catch (err: any) {
            return {
                practiceOnly: true,
                unverified: true,
                verdict: 'INFRASTRUCTURE_UNAVAILABLE',
                stdout: '',
                stderr: err?.message || 'Offline Python runtime unavailable.',
                exitCode: 1,
                runtimeMs: 0,
                message: 'Offline Python runtime failed to load.'
            };
        }
    }

    const runId = `prac_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const workerCode = buildWorkerScript(language, timeoutMs);

    const srcDoc = `<!DOCTYPE html><html><head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; connect-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:;" />
</head><body><script>
(function(){
  const runId = ${JSON.stringify(runId)};
  const workerSource = ${JSON.stringify(workerCode)};
  const blob = new Blob([workerSource], { type: 'application/javascript' });
  const workerUrl = URL.createObjectURL(blob);
  const worker = new Worker(workerUrl);
  let settled = false;
  const timer = setTimeout(() => {
    if (settled) return;
    settled = true;
    worker.terminate();
    URL.revokeObjectURL(workerUrl);
    window.parent.postMessage({ runId, ok: false, timedOut: true, stdout: '', stderr: 'Time Limit Exceeded (${timeoutMs}ms) in browser practice worker.', exitCode: 124, runtimeMs: ${timeoutMs} }, '*');
  }, ${timeoutMs});
  worker.onmessage = (e) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    worker.terminate();
    URL.revokeObjectURL(workerUrl);
    window.parent.postMessage(Object.assign({ runId }, e.data), '*');
  };
  worker.onerror = (err) => {
    if (settled) return;
    settled = true;
    clearTimeout(timer);
    worker.terminate();
    URL.revokeObjectURL(workerUrl);
    window.parent.postMessage({ runId, ok: false, stdout: '', stderr: err.message || 'Worker execution error', exitCode: 1, runtimeMs: 0 }, '*');
  };
  window.addEventListener('message', (ev) => {
    if (ev.data && ev.data.runId === runId && ev.data.type === 'START') {
      worker.postMessage(ev.data.payload);
    }
  });
  window.parent.postMessage({ runId, type: 'READY' }, '*');
})();
</script></body></html>`;

    return new Promise<BrowserPracticeResult>((resolve) => {
        const iframe = document.createElement('iframe');
        iframe.setAttribute('sandbox', 'allow-scripts');
        iframe.style.display = 'none';

        let finished = false;
        const safetyTimer = setTimeout(() => {
            if (finished) return;
            finished = true;
            cleanup();
            resolve({
                practiceOnly: true,
                unverified: true,
                verdict: 'TIME_LIMIT_EXCEEDED',
                stdout: '',
                stderr: `Practice execution timed out after ${timeoutMs}ms.`,
                exitCode: 124,
                runtimeMs: timeoutMs,
                message: 'Practice Only (Unverified) — Execution terminated at time limit.'
            });
        }, timeoutMs + 1500);

        const onMessage = (ev: MessageEvent) => {
            if (ev.source !== iframe.contentWindow || !ev.data || ev.data.runId !== runId) return;
            if (ev.data.type === 'READY') {
                iframe.contentWindow?.postMessage(
                    {
                        runId,
                        type: 'START',
                        payload: {
                            code,
                            stdin: customInput,
                            skulptCore,
                            skulptStdlib
                        }
                    },
                    '*'
                );
                return;
            }
            if (finished) return;
            finished = true;
            clearTimeout(safetyTimer);
            cleanup();
            const timedOut = Boolean(ev.data.timedOut);
            resolve({
                practiceOnly: true,
                unverified: true,
                verdict: timedOut ? 'TIME_LIMIT_EXCEEDED' : ev.data.ok ? 'ACCEPTED' : 'RUNTIME_ERROR',
                stdout: String(ev.data.stdout || ''),
                stderr: String(ev.data.stderr || ''),
                exitCode: Number(ev.data.exitCode ?? (ev.data.ok ? 0 : 1)),
                runtimeMs: Number(ev.data.runtimeMs || 0),
                message: timedOut
                    ? 'Practice Only (Unverified) — Execution terminated at time limit.'
                    : 'Practice Only (Browser Sandbox — Unverified). Official marks require evaluator review.'
            });
        };

        const cleanup = () => {
            window.removeEventListener('message', onMessage);
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        };

        window.addEventListener('message', onMessage);
        iframe.srcdoc = srcDoc;
        document.body.appendChild(iframe);
    });
}

export async function runVisiblePracticeTestCases(params: {
    code: string;
    language: string;
    visibleTestCases: TestCase[];
}): Promise<{
    practiceOnly: true;
    unverified: true;
    verdict: CodingExecutionVerdict;
    stdout: string;
    stderr: string;
    runtimeMs: number;
    testCaseResults: CodingTestCaseResult[];
    message: string;
}> {
    const cases = (params.visibleTestCases || []).filter((tc) => !tc.hidden && !tc.isHidden);
    if (cases.length === 0) {
        const single = await runInBrowserPracticeSandbox({
            code: params.code,
            language: params.language,
            customInput: ''
        });
        return {
            practiceOnly: true,
            unverified: true,
            verdict: single.verdict,
            stdout: single.stdout,
            stderr: single.stderr,
            runtimeMs: single.runtimeMs,
            testCaseResults: [],
            message: single.message
        };
    }

    const results: CodingTestCaseResult[] = [];
    let totalMs = 0;
    let firstOut = '';
    let firstErr = '';
    let allPassed = true;

    for (let i = 0; i < cases.length; i++) {
        const tc = cases[i];
        const res = await runInBrowserPracticeSandbox({
            code: params.code,
            language: params.language,
            customInput: tc.input || ''
        });
        totalMs += res.runtimeMs;
        if (i === 0) {
            firstOut = res.stdout;
            firstErr = res.stderr;
        }
        const actualNorm = res.stdout.trim();
        const expectedNorm = String(tc.output || '').trim();
        const passed = res.verdict === 'ACCEPTED' && actualNorm === expectedNorm;
        if (!passed) allPassed = false;
        results.push({
            testCaseIndex: i,
            passed,
            isHidden: false,
            verdict: res.verdict === 'ACCEPTED' ? (passed ? 'ACCEPTED' : 'WRONG_ANSWER') : res.verdict,
            expected: expectedNorm,
            actual: actualNorm,
            error: res.stderr || undefined,
            runtimeMs: res.runtimeMs
        });
    }

    return {
        practiceOnly: true,
        unverified: true,
        verdict: allPassed ? 'ACCEPTED' : (results.find((r) => !r.passed)?.verdict || 'WRONG_ANSWER'),
        stdout: firstOut,
        stderr: firstErr,
        runtimeMs: totalMs,
        testCaseResults: results,
        message: 'Practice Only (Browser Sandbox — Unverified). Hidden test cases are never run in the browser; submit for manual evaluator review.'
    };
}
