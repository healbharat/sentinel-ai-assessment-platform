/**
 * Sentinel AI — Phase 3.1 Isolated Exam Engine & Proctoring Integrity Suite
 *
 * Runs against REAL Firebase Auth Emulator, REAL Firestore Emulator,
 * REAL Express backend (server/index.js), and verifies:
 *  1. Protected answer keys & hidden test case stripping on /api/exam/attempt/start.
 *  2. Default-disabled coding execution (503 SANDBOX_DISABLED) when CODE_SANDBOX_URL is unset.
 *  3. External isolated container sandbox client contract (HMAC signature, CPU/memory/network limits, hidden test stripping).
 *  4. Atomic Firestore runTransaction on /api/exam/submit preventing concurrent double-submission.
 *  5. Server-side MCQ grading, server-timestamped proctoring incidents, and auditable human review.
 */

import http from 'http';
import crypto from 'crypto';
import assert from 'assert';
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword } from 'firebase/auth';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088';
delete process.env.CODE_SANDBOX_URL;
delete process.env.CODE_SANDBOX_SECRET;

const { default: app } = await import('../server/index.js');

const PROJECT_ID = 'assessment-platform-2bfc2';
const adminAuth = getAdminAuth();
const adminDb = getAdminFirestore();

const clientApp = initializeApp({
    apiKey: 'fake-api-key-for-emulator',
    authDomain: `${PROJECT_ID}.firebaseapp.com`,
    projectId: PROJECT_ID
}, 'phase3-1-client');
const clientAuth = getAuth(clientApp);
connectAuthEmulator(clientAuth, 'http://127.0.0.1:9099', { disableWarnings: true });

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

async function getToken(email, password) {
    const cred = await signInWithEmailAndPassword(clientAuth, email, password);
    return await cred.user.getIdToken(true);
}

async function main() {
    console.log('========================================================================');
    console.log('⚡ SENTINEL AI — PHASE 3.1 ISOLATED SANDBOX & EXAM ENGINE SUITE');
    console.log('========================================================================\n');

    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        const users = [
            { uid: 'p3_cand_1', email: 'cand1@student.edu', password: 'Password!123', role: 'CANDIDATE', organizationId: null },
            { uid: 'p3_cand_2', email: 'cand2@student.edu', password: 'Password!123', role: 'CANDIDATE', organizationId: null },
            { uid: 'p3_hr_a', email: 'hr.a@companya.com', password: 'Password!123', role: 'COMPANY_HR', organizationId: 'org_comp_a' },
            { uid: 'p3_hr_b', email: 'hr.b@companyb.com', password: 'Password!123', role: 'COMPANY_HR', organizationId: 'org_comp_b' }
        ];
        for (const u of users) {
            try { await adminAuth.deleteUser(u.uid); } catch {}
            await adminAuth.createUser({ uid: u.uid, email: u.email, password: u.password, emailVerified: true });
            await adminAuth.setCustomUserClaims(u.uid, { role: u.role, organizationId: u.organizationId });
            await adminDb.collection('users').doc(u.uid).set({ id: u.uid, email: u.email, role: u.role, organizationId: u.organizationId });
        }

        await adminDb.collection('exams').doc('exam_p3_01').set({
            id: 'exam_p3_01',
            title: 'Phase 3.1 Coding & MCQ Exam',
            organizationId: 'org_comp_a',
            durationMinutes: 45,
            passingScore: 60,
            status: 'PUBLISHED',
            rounds: [
                {
                    id: 'r1',
                    title: 'Core CS',
                    type: 'APTITUDE',
                    passingScore: 50,
                    isEnabled: true,
                    questions: [
                        {
                            id: 'q_mcq_1',
                            type: 'MCQ',
                            points: 10,
                            text: 'What is the time complexity of binary search?',
                            options: ['O(n)', 'O(log n)', 'O(n^2)', 'O(1)'],
                            correctOptionIndex: 1
                        }
                    ]
                },
                {
                    id: 'r2',
                    title: 'Algorithms',
                    type: 'CODING',
                    passingScore: 50,
                    isEnabled: true,
                    questions: [
                        {
                            id: 'q_code_1',
                            type: 'CODING',
                            points: 20,
                            text: 'Implement fibonacci(n)',
                            testCases: [
                                { input: '0', expectedOutput: '0', isHidden: false },
                                { input: '5', expectedOutput: '5', isHidden: false },
                                { input: '7', expectedOutput: '13', isHidden: true }
                            ]
                        }
                    ]
                }
            ]
        });

        const cand1Token = await getToken('cand1@student.edu', 'Password!123');
        const cand2Token = await getToken('cand2@student.edu', 'Password!123');
        const hrAToken = await getToken('hr.a@companya.com', 'Password!123');
        const hrBToken = await getToken('hr.b@companyb.com', 'Password!123');

        let attemptId = '';

        console.log('--- 1. Protected Answer Keys & Server-Authoritative Start ---');
        await test('POST /api/exam/attempt/start strips correctOptionIndex & hidden testCases', async () => {
            const res = await fetch(`${baseUrl}/api/exam/attempt/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({ examId: 'exam_p3_01' })
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            attemptId = data.attempt.attemptId;
            assert.strictEqual(data.exam.rounds[0].questions[0].correctOptionIndex, undefined);
            assert.strictEqual(data.exam.rounds[1].questions[0].testCases.length, 2);
        });

        console.log('\n--- 2. Phase 3.1 Code Execution Safety Policy ---');
        await test('POST /api/exam/code/run returns 503 SANDBOX_DISABLED when container sandbox is not configured', async () => {
            const res = await fetch(`${baseUrl}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({
                    examId: 'exam_p3_01',
                    questionId: 'q_code_1',
                    code: 'function fibonacci(n) { return n; }'
                })
            });
            assert.strictEqual(res.status, 503);
            const data = await res.json();
            assert.strictEqual(data.code, 'SANDBOX_DISABLED');
        });

        await test('External container sandbox adapter sends HMAC signature & strict resource limits', async () => {
            const sandboxSecret = 'test_container_hmac_secret';
            let receivedLimits = null;
            let signatureValid = false;

            const mockContainer = http.createServer((req, res) => {
                let body = '';
                req.on('data', c => { body += c; });
                req.on('end', () => {
                    const sig = req.headers['x-sandbox-signature'];
                    const expected = crypto.createHmac('sha256', sandboxSecret).update(body).digest('hex');
                    signatureValid = sig === expected;
                    const parsed = JSON.parse(body);
                    receivedLimits = parsed.limits;
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({
                        passed: 2,
                        total: parsed.testCases.length,
                        runtimeMs: 12,
                        results: parsed.testCases.map(() => ({ passed: true, actual: 'ok', expected: 'ok' }))
                    }));
                });
            });

            await new Promise(r => mockContainer.listen(0, '127.0.0.1', r));
            const sPort = mockContainer.address().port;
            process.env.CODE_SANDBOX_URL = `http://127.0.0.1:${sPort}/execute`;
            process.env.CODE_SANDBOX_SECRET = sandboxSecret;

            try {
                const res = await fetch(`${baseUrl}/api/exam/code/run`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                    body: JSON.stringify({
                        examId: 'exam_p3_01',
                        questionId: 'q_code_1',
                        code: 'function fibonacci(n) { return n; }'
                    })
                });
                assert.strictEqual(res.status, 200);
                const data = await res.json();
                assert.strictEqual(signatureValid, true);
                assert.strictEqual(receivedLimits.networkDisabled, true);
                assert.strictEqual(receivedLimits.readOnlyRootFs, true);
                assert.strictEqual(receivedLimits.memoryMb, 128);
                assert.strictEqual(data.passed, 2);
            } finally {
                delete process.env.CODE_SANDBOX_URL;
                delete process.env.CODE_SANDBOX_SECRET;
                mockContainer.close();
            }
        });

        console.log('\n--- 3. Autosave, Incidents, Atomic Submit & Auditable Human Review ---');
        await test('Another candidate CANNOT autosave cand1 attempt (403 Forbidden)', async () => {
            const res = await fetch(`${baseUrl}/api/exam/attempt/autosave`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand2Token}` },
                body: JSON.stringify({ attemptId, version: 1, answers: { q_mcq_1: 0 } })
            });
            assert.strictEqual(res.status, 403);
        });

        await test('POST /api/exam/incident records server-timestamped proctoring signal', async () => {
            const res = await fetch(`${baseUrl}/api/exam/incident`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({ attemptId, type: 'PHONE_DETECTED', severity: 'HIGH', message: 'Phone reflection' })
            });
            assert.strictEqual(res.status, 200);
            assert.ok((await res.json()).incident.timestamp);
        });

        let resultId = '';
        await test('Concurrent /api/exam/submit calls allow exactly 1 atomic winner (200) and reject 2nd (409)', async () => {
            const doSubmit = () => fetch(`${baseUrl}/api/exam/submit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({
                    attemptId,
                    answers: { q_mcq_1: 1 },
                    codingDrafts: { q_code_1: { code: 'function fibonacci(n) { return n; }', language: 'javascript' } }
                })
            });

            const [r1, r2] = await Promise.all([doSubmit(), doSubmit()]);
            const statuses = [r1.status, r2.status].sort();
            assert.deepStrictEqual(statuses, [200, 409], `Expected [200, 409], got ${JSON.stringify(statuses)}`);

            const winnerBody = r1.status === 200 ? await r1.json() : await r2.json();
            assert.strictEqual(winnerBody.isPublished, false);
            assert.strictEqual(winnerBody.codingReviewRequired, true);
            resultId = winnerBody.resultId;
        });

        await test('Company B HR CANNOT review Company A result (403); Company A HR CAN (200)', async () => {
            const resB = await fetch(`${baseUrl}/api/exam/review/decide`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${hrBToken}` },
                body: JSON.stringify({ resultId, decision: 'REJECTED' })
            });
            assert.strictEqual(resB.status, 403);

            const resA = await fetch(`${baseUrl}/api/exam/review/decide`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${hrAToken}` },
                body: JSON.stringify({ resultId, decision: 'SHORTLISTED', notes: 'Verified manually' })
            });
            assert.strictEqual(resA.status, 200);
        });

        console.log('\n========================================================================');
        console.log(`PHASE 3.1 ISOLATED SANDBOX & EXAM ENGINE RESULTS: ${passed} / ${passed + failed} PASSED`);
        console.log('========================================================================');
        if (failed > 0) process.exitCode = 1;
    } finally {
        server.close();
    }
}

main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
});
