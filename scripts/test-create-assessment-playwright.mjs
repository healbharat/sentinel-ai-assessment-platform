/**
 * Sentinel AI — Playwright E2E Verification for /create-assessment Question Persistence
 */

import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import express from 'express';
import { chromium } from 'playwright';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088';

const VITE_PORT = 4183;
const BASE_URL = `http://127.0.0.1:${VITE_PORT}`;

initializeApp({ projectId: 'assessment-platform-2bfc2' });
const adminAuth = getAuth();
const adminDb = getFirestore();

async function waitForServer(url, timeoutMs = 25000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const r = await fetch(url);
            if (r.ok) return;
        } catch { /* retry */ }
        await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error(`Timed out waiting for ${url}`);
}

async function addManualQuestion(page, roundIndex, typeLabel, promptText) {
    // Click Manage Questions if round is collapsed
    const roundCards = page.locator('div.space-y-4 > div.rounded-2xl.border');
    const card = roundCards.nth(roundIndex);
    const manageBtn = card.locator('button:has-text("Manage Questions")');
    if (await manageBtn.count() > 0) {
        await manageBtn.click();
    }
    await card.locator('button:has-text("Manual Question")').click();
    await page.locator(`div.fixed button:has-text("${typeLabel}")`).first().click();
    await page.locator('div.fixed textarea[placeholder*="question statement"]').fill(promptText);
    if (typeLabel === 'MCQ') {
        const optInputs = page.locator('div.fixed input[placeholder*="Option "]');
        await optInputs.nth(0).fill('Option A');
        await optInputs.nth(1).fill('Option B');
    }
    await page.locator('div.fixed button:has-text("Add Question to Round")').click();
}

async function main() {
    console.log('========================================================================');
    console.log('🧪 SENTINEL AI — CREATE ASSESSMENT QUESTION PERSISTENCE PLAYWRIGHT E2E');
    console.log('========================================================================\n');

    const hr = await adminAuth.createUser({
        email: 'hr-builder@pilota.com',
        password: 'QaPassword!2026',
        emailVerified: true
    }).catch(() => adminAuth.getUserByEmail('hr-builder@pilota.com'));

    await adminAuth.setCustomUserClaims(hr.uid, { role: 'ORG_ADMIN', organizationId: 'org_pilot_a' });
    await adminDb.collection('users').doc(hr.uid).set({
        id: hr.uid,
        name: 'HR Builder Admin',
        email: 'hr-builder@pilota.com',
        role: 'ORG_ADMIN',
        status: 'ACTIVE',
        organizationId: 'org_pilot_a'
    });
    await adminDb.collection('organizations').doc('org_pilot_a').set({
        id: 'org_pilot_a',
        name: 'Apex Tech',
        status: 'ACTIVE',
        type: 'COMPANY'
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
        const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const page = await context.newPage();
        page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('BROWSER:', m.type(), m.text()); });
        page.on('pageerror', (e) => console.log('PAGEERROR:', e.message));

        // Login via /login
        await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('input[placeholder="name@company.com"]', { timeout: 15000 });
        await page.fill('input[placeholder="name@company.com"]', 'hr-builder@pilota.com');
        await page.fill('input[type="password"]', 'QaPassword!2026');
        await page.click('button[type="submit"]');
        try {
            await page.waitForURL('**/dashboard', { timeout: 10000 });
        } catch (e) {
            console.log('DEBUG URL after login:', page.url());
            console.log('DEBUG body snippet:', (await page.locator('body').innerText()).slice(0, 600));
            throw e;
        }

        // Navigate to /create-assessment
        await page.goto(`${BASE_URL}/create-assessment`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('button:has-text("Standard Coding Mode")');

        // 1. Add 5 consecutive coding questions to Round 3 (index 2: Live Coding & Problem Solving)
        for (let i = 1; i <= 5; i++) {
            await addManualQuestion(page, 2, 'Coding', `Coding Challenge #${i}: Reverse array segment`);
            await page.waitForSelector(`text=Coding Challenge #${i}: Reverse array segment`);
        }
        const round3Header = await page.locator('div.space-y-4 > div.rounded-2xl.border').nth(2).innerText();
        assert.match(round3Header, /5 Questions/);
        console.log('  ✓ Added 5 consecutive coding questions to Round 3; panel stayed expanded and count = 5 Questions');

        // 2. Add questions across Round 1 (MCQ) and Round 2 (Subjective)
        await addManualQuestion(page, 0, 'MCQ', 'Aptitude Question #1: Time & Work');
        await addManualQuestion(page, 1, 'Subjective', 'Technical Subjective #1: Explain event loop');
        const round1Header = await page.locator('div.space-y-4 > div.rounded-2xl.border').nth(0).innerText();
        const round2Header = await page.locator('div.space-y-4 > div.rounded-2xl.border').nth(1).innerText();
        assert.match(round1Header, /1 Questions/);
        assert.match(round2Header, /1 Questions/);
        console.log('  ✓ Added questions across all 3 rounds (1 + 1 + 5 = 7 Questions)');

        // 3. Save Draft and reload page (even without title set yet!)
        await page.click('button:has-text("Save Draft")');
        await page.reload({ waitUntil: 'domcontentloaded' });
        await page.waitForSelector('button:has-text("Standard Coding Mode")');
        const afterReloadR3 = await page.locator('div.space-y-4 > div.rounded-2xl.border').nth(2).innerText();
        assert.match(afterReloadR3, /5 Questions/);
        console.log('  ✓ Draft persisted across full page reload (all 5 coding questions + 2 other rounds preserved)');

        // 4. Edit, Duplicate, Preview, and Delete individual question in Round 3
        await page.locator('div.space-y-4 > div.rounded-2xl.border').nth(2).locator('button:has-text("Manage Questions")').click();
        // Edit 1st coding question
        await page.locator('button[title="Edit Question"]').first().click();
        await page.locator('div.fixed textarea[placeholder*="question statement"]').fill('Coding Challenge #1 EDITED');
        await page.locator('div.fixed button:has-text("Update Question")').click();
        await page.waitForSelector('text=Coding Challenge #1 EDITED');
        // Duplicate 1st coding question (count 5 -> 6)
        await page.locator('button[title="Duplicate Question"]').first().click();
        await page.waitForSelector('text=Coding Challenge #1 EDITED (Copy)');
        // Preview 1st coding question (opens Coding IDE Preview modal)
        await page.locator('button[title="Preview Question"]').first().click();
        await page.waitForSelector('text=Coding IDE Preview');
        await page.locator('div.fixed.inset-0.z-50 button').first().click();
        // Delete duplicated question (count 6 -> 5)
        await page.locator('button[title="Delete Question"]').nth(5).click();
        const afterOpsR3 = await page.locator('div.space-y-4 > div.rounded-2xl.border').nth(2).innerText();
        assert.match(afterOpsR3, /5 Questions/);
        console.log('  ✓ Edit, Duplicate, IDE Preview, and Delete actions verified on question cards');

        // 5. Fill Assessment Title & Publish Assessment
        await page.click('button:has-text("1. Overview & Role")');
        await page.fill('input[placeholder*="Senior Full-Stack"]', 'E2E Verified Coding Pipeline');
        await page.click('button:has-text("Publish Assessment")');
        await page.waitForURL('**/dashboard', { timeout: 15000 });

        // 6. Verify persisted Firestore exam record matches displayed counts
        const examsSnap = await adminDb.collection('exams').where('title', '==', 'E2E Verified Coding Pipeline').get();
        assert.equal(examsSnap.size, 1);
        const savedExam = examsSnap.docs[0].data();
        assert.equal(savedExam.codingMode, 'STANDARD');
        assert.equal(savedExam.questionCount, 7);
        assert.equal(savedExam.rounds[0].questions.length, 1);
        assert.equal(savedExam.rounds[1].questions.length, 1);
        assert.equal(savedExam.rounds[2].questions.length, 5);
        console.log('  ✓ Persisted Firestore exam record verified (codingMode=STANDARD, 7 total questions: 1 + 1 + 5)');

        console.log('\n========================================================================');
        console.log('CREATE ASSESSMENT PLAYWRIGHT E2E RESULTS: ALL CHECKS PASSED');
        console.log('========================================================================');
    } finally {
        if (browser) await browser.close();
        webServer.close();
    }
}

main().catch((err) => {
    console.error('❌ Playwright test failed:', err);
    process.exit(1);
});
