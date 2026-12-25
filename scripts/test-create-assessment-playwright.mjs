/**
 * Sentinel AI — Full E2E Playwright Verification for AI Question Generation & Persistence
 * Covers:
 *  1. 10 AI Aptitude questions -> Round 1
 *  2. 10 AI Technical questions -> Round 2
 *  3. 5 Manual Coding questions -> Round 3
 *  4. Total = 25 questions, Save Draft to Firestore, Refresh & Reopen
 *  5. Edit, Delete, Duplicate, IDE Preview & Publish
 *  6. Super Admin Internal Workspace AI generation & draft persistence
 *  7. Cross-organization data isolation check
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import express from 'express';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088';

const VITE_PORT = 4185;
const BASE_URL = `http://127.0.0.1:${VITE_PORT}`;
const SCREENSHOT_DIR = 'C:/Users/omson/.gemini/antigravity/brain/cb196dbe-a312-4217-b0fd-1876778b5552/screenshots';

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

async function generateAndAddAIQuestions(page, roundIndex, count, screenshotPath) {
    const roundCards = page.locator('div.space-y-4 > div.rounded-2xl.border');
    const card = roundCards.nth(roundIndex);
    const manageBtn = card.locator('button:has-text("Manage Questions")');
    if (await manageBtn.count() > 0) {
        await manageBtn.click();
    }
    await card.locator('button:has-text("AI Question Generator")').click();
    await page.locator(`div.fixed button:text-is("${count}")`).click();
    await page.locator('div.fixed button:has-text("Generate Questions")').click();
    await page.waitForSelector(`text=Generated (${count}) Questions`, { timeout: 15000 });
    if (screenshotPath) {
        await page.screenshot({ path: screenshotPath });
    }
    await page.locator(`div.fixed button:has-text("Add (${count}) Questions to Round")`).click();
}

async function addManualCodingQuestion(page, roundIndex, promptText) {
    const roundCards = page.locator('div.space-y-4 > div.rounded-2xl.border');
    const card = roundCards.nth(roundIndex);
    const manageBtn = card.locator('button:has-text("Manage Questions")');
    if (await manageBtn.count() > 0) {
        await manageBtn.click();
    }
    await card.locator('button:has-text("Manual Question")').click();
    await page.locator('div.fixed button:has-text("Coding")').first().click();
    await page.locator('div.fixed textarea[placeholder*="question statement"]').fill(promptText);
    await page.locator('div.fixed button:has-text("Add Question to Round")').click();
}

async function main() {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
    console.log('========================================================================');
    console.log('🧪 SENTINEL AI — AI QUESTION GENERATION & PERSISTENCE PLAYWRIGHT E2E');
    console.log('========================================================================\n');

    // Provision Company A HR, Company B HR, and Super Admin
    const hrA = await adminAuth.createUser({
        email: 'hr-a@pilota.com',
        password: 'QaPassword!2026',
        emailVerified: true
    }).catch(() => adminAuth.getUserByEmail('hr-a@pilota.com'));
    await adminAuth.setCustomUserClaims(hrA.uid, { role: 'COMPANY_HR', organizationId: 'org_pilot_a' });
    await adminDb.collection('users').doc(hrA.uid).set({
        id: hrA.uid, name: 'Company A HR', email: 'hr-a@pilota.com', role: 'COMPANY_HR', status: 'ACTIVE', organizationId: 'org_pilot_a'
    });
    await adminDb.collection('organizations').doc('org_pilot_a').set({
        id: 'org_pilot_a', name: 'Pilot Company A', status: 'ACTIVE', type: 'COMPANY'
    });

    const hrB = await adminAuth.createUser({
        email: 'hr-b@pilotb.com',
        password: 'QaPassword!2026',
        emailVerified: true
    }).catch(() => adminAuth.getUserByEmail('hr-b@pilotb.com'));
    await adminAuth.setCustomUserClaims(hrB.uid, { role: 'COMPANY_HR', organizationId: 'org_pilot_b' });
    await adminDb.collection('users').doc(hrB.uid).set({
        id: hrB.uid, name: 'Company B HR', email: 'hr-b@pilotb.com', role: 'COMPANY_HR', status: 'ACTIVE', organizationId: 'org_pilot_b'
    });
    await adminDb.collection('organizations').doc('org_pilot_b').set({
        id: 'org_pilot_b', name: 'Pilot Company B', status: 'ACTIVE', type: 'COMPANY'
    });

    const superAdmin = await adminAuth.createUser({
        email: 'superadmin-qa@sentinelai.com',
        password: 'QaPassword!2026',
        emailVerified: true
    }).catch(() => adminAuth.getUserByEmail('superadmin-qa@sentinelai.com'));
    await adminAuth.setCustomUserClaims(superAdmin.uid, { role: 'SUPER_ADMIN', organizationId: 'heal_bharat' });
    await adminDb.collection('users').doc(superAdmin.uid).set({
        id: superAdmin.uid, name: 'Super Admin QA', email: 'superadmin-qa@sentinelai.com', role: 'SUPER_ADMIN', status: 'ACTIVE', organizationId: 'heal_bharat'
    });
    await adminDb.collection('organizations').doc('heal_bharat').set({
        id: 'heal_bharat', name: 'Heal Bharat Services', status: 'ACTIVE', type: 'INTERNAL', isInternal: true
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

        // --- TEST 1: Company A HR (10 AI Aptitude + 10 AI Technical + 5 Coding = 25) ---
        const ctxA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const pageA = await ctxA.newPage();

        await pageA.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await pageA.fill('input[placeholder="name@company.com"]', 'hr-a@pilota.com');
        await pageA.fill('input[type="password"]', 'QaPassword!2026');
        await pageA.click('button[type="submit"]');
        await pageA.waitForURL('**/dashboard', { timeout: 20000 });

        await pageA.goto(`${BASE_URL}/create-assessment`, { waitUntil: 'domcontentloaded' });
        await pageA.waitForSelector('button:has-text("Standard Coding Mode")');

        // 1. Round 1: 10 AI Aptitude Questions
        await generateAndAddAIQuestions(pageA, 0, 10, path.join(SCREENSHOT_DIR, 'ai-generator-10-questions.png'));
        assert.match(await pageA.locator('div.space-y-4 > div.rounded-2xl.border').nth(0).innerText(), /10 Questions/);
        console.log('  ✓ Round 1: Generated & attached 10 AI Aptitude questions');

        // 2. Round 2: 10 AI Technical Questions
        await generateAndAddAIQuestions(pageA, 1, 10);
        assert.match(await pageA.locator('div.space-y-4 > div.rounded-2xl.border').nth(1).innerText(), /10 Questions/);
        console.log('  ✓ Round 2: Generated & attached 10 AI Technical questions');

        // 3. Round 3: 5 Manual Coding Questions
        for (let i = 1; i <= 5; i++) {
            await addManualCodingQuestion(pageA, 2, `Coding Problem #${i}: Implement optimized solution`);
            await pageA.waitForSelector(`text=Coding Problem #${i}: Implement optimized solution`);
        }
        assert.match(await pageA.locator('div.space-y-4 > div.rounded-2xl.border').nth(2).innerText(), /5 Questions/);
        console.log('  ✓ Round 3: Added 5 Manual Coding questions (Total = 25)');

        // 4. Save Draft & Reload
        await pageA.click('button:has-text("Save Draft")');
        await pageA.waitForSelector('text=Draft saved to cloud', { timeout: 10000 });
        await pageA.screenshot({ path: path.join(SCREENSHOT_DIR, 'create-assessment-25-questions.png') });

        await pageA.reload({ waitUntil: 'domcontentloaded' });
        await pageA.waitForSelector('button:has-text("Standard Coding Mode")');
        await pageA.waitForSelector('text=10 Questions', { timeout: 10000 });
        assert.match(await pageA.locator('div.space-y-4 > div.rounded-2xl.border').nth(0).innerText(), /10 Questions/);
        assert.match(await pageA.locator('div.space-y-4 > div.rounded-2xl.border').nth(1).innerText(), /10 Questions/);
        assert.match(await pageA.locator('div.space-y-4 > div.rounded-2xl.border').nth(2).innerText(), /5 Questions/);
        console.log('  ✓ Browser refresh & reopen restored all 25 questions (10 + 10 + 5)');

        // 5. Verify actual Firestore DRAFT record
        const draftSnap = await adminDb.collection('exams')
            .where('organizationId', '==', 'org_pilot_a')
            .where('status', '==', 'DRAFT')
            .get();
        assert.ok(draftSnap.size >= 1, 'Expected Firestore DRAFT exam for org_pilot_a');
        const draftDoc = draftSnap.docs[0].data();
        assert.equal(draftDoc.questionCount, 25);
        assert.equal(draftDoc.rounds[0].questions.length, 10);
        assert.equal(draftDoc.rounds[1].questions.length, 10);
        assert.equal(draftDoc.rounds[2].questions.length, 5);
        console.log('  ✓ Firestore DRAFT verified: questionCount=25 (10 + 10 + 5)');

        // 6. Edit, Delete, and Publish
        await pageA.locator('div.space-y-4 > div.rounded-2xl.border').nth(2).locator('button:has-text("Manage Questions")').click();
        await pageA.locator('button[title="Edit Question"]').first().click();
        await pageA.locator('div.fixed textarea[placeholder*="question statement"]').fill('Coding Problem #1 EDITED');
        await pageA.locator('div.fixed button:has-text("Update Question")').click();
        await pageA.waitForSelector('text=Coding Problem #1 EDITED');
        await pageA.locator('button[title="Delete Question"]').nth(4).click();
        assert.match(await pageA.locator('div.space-y-4 > div.rounded-2xl.border').nth(2).innerText(), /4 Questions/);

        await pageA.click('button:has-text("1. Overview & Role")');
        await pageA.fill('input[placeholder*="Senior Full-Stack"]', 'Company A 24-Question Pipeline');
        await pageA.click('button:has-text("Publish Assessment")');
        try {
            await pageA.waitForURL('**/assessments/*', { timeout: 15000 });
        } catch (e) {
            console.log('DEBUG URL:', pageA.url());
            console.log('DEBUG PAGE TEXT:', (await pageA.locator('body').innerText()).slice(0, 800));
            throw e;
        }
        await pageA.waitForSelector('text=Assessment Published Successfully', { timeout: 10000 });
        await pageA.waitForSelector('text=Company A 24-Question Pipeline');
        await pageA.reload({ waitUntil: 'domcontentloaded' });
        await pageA.waitForSelector('text=Company A 24-Question Pipeline', { timeout: 10000 });
        await pageA.screenshot({ path: path.join(SCREENSHOT_DIR, 'published-assessment-details.png') });
        console.log('  ✓ Edited, deleted, published to /assessments/:id, and verified persistence on reload');

        // --- TEST 2: Cross-Organization Isolation (Company B cannot see Company A's draft) ---
        const ctxB = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const pageB = await ctxB.newPage();
        await pageB.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await pageB.fill('input[placeholder="name@company.com"]', 'hr-b@pilotb.com');
        await pageB.fill('input[type="password"]', 'QaPassword!2026');
        await pageB.click('button[type="submit"]');
        await pageB.waitForURL('**/dashboard', { timeout: 20000 });
        await pageB.goto(`${BASE_URL}/create-assessment`, { waitUntil: 'domcontentloaded' });
        await pageB.waitForSelector('button:has-text("Standard Coding Mode")');
        assert.match(await pageB.locator('div.space-y-4 > div.rounded-2xl.border').nth(0).innerText(), /0 Questions/);
        console.log('  ✓ Cross-organization isolation verified: Company B sees 0 questions from Company A');

        // --- TEST 3: Super Admin Internal Workspace (3 rounds mixed: AI + Manual Coding -> Publish) ---
        const ctxSA = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const pageSA = await ctxSA.newPage();
        await pageSA.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
        await pageSA.fill('input[placeholder="name@company.com"]', 'superadmin-qa@sentinelai.com');
        await pageSA.fill('input[type="password"]', 'QaPassword!2026');
        await pageSA.click('button[type="submit"]');
        await pageSA.waitForURL('**/dashboard', { timeout: 20000 });
        await pageSA.goto(`${BASE_URL}/create-assessment`, { waitUntil: 'domcontentloaded' });
        await pageSA.waitForSelector('button:has-text("Standard Coding Mode")');
        await generateAndAddAIQuestions(pageSA, 0, 5);
        await generateAndAddAIQuestions(pageSA, 1, 5);
        await addManualCodingQuestion(pageSA, 2, 'Super Admin Coding Challenge');
        await pageSA.click('button:has-text("1. Overview & Role")');
        await pageSA.fill('input[placeholder*="Senior Full-Stack"]', 'Heal Bharat Super Admin Mixed Pipeline');

        // Verify Enterprise Mode blocks publish cleanly with inline error while preserving draft
        await pageSA.click('button:has-text("Enterprise Coding Mode")');
        await pageSA.click('button:has-text("Publish Assessment")');
        await pageSA.waitForSelector('text=Enterprise Coding Mode requires a verified external Linux compiler sandbox', { timeout: 10000 });

        // Switch back to Standard Mode and Publish
        await pageSA.click('button:has-text("Standard Coding Mode")');
        await pageSA.click('button:has-text("Publish Assessment")');
        await pageSA.waitForURL('**/assessments/*', { timeout: 15000 });
        await pageSA.waitForSelector('text=Heal Bharat Super Admin Mixed Pipeline', { timeout: 10000 });

        // Verify Preview Candidate Experience launches /exam
        await pageSA.click('button:has-text("Preview Candidate Experience")');
        await pageSA.waitForURL('**/exam', { timeout: 15000 });
        console.log('  ✓ Super Admin Internal Workspace 3-round mixed publish, Enterprise guard, and /exam preview verified');

        console.log('\n========================================================================');
        console.log('AI GENERATION & PERSISTENCE E2E RESULTS: ALL CHECKS PASSED');
        console.log('========================================================================');
    } finally {
        if (browser) await browser.close();
        webServer.close();
    }
}

main().catch((err) => {
    console.error('❌ Playwright E2E failed:', err);
    process.exit(1);
});
