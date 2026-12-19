/**
 * Sentinel AI — Real Firebase Firestore Security Rules & Transaction Test Suite
 *
 * Runs against the live Firebase Firestore Emulator using @firebase/rules-unit-testing.
 * Proves:
 *  1. Unauthenticated access is denied across private collections.
 *  2. Cross-tenant isolation (Company A cannot read/write Company B).
 *  3. Candidate result publication gate (isPublished == false is denied).
 *  4. Candidate privilege escalation & offer tampering are denied.
 *  5. Server-only collections (organization_email_configs writes, admin_mfa_secrets) are denied.
 *  6. Atomic Firestore runTransaction prevents concurrent interview slot double-booking.
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import {
    initializeTestEnvironment,
    assertFails,
    assertSucceeds
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, runTransaction } from 'firebase/firestore';

const PROJECT_ID = 'assessment-platform-2bfc2';
const RULES_PATH = path.resolve(process.cwd(), 'firestore.rules');

let passed = 0;
let failed = 0;

async function test(name, fn) {
    try {
        await fn();
        console.log(`  ✓ ${name}`);
        passed++;
    } catch (err) {
        console.error(`  ✗ ${name}`);
        console.error(`    Error: ${err?.message || err}`);
        failed++;
    }
}

async function main() {
    console.log('========================================================================');
    console.log('🔒 SENTINEL AI — REAL FIREBASE EMULATOR SECURITY RULES & TRANSACTION SUITE');
    console.log('========================================================================\n');

    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    const testEnv = await initializeTestEnvironment({
        projectId: PROJECT_ID,
        firestore: {
            rules,
            host: '127.0.0.1',
            port: 8088
        }
    });

    try {
        await testEnv.clearFirestore();

        // Seed baseline multi-tenant fixtures bypassing rules (Admin context)
        await testEnv.withSecurityRulesDisabled(async (ctx) => {
            const adminDb = ctx.firestore();
            await setDoc(doc(adminDb, 'users', 'hr_comp_a'), {
                id: 'hr_comp_a', email: 'hr@companya.com', role: 'COMPANY_HR', organizationId: 'org_comp_a'
            });
            await setDoc(doc(adminDb, 'users', 'hr_comp_b'), {
                id: 'hr_comp_b', email: 'hr@companyb.com', role: 'COMPANY_HR', organizationId: 'org_comp_b'
            });
            await setDoc(doc(adminDb, 'candidates', 'cand_a1'), {
                id: 'cand_a1', name: 'Alice', email: 'alice@student.edu', candidateUid: 'uid_alice', organizationId: 'org_comp_a'
            });
            await setDoc(doc(adminDb, 'candidates', 'cand_b1'), {
                id: 'cand_b1', name: 'Bob', email: 'bob@student.edu', candidateUid: 'uid_bob', organizationId: 'org_comp_b'
            });
            await setDoc(doc(adminDb, 'results', 'res_a_unpub'), {
                id: 'res_a_unpub', candidateUid: 'uid_alice', candidateEmail: 'alice@student.edu', organizationId: 'org_comp_a', score: 88, isPublished: false
            });
            await setDoc(doc(adminDb, 'results', 'res_a_pub'), {
                id: 'res_a_pub', candidateUid: 'uid_alice', candidateEmail: 'alice@student.edu', organizationId: 'org_comp_a', score: 88, isPublished: true
            });
            await setDoc(doc(adminDb, 'organization_email_configs', 'org_comp_a'), {
                id: 'email_cfg_org_comp_a', organizationId: 'org_comp_a', senderEmail: 'hr@companya.com', encryptedCredential: 'ciphertext'
            });
            await setDoc(doc(adminDb, 'admin_mfa_secrets', 'super_uid'), {
                totpSecret: 'JBSWY3DPEHPK3PXP', enabled: true
            });
            await setDoc(doc(adminDb, 'candidate_offers', 'offer_a1'), {
                id: 'offer_a1', candidateUid: 'uid_alice', candidateEmail: 'alice@student.edu', organizationId: 'org_comp_a', position: 'SDE-1', salaryPackage: '12 LPA', status: 'RELEASED'
            });
            await setDoc(doc(adminDb, 'interviews', 'sess_a1'), {
                id: 'sess_a1',
                organizationId: 'org_comp_a',
                title: 'Technical Round 1',
                date: '2026-12-25',
                slots: [
                    { id: 'slot_1', timeLabel: '10:00 AM', isBooked: false }
                ]
            });
        });

        const unauthDb = testEnv.unauthenticatedContext().firestore();
        const hrADb = testEnv.authenticatedContext('hr_comp_a', { email: 'hr@companya.com', role: 'COMPANY_HR', organizationId: 'org_comp_a' }).firestore();
        const hrBDb = testEnv.authenticatedContext('hr_comp_b', { email: 'hr@companyb.com', role: 'COMPANY_HR', organizationId: 'org_comp_b' }).firestore();
        const aliceDb = testEnv.authenticatedContext('uid_alice', { email: 'alice@student.edu', role: 'CANDIDATE' }).firestore();
        const bobDb = testEnv.authenticatedContext('uid_bob', { email: 'bob@student.edu', role: 'CANDIDATE' }).firestore();
        const superDb = testEnv.authenticatedContext('super_uid', { email: 'owner@sentinel.ai', role: 'SUPER_ADMIN' }).firestore();

        console.log('--- 1. Unauthenticated Boundary ---');
        await test('Unauthenticated user CANNOT read candidates', async () => {
            await assertFails(getDoc(doc(unauthDb, 'candidates', 'cand_a1')));
        });
        await test('Unauthenticated user CANNOT read results', async () => {
            await assertFails(getDoc(doc(unauthDb, 'results', 'res_a_pub')));
        });
        await test('Unauthenticated user CANNOT read BYOE email configs', async () => {
            await assertFails(getDoc(doc(unauthDb, 'organization_email_configs', 'org_comp_a')));
        });
        await test('Unauthenticated user CANNOT write to unmatched collections', async () => {
            await assertFails(setDoc(doc(unauthDb, 'arbitrary_col', 'doc1'), { hack: true }));
        });

        console.log('\n--- 2. Multi-Tenant Isolation (Company A vs Company B) ---');
        await test('Company A HR CAN read Company A candidate', async () => {
            await assertSucceeds(getDoc(doc(hrADb, 'candidates', 'cand_a1')));
        });
        await test('Company B HR CANNOT read Company A candidate', async () => {
            await assertFails(getDoc(doc(hrBDb, 'candidates', 'cand_a1')));
        });
        await test('Company B HR CANNOT read Company A results', async () => {
            await assertFails(getDoc(doc(hrBDb, 'results', 'res_a_pub')));
        });
        await test('Company B HR CANNOT read Company A email config', async () => {
            await assertFails(getDoc(doc(hrBDb, 'organization_email_configs', 'org_comp_a')));
        });
        await test('Company B HR CANNOT create candidate under Company A organizationId', async () => {
            await assertFails(setDoc(doc(hrBDb, 'candidates', 'cand_spoof'), {
                id: 'cand_spoof', email: 'spoof@test.com', organizationId: 'org_comp_a'
            }));
        });

        console.log('\n--- 3. Candidate Publication Gate & Anti-Escalation ---');
        await test('Candidate CANNOT read own result before HR publishes (isPublished == false)', async () => {
            await assertFails(getDoc(doc(aliceDb, 'results', 'res_a_unpub')));
        });
        await test('Candidate CAN read own result after HR publishes (isPublished == true)', async () => {
            await assertSucceeds(getDoc(doc(aliceDb, 'results', 'res_a_pub')));
        });
        await test('Candidate CANNOT publish or modify own result', async () => {
            await assertFails(updateDoc(doc(aliceDb, 'results', 'res_a_unpub'), { isPublished: true, score: 100 }));
        });
        await test('Candidate CANNOT self-register as SUPER_ADMIN in users collection', async () => {
            await assertFails(setDoc(doc(aliceDb, 'users', 'uid_alice'), {
                id: 'uid_alice', email: 'alice@student.edu', role: 'SUPER_ADMIN', organizationId: 'org_comp_a'
            }));
        });
        await test('Candidate CAN self-register with student role only', async () => {
            await assertSucceeds(setDoc(doc(aliceDb, 'users', 'uid_alice'), {
                id: 'uid_alice', email: 'alice@student.edu', role: 'student'
            }));
        });
        await test('Candidate CANNOT create their own offer letter', async () => {
            await assertFails(setDoc(doc(aliceDb, 'candidate_offers', 'offer_fake'), {
                id: 'offer_fake', candidateUid: 'uid_alice', organizationId: 'org_comp_a', salaryPackage: '99 LPA'
            }));
        });
        await test('Candidate CANNOT tamper with offer salaryPackage', async () => {
            await assertFails(updateDoc(doc(aliceDb, 'candidate_offers', 'offer_a1'), { salaryPackage: '99 LPA' }));
        });
        await test('Candidate CAN accept own offer (status + acceptedAt)', async () => {
            await assertSucceeds(updateDoc(doc(aliceDb, 'candidate_offers', 'offer_a1'), {
                status: 'ACCEPTED',
                acceptedAt: new Date().toISOString()
            }));
        });

        console.log('\n--- 4. Server-Only Secrets Protection ---');
        await test('Even Super Admin CANNOT read admin_mfa_secrets from client SDK', async () => {
            await assertFails(getDoc(doc(superDb, 'admin_mfa_secrets', 'super_uid')));
        });
        await test('HR CANNOT write organization_email_configs directly from client SDK', async () => {
            await assertFails(setDoc(doc(hrADb, 'organization_email_configs', 'org_comp_a'), {
                organizationId: 'org_comp_a', encryptedCredential: 'tampered'
            }));
        });

        console.log('\n--- 5. Transactional Interview Slot Booking Concurrency ---');
        await test('Concurrent runTransaction slot bookings allow exactly 1 winner and reject the 2nd', async () => {
            const bookSlot = async (firestoreCtx, candidateName, candidateEmail) => {
                const ref = doc(firestoreCtx, 'interviews', 'sess_a1');
                return await runTransaction(firestoreCtx, async (tx) => {
                    const snap = await tx.get(ref);
                    const data = snap.data();
                    const idx = data.slots.findIndex(s => s.id === 'slot_1');
                    if (data.slots[idx].isBooked) {
                        throw new Error('Slot already booked');
                    }
                    const nextSlots = [...data.slots];
                    nextSlots[idx] = {
                        ...nextSlots[idx],
                        isBooked: true,
                        bookedBy: { name: candidateName, email: candidateEmail }
                    };
                    tx.update(ref, { slots: nextSlots, updatedAt: new Date().toISOString() });
                    return true;
                });
            };

            const results = await Promise.allSettled([
                bookSlot(aliceDb, 'Alice', 'alice@student.edu'),
                bookSlot(bobDb, 'Bob', 'bob@student.edu')
            ]);

            const succeeded = results.filter(r => r.status === 'fulfilled');
            const rejected = results.filter(r => r.status === 'rejected');
            assert.strictEqual(succeeded.length, 1, `Expected 1 booking to succeed, got ${succeeded.length}`);
            assert.strictEqual(rejected.length, 1, `Expected 1 concurrent booking to be rejected, got ${rejected.length}`);
        });

        console.log('\n========================================================================');
        console.log(`EMULATOR SECURITY SUITE RESULTS: ${passed} / ${passed + failed} PASSED`);
        console.log('========================================================================');
        if (failed > 0) process.exitCode = 1;
    } finally {
        await testEnv.cleanup();
    }
}

main().catch((err) => {
    console.error('Fatal test runner error:', err);
    process.exit(1);
});
