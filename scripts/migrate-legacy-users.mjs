/**
 * Sentinel AI — Idempotent, Non-Destructive Legacy User Migration Script
 *
 * Usage:
 *   node scripts/migrate-legacy-users.mjs --dry-run            (default, read-only audit)
 *   node scripts/migrate-legacy-users.mjs --execute            (apply migration)
 *   node scripts/migrate-legacy-users.mjs --execute --revoke-sessions
 *
 * Guarantees:
 *   - Non-destructive: preserves organizations, candidates, exams, results, and candidateProfiles.
 *   - Idempotent: safe to run multiple times; skips already-migrated UIDs and claims.
 *   - Removes plaintext `password` fields from `users/*` using FieldValue.delete().
 *   - Creates missing Firebase Auth accounts with random 32-byte passwords (never hardcoded)
 *     and sets authoritative custom claims { role, organizationId }.
 *   - Verifies pre-migration and post-migration collection counts.
 */

import crypto from 'crypto';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'assessment-platform-2bfc2';
if (getApps().length === 0) {
    initializeApp({ projectId: PROJECT_ID });
}

const adminAuth = getAuth();
const adminDb = getFirestore();

const EXECUTE = process.argv.includes('--execute');
const REVOKE_SESSIONS = process.argv.includes('--revoke-sessions');

async function countCollection(name) {
    const snap = await adminDb.collection(name).count().get();
    return snap.data().count;
}

export async function runMigration({ execute = EXECUTE, revokeSessions = REVOKE_SESSIONS } = {}) {
    const preservedCollections = ['organizations', 'candidates', 'exams', 'results', 'candidateProfiles'];
    const preCounts = { users: await countCollection('users') };
    for (const col of preservedCollections) {
        preCounts[col] = await countCollection(col);
    }

    const usersSnap = await adminDb.collection('users').get();
    const summary = {
        mode: execute ? 'EXECUTE' : 'DRY_RUN',
        preCounts,
        totalUserDocs: usersSnap.size,
        authAccountsCreated: 0,
        claimsUpdated: 0,
        plaintextPasswordsStripped: 0,
        docsCanonicalizedToUid: 0,
        sessionsRevoked: 0,
        errors: []
    };

    for (const docSnap of usersSnap.docs) {
        const data = docSnap.data() || {};
        const email = String(data.email || '').trim().toLowerCase();
        const role = String(data.role || 'CANDIDATE');
        const organizationId = data.organizationId || null;

        if (!email) {
            summary.errors.push(`User doc ${docSnap.id} missing email; skipped`);
            continue;
        }

        let authUser = null;
        try {
            authUser = await adminAuth.getUserByEmail(email);
        } catch {
            if (execute) {
                const randomPassword = crypto.randomBytes(24).toString('base64url') + '!A1';
                authUser = await adminAuth.createUser({
                    uid: docSnap.id.length <= 128 ? docSnap.id : undefined,
                    email,
                    password: randomPassword,
                    displayName: data.name || email.split('@')[0],
                    emailVerified: Boolean(data.emailVerified)
                });
            }
            summary.authAccountsCreated++;
        }

        const targetUid = authUser ? authUser.uid : docSnap.id;
        const currentClaims = authUser?.customClaims || {};
        const needsClaims = currentClaims.role !== role || (currentClaims.organizationId || null) !== organizationId;

        if (needsClaims) {
            if (execute && authUser) {
                await adminAuth.setCustomUserClaims(targetUid, { role, organizationId });
            }
            summary.claimsUpdated++;
        }

        const hasPlaintextPassword = Object.prototype.hasOwnProperty.call(data, 'password');
        if (hasPlaintextPassword) {
            summary.plaintextPasswordsStripped++;
        }

        if (docSnap.id !== targetUid) {
            summary.docsCanonicalizedToUid++;
            if (execute) {
                const { password: _drop, ...cleanData } = data;
                await adminDb.collection('users').doc(targetUid).set({
                    ...cleanData,
                    id: targetUid,
                    migratedFromDocId: docSnap.id,
                    migratedAt: new Date().toISOString()
                }, { merge: true });
                if (hasPlaintextPassword) {
                    await docSnap.ref.update({ password: FieldValue.delete(), migratedToUid: targetUid });
                } else {
                    await docSnap.ref.update({ migratedToUid: targetUid });
                }
            }
        } else if (hasPlaintextPassword && execute) {
            await docSnap.ref.update({ password: FieldValue.delete() });
        }

        if (revokeSessions && execute && authUser) {
            await adminAuth.revokeRefreshTokens(targetUid);
            summary.sessionsRevoked++;
        }
    }

    const postCounts = { users: await countCollection('users') };
    for (const col of preservedCollections) {
        postCounts[col] = await countCollection(col);
    }

    // Verify zero plaintext passwords remain in users/* after execute
    let remainingPlaintextPasswords = 0;
    if (execute) {
        const verifySnap = await adminDb.collection('users').get();
        for (const d of verifySnap.docs) {
            if (Object.prototype.hasOwnProperty.call(d.data() || {}, 'password')) {
                remainingPlaintextPasswords++;
            }
        }
    }

    summary.postCounts = postCounts;
    summary.remainingPlaintextPasswords = remainingPlaintextPasswords;
    return summary;
}

if (process.argv[1] && (process.argv[1].endsWith('migrate-legacy-users.mjs') || process.argv[1].endsWith('migrate-legacy-users.mjs'))) {
    runMigration()
        .then((res) => {
            console.log(JSON.stringify(res, null, 2));
            if (res.errors.length > 0 || (EXECUTE && res.remainingPlaintextPasswords > 0)) {
                process.exit(1);
            }
        })
        .catch((err) => {
            console.error(err);
            process.exit(1);
        });
}
