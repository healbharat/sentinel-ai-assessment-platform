# URGENT: Emergency Containment Release Plan (Live Production Exposure)

**Target Project:** `assessment-platform-2bfc2` (`https://assessment-platform-2bfc2.web.app`)  
**Confirmed Live Exposure:** Verified on `main` (currently deployed production revision):
1. `firestore.rules` currently enforces `allow read, write: if true;` across all collections including `users`, `candidates`, `results`, `organization_email_configs`, and fallback `/{document=**}`.
2. `storage.rules` currently enforces `allow write: if true;` on `/organizations/{orgId}/**` and `/candidates/{candidateId}/**`.
3. Legacy `main` frontend bundle contains hardcoded `'password123'` fallback credentials in `authService.ts` and `WorkdayLogin.tsx`.

---

## Immediate Emergency Containment Steps (Awaiting Owner Approval)

Do **not** wait for Phase 3 or Phase 4 to close live database/storage exposure. Upon Owner approval, execute in this exact order:

### Step 1: Pre-Cutover Backup (Zero Data Loss)
```bash
gcloud firestore export gs://assessment-platform-2bfc2-backups/emergency-pre-containment-$(date +%Y%m%d%H%M)
```

### Step 2: Run Non-Destructive Legacy User Migration & Password Stripping
1. Execute the Admin SDK migration script against production:
   - Ensures every staff user in `users/*` has a corresponding Firebase Auth account.
   - Sets authoritative custom claims `{ role, organizationId }`.
   - Removes all plaintext `password` fields from `users/*` documents.
   - Forces password reset links for migrated accounts.

### Step 3: Deploy Hardened Firestore & Storage Rules + Indexes Immediately
```bash
firebase deploy --only firestore:rules,firestore:indexes,storage
```
This immediately closes unauthenticated and cross-tenant reads/writes on live production without altering any existing data.

### Step 4: Credential Rotation & Session Revocation
1. Revoke all active admin refresh tokens (`adminAuth.revokeRefreshTokens(uid)`).
2. Set `EMAIL_ENCRYPTION_KEY` and `BILLING_WEBHOOK_SECRET` in production backend environment.
3. Enroll RFC 6238 TOTP secrets in server-only `admin_mfa_secrets/{uid}` for all platform admins.
4. Rotate any BYOE SMTP credentials previously stored under the old client-side key.

### Step 5: Deploy Hardened Frontend & Backend
```bash
npm run build
firebase deploy --only hosting
```
Deploy `server/index.js` to the production Node/Cloud Run service with `NODE_ENV=production`.
