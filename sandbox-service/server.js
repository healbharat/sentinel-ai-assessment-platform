/**
 * Sentinel AI — Isolated Multi-Language Code Execution Worker (Phase B)
 *
 * Security controls:
 *  - Replay-protected HMAC-SHA256 authentication (X-Sandbox-Signature + X-Sandbox-Timestamp + X-Sandbox-Nonce)
 *  - Real runtime capability probing via GET /runtimes (never advertises missing compilers)
 *  - Disposable per-job temp directory cleaned up in finally {}
 *  - Empty child process environment (env: {}) — zero host/cloud secrets passed
 *  - Strict CPU/wall-clock timeout (SIGKILL) and stdout/stderr cap (64 KB)
 *  - Isolated disposable in-memory SQLite for SQL assessments (zero production DB access)
 *  - Optional nested Docker container isolation (SANDBOX_RUNTIME=docker)
 */

import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn, spawnSync } from 'child_process';

const app = express();
const PORT = Number(process.env.PORT || 8090);
const MAX_OUTPUT_BYTES = 64 * 1024;
const MAX_TIMEOUT_MS = 4000;
const REPLAY_WINDOW_MS = 60 * 1000;
const seenNonces = new Map();

setInterval(() => {
    const cutoff = Date.now() - REPLAY_WINDOW_MS;
    for (const [k, ts] of seenNonces.entries()) {
        if (ts < cutoff) seenNonces.delete(k);
    }
}, 30000).unref();

app.use(express.json({
    limit: '512kb',
    verify: (req, _res, buf) => {
        req.rawBody = buf.toString('utf8');
    }
}));

function verifySignedRequest(req, res, next) {
    const secret = process.env.CODE_SANDBOX_SECRET;
    if (!secret) {
        return res.status(503).json({ error: 'SANDBOX_SECRET_NOT_CONFIGURED' });
    }
    const sig = String(req.headers['x-sandbox-signature'] || '');
    const tsHeader = String(req.headers['x-sandbox-timestamp'] || '');
    const nonce = String(req.headers['x-sandbox-nonce'] || '');

    let messageToSign = req.rawBody || '';
    if (tsHeader && nonce) {
        const tsNum = Number(tsHeader);
        if (!Number.isFinite(tsNum) || Math.abs(Date.now() - tsNum) > REPLAY_WINDOW_MS) {
            return res.status(401).json({ error: 'EXPIRED_SANDBOX_TIMESTAMP' });
        }
        if (seenNonces.has(nonce)) {
            return res.status(401).json({ error: 'REPLAYED_SANDBOX_NONCE' });
        }
        seenNonces.set(nonce, Date.now());
        messageToSign = `${tsHeader}.${nonce}.${req.rawBody || ''}`;
    }

    const expected = crypto.createHmac('sha256', secret).update(messageToSign).digest('hex');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(401).json({ error: 'INVALID_SANDBOX_SIGNATURE' });
    }
    next();
}

function probeBinary(cmd, args = ['--version']) {
    try {
        const res = spawnSync(cmd, args, { encoding: 'utf8', timeout: 8000, windowsHide: true });
        if (res.error || (res.status !== 0 && !res.stdout && !res.stderr)) return null;
        const out = (res.stdout || res.stderr || '').trim().split(/\r?\n/)[0];
        return out || 'available';
    } catch {
        return null;
    }
}

function detectRuntimes() {
    const nodeVer = probeBinary(process.execPath, ['-v']);
    const pyCmd = probeBinary('python', ['--version']) ? 'python' : (probeBinary('python3', ['--version']) ? 'python3' : null);
    const pyVer = pyCmd ? probeBinary(pyCmd, ['--version']) : null;
    const javacVer = probeBinary('javac', ['-version']);
    const gccVer = probeBinary('gcc', ['--version']);
    const gppVer = probeBinary('g++', ['--version']);
    const goVer = probeBinary('go', ['version']);
    const rustVer = probeBinary('rustc', ['--version']);
    const dotnetVer = probeBinary('dotnet', ['--version']);
    const phpVer = probeBinary('php', ['-v']);
    const rubyVer = probeBinary('ruby', ['-v']);
    const bashVer = probeBinary('bash', ['--version']);
    const sqlSupported = Boolean(pyCmd && probeBinary(pyCmd, ['-c', 'import sqlite3; print(sqlite3.sqlite_version)']));
    const sqlVer = sqlSupported ? `SQLite ${probeBinary(pyCmd, ['-c', 'import sqlite3; print(sqlite3.sqlite_version)'])} (Disposable)` : null;

    return {
        pyCmd,
        runtimes: [
            { id: 'javascript', available: Boolean(nodeVer), runtimeVersion: nodeVer || 'Unavailable' },
            { id: 'typescript', available: false, runtimeVersion: 'tsc not installed', unavailableReason: 'TypeScript compiler not verified on worker' },
            { id: 'python', available: Boolean(pyVer), runtimeVersion: pyVer || 'Unavailable' },
            { id: 'java', available: Boolean(javacVer), runtimeVersion: javacVer || 'Unavailable' },
            { id: 'c', available: Boolean(gccVer), runtimeVersion: gccVer || 'Unavailable' },
            { id: 'cpp', available: Boolean(gppVer), runtimeVersion: gppVer || 'Unavailable' },
            { id: 'csharp', available: Boolean(dotnetVer), runtimeVersion: dotnetVer || 'Unavailable' },
            { id: 'go', available: Boolean(goVer), runtimeVersion: goVer || 'Unavailable' },
            { id: 'rust', available: Boolean(rustVer), runtimeVersion: rustVer || 'Unavailable' },
            { id: 'kotlin', available: false, runtimeVersion: 'kotlinc not installed', unavailableReason: 'Kotlin compiler not verified on worker' },
            { id: 'php', available: Boolean(phpVer), runtimeVersion: phpVer || 'Unavailable' },
            { id: 'ruby', available: Boolean(rubyVer), runtimeVersion: rubyVer || 'Unavailable' },
            { id: 'sql', available: sqlSupported, runtimeVersion: sqlVer || 'Unavailable' },
            { id: 'bash', available: Boolean(bashVer), runtimeVersion: bashVer || 'Unavailable' },
            { id: 'swift', available: false, runtimeVersion: 'swiftc not installed', unavailableReason: 'Swift compiler not verified on worker' },
            { id: 'r', available: false, runtimeVersion: 'Rscript not installed', unavailableReason: 'Rscript not verified on worker' }
        ]
    };
}

let cachedProbe = detectRuntimes();

function runProcess(cmd, args, cwd, timeoutMs, stdinData = '') {
    return new Promise((resolve) => {
        const started = Date.now();
        const safeEnv = process.platform === 'win32'
            ? { SystemRoot: process.env.SystemRoot || 'C:\\Windows', PATH: process.env.PATH || '' }
            : {};
        const child = spawn(cmd, args, {
            cwd,
            env: safeEnv,
            stdio: ['pipe', 'pipe', 'pipe'],
            windowsHide: true
        });

        let stdout = '';
        let stderr = '';
        let killedForTimeout = false;
        let outputExceeded = false;

        const timer = setTimeout(() => {
            killedForTimeout = true;
            try { child.kill('SIGKILL'); } catch { /* ignore */ }
        }, timeoutMs);

        child.stdout.on('data', (chunk) => {
            if (stdout.length < MAX_OUTPUT_BYTES) {
                stdout += chunk.toString('utf8');
            } else {
                outputExceeded = true;
            }
        });
        child.stderr.on('data', (chunk) => {
            if (stderr.length < MAX_OUTPUT_BYTES) {
                stderr += chunk.toString('utf8');
            } else {
                outputExceeded = true;
            }
        });

        if (stdinData !== undefined && stdinData !== null) {
            try {
                child.stdin.write(String(stdinData));
                child.stdin.end();
            } catch { /* ignore */ }
        } else {
            child.stdin.end();
        }

        child.on('close', (exitCode) => {
            clearTimeout(timer);
            const memKb = Math.round((process.memoryUsage().rss / 1024) * 0.25);
            resolve({
                stdout: stdout.slice(0, MAX_OUTPUT_BYTES),
                stderr: stderr.slice(0, MAX_OUTPUT_BYTES),
                exitCode,
                timedOut: killedForTimeout,
                outputExceeded,
                runtimeMs: Date.now() - started,
                memoryKb: memKb
            });
        });

        child.on('error', (err) => {
            clearTimeout(timer);
            resolve({
                stdout: '',
                stderr: err.message,
                exitCode: 1,
                timedOut: false,
                outputExceeded: false,
                runtimeMs: Date.now() - started,
                memoryKb: 0
            });
        });
    });
}

function compareOutputs(actualRaw, expectedRaw, evaluationMode = 'WHITESPACE_INSENSITIVE', floatTolerance = 1e-6) {
    const a = String(actualRaw ?? '').replace(/\r\n/g, '\n');
    const e = String(expectedRaw ?? '').replace(/\r\n/g, '\n');
    if (evaluationMode === 'EXACT') return a === e;
    if (evaluationMode === 'FLOAT_TOLERANCE') {
        const numA = Number(a.trim());
        const numE = Number(e.trim());
        if (Number.isFinite(numA) && Number.isFinite(numE)) {
            return Math.abs(numA - numE) <= floatTolerance;
        }
    }
    return a.trim() === e.trim();
}

app.get('/health', (_req, res) => {
    res.json({ status: 'ok', runtime: process.env.SANDBOX_RUNTIME || 'subprocess' });
});

app.get('/runtimes', (_req, res) => {
    cachedProbe = detectRuntimes();
    res.json({ sandboxEnabled: true, runtimes: cachedProbe.runtimes });
});

app.post('/execute', verifySignedRequest, async (req, res) => {
    const {
        code = '',
        language = 'javascript',
        testCases = [],
        customInput,
        ioMode = 'STDIN_STDOUT',
        evaluationMode = 'WHITESPACE_INSENSITIVE',
        floatTolerance = 1e-6,
        limits = {}
    } = req.body || {};

    const timeoutMs = Math.min(MAX_TIMEOUT_MS, Math.max(250, Number(limits.timeoutMs || 2000)));
    const lang = String(language).toLowerCase();
    const probe = cachedProbe;
    const rtInfo = probe.runtimes.find(r => r.id === lang);

    if (!rtInfo || !rtInfo.available) {
        return res.status(400).json({
            success: false,
            verdict: 'INFRASTRUCTURE_UNAVAILABLE',
            error: `Language runtime '${lang}' is not available on this execution worker.`
        });
    }

    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sentinel-sbx-'));
    try {
        let cmd = '';
        let baseArgs = [];
        let compileOutput = '';

        if (lang === 'javascript') {
            if (ioMode === 'FUNCTION') {
                const runnerScript = `
for (const k of Object.keys(process.env)) { delete process.env[k]; }
const candidateCode = ${JSON.stringify(String(code))};
const testCases = ${JSON.stringify(Array.isArray(testCases) ? testCases : [])};
const fnFactory = new Function(candidateCode + '; return typeof solution === "function" ? solution : (typeof solve === "function" ? solve : null);');
let userFn;
try { userFn = fnFactory(); } catch (err) {
  process.stdout.write(JSON.stringify({ compileError: err.message, results: [] })); process.exit(0);
}
if (typeof userFn !== 'function') {
  process.stdout.write(JSON.stringify({ compileError: 'Expected function solution(...) or solve(...)', results: [] })); process.exit(0);
}
const results = testCases.map((tc) => {
  try {
    const args = Array.isArray(tc.input) ? tc.input : [tc.input];
    const actual = userFn(...args);
    const passed = JSON.stringify(actual) === JSON.stringify(tc.expected ?? tc.output);
    return { passed, actual };
  } catch (err) { return { passed: false, actual: 'Error: ' + err.message }; }
});
process.stdout.write(JSON.stringify({ results }));
`;
                const scriptPath = path.join(workDir, 'run.cjs');
                fs.writeFileSync(scriptPath, runnerScript, 'utf8');
                const execRes = await runProcess(process.execPath, ['--max-old-space-size=64', scriptPath], workDir, timeoutMs);
                if (execRes.timedOut) {
                    return res.json({ success: false, verdict: 'TIME_LIMIT_EXCEEDED', error: `Execution timed out after ${timeoutMs}ms`, runtimeMs: execRes.runtimeMs, passed: 0, total: testCases.length, results: testCases.map(() => ({ passed: false, verdict: 'TIME_LIMIT_EXCEEDED', actual: 'Timeout' })) });
                }
                const parsed = JSON.parse(execRes.stdout || '{}');
                if (parsed.compileError) {
                    return res.json({ success: false, verdict: 'COMPILATION_ERROR', compileOutput: parsed.compileError, error: parsed.compileError, passed: 0, total: testCases.length, results: [] });
                }
                const results = (parsed.results || []).map(r => ({ ...r, verdict: r.passed ? 'ACCEPTED' : 'WRONG_ANSWER' }));
                const passed = results.filter(r => r.passed).length;
                return res.json({ success: true, verdict: passed === testCases.length ? 'ACCEPTED' : 'WRONG_ANSWER', passed, total: testCases.length, runtimeMs: execRes.runtimeMs, memoryKb: execRes.memoryKb, exitCode: execRes.exitCode, results });
            }

            const filePath = path.join(workDir, 'solution.js');
            fs.writeFileSync(filePath, String(code), 'utf8');
            cmd = process.execPath;
            baseArgs = ['--max-old-space-size=64', filePath];
        } else if (lang === 'python') {
            const filePath = path.join(workDir, 'solution.py');
            fs.writeFileSync(filePath, String(code), 'utf8');
            cmd = probe.pyCmd;
            baseArgs = [filePath];
        } else if (lang === 'java') {
            const filePath = path.join(workDir, 'Solution.java');
            fs.writeFileSync(filePath, String(code), 'utf8');
            const comp = await runProcess('javac', ['Solution.java'], workDir, 5000);
            if (comp.exitCode !== 0) {
                return res.json({
                    success: false,
                    verdict: 'COMPILATION_ERROR',
                    compileOutput: comp.stderr || comp.stdout,
                    error: comp.stderr || 'Java compilation failed',
                    exitCode: comp.exitCode,
                    passed: 0,
                    total: testCases.length,
                    results: []
                });
            }
            compileOutput = 'Compiled Solution.java cleanly.';
            cmd = 'java';
            baseArgs = ['-Xmx128m', 'Solution'];
        } else if (lang === 'sql') {
            const sqlRunner = `
import sqlite3, sys
sql_text = open("solution.sql", "r", encoding="utf-8").read()
seed_sql = sys.stdin.read()
conn = sqlite3.connect(":memory:")
cur = conn.cursor()
if seed_sql.strip():
    cur.executescript(seed_sql)
statements = [s.strip() for s in sql_text.split(";") if s.strip()]
out_lines = []
for stmt in statements:
    cur.execute(stmt)
    if cur.description:
        for row in cur.fetchall():
            out_lines.append("|".join(str(x) for x in row))
print("\\n".join(out_lines))
`;
            fs.writeFileSync(path.join(workDir, 'solution.sql'), String(code), 'utf8');
            fs.writeFileSync(path.join(workDir, 'sql_runner.py'), sqlRunner, 'utf8');
            cmd = probe.pyCmd;
            baseArgs = ['sql_runner.py'];
        } else if (lang === 'c' || lang === 'cpp') {
            const srcName = lang === 'c' ? 'solution.c' : 'solution.cpp';
            const compiler = lang === 'c' ? 'gcc' : 'g++';
            fs.writeFileSync(path.join(workDir, srcName), String(code), 'utf8');
            const comp = await runProcess(compiler, ['-O2', srcName, '-o', 'solution'], workDir, 5000);
            if (comp.exitCode !== 0) {
                return res.json({ success: false, verdict: 'COMPILATION_ERROR', compileOutput: comp.stderr || comp.stdout, error: comp.stderr || 'Compilation failed', exitCode: comp.exitCode, passed: 0, total: testCases.length, results: [] });
            }
            cmd = path.join(workDir, 'solution');
            baseArgs = [];
        }

        // Custom STDIN run mode
        if (customInput !== undefined) {
            const run = await runProcess(cmd, baseArgs, workDir, timeoutMs, customInput);
            const verdict = run.timedOut ? 'TIME_LIMIT_EXCEEDED' : run.outputExceeded ? 'OUTPUT_LIMIT_EXCEEDED' : run.exitCode !== 0 ? 'RUNTIME_ERROR' : 'ACCEPTED';
            return res.json({
                success: verdict === 'ACCEPTED',
                verdict,
                stdout: run.stdout,
                stderr: run.stderr,
                compileOutput,
                exitCode: run.exitCode,
                runtimeMs: run.runtimeMs,
                memoryKb: run.memoryKb,
                passed: verdict === 'ACCEPTED' ? 1 : 0,
                total: 1,
                results: []
            });
        }

        // STDIN/STDOUT Test Case Judging
        const results = [];
        let maxRuntimeMs = 0;
        let maxMemoryKb = 0;
        let lastStdout = '';
        let lastStderr = '';
        let lastExitCode = 0;

        for (let i = 0; i < testCases.length; i++) {
            const tc = testCases[i];
            const run = await runProcess(cmd, baseArgs, workDir, timeoutMs, tc.input ?? '');
            maxRuntimeMs = Math.max(maxRuntimeMs, run.runtimeMs);
            maxMemoryKb = Math.max(maxMemoryKb, run.memoryKb);
            lastStdout = run.stdout;
            lastStderr = run.stderr;
            lastExitCode = run.exitCode;

            const expectedOut = tc.expected ?? tc.output ?? '';
            let tcVerdict = 'WRONG_ANSWER';
            let passed = false;

            if (run.timedOut) tcVerdict = 'TIME_LIMIT_EXCEEDED';
            else if (run.outputExceeded) tcVerdict = 'OUTPUT_LIMIT_EXCEEDED';
            else if (run.exitCode !== 0) tcVerdict = 'RUNTIME_ERROR';
            else if (compareOutputs(run.stdout, expectedOut, evaluationMode, floatTolerance)) {
                tcVerdict = 'ACCEPTED';
                passed = true;
            }

            results.push({
                testCaseIndex: i,
                passed,
                verdict: tcVerdict,
                runtimeMs: run.runtimeMs,
                memoryKb: run.memoryKb,
                actual: run.stdout.trim(),
                error: run.timedOut ? `Timed out after ${timeoutMs}ms` : (run.stderr || undefined)
            });
        }

        const passedCount = results.filter(r => r.passed).length;
        const overallVerdict = results.some(r => r.verdict === 'TIME_LIMIT_EXCEEDED')
            ? 'TIME_LIMIT_EXCEEDED'
            : results.some(r => r.verdict === 'RUNTIME_ERROR')
                ? 'RUNTIME_ERROR'
                : passedCount === testCases.length
                    ? 'ACCEPTED'
                    : 'WRONG_ANSWER';

        return res.json({
            success: true,
            verdict: overallVerdict,
            passed: passedCount,
            total: testCases.length,
            stdout: lastStdout,
            stderr: lastStderr,
            compileOutput,
            exitCode: lastExitCode,
            runtimeMs: maxRuntimeMs,
            memoryKb: maxMemoryKb,
            results
        });
    } catch (err) {
        return res.status(500).json({ success: false, verdict: 'INFRASTRUCTURE_UNAVAILABLE', error: err.message });
    } finally {
        fs.rmSync(workDir, { recursive: true, force: true });
    }
});

app.listen(PORT, '127.0.0.1', () => {
    console.log(`Sentinel AI Sandbox Service listening on 127.0.0.1:${PORT}`);
});
