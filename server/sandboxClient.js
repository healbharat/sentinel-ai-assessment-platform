/**
 * Sentinel AI — External Isolated Code Sandbox Client & Concurrency Queue
 *
 * Security Policy (Phase 3.1):
 *  - NEVER executes untrusted candidate code inside Node.js (`vm` or `new Function`).
 *  - Requires an external OS/container-isolated runner (`CODE_SANDBOX_URL` + `CODE_SANDBOX_SECRET`)
 *    configured with `--network=none`, `--read-only`, `--pids-limit=32`, CPU & memory limits.
 *  - When `CODE_SANDBOX_URL` is not configured, coding execution is explicitly DISABLED (`503`).
 *  - Enforces a bounded concurrency queue to prevent DoS resource exhaustion.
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

export function isSandboxEnabled() {
    return Boolean(process.env.CODE_SANDBOX_URL && process.env.CODE_SANDBOX_SECRET);
}

/**
 * Dispatch untrusted candidate code to the external container-isolated sandbox.
 * Returns { disabled: true } if CODE_SANDBOX_URL is not configured.
 */
export async function executeInIsolatedSandbox({ code, language = 'javascript', testCases = [], timeoutMs = 2000 }) {
    if (!isSandboxEnabled()) {
        return {
            success: false,
            disabled: true,
            code: 'SANDBOX_DISABLED',
            error: 'Automated code execution is disabled until an OS/container-isolated sandbox (CODE_SANDBOX_URL) is configured and verified.',
            passed: 0,
            total: testCases.length,
            results: []
        };
    }

    await acquireSlot();
    const controller = new AbortController();
    const hardTimeout = setTimeout(() => controller.abort(), Math.min(5000, timeoutMs + 1500));

    try {
        const payload = JSON.stringify({
            code: String(code || ''),
            language: String(language || 'javascript'),
            testCases,
            limits: {
                cpuSeconds: 2,
                memoryMb: 128,
                maxProcesses: 16,
                networkDisabled: true,
                readOnlyRootFs: true,
                timeoutMs
            }
        });

        const signature = crypto
            .createHmac('sha256', process.env.CODE_SANDBOX_SECRET)
            .update(payload)
            .digest('hex');

        const resp = await fetch(process.env.CODE_SANDBOX_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Sandbox-Signature': signature
            },
            body: payload,
            signal: controller.signal
        });

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) {
            return {
                success: false,
                disabled: false,
                error: data.error || `Sandbox returned HTTP ${resp.status}`,
                passed: 0,
                total: testCases.length,
                results: []
            };
        }

        // Strip hidden test expectations from any returned results
        const sanitizedResults = (data.results || []).map((r, idx) => {
            const isHidden = Boolean(testCases[idx]?.isHidden);
            return {
                passed: Boolean(r.passed),
                isHidden,
                actual: isHidden ? undefined : r.actual,
                expected: isHidden ? undefined : r.expected,
                error: r.error
            };
        });

        return {
            success: data.success !== false,
            disabled: false,
            error: data.error,
            passed: Number(data.passed) || 0,
            total: Number(data.total) || testCases.length,
            runtimeMs: Number(data.runtimeMs) || 0,
            results: sanitizedResults
        };
    } catch (err) {
        return {
            success: false,
            disabled: false,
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
