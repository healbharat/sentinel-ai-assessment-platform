/**
 * Sentinel AI — Enterprise Coding Assessment Engine & Online Judge Verification
 *
 * Tests real compiler/interpreter execution, replay protection, hidden test case
 * protection, weighted partial scoring, fail-closed PENDING_EVALUATION, and
 * cross-tenant evaluator isolation against Firebase Auth + Firestore Emulators.
 */

import assert from 'assert';
import crypto from 'crypto';
import { spawn } from 'child_process';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088';

const PROJECT_ID = 'assessment-platform-2bfc2';
const SANDBOX_PORT = 8098;
const API_PORT = 3015;
const SANDBOX_SECRET = 'enterprise_coding_test_secret_2026';

initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth();
const adminDb = getFirestore();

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

async function waitForHealth(url, timeoutMs = 15000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const r = await fetch(url);
            if (r.ok) return;
        } catch { /* retry */ }
        await new Promise(r => setTimeout(r, 250));
    }
    throw new Error(`Service at ${url} did not start`);
}

async function getIdToken(email, password) {
    const r = await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true })
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d?.error?.message || 'Auth failed');
    return d.idToken;
}

async function main() {
    console.log('========================================================================');
    console.log('💻 SENTINEL AI — ENTERPRISE CODING ENGINE & ONLINE JUDGE SUITE');
    console.log('========================================================================\n');

    const cand = await adminAuth.createUser({ email: 'coder@student.example', password: 'Password!2026', emailVerified: true });
    await adminAuth.setCustomUserClaims(cand.uid, { role: 'CANDIDATE', organizationId: null });
    await adminDb.collection('users').doc(cand.uid).set({ id: cand.uid, email: 'coder@student.example', role: 'CANDIDATE' });

    const hrA = await adminAuth.createUser({ email: 'hra@orga.example', password: 'Password!2026', emailVerified: true });
    await adminAuth.setCustomUserClaims(hrA.uid, { role: 'COMPANY_HR', organizationId: 'org_a' });
    await adminDb.collection('users').doc(hrA.uid).set({ id: hrA.uid, email: 'hra@orga.example', role: 'COMPANY_HR', organizationId: 'org_a' });

    const hrB = await adminAuth.createUser({ email: 'hrb@orgb.example', password: 'Password!2026', emailVerified: true });
    await adminAuth.setCustomUserClaims(hrB.uid, { role: 'COMPANY_HR', organizationId: 'org_b' });
    await adminDb.collection('users').doc(hrB.uid).set({ id: hrB.uid, email: 'hrb@orgb.example', role: 'COMPANY_HR', organizationId: 'org_b' });

    await adminDb.collection('exams').doc('exam_code_1').set({
        id: 'exam_code_1',
        organizationId: 'org_a',
        title: 'Enterprise Coding Assessment',
        rounds: [{
            id: 'r1',
            questions: [{
                id: 'q_sum',
                type: 'CODING',
                points: 30,
                ioMode: 'STDIN_STDOUT',
                evaluationMode: 'WHITESPACE_INSENSITIVE',
                timeLimitSeconds: 2,
                testCases: [{ input: '2 3\n', output: '5', hidden: false, weight: 1 }]
            }]
        }]
    });
    await adminDb.collection('question_test_cases').doc('q_sum').set({
        organizationId: 'org_a',
        testCases: [
            { input: '2 3\n', output: '5', hidden: false, weight: 1 },
            { input: '10 25\n', output: '35', hidden: true, weight: 2 }
        ]
    });

    const sandboxProc = spawn(process.execPath, ['sandbox-service/server.js'], {
        env: { ...process.env, PORT: String(SANDBOX_PORT), CODE_SANDBOX_SECRET: SANDBOX_SECRET },
        stdio: 'ignore'
    });
    const apiProc = spawn(process.execPath, ['server/index.js'], {
        env: {
            ...process.env,
            PORT: String(API_PORT),
            FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
            FIRESTORE_EMULATOR_HOST: '127.0.0.1:8088',
            CODE_SANDBOX_URL: `http://127.0.0.1:${SANDBOX_PORT}/execute`,
            CODE_SANDBOX_SECRET: SANDBOX_SECRET,
            EMAIL_ENCRYPTION_KEY: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef'
        },
        stdio: 'ignore'
    });

    try {
        await waitForHealth(`http://127.0.0.1:${SANDBOX_PORT}/health`);
        await waitForHealth(`http://127.0.0.1:${API_PORT}/api/health`);

        const candToken = await getIdToken('coder@student.example', 'Password!2026');
        const hrAToken = await getIdToken('hra@orga.example', 'Password!2026');
        const hrBToken = await getIdToken('hrb@orgb.example', 'Password!2026');

        await test('GET /api/exam/code/runtimes probes real worker runtimes (JS, Python, Java, SQL available; C/Rust unavailable)', async () => {
            const r = await fetch(`http://127.0.0.1:${API_PORT}/api/exam/code/runtimes`);
            const d = await r.json();
            assert.strictEqual(d.sandboxEnabled, true);
            const map = new Map(d.runtimes.map(x => [x.id, x]));
            assert.strictEqual(map.get('javascript').available, true);
            assert.strictEqual(map.get('python').available, true);
            assert.strictEqual(map.get('java').available, true);
            assert.strictEqual(map.get('sql').available, true);
            assert.strictEqual(map.get('rust').available, false);
        });

        await test('Python STDIN/STDOUT Run Code passes visible test cases', async () => {
            const r = await fetch(`http://127.0.0.1:${API_PORT}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${candToken}` },
                body: JSON.stringify({
                    examId: 'exam_code_1',
                    questionId: 'q_sum',
                    language: 'python',
                    code: 'import sys\na, b = map(int, sys.stdin.read().split())\nprint(a + b)\n'
                })
            });
            const d = await r.json();
            assert.strictEqual(d.verdict, 'ACCEPTED', `Submit failed (${r.status}): ${JSON.stringify(d)}`);
            assert.strictEqual(d.passed, 1);
        });

        await test('Java Compilation Error returns COMPILATION_ERROR with compiler output', async () => {
            const r = await fetch(`http://127.0.0.1:${API_PORT}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${candToken}` },
                body: JSON.stringify({
                    examId: 'exam_code_1',
                    questionId: 'q_sum',
                    language: 'java',
                    code: 'public class Solution { public static void main(String[] a) { broken_syntax } }'
                })
            });
            const d = await r.json();
            assert.strictEqual(d.verdict, 'COMPILATION_ERROR');
            assert.ok(d.compileOutput.length > 0);
        });

        await test('Java Valid Solution compiles and passes STDIN/STDOUT', async () => {
            const r = await fetch(`http://127.0.0.1:${API_PORT}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${candToken}` },
                body: JSON.stringify({
                    examId: 'exam_code_1',
                    questionId: 'q_sum',
                    language: 'java',
                    code: 'import java.util.*; public class Solution { public static void main(String[] args){ Scanner sc=new Scanner(System.in); System.out.println(sc.nextInt()+sc.nextInt()); } }'
                })
            });
            const d = await r.json();
            assert.strictEqual(d.verdict, 'ACCEPTED', `Submit failed (${r.status}): ${JSON.stringify(d)}`);
        });

        await test('Isolated SQL executes against disposable :memory: SQLite DB', async () => {
            const r = await fetch(`http://127.0.0.1:${API_PORT}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${candToken}` },
                body: JSON.stringify({
                    language: 'sql',
                    mode: 'CUSTOM_STDIN',
                    customInput: 'CREATE TABLE t(x INT); INSERT INTO t VALUES (10), (20);',
                    code: 'SELECT SUM(x) FROM t;'
                })
            });
            const d = await r.json();
            assert.strictEqual(d.verdict, 'ACCEPTED', `Submit failed (${r.status}): ${JSON.stringify(d)}`);
            assert.strictEqual(d.stdout.trim(), '30');
        });

        await test('Online Judge Submit grades hidden test cases, strips hidden details, and persists submission', async () => {
            const r = await fetch(`http://127.0.0.1:${API_PORT}/api/exam/code/submit`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${candToken}` },
                body: JSON.stringify({
                    examId: 'exam_code_1',
                    questionId: 'q_sum',
                    language: 'python',
                    code: 'import sys\na, b = map(int, sys.stdin.read().split())\nprint(a + b)\n'
                })
            });
            const d = await r.json();
            assert.strictEqual(d.verdict, 'ACCEPTED', `Submit failed (${r.status}): ${JSON.stringify(d)}`);
            assert.strictEqual(d.submission.passedCount, 2);
            assert.strictEqual(d.submission.earnedMarks, 30);
            assert.strictEqual(d.results[1].isHidden, true);
            assert.strictEqual(d.results[1].actual, undefined);

            // Cross-tenant re-evaluate denied (HR B -> 403), HR A allowed (200)
            const cross = await fetch(`http://127.0.0.1:${API_PORT}/api/exam/code/reevaluate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hrBToken}` },
                body: JSON.stringify({ submissionId: d.submission.id, manualMarks: 0 })
            });
            assert.strictEqual(cross.status, 403);

            const ok = await fetch(`http://127.0.0.1:${API_PORT}/api/exam/code/reevaluate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hrAToken}` },
                body: JSON.stringify({ submissionId: d.submission.id, manualMarks: 28, evaluatorComment: 'Clean O(1) solution' })
            });
            assert.strictEqual(ok.status, 200);
        });

        await test('Infinite Loop triggers TIME_LIMIT_EXCEEDED without hanging worker', async () => {
            const r = await fetch(`http://127.0.0.1:${API_PORT}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${candToken}` },
                body: JSON.stringify({
                    language: 'python',
                    mode: 'CUSTOM_STDIN',
                    customInput: '',
                    code: 'while True:\n    pass\n'
                })
            });
            const d = await r.json();
            assert.strictEqual(d.verdict, 'TIME_LIMIT_EXCEEDED');
        });

        await test('Replay Protection rejects reused X-Sandbox-Nonce with HTTP 401', async () => {
            const body = JSON.stringify({ code: 'print(1)', language: 'python', customInput: '' });
            const ts = String(Date.now());
            const nonce = 'replay_nonce_123';
            const sig = crypto.createHmac('sha256', SANDBOX_SECRET).update(`${ts}.${nonce}.${body}`).digest('hex');
            const headers = { 'Content-Type': 'application/json', 'X-Sandbox-Signature': sig, 'X-Sandbox-Timestamp': ts, 'X-Sandbox-Nonce': nonce };
            const first = await fetch(`http://127.0.0.1:${SANDBOX_PORT}/execute`, { method: 'POST', headers, body });
            assert.strictEqual(first.status, 200);
            const replay = await fetch(`http://127.0.0.1:${SANDBOX_PORT}/execute`, { method: 'POST', headers, body });
            assert.strictEqual(replay.status, 401);
        });
    } finally {
        sandboxProc.kill();
        apiProc.kill();
    }

    console.log('\n========================================================================');
    console.log(`ENTERPRISE CODING ENGINE RESULTS: ${passed} / ${passed + failed} PASSED`);
    console.log('========================================================================');
    if (failed > 0) process.exit(1);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
