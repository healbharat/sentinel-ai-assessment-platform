/**
 * Sentinel AI — Isolated Code Execution Worker
 *
 * Runs in a separate child process with:
 *  - Empty environment (zero process.env secrets)
 *  - Strict VM sandbox (no require, process, fs, net, http, fetch, global)
 *  - Per-test CPU timeout (1500ms)
 *  - Memory cap (--max-old-space-size=64) enforced by parent spawn
 */

import vm from 'vm';

function parseInputArg(raw) {
    if (typeof raw !== 'string') return raw;
    const trimmed = raw.trim();
    if (trimmed === 'true') return true;
    if (trimmed === 'false') return false;
    if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);
    if ((trimmed.startsWith('[') && trimmed.endsWith(']')) || (trimmed.startsWith('{') && trimmed.endsWith('}'))) {
        try { return JSON.parse(trimmed); } catch { /* fall through */ }
    }
    return raw;
}

function normalizeOutput(val) {
    if (val === undefined) return 'undefined';
    if (val === null) return 'null';
    if (typeof val === 'object') {
        try { return JSON.stringify(val); } catch { return String(val); }
    }
    return String(val).trim();
}

let inputData = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
    inputData += chunk;
});

process.stdin.on('end', () => {
    try {
        const payload = JSON.parse(inputData || '{}');
        const code = String(payload.code || '');
        const testCases = Array.isArray(payload.testCases) ? payload.testCases : [];
        const timeoutMs = Math.min(2000, Math.max(200, Number(payload.timeoutMs) || 1500));

        // Create completely isolated VM context with zero Node/network/fs globals
        const sandbox = Object.create(null);
        sandbox.Math = Math;
        sandbox.JSON = JSON;
        sandbox.Array = Array;
        sandbox.Object = Object;
        sandbox.String = String;
        sandbox.Number = Number;
        sandbox.Boolean = Boolean;
        sandbox.RegExp = RegExp;
        sandbox.Map = Map;
        sandbox.Set = Set;
        sandbox.parseInt = parseInt;
        sandbox.parseFloat = parseFloat;
        sandbox.isNaN = isNaN;

        const context = vm.createContext(sandbox, {
            codeGeneration: { strings: false, wasm: false }
        });

        // Compile & evaluate candidate definitions
        const script = new vm.Script(`"use strict";\n${code}\n`, { filename: 'candidate_submission.js' });
        script.runInContext(context, { timeout: timeoutMs });

        // Locate target function in sandbox
        const fnMatch = code.match(/function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(/) ||
                        code.match(/(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:\(|function)/);
        const targetFnName = payload.entryFunction || (fnMatch && fnMatch[1]) || 'solution';
        const targetFn = context[targetFnName];

        if (typeof targetFn !== 'function') {
            process.stdout.write(JSON.stringify({
                success: false,
                error: `Function '${targetFnName}' not found.`,
                passed: 0,
                total: testCases.length,
                results: testCases.map((tc) => ({
                    passed: false,
                    isHidden: Boolean(tc.isHidden),
                    error: `Function '${targetFnName}' not defined`
                }))
            }));
            return;
        }

        const startAll = Date.now();
        let passedCount = 0;
        const results = [];

        for (const tc of testCases) {
            const arg = parseInputArg(tc.input);
            const expected = String(tc.expectedOutput ?? tc.output ?? '').trim();
            try {
                context.__arg = arg;
                const callScript = new vm.Script(`${targetFnName}(__arg)`, { filename: 'test_harness.js' });
                const actualRaw = callScript.runInContext(context, { timeout: timeoutMs });
                const actual = normalizeOutput(actualRaw);
                const passed = actual === expected;
                if (passed) passedCount++;
                results.push({
                    passed,
                    isHidden: Boolean(tc.isHidden),
                    actual: tc.isHidden ? undefined : actual,
                    expected: tc.isHidden ? undefined : expected
                });
            } catch (execErr) {
                results.push({
                    passed: false,
                    isHidden: Boolean(tc.isHidden),
                    error: execErr?.message || 'Execution error'
                });
            }
        }

        process.stdout.write(JSON.stringify({
            success: true,
            passed: passedCount,
            total: testCases.length,
            runtimeMs: Date.now() - startAll,
            results
        }));
    } catch (err) {
        process.stdout.write(JSON.stringify({
            success: false,
            error: err?.message || 'Compilation/execution error',
            passed: 0,
            total: 0,
            results: []
        }));
    }
});
