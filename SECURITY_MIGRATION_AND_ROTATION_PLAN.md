# Sentinel AI — Security Remediation, Credential Rotation & Migration Plan (Phase 1 & 2)

**Branch:** `security-remediation-phase1-2`  
**Target Environment:** Staging / Firebase Emulator Suite first (Production untouched until explicit Owner approval)

---

## 1. Production Vulnerability Confirmation & Emergency Containment Plan

### Confirmed Findings on Live Production (`assessment-platform-2bfc2`)
1. **Firestore Rules (`firestore.rules`)**: Currently deployed with `allow read, write: if true;` and fallback `match /{document=**} { allow read, write: if true; }`.
2. **Storage Rules (`storage.rules`)**: Currently deployed with `allow write: if true;` on organization and candidate paths.
3. **Hardcoded Admin Passwords & Bypassable MFA**: `authService.ts`, `adminAuthService.ts`, and `server/index.js` contained hardcoded `'password123'` / `'SentinelAdmin@2026!'` and accepted any 6-digit MFA code.
4. **Plaintext Passwords in Firestore `users`**: Legacy organization registrations stored `password` directly in `users` documents.
5. **Client-Side Encryption Fallback Key**: `emailEncryptionService.ts` bundled a hardcoded AES-256-GCM fallback key string into client JS.

### Immediate Emergency Containment Plan (For Owner Approval)
1. **Step 1 (Deploy Hardened Rules to Production upon approval):**
   Deploy `firestore.rules` and `storage.rules` from `security-remediation-phase1-2` to immediately close unauthenticated/cross-tenant reads and writes.
2. **Step 2 (Migrate & Strip Legacy Passwords):**
   Run the non-destructive Admin SDK migration script to provision Firebase Auth accounts for any legacy `users` lacking a Firebase Auth UID, set custom claims (`role`, `organizationId`), and delete the `password` field from all `users/*` documents.
3. **Step 3 (Force Credential Rotation & Revoke Sessions):**
   - Revoke all active refresh tokens (`admin.auth().revokeRefreshTokens(uid)`) for `SUPER_ADMIN`, `PLATFORM_OWNER`, and `SECURITY_ADMIN` accounts.
   - Rotate `EMAIL_ENCRYPTION_KEY` on the backend server and re-encrypt any existing `organization_email_configs` records.
   - Enroll real RFC 6238 TOTP secrets into server-only `admin_mfa_secrets/{uid}` for all platform administrators.
4. **Step 4 (Deploy Hardened Frontend + Backend):**
   Deploy the updated Vite frontend bundle and authenticated Express backend (`server/index.js`) with `EMAIL_ENCRYPTION_KEY` and `BILLING_WEBHOOK_SECRET` configured via environment secrets.

---

## 2. User Migration & Custom Claims Strategy (Non-Destructive)

1. **Preserve All Existing Records**: Zero collections (`candidates`, `results`, `exams`, `organizations`, `applications`, `invitations`) are dropped or reset.
2. **Heal Bharat Services (`org_heal_bharat`)**: Preserved intact with `INTERNAL_UNLIMITED` access.
3. **Legacy Staff User Migration**:
   - Read each `users/{docId}` document via Firebase Admin SDK.
   - If no Firebase Auth user exists for `user.email`, create one (`admin.auth().createUser({ email, displayName })`) and send a secure password-reset link (`generatePasswordResetLink`).
   - Set authoritative custom claims: `admin.auth().setCustomUserClaims(uid, { role: user.role, organizationId: user.organizationId })`.
   - Copy profile to `users/{uid}` (if `docId !== uid`) without the `password` field, and remove `password` via `FieldValue.delete()`.

---

## 3. Rollback Strategy (Safe-Only Rule)

- **Hosting Rollback**: Use `firebase hosting:clone assessment-platform-2bfc2:<RELEASE_ID> assessment-platform-2bfc2:live` if a UI regression occurs.
- **Non-Negotiable Rule**: **NEVER** roll back `firestore.rules`, `storage.rules`, `authService.ts`, or `adminAuthService.ts` to `allow read, write: if true;` or hardcoded credentials. Any rollback of rules must only revert to a prior verified strict-auth ruleset.
