/**
 * Sentinel AI — Production User Roles, Org Memberships & Secret State Audit (Zero PII)
 *
 * Audits:
 *  - Aggregated role distribution and organizationId membership counts across `users`
 *  - Auth custom claims parity vs Firestore `users/{uid}`
 *  - Any privileged accounts (SUPER_ADMIN, PLATFORM_OWNER, SECURITY_ADMIN, ORG_ADMIN)
 *  - Plaintext `password` field count (must be 0)
 *  - `organization_email_configs` and `admin_mfa_secrets` document counts & last-updated timestamps
 */

import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'assessment-platform-2bfc2';
if (getApps().length === 0) {
    initializeApp({ projectId: PROJECT_ID });
}

const adminAuth = getAuth();
const adminDb = getFirestore();

async function main() {
    const usersSnap = await adminDb.collection('users').get();
    const orgsSnap = await adminDb.collection('organizations').get();
    const validOrgIds = new Set(orgsSnap.docs.map(d => d.id));

    const roleCounts = {};
    const orgUserCounts = {};
    let claimsMatched = 0;
    let claimsMismatched = 0;
    let plaintextPasswords = 0;
    let unknownOrgRefs = 0;
    const privilegedSummary = [];

    for (const docSnap of usersSnap.docs) {
        const d = docSnap.data() || {};
        const role = String(d.role || 'UNKNOWN');
        const orgId = d.organizationId || 'NONE';

        roleCounts[role] = (roleCounts[role] || 0) + 1;
        orgUserCounts[orgId] = (orgUserCounts[orgId] || 0) + 1;

        if (Object.prototype.hasOwnProperty.call(d, 'password')) {
            plaintextPasswords++;
        }
        if (d.organizationId && !validOrgIds.has(d.organizationId)) {
            unknownOrgRefs++;
        }

        try {
            const authUser = await adminAuth.getUser(docSnap.id);
            const claims = authUser.customClaims || {};
            if (claims.role === d.role && (claims.organizationId || null) === (d.organizationId || null)) {
                claimsMatched++;
            } else {
                claimsMismatched++;
            }
        } catch {
            claimsMismatched++;
        }

        if (['SUPER_ADMIN', 'PLATFORM_OWNER', 'SECURITY_ADMIN', 'ORG_ADMIN', 'COMPANY_HR', 'COLLEGE_ADMIN'].includes(role)) {
            privilegedSummary.push({
                uidPrefix: docSnap.id.slice(0, 8),
                role,
                organizationId: d.organizationId || null
            });
        }
    }

    const emailConfigsSnap = await adminDb.collection('organization_email_configs').get();
    const mfaSecretsSnap = await adminDb.collection('admin_mfa_secrets').get();

    const orgList = orgsSnap.docs.map(d => ({
        id: d.id,
        name: d.data()?.name || 'Unnamed',
        type: d.data()?.type || 'UNKNOWN',
        status: d.data()?.status || 'UNKNOWN'
    }));

    console.log(JSON.stringify({
        totalUsers: usersSnap.size,
        claimsMatched,
        claimsMismatched,
        plaintextPasswords,
        unknownOrgRefs,
        roleCounts,
        orgUserCounts,
        organizations: orgList,
        privilegedAccountsCount: privilegedSummary.length,
        privilegedAccounts: privilegedSummary,
        byoeEmailConfigsCount: emailConfigsSnap.size,
        adminMfaSecretsCount: mfaSecretsSnap.size
    }, null, 2));
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
