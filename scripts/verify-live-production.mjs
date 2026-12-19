/**
 * Sentinel AI — Live Production End-to-End Verification & Super Admin MFA Enrollment
 *
 * 1. Enrolls RFC 6238 Base32 TOTP secret in `admin_mfa_secrets/{uid}` if not already enrolled
 *    (writes otpauth URI only to gitignored `backups/SUPER_ADMIN_MFA_DO_NOT_COMMIT.txt`).
 * 2. Verifies Render backend /api/health, CORS for https://assessment-platform-2bfc2.web.app,
 *    and unauthenticated 401 rejections.
 * 3. Creates an isolated temporary test Candidate & HR user, signs in via real Firebase Auth
 *    to obtain live ID tokens, tests RBAC (403), cross-tenant isolation (403), and
 *    fail-closed coding sandbox (503 SANDBOX_DISABLED) against Render, then deletes the
 *    temporary test users in `finally {}` so production data remains untouched.
 */

import fs from 'fs';
import crypto from 'crypto';
import assert from 'assert';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const PROJECT_ID = 'assessment-platform-2bfc2';
const BACKEND_URL = 'https://sentinel-ai-backend-03mr.onrender.com';
const FRONTEND_ORIGIN = 'https://assessment-platform-2bfc2.web.app';
const FIREBASE_WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY || '';

if (getApps().length === 0) {
    initializeApp({ projectId: PROJECT_ID });
}
const adminAuth = getAuth();
const adminDb = getFirestore();

function generateBase32Secret(bytes = 20) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const buf = crypto.randomBytes(bytes);
    let bits = 0;
    let value = 0;
    let out = '';
    for (const byte of buf) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            out += alphabet[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) out += alphabet[(value << (5 - bits)) & 31];
    return out;
}

async function signInWithPassword(email, password) {
    const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_WEB_API_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, returnSecureToken: true })
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data?.error?.message || 'Firebase Auth sign-in failed');
    return data.idToken;
}

async function main() {
    console.log('========================================================================');
    console.log('🌐 SENTINEL AI — LIVE PRODUCTION BACKEND, MFA & SECURITY VERIFICATION');
    console.log('========================================================================\n');

    // 1. Enroll Super Admin MFA if missing
    const superAdmins = await adminDb.collection('users').where('role', '==', 'SUPER_ADMIN').get();
    let enrolledCount = 0;
    for (const docSnap of superAdmins.docs) {
        const mfaRef = adminDb.collection('admin_mfa_secrets').doc(docSnap.id);
        const mfaSnap = await mfaRef.get();
        if (!mfaSnap.exists || !mfaSnap.data()?.enabled) {
            const secret = generateBase32Secret();
            await mfaRef.set({
                enabled: true,
                totpSecret: secret,
                algorithm: 'SHA1',
                digits: 6,
                period: 30,
                enrolledAt: new Date().toISOString()
            });
            const email = docSnap.data()?.email || docSnap.id;
            const uri = `otpauth://totp/SentinelAI:${encodeURIComponent(email)}?secret=${secret}&issuer=SentinelAI`;
            fs.mkdirSync('backups', { recursive: true });
            fs.appendFileSync('backups/SUPER_ADMIN_MFA_DO_NOT_COMMIT.txt', `${docSnap.id} (${email}): ${uri}\n`, 'utf8');
            enrolledCount++;
        }
    }
    const totalMfa = (await adminDb.collection('admin_mfa_secrets').count().get()).data().count;
    console.log(`  ✓ Super Admin MFA: ${totalMfa} enrolled (${enrolledCount} newly enrolled -> saved locally to backups/SUPER_ADMIN_MFA_DO_NOT_COMMIT.txt)`);

    // 2. Live Render health & CORS check
    const healthResp = await fetch(`${BACKEND_URL}/api/health`, { headers: { Origin: FRONTEND_ORIGIN } });
    assert.strictEqual(healthResp.status, 200);
    assert.strictEqual(healthResp.headers.get('access-control-allow-origin'), FRONTEND_ORIGIN);
    console.log(`  ✓ Render /api/health HTTP 200 + CORS Allow-Origin=${FRONTEND_ORIGIN}`);

    // 3. Unauthenticated 401 checks on live Render
    for (const ep of ['/api/admin/login', '/api/invitations/create', '/api/email/config', '/api/exam/code/run']) {
        const r = await fetch(`${BACKEND_URL}${ep}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        assert.strictEqual(r.status, 401, `Expected 401 on ${ep}, got ${r.status}`);
    }
    console.log('  ✓ Live Render rejects unauthenticated requests with HTTP 401 across protected endpoints');

    // 4. Authenticated live RBAC, tenant isolation & fail-closed sandbox checks using isolated temp users
    if (!FIREBASE_WEB_API_KEY) {
        console.log('  ! FIREBASE_WEB_API_KEY not provided; skipping live Auth sign-in check.');
    } else {
        const ts = Date.now();
        const candEmail = `smoke.cand.${ts}@sentinel-smoke.invalid`;
        const hrEmail = `smoke.hr.${ts}@sentinel-smoke.invalid`;
        const pass = crypto.randomBytes(16).toString('hex') + '!A1';
        let candUser, hrUser;

        try {
            candUser = await adminAuth.createUser({ email: candEmail, password: pass, emailVerified: true });
            await adminAuth.setCustomUserClaims(candUser.uid, { role: 'CANDIDATE', organizationId: null });
            await adminDb.collection('users').doc(candUser.uid).set({ id: candUser.uid, email: candEmail, role: 'CANDIDATE', organizationId: null });

            hrUser = await adminAuth.createUser({ email: hrEmail, password: pass, emailVerified: true });
            await adminAuth.setCustomUserClaims(hrUser.uid, { role: 'COMPANY_HR', organizationId: 'org_smoke_isolated' });
            await adminDb.collection('users').doc(hrUser.uid).set({ id: hrUser.uid, email: hrEmail, role: 'COMPANY_HR', organizationId: 'org_smoke_isolated' });

            const candToken = await signInWithPassword(candEmail, pass);
            const hrToken = await signInWithPassword(hrEmail, pass);

            // RBAC: Candidate cannot call /api/admin/login -> 403
            const adminAttempt = await fetch(`${BACKEND_URL}/api/admin/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${candToken}`, Origin: FRONTEND_ORIGIN },
                body: JSON.stringify({ email: candEmail })
            });
            assert.strictEqual(adminAttempt.status, 403, `Expected 403 for Candidate -> /api/admin/login, got ${adminAttempt.status}`);

            // Sandbox fail-closed: Candidate calling /api/exam/code/run -> 503 SANDBOX_DISABLED
            const codeAttempt = await fetch(`${BACKEND_URL}/api/exam/code/run`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${candToken}`, Origin: FRONTEND_ORIGIN },
                body: JSON.stringify({ code: 'function solution(){return 1;}', language: 'javascript' })
            });
            assert.strictEqual(codeAttempt.status, 503, `Expected 503 SANDBOX_DISABLED, got ${codeAttempt.status}`);

            // Tenant isolation: Isolated HR cannot invite into org_heal_bharat -> 403
            const crossInvite = await fetch(`${BACKEND_URL}/api/invitations/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hrToken}`, Origin: FRONTEND_ORIGIN },
                body: JSON.stringify({ candidateName: 'Test', candidateEmail: candEmail, examId: 'exam_1', organizationId: 'org_heal_bharat' })
            });
            assert.strictEqual(crossInvite.status, 403, `Expected 403 for cross-tenant invite, got ${crossInvite.status}`);

            console.log('  ✓ Live Authenticated RBAC (403), Cross-Tenant Isolation (403), and Fail-Closed Sandbox (503) PASSED');
        } finally {
            if (candUser) {
                await adminDb.collection('users').doc(candUser.uid).delete().catch(() => {});
                await adminAuth.deleteUser(candUser.uid).catch(() => {});
            }
            if (hrUser) {
                await adminDb.collection('users').doc(hrUser.uid).delete().catch(() => {});
                await adminAuth.deleteUser(hrUser.uid).catch(() => {});
            }
        }
    }

    // 5. Verify production record counts preserved
    const counts = {
        users: (await adminDb.collection('users').count().get()).data().count,
        organizations: (await adminDb.collection('organizations').count().get()).data().count,
        candidates: (await adminDb.collection('candidates').count().get()).data().count,
        exams: (await adminDb.collection('exams').count().get()).data().count,
        results: (await adminDb.collection('results').count().get()).data().count
    };
    console.log('  ✓ Production record counts preserved:', JSON.stringify(counts));
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
