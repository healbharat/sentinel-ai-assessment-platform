# 02. Sentinel AI — Backend API Documentation

**Base URL:** `/api` (proxied to `server/index.js`, default `PORT=3001`)  
**Authentication:** `Authorization: Bearer <Firebase_ID_Token>` required on all protected endpoints (`requireAuth`).

---

## 1. Health & Public Endpoints
| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns `{ status: "ok" }` and server timestamp. |
| `POST` | `/api/admin/billing/webhook` | HMAC Signature | Processes signed billing webhooks (`401`/`503` if unsigned or unconfigured). |

## 2. Organization, Invitation & AI Endpoints
| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/assessments/generate-questions` | Org Staff | Generates structured curriculum questions via Gemini API. |
| `POST` | `/api/invitations/create` | Org Staff (tenant-checked) | Creates a tenant-scoped candidate invitation token (`403` on cross-tenant `organizationId`). |
| `POST` | `/api/invitations/send-email` | Org Staff | Dispatches invitation email via org BYOE config or platform fallback. |
| `POST` | `/api/evaluations/submit` | Org Staff / Evaluator | Persists evaluation review updates. |
| `POST` | `/api/screening/run` | Org Staff | Runs structured candidate screening. |

## 3. Secure Examination Engine Endpoints
| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/exam/session/claim` | Candidate / Auth | Claims exclusive single-device exam session lease (`attemptId`, `candidateId`, `examId`, `deviceId`). |
| `POST` | `/api/exam/attempt/autosave` | Candidate / Auth | Persists answer/code checkpoints during active exam. |
| `POST` | `/api/exam/submit` | Candidate / Auth | Atomically finalizes `exam_attempts/{attemptId}` via `adminDb.runTransaction`, grades objective answers, and records `results`. |
| `POST` | `/api/exam/code/run` | Candidate / Auth | Dispatches code to `CODE_SANDBOX_URL` (`503 SANDBOX_DISABLED` when unconfigured). |

## 4. Multi-Tenant BYOE Email Endpoints
| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/email/config` | Org Admin | Validates SMTP host (SSRF blocklist), encrypts credential with `EMAIL_ENCRYPTION_KEY`, saves to `organization_email_configs`. |
| `POST` | `/api/email/rotate` | Org Admin | Rotates encrypted SMTP credential. |
| `POST` | `/api/email/send` | Org Staff | Sends transactional email through tenant's configured SMTP transport. |

## 5. Platform Super Admin & MFA Endpoints
| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/admin/login` | Super Admin | Verifies Firebase token & admin role; issues MFA challenge if enrolled. |
| `POST` | `/api/admin/verify-mfa` | Super Admin | Verifies RFC 6238 TOTP code against `admin_mfa_secrets/{uid}` with replay protection. |
| `POST` | `/api/admin/revoke-session` | Super Admin | Revokes refresh tokens via `adminAuth.revokeRefreshTokens`. |
| `POST` | `/api/admin/emergency/execute` | Super Admin | Executes audited platform emergency controls. |
| `GET` | `/api/admin/monitoring/telemetry` | Super Admin | Returns backend, Firestore, email, and sandbox health telemetry. |
