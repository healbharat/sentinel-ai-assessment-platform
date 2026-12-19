/**
 * Sentinel AI — External Isolated Code Sandbox Client & Concurrency Queue
 *
 * Security Policy:
 *  - NEVER executes untrusted candidate code inside Node.js (`vm` or `new Function`).
 *  - Requires an external OS/container-isolated runner (`CODE_SANDBOX_URL` + `CODE_SANDBOX_SECRET`).
 *  - When `CODE_SANDBOX_URL` is not configured, coding execution is explicitly DISABLED (`503`).
 *  - Signs every execution request with HMAC-SHA256 + timestamp + nonce for replay protection.
 */

import crypto from 'crypto';

const MAX_CONCURRENT_JOBS = 4;
const MAX_QUEUED_JOBS = 50;

let activeJobs = 0;
const waitQueue = [];

function acquireSlot() {
    if (activeJobs < MAX_CONCURRENT_JOBS) {
        activeJobs++;
        return Promise.resolve();
    }
    if (waitQueue.length >= MAX_QUEUED_JOBS) {
        return Promise.reject(new Error('SANDBOX_QUEUE_FULL'));
    }
    return new Promise((resolve) => {
        waitQueue.push(resolve);
    });
}

function releaseSlot() {
    activeJobs = Math.max(0, activeJobs - 1);
    const next = waitQueue.shift();
    if (next) {
        activeJobs++;
        next();
    }
}

function getSandboxUrl() {
    return (process.env.CODE_SANDBOX_URL || process.env.SANDBOX_SERVICE_URL || '').trim();
}

function getSandboxSecret() {
    return (process.env.CODE_SANDBOX_SECRET || process.env.SANDBOX_HMAC_SECRET || '').trim();
}

export function isSandboxEnabled() {
    if (process.env.CODE_SANDBOX_EMERGENCY_DISABLE === 'true') return false;
    return Boolean(getSandboxUrl() && getSandboxSecret());
}

export async function fetchSandboxRuntimes() {
    if (!isSandboxEnabled()) {
        return { sandboxEnabled: false, runtimes: [] };
    }
    try {
        const base = getSandboxUrl().replace(/\/execute\/?$/, '');
        const resp = await fetch(`${base}/runtimes`);
        if (!resp.ok) return { sandboxEnabled: false, runtimes: [] };
        return await resp.json();
    } catch {
        return { sandboxEnabled: false, runtimes: [] };
    }
}

export async function executeInIsolatedSandbox({
    code,
    language = 'javascript',
    testCases = [],
    customInput,
    ioMode = 'STDIN_STDOUT',
    evaluationMode = 'WHITESPACE_INSENSITIVE',
    floatTolerance = 1e-6,
    timeoutMs = 2000
}) {
    if (!isSandboxEnabled()) {
        return {
            success: false,
            disabled: true,
            code: 'SANDBOX_DISABLED',
            verdict: 'PENDING_EVALUATION',
            error: 'Automated code execution is disabled until an OS/container-isolated sandbox (CODE_SANDBOX_URL) is configured and verified.',
            passed: 0,
            total: testCases.length,
            results: []
        };
    }

    await acquireSlot();
    const controller = new AbortController();
    const hardTimeout = setTimeout(() => controller.abort(), Math.min(7000, timeoutMs + 2500));

    try {
        const payload = JSON.stringify({
            code: String(code || ''),
            language: String(language || 'javascript'),
            testCases,
            customInput,
            ioMode,
            evaluationMode,
            floatTolerance,
            limits: {
                cpuSeconds: 2,
                memoryMb: 128,
                maxProcesses: 16,
                networkDisabled: true,
                readOnlyRootFs: true,
                timeoutMs
            }
        });

        const timestamp = String(Date.now());
        const nonce = crypto.randomBytes(16).toString('hex');
        const signature = crypto
            .createHmac('sha256', getSandboxSecret())
            .update(`${timestamp}.${nonce}.${payload}`)
            .digest('hex');

        const resp = await fetch(getSandboxUrl(), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Sandbox-Signature': signature,
                'X-Sandbox-Timestamp': timestamp,
                'X-Sandbox-Nonce': nonce
            },
            body: payload,
            signal: controller.signal
        });

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
            return {
                success: false,
                disabled: false,
                verdict: data.verdict || 'INFRASTRUCTURE_UNAVAILABLE',
                error: data.error || `Sandbox returned HTTP ${resp.status}`,
                passed: 0,
                total: testCases.length,
                results: []
            };
        }

        const sanitizedResults = (data.results || []).map((r, idx) => {
            const isHidden = Boolean(testCases[idx]?.isHidden || testCases[idx]?.hidden);
            const item = {
                testCaseIndex: idx,
                passed: Boolean(r.passed),
                isHidden,
                verdict: r.verdict || (r.passed ? 'ACCEPTED' : 'WRONG_ANSWER'),
                runtimeMs: r.runtimeMs || 0,
                memoryKb: r.memoryKb || 0
            };
            if (!isHidden) {
                if (r.actual !== undefined) item.actual = r.actual;
                const exp = testCases[idx]?.expected ?? testCases[idx]?.output;
                if (exp !== undefined) item.expected = exp;
                if (r.error !== undefined) item.error = r.error;
            }
            return item;
        });

        return {
            success: data.success !== false,
            disabled: false,
            verdict: data.verdict || 'ACCEPTED',
            error: data.error,
            stdout: data.stdout || '',
            stderr: data.stderr || '',
            compileOutput: data.compileOutput || '',
            exitCode: data.exitCode,
            passed: Number(data.passed) || 0,
            total: Number(data.total) || testCases.length,
            runtimeMs: Number(data.runtimeMs) || 0,
            memoryKb: Number(data.memoryKb) || 0,
            results: sanitizedResults
        };
    } catch (err) {
        return {
            success: false,
            disabled: false,
            verdict: err?.name === 'AbortError' ? 'TIME_LIMIT_EXCEEDED' : 'PENDING_EVALUATION',
            error: err?.name === 'AbortError' ? 'Sandbox execution timed out.' : (err?.message || 'Sandbox communication failed.'),
            passed: 0,
            total: testCases.length,
            results: []
        };
    } finally {
        clearTimeout(hardTimeout);
        releaseSlot();
    }
}
