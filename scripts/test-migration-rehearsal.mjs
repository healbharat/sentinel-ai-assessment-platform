/**
 * Sentinel AI — Migration Rehearsal & Idempotency Verification (Emulator)
 */

import assert from 'assert';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8088';

initializeApp({ projectId: 'assessment-platform-2bfc2' });
const adminAuth = getAuth();
const adminDb = getFirestore();

const { runMigration } = await import('./migrate-legacy-users.mjs');

async function main() {
    console.log('========================================================================');
    console.log('🔄 SENTINEL AI — LEGACY USER MIGRATION REHEARSAL (EMULATOR)');
    console.log('========================================================================\n');

    // Seed legacy data with plaintext password and non-UID doc ID + historical records
    await adminDb.collection('organizations').doc('org_hb').set({ id: 'org_hb', name: 'Heal Bharat Services', status: 'ACTIVE' });
    await adminDb.collection('candidates').doc('cand_hist_1').set({ id: 'cand_hist_1', organizationId: 'org_hb', name: 'Historical Student' });
    await adminDb.collection('exams').doc('exam_hist_1').set({ id: 'exam_hist_1', organizationId: 'org_hb', title: 'Historical Exam' });
    await adminDb.collection('results').doc('res_hist_1').set({ id: 'res_hist_1', organizationId: 'org_hb', score: 88 });
    await adminDb.collection('users').doc('legacy_hr_doc').set({
        id: 'legacy_hr_doc',
        email: 'legacy.hr@healbharat.example',
        name: 'Legacy HR',
        role: 'COMPANY_HR',
        organizationId: 'org_hb',
        password: 'plaintext_legacy_password_123'
    });

    const dryRun = await runMigration({ execute: false });
    assert.strictEqual(dryRun.plaintextPasswordsStripped, 1);
    assert.strictEqual(dryRun.authAccountsCreated, 1);
    console.log('  ✓ Dry-run detected 1 legacy user with plaintext password and missing Auth account');

    const run1 = await runMigration({ execute: true, revokeSessions: true });
    assert.strictEqual(run1.remainingPlaintextPasswords, 0);
    assert.strictEqual(run1.sessionsRevoked, 1);
    assert.deepStrictEqual(run1.preCounts.organizations, run1.postCounts.organizations);
    assert.deepStrictEqual(run1.preCounts.candidates, run1.postCounts.candidates);
    assert.deepStrictEqual(run1.preCounts.exams, run1.postCounts.exams);
    assert.deepStrictEqual(run1.preCounts.results, run1.postCounts.results);
    const authUser = await adminAuth.getUserByEmail('legacy.hr@healbharat.example');
    assert.strictEqual(authUser.customClaims.role, 'COMPANY_HR');
    assert.strictEqual(authUser.customClaims.organizationId, 'org_hb');
    console.log('  ✓ Execute pass 1 migrated user, set custom claims, stripped plaintext password, preserved all counts');

    const run2 = await runMigration({ execute: true });
    assert.strictEqual(run2.authAccountsCreated, 0);
    assert.strictEqual(run2.claimsUpdated, 0);
    assert.strictEqual(run2.plaintextPasswordsStripped, 0);
    console.log('  ✓ Execute pass 2 verified idempotent (0 duplicate creations, 0 mutations)');

    console.log('\n========================================================================');
    console.log('MIGRATION REHEARSAL: 3 / 3 PASSED');
    console.log('========================================================================');
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
