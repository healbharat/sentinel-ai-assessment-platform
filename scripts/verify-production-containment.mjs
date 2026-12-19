/**
 * Sentinel AI — Production Containment Verification (Read-Only, Zero PII)
 *
 * Checks unauthenticated HTTP status codes on sensitive Firestore REST collections
 * (using pageSize=1 & mask.fieldPaths=__name__ so zero PII fields are requested)
 * and inspects live Firebase Hosting bundle status.
 */

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'assessment-platform-2bfc2';
const HOSTING_URL = process.env.HOSTING_URL || `https://${PROJECT_ID}.web.app`;
const COLLECTIONS = ['users', 'candidates', 'results', 'organization_email_configs', 'admin_mfa_secrets'];

async function main() {
    console.log('========================================================================');
    console.log('🔍 SENTINEL AI — PRODUCTION CONTAINMENT VERIFICATION (ZERO PII)');
    console.log('========================================================================\n');

    let exposedCount = 0;

    for (const col of COLLECTIONS) {
        const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents/${col}?pageSize=1&mask.fieldPaths=__name__`;
        try {
            const resp = await fetch(url);
            const status = resp.status;
            const contained = status === 401 || status === 403;
            console.log(`  ${contained ? '✓ CONTAINED' : '✗ EXPOSED  '} [${col}] -> HTTP ${status}`);
            if (!contained) exposedCount++;
        } catch (err) {
            console.log(`  ? ERROR     [${col}] -> ${err.message}`);
            exposedCount++;
        }
    }

    try {
        const hostResp = await fetch(HOSTING_URL);
        const html = await hostResp.text();
        const isMaintenance = html.includes('SENTINEL AI · SECURITY MAINTENANCE');
        const jsMatch = html.match(/assets\/index-[A-Za-z0-9_-]+\.js/);
        console.log(`\n  Hosting (${HOSTING_URL}): HTTP ${hostResp.status} | Maintenance=${isMaintenance} | EntryJS=${jsMatch ? jsMatch[0] : 'N/A'}`);
    } catch (err) {
        console.log(`\n  Hosting check error: ${err.message}`);
    }

    console.log('\n========================================================================');
    console.log(exposedCount === 0
        ? 'CONTAINMENT STATUS: CONTAINED (All tested collections returned 401/403)'
        : `CONTAINMENT STATUS: EXPOSED (${exposedCount} collection(s) still publicly readable)`
    );
    console.log('========================================================================');
    if (exposedCount > 0) process.exit(2);
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
