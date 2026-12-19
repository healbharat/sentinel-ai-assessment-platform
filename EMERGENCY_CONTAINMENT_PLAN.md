# URGENT: Emergency Production Security Containment & Recovery Runbook

**Target Project:** `assessment-platform-2bfc2` (`https://assessment-platform-2bfc2.web.app`)  
**Incident Classification:** CRITICAL — Confirmed unauthenticated public Firestore read/write exposure on live production (`LIVE_CANDIDATES_READ_STATUS=200` observed via unauthenticated REST `GET`).  
**Prerequisite:** Must be executed by an authorized **Firebase Project Owner** (the local CLI session `webdevoloper6699@gmail.com` returned `HTTP 403` on Firebase management APIs). **Never share owner passwords, private keys, or plaintext secrets in chat.**

---

## 1. Potentially Exposed Data Categories (Based on Live `main` Rules Audit)

Live production serves the pre-remediation `main` ruleset (`allow read, write: if true;`), exposing the following Firestore collections and Storage prefixes without authentication (no PII was downloaded or displayed during verification):

* **Identity & Access:** `users` (including legacy `password` fields, roles, `organizationId`), `organizations`, `admin_mfa_secrets` / admin settings.
* **Candidate & Recruitment PII:** `candidates`, `candidateProfiles`, `candidateAssignments`, `invitations`, `candidateApplications`, `interviewInvitations`, `interviewBookings`, `offers`, `documentRequests`, `documentReviews`, `onboardingCases`, `candidateNotifications`, `supportTickets`.
* **Examination Integrity:** `exams`, `questions` (including answer keys/test cases), `assessmentAttempts`, `results` / `assessmentResults`, `auditEvents`.
* **Tenant Email Configs:** `organization_email_configs` (potentially containing legacy encrypted/client-accessible SMTP references).
* **Cloud Storage:** `/organizations/{orgId}/**` and `/candidates/{candidateId}/**` (`allow write: if true;` in `main:storage.rules`).

---

## 2. Fastest Safe Containment Procedure (< 5 Minutes, Owner-Controlled)

**Do NOT delay containment for UI modernization or full data migration.**

### Step A — Immediate Firebase Console Rules Lockdown (Blocks Unauthorized Access Instantly)
1. Sign in to the **Firebase Console** (`https://console.firebase.google.com`) as the **Project Owner** and select **`assessment-platform-2bfc2`**.
2. **Lock Firestore:**
   - Go to **Build → Firestore Database → Rules**.
   - Paste the hardened `firestore.rules` from branch `phase5-qa-and-containment` (or `security-remediation-phase1-2`) — or, if you need an immediate zero-access freeze while migrating legacy accounts, publish:
     ```
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         match /{document=**} {
           allow read, write: if false;
         }
       }
     }
     ```
     *(Admin SDK / Cloud Run backend continues working; all unauthenticated & direct client reads/writes stop immediately.)*
   - Click **Publish**.
3. **Lock Cloud Storage:**
   - Go to **Build → Storage → Rules**.
   - Paste the hardened `storage.rules` (or `allow read, write: if false;` during freeze) and click **Publish**.

### Step B — Temporary Maintenance Mode (If Legacy Frontend Cannot Operate Under Hardened Rules)
If you lock down rules before deploying the hardened frontend/backend and migrating legacy users, activate the static maintenance page in < 30 seconds:
```bash
firebase deploy --config firebase.maintenance.json --only hosting
```
To restore normal hosting after cutover:
```bash
firebase deploy --only hosting
```

---

## 3. Incident Evidence Preservation & Pre-Containment Backup

Execute as Project Owner via Google Cloud Shell or authenticated `gcloud` CLI **before** mutating or deleting any records:

```bash
# 1. Create a locked backup bucket (if not already present) with uniform access
gcloud storage buckets create gs://assessment-platform-2bfc2-incident-backups \
  --project=assessment-platform-2bfc2 --location=europe-west1 --uniform-bucket-level-access

# 2. Export pre-containment Firestore snapshot (zero data loss)
gcloud firestore export gs://assessment-platform-2bfc2-incident-backups/pre-containment-$(date +%Y%m%d%H%M) \
  --project=assessment-platform-2bfc2

# 3. Preserve Cloud Audit Logs & Auth activity for forensic review
gcloud logging read 'logName:"cloudaudit.googleapis.com" OR resource.type="firebase_domain"' \
  --project=assessment-platform-2bfc2 \
  --limit=5000 \
  --format=json > incident-audit-logs-$(date +%Y%m%d%H%M).json
```

---

## 4. Credential Rotation, Session Revocation & Non-Destructive User Migration

1. **Revoke All Active Sessions:** Run an Admin SDK script (`adminAuth.revokeRefreshTokens(uid)`) for all platform admin and organization staff UIDs.
2. **Migrate Legacy Users & Strip Plaintext Passwords:**
   - Ensure every staff user in `users/*` has a Firebase Auth UID and authoritative custom claims `{ role, organizationId }`.
   - Delete all `password` fields from `users/*` documents (never store passwords in Firestore).
   - Send password reset links (`adminAuth.generatePasswordResetLink(email)`) to migrated accounts.
3. **Rotate Backend & Tenant Secrets:**
   - Generate and set new `EMAIL_ENCRYPTION_KEY`, `BILLING_WEBHOOK_SECRET`, and `CODE_SANDBOX_SECRET` in the backend secret manager.
   - Re-enroll RFC 6238 TOTP secrets in server-only `admin_mfa_secrets/{uid}` for all platform admins.
   - Notify organizations with BYOE SMTP configs to rotate app passwords/OAuth tokens.
4. **Verify Containment:**
   - Confirm `GET https://firestore.googleapis.com/v1/projects/assessment-platform-2bfc2/databases/(default)/documents/candidates?pageSize=1` returns **`HTTP 403`** (not `200`).
