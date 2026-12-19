/**
 * Sentinel AI — Real Firebase Storage Emulator Security Rules Test Suite
 *
 * Verifies storage.rules against the live Firebase Storage Emulator:
 *  - Unauthenticated reads/writes are denied.
 *  - Candidate documents can only be written by the owning candidate UID, <= 5MB, PDF/JPEG/PNG only.
 *  - Oversized files or disallowed MIME types (e.g. text/html, application/javascript) are denied.
 *  - Unmatched paths are denied by default.
 */

import fs from 'fs';
import path from 'path';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { ref, uploadBytes, getBytes } from 'firebase/storage';

const PROJECT_ID = 'assessment-platform-2bfc2';
const STORAGE_RULES_PATH = path.resolve(process.cwd(), 'storage.rules');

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

async function main() {
    console.log('========================================================================');
    console.log('📦 SENTINEL AI — REAL FIREBASE STORAGE EMULATOR SECURITY SUITE');
    console.log('========================================================================\n');

    const rules = fs.readFileSync(STORAGE_RULES_PATH, 'utf8');
    const testEnv = await initializeTestEnvironment({
        projectId: PROJECT_ID,
        storage: {
            rules,
            host: '127.0.0.1',
            port: 9199
        }
    });

    try {
        await testEnv.clearStorage();

        const unauthStorage = testEnv.unauthenticatedContext().storage();
        const aliceStorage = testEnv.authenticatedContext('uid_alice', { email: 'alice@student.edu', role: 'CANDIDATE' }).storage();
        const bobStorage = testEnv.authenticatedContext('uid_bob', { email: 'bob@student.edu', role: 'CANDIDATE' }).storage();

        const validPdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-

        await test('Unauthenticated user CANNOT upload to organization vault', async () => {
            await assertFails(uploadBytes(ref(unauthStorage, 'organizations/org_a/proof.pdf'), validPdfBytes, { contentType: 'application/pdf' }));
        });

        await test('Unauthenticated user CANNOT upload to candidate_documents', async () => {
            await assertFails(uploadBytes(ref(unauthStorage, 'candidate_documents/uid_alice/degree.pdf'), validPdfBytes, { contentType: 'application/pdf' }));
        });

        await test('Candidate CAN upload valid PDF (<= 5MB) to own candidate_documents/{uid}', async () => {
            await assertSucceeds(uploadBytes(ref(aliceStorage, 'candidate_documents/uid_alice/degree.pdf'), validPdfBytes, { contentType: 'application/pdf' }));
        });

        await test('Another candidate (Bob) CANNOT upload to Alice candidate_documents/{uid_alice}', async () => {
            await assertFails(uploadBytes(ref(bobStorage, 'candidate_documents/uid_alice/spoof.pdf'), validPdfBytes, { contentType: 'application/pdf' }));
        });

        await test('Disallowed MIME type (text/html) is DENIED on candidate_documents', async () => {
            const htmlBytes = new TextEncoder().encode('<script>alert(1)</script>');
            await assertFails(uploadBytes(ref(aliceStorage, 'candidate_documents/uid_alice/xss.html'), htmlBytes, { contentType: 'text/html' }));
        });

        await test('Oversized file (> 5MB) is DENIED on candidate_documents', async () => {
            const bigBytes = new Uint8Array(5 * 1024 * 1024 + 1024);
            await assertFails(uploadBytes(ref(aliceStorage, 'candidate_documents/uid_alice/huge.pdf'), bigBytes, { contentType: 'application/pdf' }));
        });

        await test('Unauthenticated user CANNOT read uploaded candidate document', async () => {
            await assertFails(getBytes(ref(unauthStorage, 'candidate_documents/uid_alice/degree.pdf')));
        });

        await test('Authenticated user CAN read candidate document', async () => {
            await assertSucceeds(getBytes(ref(aliceStorage, 'candidate_documents/uid_alice/degree.pdf')));
        });

        await test('Unmatched arbitrary storage path is DENIED by default', async () => {
            await assertFails(uploadBytes(ref(aliceStorage, 'arbitrary/secret.txt'), validPdfBytes, { contentType: 'application/pdf' }));
        });

        console.log('\n========================================================================');
        console.log(`STORAGE EMULATOR SECURITY RESULTS: ${passed} / ${passed + failed} PASSED`);
        console.log('========================================================================');
        if (failed > 0) process.exitCode = 1;
    } finally {
        await testEnv.cleanup();
    }
}

main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
});
