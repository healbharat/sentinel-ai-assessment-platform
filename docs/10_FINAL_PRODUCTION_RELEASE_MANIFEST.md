# 10. Sentinel AI — Final Production Release Manifest

**Release Candidate Branch:** `phase6-production-release-prep`  
**Baseline Commit:** `phase5-qa-and-containment` (`5d035b8`)  
**Target Environment:** `assessment-platform-2bfc2` (`https://assessment-platform-2bfc2.web.app`)  
**Release Decision:** **HOLD — Awaiting Owner Emergency Containment & Explicit Deployment Approval**

---

## 1. Included Artifacts & Verified Components
* **Security Rules & Indexes:** `firestore.rules`, `storage.rules`, `firestore.indexes.json`
* **Emergency Containment & Maintenance Mode:** `EMERGENCY_CONTAINMENT_PLAN.md`, `firebase.maintenance.json`, `public/maintenance.html`, `scripts/verify-production-containment.mjs`
* **Migration Tooling:** `scripts/migrate-legacy-users.mjs` (`--dry-run` / `--execute` / `--revoke-sessions`)
* **Backend API (`server/index.js`, `server/sandboxClient.js`):** Authenticated endpoints, TOTP MFA, BYOE AES-256-GCM encryption + SSRF protection, atomic `/api/exam/submit`, fail-closed coding sandbox (`503 SANDBOX_DISABLED` when unconfigured).
* **External Coding Sandbox Package (`sandbox-service/`):** Containerized runner (`Dockerfile`, `server.js`, `README.md`) — **disabled by default until owner approves Cloud Run Gen2 + VPC egress infrastructure (~$10–$25/mo) and verifies runtime isolation**.
* **Frontend Bundle (`dist/`):** `491.59 kB` entry JS (`146.74 kB` gzip), `98.44 kB` compiled Tailwind v4 CSS, route-level lazy loading, zero CDN Tailwind/importmap, zero hardcoded credentials.
* **Enterprise Documentation (`docs/01_*.md` – `docs/10_*.md`).**

## 2. Pre-Cutover Checklist (Owner Sign-Off Required)
- [ ] **P0 Containment:** Owner executes `EMERGENCY_CONTAINMENT_PLAN.md` and verifies `node scripts/verify-production-containment.mjs` reports `CONTAINED`.
- [ ] **Backup:** Owner completes `gcloud firestore export` to locked GCS bucket.
- [ ] **Migration:** Owner runs `node scripts/migrate-legacy-users.mjs --execute --revoke-sessions` and verifies `0` plaintext passwords.
- [ ] **Secrets:** Owner sets `EMAIL_ENCRYPTION_KEY`, `BILLING_WEBHOOK_SECRET`, and `ALLOWED_ORIGINS` in production backend; re-enrolls Super Admin TOTP MFA.
- [ ] **Optional Paid Sandbox:** Owner approves Cloud Run Gen2 + VPC egress (`~$10–$25/mo`) and verifies `--network=none` before setting `CODE_SANDBOX_URL` (otherwise coding execution stays safely disabled).
- [ ] **Owner Approval:** Explicit owner sign-off received to deploy `dist/`, `server/index.js`, `firestore.rules`, and `storage.rules` to production.
