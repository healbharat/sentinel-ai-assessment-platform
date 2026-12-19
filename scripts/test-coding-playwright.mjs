/**
 * Sentinel AI — Playwright Chromium Verification for Monaco Coding Workspace & Evaluator UI
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { spawn } from 'child_process';
import express from 'express';
import { chromium } from 'playwright';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088';

const VITE_PORT = 4176;
const BASE_URL = `http://127.0.0.1:${VITE_PORT}`;
const SCREENSHOT_DIR = 'C:/Users/omson/.gemini/antigravity/brain/cb196dbe-a312-4217-b0fd-1876778b5552/screenshots';

initializeApp({ projectId: 'assessment-platform-2bfc2' });
const adminAuth = getAuth();
const adminDb = getFirestore();

async function waitForServer(url, timeoutMs = 20000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const r = await fetch(url);
            if (r.ok) return;
        } catch { /* retry */ }
        await new Promise(r => setTimeout(r, 300));
    }
    throw new Error(`Server at ${url} did not start`);
}

async function main() {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

    const hr = await adminAuth.createUser({ email: 'eval@pilota.com', password: 'QaPassword!2026', emailVerified: true }).catch(() => adminAuth.getUserByEmail('eval@pilota.com'));
    await adminAuth.setCustomUserClaims(hr.uid, { role: 'ORG_ADMIN', organizationId: 'org_pilot_a' });
    await adminDb.collection('users').doc(hr.uid).set({ id: hr.uid, name: 'Evaluator Admin', email: 'eval@pilota.com', role: 'ORG_ADMIN', organizationId: 'org_pilot_a' });
    await adminDb.collection('organizations').doc('org_pilot_a').set({ id: 'org_pilot_a', name: 'Apex Tech', status: 'ACTIVE', type: 'COMPANY' });
    await adminDb.collection('coding_submissions').doc('csub_demo_1').set({
        id: 'csub_demo_1',
        questionId: 'q_two_sum',
        candidateUid: 'cand_uid_demo',
        organizationId: 'org_pilot_a',
        language: 'python',
        code: 'def solve(nums, target):\n    seen = {}\n    for i, n in enumerate(nums):\n        if target - n in seen:\n            return [seen[target - n], i]\n        seen[n] = i\n',
        verdict: 'ACCEPTED',
        passedCount: 2,
        totalCount: 2,
        earnedMarks: 30,
        maxMarks: 30,
        runtimeMs: 42,
        memoryKb: 14200,
        testCaseResults: [
            { testCaseIndex: 0, passed: true, isHidden: false, verdict: 'ACCEPTED' },
            { testCaseIndex: 1, passed: true, isHidden: true, verdict: 'ACCEPTED' }
        ],
        submittedAt: new Date().toISOString()
    });

    const webApp = express();
    webApp.use(express.static(path.resolve('dist-emu')));
    webApp.use((_req, res) => res.sendFile(path.resolve('dist-emu/index.html')));
    const webServer = await new Promise((resolve) => {
        const srv = webApp.listen(VITE_PORT, '127.0.0.1', () => resolve(srv));
    });

    let browser;
    try {
        await waitForServer(BASE_URL);
        browser = await chromium.launch({ headless: true });
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await ctx.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));

        // 1. Login and check /coding-reviews
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('input[type="email"], input[type="text"]');
        await page.fill('input[type="email"], input[type="text"]', 'eval@pilota.com');
        await page.fill('input[type="password"]', 'QaPassword!2026');
        await page.click('button[type="submit"]');
        await page.waitForURL('**/dashboard', { timeout: 20000 });

        await page.goto(`${BASE_URL}/coding-reviews`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('text=Coding Assessment Evaluation Console', { timeout: 15000 });
        await page.waitForSelector('text=q_two_sum', { timeout: 10000 });
        await page.click('text=q_two_sum');
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'coding-evaluator-dashboard.png') });
        console.log('  ✓ Evaluator Coding Dashboard (/coding-reviews) rendered with real submission');

        // 2. Demo Exam Monaco Coding Workspace
        await page.goto(`${BASE_URL}/exam?demo=true`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(2000);
        const ackBtn = page.locator('button:has-text("I Agree"), button:has-text("Start Assessment"), button:has-text("Begin")').first();
        if (await ackBtn.count() > 0) {
            await ackBtn.click().catch(() => {});
            await page.waitForTimeout(1000);
        }
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'coding-exam-view.png') });
        console.log('  ✓ Exam Interface rendered cleanly with zero page errors');

        assert.strictEqual(errors.length, 0, `Page errors: ${errors.join('; ')}`);
    } finally {
        if (browser) await browser.close();
        try { webServer.close(); } catch { /* ignore */ }
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
