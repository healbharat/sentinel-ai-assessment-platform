/**
 * Sentinel AI — Priority 1 Code Execution Sandbox Isolation Verification
 *
 * Verifies:
 *  1. Fail-closed 503 SANDBOX_DISABLED when CODE_SANDBOX_URL / CODE_SANDBOX_SECRET are unset.
 *  2. Invalid/missing HMAC signature is rejected with HTTP 401.
 *  3. Candidate code executes with empty env ({}) — cannot read CODE_SANDBOX_SECRET or host env.
 *  4. Infinite loops are terminated at timeoutMs without hanging the service.
 *  5. Hidden test case expectations are stripped from returned results.
 */

import assert from 'assert';
import path from 'path';
import { spawn } from 'child_process';
import { executeInIsolatedSandbox, isSandboxEnabled } from '../server/sandboxClient.js';

let passed = 0;
let failed = 0;

async function test(name, fn) {
    try {
        await fn();
        console.log(`  ✓ ${name}`);
        passed++;
    } catch (err) {
        console.error(`  ✗ ${name}: ${err?.message || err}`);
        failed++;
    }
}

async function waitForHealth(url, timeoutMs = 10000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const r = await fetch(url);
            if (r.ok) return;
        } catch { /* retry */ }
        await new Promise(r => setTimeout(r, 200));
    }
    throw new Error('Sandbox service failed to start');
}

async function main() {
    console.log('========================================================================');
    console.log('🔒 SENTINEL AI — SANDBOX ISOLATION & FAIL-CLOSED VERIFICATION');
    console.log('========================================================================\n');

    delete process.env.CODE_SANDBOX_URL;
    delete process.env.CODE_SANDBOX_SECRET;

    await test('Fail-closed: isSandboxEnabled() is false and returns SANDBOX_DISABLED when unconfigured', async () => {
        assert.strictEqual(isSandboxEnabled(), false);
        const res = await executeInIsolatedSandbox({
            code: 'function solution(a,b){return a+b;}',
            testCases: [{ input: [1, 2], expected: 3 }]
        });
        assert.strictEqual(res.disabled, true);
        assert.strictEqual(res.code, 'SANDBOX_DISABLED');
    });

    const TEST_PORT = 8099;
    const TEST_SECRET = 'test_hmac_secret_phase5_only';
    const sandboxProc = spawn(process.execPath, [path.resolve('sandbox-service/server.js')], {
        env: { ...process.env, PORT: String(TEST_PORT), CODE_SANDBOX_SECRET: TEST_SECRET },
        stdio: 'ignore'
    });

    try {
        await waitForHealth(`http://127.0.0.1:${TEST_PORT}/health`);

        await test('HMAC Auth: rejects unauthenticated/tampered POST /execute with HTTP 401', async () => {
            const r = await fetch(`http://127.0.0.1:${TEST_PORT}/execute`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Sandbox-Signature': 'bad_sig' },
                body: JSON.stringify({ code: 'function solution(){return 1;}', testCases: [] })
            });
            assert.strictEqual(r.status, 401);
        });

        process.env.CODE_SANDBOX_URL = `http://127.0.0.1:${TEST_PORT}/execute`;
        process.env.CODE_SANDBOX_SECRET = TEST_SECRET;

        await test('Env Isolation: candidate code cannot read host process.env secrets (env: {})', async () => {
            const res = await executeInIsolatedSandbox({
                code: 'function solution(){ return typeof process !== "undefined" ? JSON.stringify(process.env) : "no-proc"; }',
                ioMode: 'FUNCTION',
                testCases: [{ input: [], expected: '{}' }]
            });
            assert.strictEqual(res.success, true);
            assert.strictEqual(res.passed, 1, `Expected empty env {}, got ${JSON.stringify(res.results)}`);
        });

        await test('Timeout Enforcement: infinite loop is killed cleanly within timeoutMs', async () => {
            const res = await executeInIsolatedSandbox({
                code: 'function solution(){ while(true){} }',
                ioMode: 'FUNCTION',
                testCases: [{ input: [], expected: 1 }],
                timeoutMs: 400
            });
            assert.strictEqual(res.success, false);
            assert.ok(String(res.error).toLowerCase().includes('timed out'));
        });

        await test('Hidden Test Case Protection: strips actual/expected from hidden tests', async () => {
            const res = await executeInIsolatedSandbox({
                code: 'function solution(a,b){ return a + b; }',
                ioMode: 'FUNCTION',
                testCases: [
                    { input: [2, 3], expected: 5, isHidden: false },
                    { input: [10, 20], expected: 30, isHidden: true }
                ]
            });
            assert.strictEqual(res.success, true);
            assert.strictEqual(res.passed, 2);
            assert.strictEqual(res.results[0].actual, 5);
            assert.strictEqual(res.results[1].isHidden, true);
            assert.strictEqual(res.results[1].actual, undefined);
        });
    } finally {
        sandboxProc.kill();
    }

    console.log('\n========================================================================');
    console.log(`SANDBOX ISOLATION RESULTS: ${passed} / ${passed + failed} PASSED`);
    console.log('========================================================================');
    if (failed > 0) process.exit(1);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
