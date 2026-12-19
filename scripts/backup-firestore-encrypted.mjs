/**
 * Sentinel AI — Zero-Billing Encrypted Local Firestore Backup
 *
 * Exports all core Firestore collections using Firebase Admin SDK and encrypts
 * the archive with AES-256-GCM (zero GCP billing required).
 *
 * Usage:
 *   $env:BACKUP_ENCRYPTION_KEY="<64-hex-char-key>"
 *   node scripts/backup-firestore-encrypted.mjs
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'assessment-platform-2bfc2';
if (getApps().length === 0) {
    initializeApp({ projectId: PROJECT_ID });
}
const adminDb = getFirestore();

const COLLECTIONS = [
    'users',
    'organizations',
    'candidates',
    'exams',
    'results',
    'invitations',
    'candidateProfiles',
    'candidateAssignments',
    'interviewSlots',
    'offers',
    'documentRequests',
    'onboardingCases',
    'audit_logs'
];

async function main() {
    const keyHex = process.env.BACKUP_ENCRYPTION_KEY || '';
    if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
        console.error('ERROR: Set BACKUP_ENCRYPTION_KEY to a 64-character hex string (32 bytes) before running.');
        process.exit(1);
    }

    const dump = {
        projectId: PROJECT_ID,
        exportedAt: new Date().toISOString(),
        collections: {}
    };
    const counts = {};

    for (const col of COLLECTIONS) {
        const snap = await adminDb.collection(col).get();
        dump.collections[col] = snap.docs.map(d => ({ id: d.id, data: d.data() }));
        counts[col] = snap.size;
    }

    const plaintext = Buffer.from(JSON.stringify(dump), 'utf8');
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), iv);
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();

    const payload = JSON.stringify({
        algorithm: 'aes-256-gcm',
        iv: iv.toString('hex'),
        authTag: authTag.toString('hex'),
        ciphertext: encrypted.toString('base64'),
        counts
    });

    const outDir = path.resolve('backups');
    fs.mkdirSync(outDir, { recursive: true });
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    const outFile = path.join(outDir, `firestore-backup-${ts}.enc.json`);
    fs.writeFileSync(outFile, payload, 'utf8');

    const sha256 = crypto.createHash('sha256').update(payload).digest('hex');
    fs.writeFileSync(`${outFile}.sha256`, `${sha256}  ${path.basename(outFile)}\n`, 'utf8');

    console.log(JSON.stringify({ outFile, sha256, counts }, null, 2));
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
