# 01. Sentinel AI — Software Architecture Document

**Platform:** Sentinel AI Assessment & Candidate Lifecycle Platform 360°  
**Organization:** Heal Bharat Services LLP  
**Release Candidate Branch:** `phase6-production-release-prep` (from `phase5-qa-and-containment` @ `5d035b8`)

---

## 1. System Topology
1. **Frontend SPA (`React 19 + TypeScript + Vite 6 + Tailwind CSS v4`):**
   - Served via Firebase Hosting (`assessment-platform-2bfc2.web.app`) with route-level `React.lazy` + `Suspense` code splitting in `App.tsx` and vendor chunking (`vendor-react`, `vendor-firebase`, `vendor-charts`, `vendor-pdf`) in `vite.config.ts`.
   - Authenticates strictly via Firebase Authentication (`services/firebase.ts`).
2. **Backend API & Real-Time Server (`Node.js + Express 5 + Firebase Admin SDK`):**
   - Located in `server/index.js`.
   - Enforces Firebase ID token verification (`requireAuth`), organization tenant isolation, RFC 6238 TOTP MFA for Platform Super Admins, SSRF-protected BYOE SMTP dispatch (`nodemailer` + AES-256-GCM encrypted credentials), server-authoritative exam timers, atomic `runTransaction` submission (`/api/exam/submit`), and HMAC-signed AI/sandbox dispatch.
3. **Database & Storage (`Cloud Firestore + Firebase Storage`):**
   - Multi-tenant data ownership enforced by `firestore.rules` and `storage.rules` using Firebase Auth custom claims `{ role, organizationId }` and `users/{uid}` lookups.
4. **External Isolated Code Execution Service (`sandbox-service/`):**
   - Independent disposable runner (`sandbox-service/server.js`, `Dockerfile`) authenticated via `X-Sandbox-Signature` (HMAC-SHA256).
   - Main backend (`server/sandboxClient.js`) fails closed (`503 SANDBOX_DISABLED`) when `CODE_SANDBOX_URL` / `CODE_SANDBOX_SECRET` are unset.
5. **Client Portals:**
   - **Organization / HR / College / Faculty Portal:** `/login`, `/register`, `/dashboard`, `/candidates`, `/create-assessment`, `/question-bank`, `/interviews`, `/verification`, `/settings`, `/onboarding-wizard`.
   - **Candidate Portal 360°:** `/candidate/login`, `/candidate/register`, `/candidate/dashboard` (single unified identity across multiple organizations).
   - **Platform Super Admin:** `/admin/login`, `/admin/verify-mfa`, `/platform-admin`.
   - **Workday Recruitment Integration:** `/workday/login`, `/workday/student`, `/workday/company`, `/workday/jobs`.
