# 07. Sentinel AI — Deployment and Recovery Runbook

**Target Project:** `assessment-platform-2bfc2` (`https://assessment-platform-2bfc2.web.app`)  
**Executor:** Authorized Firebase Project Owner / Release Lead

---

## Phase 1: Immediate Emergency Containment (Do Not Delay)
1. **Preserve Evidence & Backup:**
   ```bash
   gcloud firestore export gs://assessment-platform-2bfc2-incident-backups/pre-containment-$(date +%Y%m%d%H%M) --project=assessment-platform-2bfc2
   ```
2. **Lock Firestore & Storage Rules:** In Firebase Console (`assessment-platform-2bfc2`), publish hardened `firestore.rules` and `storage.rules` (or `allow read, write: if false;` freeze).
3. **Optional Maintenance Mode:**
   ```bash
   firebase deploy --config firebase.maintenance.json --only hosting
   ```
4. **Verify Containment:** Run `node scripts/verify-production-containment.mjs` and confirm all collections return `HTTP 401`/`403`.

## Phase 2: Non-Destructive Legacy Migration & Secret Rotation
1. **Dry-Run Audit:** `node scripts/migrate-legacy-users.mjs --dry-run`
2. **Execute Migration + Session Revocation:**
   ```bash
   node scripts/migrate-legacy-users.mjs --execute --revoke-sessions
   ```
   Confirm `remainingPlaintextPasswords === 0` and pre/post record counts match (`organizations`, `candidates`, `exams`, `results`, `candidateProfiles`).
3. **Rotate Secrets:** Set new `EMAIL_ENCRYPTION_KEY`, `BILLING_WEBHOOK_SECRET`, and (when sandbox is provisioned) `CODE_SANDBOX_SECRET`. Re-enroll Super Admin TOTP MFA in `admin_mfa_secrets/{uid}`.

## Phase 3: Production Deployment (Requires Owner Approval)
1. **Deploy Firestore Rules, Indexes & Storage Rules:**
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
2. **Deploy Backend (`server/index.js`):** Deploy with `NODE_ENV=production`, `ALLOWED_ORIGINS=https://assessment-platform-2bfc2.web.app,https://assessment-platform-2bfc2.firebaseapp.com`. Leave `CODE_SANDBOX_URL` unset until `sandbox-service/` is deployed and container-verified.
3. **Deploy Frontend Hosting:**
   ```bash
   npx tsc --noEmit && npm run build && firebase deploy --only hosting
   ```
4. **Post-Cutover Verification:** Re-run `node scripts/verify-production-containment.mjs` (expect `CONTAINED`) and perform authenticated smoke login across Org Admin, Candidate, and Super Admin.

## Phase 4: Rollback Procedure
* **Never roll back to pre-remediation `main` `firestore.rules` or `storage.rules` (`allow read, write: if true;`).**
* If a frontend regression occurs, activate maintenance mode (`firebase deploy --config firebase.maintenance.json --only hosting`) or roll back Hosting in Firebase Console → Hosting → Release History to a previous hardened release while keeping hardened rules active.
* If a data issue occurs, restore from the pre-cutover `gcloud firestore export` snapshot into a staging/recovery database first before selective import.
