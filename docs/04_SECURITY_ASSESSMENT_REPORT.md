# 04. Sentinel AI — Security Assessment Report

**Assessment Date:** 2026-12-19  
**Target:** `assessment-platform-2bfc2` (Live `main` vs Release Candidate `phase6-production-release-prep`)

---

## 1. Live Production Exposure Status (CRITICAL — UNRESOLVED UNTIL OWNER ACTION)
Verified via `scripts/verify-production-containment.mjs` (read-only, zero PII):
* `users`, `candidates`, `results`, `organization_email_configs`, `admin_mfa_secrets` on live `main` currently return **`HTTP 200`** to unauthenticated REST `GET` requests.
* Live Hosting (`https://assessment-platform-2bfc2.web.app`) serves `assets/index-BxPj93m1.js` (pre-remediation `main`).
* **Blocker:** `webdevoloper6699@gmail.com` returned `HTTP 403` on Firebase management APIs; an authorized **Firebase Project Owner** must execute `EMERGENCY_CONTAINMENT_PLAN.md` immediately.

---

## 2. Remediated Findings in Release Candidate
| ID | Severity | Finding | Remediation & Verification |
| :--- | :---: | :--- | :--- |
| SEC-01 | **Critical** | `allow read, write: if true` in `main:firestore.rules` & `storage.rules` | Replaced with strict tenant & UID isolation (`firestore.rules`, `storage.rules`). Verified: **20 / 20** Emulator tests pass. |
| SEC-02 | **Critical** | Hardcoded `'password123'` & plaintext passwords in `users/*` | Removed hardcoded credentials from frontend (`18 / 18` backend/bundle hygiene tests pass); built idempotent `scripts/migrate-legacy-users.mjs` (**3 / 3** rehearsal tests pass). |
| SEC-03 | **Critical** | Node `vm` / `new Function` untrusted code execution | Removed `vm` & `new Function`; replaced with external `sandbox-service/` + `server/sandboxClient.js` failing closed (`503 SANDBOX_DISABLED`) when unconfigured (**5 / 5** tests pass). |
| SEC-04 | **High** | Unauthenticated backend API endpoints & missing CORS allowlist | Enforced `requireAuth`, tenant checks, rate limiters, and strict `ALLOWED_ORIGINS` in `server/index.js` (**18 / 18** pass). |
| SEC-05 | **High** | Client-side BYOE encryption & SSRF risk | Moved AES-256-GCM encryption & SSRF host validation to `server/index.js`; `organization_email_configs` client writes denied. |
| SEC-06 | **Medium** | Workday `role=admin` self-signup escalation & stale auth context | Blocked admin self-signup on `/workday/login`; fixed `WorkdayAuthContext` refresh race. |

## 3. Remaining Pre-Cutover Requirements
1. Owner executes `EMERGENCY_CONTAINMENT_PLAN.md` on live production.
2. Owner provisions `sandbox-service/` on Cloud Run Gen2 (with gVisor + deny-all egress) if coding execution is to be enabled, or leaves `CODE_SANDBOX_URL` unset (fail-closed `503`).
3. Owner runs `scripts/migrate-legacy-users.mjs --execute --revoke-sessions` and rotates `EMAIL_ENCRYPTION_KEY`, `BILLING_WEBHOOK_SECRET`, and `CODE_SANDBOX_SECRET`.
