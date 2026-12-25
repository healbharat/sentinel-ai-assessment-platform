/**
 * Sentinel AI — Real Express Backend Security & Bundle Hygiene Verification
 *
 * Boots the real Express app from server/index.js on an ephemeral port and verifies:
 *  1. All protected API endpoints reject unauthenticated callers (401 Unauthorized).
 *  2. Billing webhook rejects unsigned/tampered payloads.
 *  3. Health endpoint responds 200 OK.
 *  4. Production bundle (dist/) contains zero hardcoded admin passwords or encryption keys.
 */

import fs from 'fs';
import path from 'path';
import assert from 'assert';
import app from '../server/index.js';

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
    console.log('🛡️  SENTINEL AI — BACKEND API SECURITY & BUNDLE HYGIENE SUITE');
    console.log('========================================================================\n');

    const server = await new Promise((resolve) => {
        const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        await test('GET /api/health returns 200 OK', async () => {
            const res = await fetch(`${baseUrl}/api/health`);
            assert.strictEqual(res.status, 200);
            const data = await res.json();
            assert.strictEqual(data.status, 'ok');
        });

        const protectedPosts = [
            '/api/assessments/generate-questions',
            '/api/assessments/publish',
            '/api/invitations/create',
            '/api/invitations/send-email',
            '/api/evaluations/submit',
            '/api/screening/run',
            '/api/email/config',
            '/api/email/rotate',
            '/api/email/send',
            '/api/admin/login',
            '/api/admin/verify-mfa',
            '/api/admin/revoke-session',
            '/api/admin/emergency/execute',
            '/api/exam/session/claim',
            '/api/exam/attempt/autosave'
        ];

        for (const route of protectedPosts) {
            await test(`POST ${route} rejects unauthenticated request with 401`, async () => {
                const res = await fetch(`${baseUrl}${route}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({})
                });
                assert.strictEqual(res.status, 401, `Expected 401 for ${route}, got ${res.status}`);
            });
        }

        await test('GET /api/admin/monitoring/telemetry rejects unauthenticated request with 401', async () => {
            const res = await fetch(`${baseUrl}/api/admin/monitoring/telemetry`);
            assert.strictEqual(res.status, 401);
        });

        await test('POST /api/admin/billing/webhook rejects unsigned request (401 or 503)', async () => {
            const res = await fetch(`${baseUrl}/api/admin/billing/webhook`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ event: 'invoice.paid' })
            });
            assert.ok(res.status === 401 || res.status === 503, `Expected 401/503, got ${res.status}`);
        });

        await test('Production dist/ bundle contains zero hardcoded passwords or BYOE encryption keys', async () => {
            const assetsDir = path.resolve(process.cwd(), 'dist', 'assets');
            if (!fs.existsSync(assetsDir)) {
                throw new Error('dist/assets not found — run npm run build first.');
            }
            const jsFiles = fs.readdirSync(assetsDir).filter(f => f.endsWith('.js'));
            const forbidden = [
                'SentinelAdmin@2026!',
                'sentinel_ai_vault_secure_tenant_email_key_2026_aes256gcm',
                'password123'
            ];
            for (const file of jsFiles) {
                const content = fs.readFileSync(path.join(assetsDir, file), 'utf8');
                for (const secret of forbidden) {
                    assert.ok(!content.includes(secret), `Forbidden secret "${secret}" found in dist/assets/${file}`);
                }
            }
        });

        console.log('\n========================================================================');
        console.log(`BACKEND SECURITY & HYGIENE RESULTS: ${passed} / ${passed + failed} PASSED`);
        console.log('========================================================================');
        if (failed > 0) process.exitCode = 1;
    } finally {
        server.close();
    }
}

main().catch((err) => {
    console.error('Fatal error:', err);
    process.exit(1);
});
