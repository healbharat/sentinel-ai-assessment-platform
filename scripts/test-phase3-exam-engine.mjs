/**
 * Sentinel AI — Phase 3 Real Exam Engine & Proctoring Integrity Test Suite
 *
 * Runs against REAL Firebase Auth Emulator, REAL Firestore Emulator,
 * REAL Express backend (server/index.js), and REAL isolated child-process worker (server/codeRunnerWorker.js).
 */

import assert from 'assert';
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithEmailAndPassword } from 'firebase/auth';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088';

const { default: app } = await import('../server/index.js');

const PROJECT_ID = 'assessment-platform-2bfc2';
const adminAuth = getAdminAuth();
const adminDb = getAdminFirestore();

const clientApp = initializeApp({
    apiKey: 'fake-api-key-for-emulator',
    authDomain: `${PROJECT_ID}.firebaseapp.com`,
    projectId: PROJECT_ID
}, 'phase3-client');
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
    console.log('⚡ SENTINEL AI — PHASE 3 ISOLATED EXAM ENGINE & PROCTORING SUITE');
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

        // Seed Exam with protected answer key & hidden test cases
        await adminDb.collection('exams').doc('exam_p3_01').set({
            id: 'exam_p3_01',
            title: 'Phase 3 Isolated Coding & MCQ Exam',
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
            assert.ok(data.attempt.attemptId);
            assert.ok(data.attempt.deadlineAt);
            attemptId = data.attempt.attemptId;

            const mcq = data.exam.rounds[0].questions[0];
            assert.strictEqual(mcq.correctOptionIndex, undefined, 'correctOptionIndex must be stripped');
            const codeQ = data.exam.rounds[1].questions[0];
            assert.strictEqual(codeQ.testCases.length, 2, 'Only 2 visible test cases should be returned');
        });

        console.log('\n--- 2. Isolated Coding Sandbox Worker ---');
        await test('Correct fibonacci(n) passes 2/2 visible test cases in isolated child process', async () => {
            const res = await fetch(`${baseUrl}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({
                    examId: 'exam_p3_01',
                    questionId: 'q_code_1',
                    code: 'function fibonacci(n) { if (n <= 1) return n; let a=0, b=1; for(let i=2;i<=n;i++){let t=a+b;a=b;b=t;} return b; }'
                })
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.passed, 2);
            assert.strictEqual(data.total, 2);
        });

        await test('Wrong code ("return 999") scores 0/2 (no string-heuristic bypass)', async () => {
            const res = await fetch(`${baseUrl}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({
                    examId: 'exam_p3_01',
                    questionId: 'q_code_1',
                    code: 'function fibonacci(n) { return 999; }'
                })
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.passed, 0);
        });

        await test('Infinite loop (while(true){}) is killed by CPU timeout without crashing server', async () => {
            const res = await fetch(`${baseUrl}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({
                    examId: 'exam_p3_01',
                    questionId: 'q_code_1',
                    code: 'function fibonacci(n) { while(true) {} }'
                })
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.passed, 0);
            assert.ok(data.error || data.results.some(r => r.error));
        });

        await test('Sandbox blocks access to process.env and require("fs")', async () => {
            const res = await fetch(`${baseUrl}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({
                    examId: 'exam_p3_01',
                    questionId: 'q_code_1',
                    code: 'function fibonacci(n) { return typeof process + ":" + typeof require; }'
                })
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.results[0].actual, 'undefined:undefined');
        });

        console.log('\n--- 3. Autosave, Ownership & Server-Timestamped Incidents ---');
        await test('POST /api/exam/attempt/autosave persists answers and returns server timer', async () => {
            const res = await fetch(`${baseUrl}/api/exam/attempt/autosave`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({
                    attemptId,
                    version: 1,
                    answers: { q_mcq_1: 1 }
                })
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.acknowledged, true);
            assert.ok(data.timeRemainingSeconds > 0);
        });

        await test('Another candidate CANNOT autosave or tamper with cand1 attempt (403 Forbidden)', async () => {
            const res = await fetch(`${baseUrl}/api/exam/attempt/autosave`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand2Token}` },
                body: JSON.stringify({ attemptId, version: 2, answers: { q_mcq_1: 0 } })
            });
            assert.strictEqual(res.status, 403);
        });

        await test('POST /api/exam/incident records server-timestamped proctoring signal', async () => {
            const res = await fetch(`${baseUrl}/api/exam/incident`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({
                    attemptId,
                    type: 'PHONE_DETECTED',
                    severity: 'HIGH',
                    message: 'Phone detected for human review'
                })
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.ok(data.incident.timestamp);
        });

        console.log('\n--- 4. Server-Side Grading, Confidentiality & Auditable Human Review ---');
        let resultId = '';
        await test('POST /api/exam/submit grades MCQ + Coding (with hidden case) and sets isPublished: false', async () => {
            const res = await fetch(`${baseUrl}/api/exam/submit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({
                    attemptId,
                    answers: { q_mcq_1: 1 },
                    codingDrafts: {
                        q_code_1: {
                            code: 'function fibonacci(n) { if (n <= 1) return n; let a=0, b=1; for(let i=2;i<=n;i++){let t=a+b;a=b;b=t;} return b; }',
                            language: 'javascript'
                        }
                    }
                })
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.isPublished, false);
            resultId = data.resultId;

            const stored = (await adminDb.collection('results').doc(resultId).get()).data();
            assert.strictEqual(stored.score, 100);
            assert.strictEqual(stored.isPublished, false);
            assert.strictEqual(stored.incidentSummary.phoneAlerts, 1);
            assert.strictEqual(stored.status, 'Under Review'); // Not auto-rejected!
        });

        await test('Duplicate /api/exam/submit is rejected (409 Conflict)', async () => {
            const res = await fetch(`${baseUrl}/api/exam/submit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({ attemptId })
            });
            assert.strictEqual(res.status, 409);
        });

        await test('Candidate CANNOT issue human review decision (403 Forbidden)', async () => {
            const res = await fetch(`${baseUrl}/api/exam/review/decide`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${cand1Token}` },
                body: JSON.stringify({ resultId, decision: 'SHORTLISTED' })
            });
            assert.strictEqual(res.status, 403);
        });

        await test('Company B HR CANNOT review Company A result (403 Forbidden)', async () => {
            const res = await fetch(`${baseUrl}/api/exam/review/decide`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${hrBToken}` },
                body: JSON.stringify({ resultId, decision: 'REJECTED' })
            });
            assert.strictEqual(res.status, 403);
        });

        await test('Company A HR CAN record auditable human review decision + audit log', async () => {
            const res = await fetch(`${baseUrl}/api/exam/review/decide`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${hrAToken}` },
                body: JSON.stringify({ resultId, decision: 'SHORTLISTED', notes: 'Verified false-positive phone reflection' })
            });
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.decision, 'SHORTLISTED');

            const stored = (await adminDb.collection('results').doc(resultId).get()).data();
            assert.strictEqual(stored.screeningStatus, 'SHORTLISTED');
            assert.strictEqual(stored.reviewedBy, 'hr.a@companya.com');
        });

        console.log('\n========================================================================');
        console.log(`PHASE 3 EXAM ENGINE & PROCTORING RESULTS: ${passed} / ${passed + failed} PASSED`);
        console.log('========================================================================');
        if (failed > 0) process.exitCode = 1;
    } finally {
        server.close();
    }
}

main().catch((err) => {
    console.error('Fatal Phase 3 test error:', err);
    process.exit(1);
});
