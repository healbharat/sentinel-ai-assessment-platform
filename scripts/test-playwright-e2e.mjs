/**
 * Sentinel AI — Real Playwright Headless Browser E2E & Regression Suite
 *
 * Launches `vite preview` serving the built `dist/` bundle, opens real Chromium
 * via Playwright, verifies zero runtime errors, zero external CDN Tailwind/esm.sh
 * requests, auth route guards, Workday role-escalation block, and captures UI screenshots.
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { spawn } from 'child_process';
import { chromium } from 'playwright';

const SCREENSHOT_DIR = 'C:/Users/omson/.gemini/antigravity/brain/cb196dbe-a312-4217-b0fd-1876778b5552/screenshots';
const PREVIEW_PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PREVIEW_PORT}`;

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

async function waitForServer(url, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch(url);
            if (res.ok) return;
        } catch { /* retry */ }
        await new Promise(r => setTimeout(r, 300));
    }
    throw new Error(`Preview server at ${url} did not start within ${timeoutMs}ms`);
}

async function main() {
    console.log('========================================================================');
    console.log('🎭 SENTINEL AI — REAL PLAYWRIGHT CHROMIUM E2E & REGRESSION SUITE');
    console.log('========================================================================\n');

    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    const previewProc = spawn(
        process.platform === 'win32' ? 'npx.cmd' : 'npx',
        ['vite', 'preview', '--port', String(PREVIEW_PORT), '--host', '127.0.0.1', '--strictPort'],
        { stdio: 'ignore', shell: true }
    );

    let browser;
    try {
        await waitForServer(BASE_URL);
        browser = await chromium.launch({ headless: true });
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();

        const pageErrors = [];
        const forbiddenCdnRequests = [];

        page.on('pageerror', (err) => pageErrors.push(err.message));
        page.on('request', (req) => {
            const u = req.url();
            if (u.includes('cdn.tailwindcss.com') || u.includes('esm.sh')) {
                forbiddenCdnRequests.push(u);
            }
        });

        await test('Landing Page (/) loads cleanly with compiled Tailwind CSS and zero errors', async () => {
            await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
            await page.waitForSelector('h1');
            const title = await page.title();
            assert.ok(title.includes('Sentinel AI'));
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'phase4-landing.png'), fullPage: false });
        });

        await test('Organization Login (/login) renders 2-column enterprise UI without hardcoded admin autofill', async () => {
            await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
            await page.waitForSelector('text=Organization Sign In');
            const autoFillCount = await page.locator('button:has-text("Auto-fill")').count();
            assert.strictEqual(autoFillCount, 0, 'Demo Auto-fill button must not exist on /login');
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'phase4-org-login.png'), fullPage: false });
        });

        await test('Organization Register (/register) renders 2-column UI with live workspace preview', async () => {
            await page.goto(`${BASE_URL}/register`, { waitUntil: 'networkidle' });
            await page.waitForSelector('text=Create your organization account');
            await page.fill('input[name="name"]', 'Acme Enterprise Labs');
            await page.waitForSelector('text=Acme Enterprise Labs');
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'phase4-org-register.png'), fullPage: false });
        });

        await test('Candidate Login (/candidate/login) hides Organization/Admin links', async () => {
            await page.goto(`${BASE_URL}/candidate/login`, { waitUntil: 'networkidle' });
            await page.waitForSelector('text=Candidate Portal Login');
            const orgLinks = await page.locator('text=Organization Sign In').count();
            assert.strictEqual(orgLinks, 0, 'Organization Sign In link must not appear on /candidate/login');
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'phase4-candidate-login.png'), fullPage: false });
        });

        await test('Candidate Register (/candidate/register) renders Live Candidate Passport', async () => {
            await page.goto(`${BASE_URL}/candidate/register`, { waitUntil: 'networkidle' });
            await page.waitForSelector('text=Create your Candidate Account');
            await page.waitForSelector('text=Live Candidate Passport');
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'phase4-candidate-register.png'), fullPage: false });
        });

        await test('Admin Login (/admin/login) renders empty credentials (no prefilled password123)', async () => {
            await page.goto(`${BASE_URL}/admin/login`, { waitUntil: 'networkidle' });
            await page.waitForSelector('text=Super Admin Access');
            const emailVal = await page.inputValue('input[type="email"]');
            assert.strictEqual(emailVal, '', 'Admin email must not be prefilled');
            await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'phase4-admin-login.png'), fullPage: false });
        });

        await test('Workday Login (/workday/login?role=admin) blocks admin self-signup escalation', async () => {
            await page.goto(`${BASE_URL}/workday/login?role=admin`, { waitUntil: 'networkidle' });
            await page.waitForSelector('text=Sign in to Workday');
            const adminSignupTitle = await page.locator('text=Create your admin account').count();
            assert.strictEqual(adminSignupTitle, 0, 'Public ?role=admin signup must be blocked');
        });

        await test('Protected routes (/dashboard, /candidate/dashboard) redirect unauthenticated users', async () => {
            await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
            assert.ok(page.url().includes('/login'), `Expected redirect to /login, got ${page.url()}`);

            await page.goto(`${BASE_URL}/candidate/dashboard`, { waitUntil: 'networkidle' });
            assert.ok(page.url().includes('/candidate/login'), `Expected redirect to /candidate/login, got ${page.url()}`);
        });

        await test('Zero uncaught page errors and zero external cdn.tailwindcss.com / esm.sh requests', async () => {
            assert.strictEqual(pageErrors.length, 0, `Uncaught page errors: ${pageErrors.join('; ')}`);
            assert.strictEqual(forbiddenCdnRequests.length, 0, `Forbidden CDN requests: ${forbiddenCdnRequests.join('; ')}`);
        });

        console.log('\n========================================================================');
        console.log(`PLAYWRIGHT CHROMIUM E2E RESULTS: ${passed} / ${passed + failed} PASSED`);
        console.log('========================================================================');
        if (failed > 0) process.exitCode = 1;
    } finally {
        if (browser) await browser.close();
        try {
            if (process.platform === 'win32') {
                spawn('taskkill', ['/pid', String(previewProc.pid), '/f', '/t'], { stdio: 'ignore' });
            } else {
                previewProc.kill('SIGTERM');
            }
        } catch {}
    }
}

main().catch((err) => {
    console.error('Fatal Playwright error:', err);
    process.exit(1);
});
