/**
 * Sentinel AI — Isolated External Code Execution Service
 *
 * Designed to run inside a dedicated, network-isolated container (Cloud Run Gen2
 * with gVisor + deny-all VPC egress, or Docker with --network=none --read-only --cap-drop=ALL).
 *
 * Security controls:
 *  - HMAC-SHA256 request authentication via X-Sandbox-Signature (fail-closed if unset)
 *  - Disposable per-execution temp directory cleaned up in finally {}
 *  - Empty child process environment (env: {}) — zero host/cloud secrets passed
 *  - Strict CPU/wall-clock timeout and stdout/stderr cap (64 KB)
 *  - Optional nested Docker isolation mode (SANDBOX_RUNTIME=docker)
 */

import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';

const app = express();
const PORT = Number(process.env.PORT || 8090);
const MAX_OUTPUT_BYTES = 64 * 1024;
const MAX_TIMEOUT_MS = 3000;

// Capture raw body for exact HMAC verification
app.use(express.json({
    limit: '256kb',
    verify: (req, _res, buf) => {
        req.rawBody = buf.toString('utf8');
    }
}));

function verifySignature(req, res, next) {
    const secret = process.env.CODE_SANDBOX_SECRET;
    if (!secret) {
        return res.status(503).json({ error: 'SANDBOX_SECRET_NOT_CONFIGURED' });
    }
    const sig = String(req.headers['x-sandbox-signature'] || '');
    const expected = crypto.createHmac('sha256', secret).update(req.rawBody || '').digest('hex');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(401).json({ error: 'INVALID_SANDBOX_SIGNATURE' });
    }
    next();
}

function runProcess(cmd, args, cwd, timeoutMs) {
    return new Promise((resolve) => {
        const child = spawn(cmd, args, {
            cwd,
            env: {}, // Strip ALL host environment variables and secrets
            stdio: ['ignore', 'pipe', 'pipe'],
            windowsHide: true
        });

        let stdout = '';
        let stderr = '';
        let killedForTimeout = false;

        const timer = setTimeout(() => {
            killedForTimeout = true;
            try { child.kill('SIGKILL'); } catch { /* ignore */ }
        }, timeoutMs);

        child.stdout.on('data', (chunk) => {
            if (stdout.length < MAX_OUTPUT_BYTES) stdout += chunk.toString('utf8');
        });
        child.stderr.on('data', (chunk) => {
            if (stderr.length < MAX_OUTPUT_BYTES) stderr += chunk.toString('utf8');
        });

        child.on('close', (exitCode) => {
            clearTimeout(timer);
            resolve({ stdout: stdout.slice(0, MAX_OUTPUT_BYTES), stderr: stderr.slice(0, MAX_OUTPUT_BYTES), exitCode, timedOut: killedForTimeout });
        });

        child.on('error', (err) => {
            clearTimeout(timer);
            resolve({ stdout: '', stderr: err.message, exitCode: 1, timedOut: false });
        });
    });
}

app.get('/health', (_req, res) => {
    res.json({ status: 'ok', runtime: process.env.SANDBOX_RUNTIME || 'subprocess' });
});

app.post('/execute', verifySignature, async (req, res) => {
    const { code = '', language = 'javascript', testCases = [], limits = {} } = req.body || {};
    const timeoutMs = Math.min(MAX_TIMEOUT_MS, Math.max(250, Number(limits.timeoutMs || 2000)));
    const lang = String(language).toLowerCase();

    if (lang !== 'javascript' && lang !== 'js') {
        return res.status(400).json({ error: `Unsupported sandbox language: ${language}` });
    }

    const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sentinel-sbx-'));
    try {
        const runnerScript = `
const fs = require('fs');
for (const k of Object.keys(process.env)) { delete process.env[k]; }
const candidateCode = ${JSON.stringify(String(code))};
const testCases = ${JSON.stringify(Array.isArray(testCases) ? testCases : [])};

// Load candidate solution in isolated module scope
const fnFactory = new Function(candidateCode + '; return typeof solution === "function" ? solution : (typeof solve === "function" ? solve : null);');
let userFn;
try {
    userFn = fnFactory();
} catch (err) {
    process.stdout.write(JSON.stringify({ compileError: err.message, results: [] }));
    process.exit(0);
}
if (typeof userFn !== 'function') {
    process.stdout.write(JSON.stringify({ compileError: 'Expected function solution(...) or solve(...)', results: [] }));
    process.exit(0);
}

const results = testCases.map((tc) => {
    try {
        const args = Array.isArray(tc.input) ? tc.input : [tc.input];
        const actual = userFn(...args);
        const passed = JSON.stringify(actual) === JSON.stringify(tc.expected);
        return { passed, actual };
    } catch (err) {
        return { passed: false, actual: 'Error: ' + err.message };
    }
});
process.stdout.write(JSON.stringify({ results }));
`;
        const scriptPath = path.join(workDir, 'run.cjs');
        fs.writeFileSync(scriptPath, runnerScript, 'utf8');

        const useDocker = process.env.SANDBOX_RUNTIME === 'docker';
        const execResult = useDocker
            ? await runProcess('docker', [
                'run', '--rm',
                '--network=none',
                '--read-only',
                '--cap-drop=ALL',
                '--security-opt=no-new-privileges:true',
                '--pids-limit=16',
                '--memory=128m',
                '--cpus=0.5',
                '--tmpfs', '/tmp:rw,noexec,nosuid,size=16m',
                '-v', `${workDir}:/sandbox:ro`,
                'node:22-alpine',
                'node', '--max-old-space-size=64', '/sandbox/run.cjs'
            ], workDir, timeoutMs + 1000)
            : await runProcess(process.execPath, ['--max-old-space-size=64', scriptPath], workDir, timeoutMs);

        if (execResult.timedOut) {
            return res.json({
                success: false,
                error: `Execution timed out after ${timeoutMs}ms`,
                passed: 0,
                total: testCases.length,
                results: testCases.map(() => ({ passed: false, actual: 'Timeout' }))
            });
        }

        const parsed = JSON.parse(execResult.stdout || '{}');
        if (parsed.compileError) {
            return res.json({
                success: false,
                error: parsed.compileError,
                passed: 0,
                total: testCases.length,
                results: []
            });
        }

        const results = Array.isArray(parsed.results) ? parsed.results : [];
        const passed = results.filter(r => r.passed).length;
        return res.json({
            success: true,
            passed,
            total: testCases.length,
            results
        });
    } catch (err) {
        return res.status(500).json({ error: 'Sandbox execution failed', detail: err.message });
    } finally {
        fs.rmSync(workDir, { recursive: true, force: true });
    }
});

app.listen(PORT, '127.0.0.1', () => {
    console.log(`Sentinel AI Sandbox Service listening on 127.0.0.1:${PORT}`);
});
