# 05. Sentinel AI — QA and Regression Testing Report

**Release Candidate:** `phase6-production-release-prep`  
**Test Environment:** Real Node.js, Firebase Auth/Firestore/Storage Emulators, and Headless Playwright Chromium (`1440x900`, `768x1024`, `390x844`)

---

## 1. Executed Test Suites (All Real Execution — Zero Simulated Results)
| Suite | Command | Scope | Result |
| :--- | :--- | :--- | :---: |
| **TypeScript & Vite Build** | `npx tsc --noEmit && npm run build` | Full project type-check + production bundle | **0 errors** |
| **Backend Security & Bundle Hygiene** | `node scripts/test-backend-security.mjs` | 17 API auth/webhook gates + `dist/` secret scan | **18 / 18 PASSED** |
| **Firestore Rules & Concurrency** | `npx firebase emulators:exec --only auth,firestore "node scripts/test-firestore-security-rules.mjs"` | Unauth blocks, Company A/B isolation, `isPublished` gate, offer anti-tamper, `runTransaction` slot booking | **20 / 20 PASSED** |
| **Code Sandbox Isolation** | `node scripts/test-sandbox-isolation.mjs` | Fail-closed `503`, HMAC `401`, empty `env: {}`, timeout `SIGKILL`, hidden test stripping | **5 / 5 PASSED** |
| **Authenticated 7-Role Playwright QA** | `npx firebase emulators:exec --only auth,firestore,storage "node scripts/test-phase5-role-qa.mjs"` | `ORG_ADMIN`, `COMPANY_HR`, `COLLEGE_ADMIN`, `FACULTY`, `CANDIDATE`, `WORKDAY`, `SUPER_ADMIN` + Desktop/Tablet/Mobile | **7 / 7 PASSED** |
| **Legacy Migration Rehearsal** | `npx firebase emulators:exec --only auth,firestore "node scripts/test-migration-rehearsal.mjs"` | Dry-run, execute + custom claims + password strip + count preservation, idempotent re-run | **3 / 3 PASSED** |
| **Phase 6 E2E Lifecycle** | `npx firebase emulators:exec --only auth,firestore "node scripts/test-phase6-e2e-lifecycle.mjs"` | Assessment creation -> API invitation -> session claim -> atomic `/api/exam/submit` -> cross-tenant `403` -> slot/offer/onboarding | **5 / 5 PASSED** |

## 2. Unexecuted / Host-Blocked Checks (Explicitly Disclosed)
* **Docker / gVisor Container Network-Drop Runtime Test:** Docker is not installed on the local Windows host; container `--network=none` and `--read-only` runtime enforcement must be verified on the target Cloud Run / Linux Docker host before setting `CODE_SANDBOX_URL`.
* **Live Production Smoke Test:** Deferred until the Project Owner executes `EMERGENCY_CONTAINMENT_PLAN.md` and approves production deployment.
