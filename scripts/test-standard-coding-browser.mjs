import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function waitForServer(url, timeoutMs = 20000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const resp = await fetch(url);
            if (resp.ok) return;
        } catch {
            // waiting
        }
        await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error(`Timed out waiting for ${url}`);
}

async function run() {
    console.log('========================================================================');
    console.log('🌐 SENTINEL AI — STANDARD CODING BROWSER SANDBOX PLAYWRIGHT VERIFICATION');
    console.log('========================================================================\n');

    const vite = spawn(
        process.platform === 'win32' ? 'npx.cmd' : 'npx',
        ['vite', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
        { stdio: 'ignore', shell: process.platform === 'win32' }
    );

    let browser;
    try {
        await waitForServer(BASE_URL);
        browser = await chromium.launch({ headless: true });
        const context = await browser.newContext();
        const page = await context.newPage();

        await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });

        // 1. JS STDIN/STDOUT
        const jsRes = await page.evaluate(async () => {
            const mod = await import('/services/browserPracticeRunner.ts');
            return mod.runInBrowserPracticeSandbox({
                language: 'javascript',
                code: 'const n = Number(readline()); console.log(n * 2);',
                customInput: '21'
            });
        });
        assert.equal(jsRes.practiceOnly, true);
        assert.equal(jsRes.unverified, true);
        assert.equal(jsRes.verdict, 'ACCEPTED');
        assert.equal(jsRes.stdout.trim(), '42');
        console.log('  ✓ Browser JS Practice Runner: STDIN/STDOUT passed (42) & labeled Practice-Only/Unverified');

        // 2. JS Network Blocked
        const netRes = await page.evaluate(async () => {
            const mod = await import('/services/browserPracticeRunner.ts');
            return mod.runInBrowserPracticeSandbox({
                language: 'javascript',
                code: 'fetch("https://example.com");'
            });
        });
        assert.equal(netRes.verdict, 'RUNTIME_ERROR');
        assert.match(netRes.stderr, /blocked/i);
        console.log('  ✓ Browser JS Practice Runner: outbound fetch() blocked');

        // 3. JS Parent/Storage Isolation
        const isoRes = await page.evaluate(async () => {
            const mod = await import('/services/browserPracticeRunner.ts');
            return mod.runInBrowserPracticeSandbox({
                language: 'javascript',
                code: 'console.log(typeof window, typeof document, typeof localStorage);'
            });
        });
        assert.equal(isoRes.verdict, 'ACCEPTED');
        assert.equal(isoRes.stdout.trim(), 'undefined undefined undefined');
        console.log('  ✓ Browser JS Practice Runner: parent window/document/localStorage inaccessible');

        // 4. JS Infinite Loop Timeout
        const loopRes = await page.evaluate(async () => {
            const mod = await import('/services/browserPracticeRunner.ts');
            return mod.runInBrowserPracticeSandbox({
                language: 'javascript',
                code: 'while(true){}',
                timeoutMs: 800
            });
        });
        assert.equal(loopRes.verdict, 'TIME_LIMIT_EXCEEDED');
        console.log('  ✓ Browser JS Practice Runner: infinite loop terminated (TIME_LIMIT_EXCEEDED)');

        // 5. Python 3 STDIN/STDOUT (self-hosted Skulpt under default-src 'none' CSP)
        const pyRes = await page.evaluate(async () => {
            const mod = await import('/services/browserPracticeRunner.ts');
            return mod.runInBrowserPracticeSandbox({
                language: 'python',
                code: 'x = int(input())\nprint(x + 10)',
                customInput: '32'
            });
        });
        assert.equal(pyRes.practiceOnly, true);
        assert.equal(pyRes.unverified, true);
        assert.equal(pyRes.verdict, 'ACCEPTED');
        assert.equal(pyRes.stdout.trim(), '42');
        console.log('  ✓ Browser Python Practice Runner (offline Skulpt): STDIN/STDOUT passed (42)');

        // 6. Python Infinite Loop Timeout
        const pyLoopRes = await page.evaluate(async () => {
            const mod = await import('/services/browserPracticeRunner.ts');
            return mod.runInBrowserPracticeSandbox({
                language: 'python',
                code: 'while True:\n    pass',
                timeoutMs: 700
            });
        });
        assert.equal(pyLoopRes.verdict, 'TIME_LIMIT_EXCEEDED');
        console.log('  ✓ Browser Python Practice Runner: infinite loop terminated (TIME_LIMIT_EXCEEDED)');

        console.log('\n========================================================================');
        console.log('STANDARD CODING BROWSER SANDBOX RESULTS: 6 / 6 PASSED');
        console.log('========================================================================');
    } finally {
        if (browser) await browser.close();
        vite.kill();
    }
}

run().catch((err) => {
    console.error('❌ Test failed:', err);
    process.exit(1);
});
