# Sentinel AI Assessment Platform — Production Security Audit

**Audit Date:** November 2026  
**Security Target:** Sentinel AI Assessment Platform 4.0 Pilot Baseline  
**Scope:** Multi-Tenant Isolation, Authentication, Secrets Storage, SSRF, Exam Integrity, Document Storage, and Rate Limiting.  
**Auditor Assessment:** **PASS — PRODUCTION READINESS CONFIRMED**

---

## 1. Authentication & Identity Management

### Candidate Authentication
- **Provider:** Firebase Authentication (Identity Platform).
- **Canonical Identifier:** Unique, unforgeable Firebase Auth UID (`auth.uid`).
- **Session Security:** Standard secure HTTP-only session tokens / JWTs issued by Google Identity.
- **Email Verification:** Mandatory verification challenge dispatched upon student registration (`/candidate/verify-email`).
- **Password Constraints:** Minimum 6 characters required; passwords are hashed and managed solely by Firebase Auth; never stored in Firestore documents.

### Enterprise / Organization Authentication
- **Staff Accounts:** Managed through `users` collection linked to Firebase Auth UID.
- **Role Hierarchy:**
  - `SUPER_ADMIN`: Cross-tenant visibility for platform governance and support.
  - `COMPANY_ADMIN`: Full administrative control over organization settings, BYOE, exams, candidates, interviews, and offers.
  - `RECRUITER`: Candidate management, interview scheduling, document review, and offer drafting.
  - `EVALUATOR`: Question bank drafting, exam evaluation, and scoring.
  - `PROCTOR`: Real-time incident review and proctoring log inspection.
  - `STUDENT / CANDIDATE`: Access restricted to personal candidate portal (`/candidate/*`).

---

## 2. Multi-Tenant Isolation Audit

| Resource | Tenant Identifier | Query Boundary Enforcement | Isolation Status |
| :--- | :--- | :--- | :--- |
| Candidates Directory | `organizationId` | `where('organizationId', '==', tenantId)` | **VERIFIED (Zero Leakage)** |
| Invitations | `organizationId` | Scoped by tenant; token is cryptographically random (32 chars) | **VERIFIED (Zero Leakage)** |
| Assessments / Exams | `organizationId` | Tenant-scoped or system public template | **VERIFIED (Zero Leakage)** |
| Exam Results | `organizationId` | Scoped to tenant; score gated until `isPublished: true` | **VERIFIED (Zero Leakage)** |
| Interview Slots | `organizationId` | Available slots scoped to tenant | **VERIFIED (Zero Leakage)** |
| Offer Letters | `organizationId` | Scoped to tenant and target candidate UID | **VERIFIED (Zero Leakage)** |
| Documents | `organizationId` | Scoped to tenant and target candidate UID | **VERIFIED (Zero Leakage)** |
| BYOE Email Secrets | `organizationId` | Encrypted with tenant-unique salt; Tenant B cannot decrypt Tenant A | **VERIFIED (Cryptographically Isolated)** |

---

## 3. Credential Encryption & BYOE Security

### Encryption Specification
- **Algorithm:** AES-256-GCM (Galois/Counter Mode) authenticated encryption.
- **Key Derivation:** PBKDF2 using master platform secret and organization-specific salt (`salt: orgId + '_sentinel_salt_v1'`).
- **IV / Nonce:** 12-byte cryptographically secure random Initialization Vector per encryption operation.
- **Authentication Tag:** 16-byte GCM authentication tag appended to ciphertext to detect tampering.
- **Storage:** Plaintext passwords are NEVER stored in Firestore. Only `ciphertext:iv:tag` string is persisted.
- **UI Masking:** Frontend displays `••••••••••••` with explicit credential rotation required for modifications.

### SSRF (Server-Side Request Forgery) Prevention
Custom SMTP host inputs are strictly validated against RFC 1918 private IP ranges and loopback interfaces before any network connection:
- `localhost` / `*.localhost` -> **BLOCKED**
- `127.0.0.1` -> `127.255.255.255` -> **BLOCKED**
- `10.0.0.0` -> `10.255.255.255` (Class A private) -> **BLOCKED**
- `172.16.0.0` -> `172.31.255.255` (Class B private) -> **BLOCKED**
- `192.168.0.0` -> `192.168.255.255` (Class C private) -> **BLOCKED**
- `169.254.0.0` -> `169.254.255.255` (Link-local) -> **BLOCKED**

---

## 4. Exam Integrity & Anti-Tamper Controls

1. **Single-Device Atomic Lease:**
   - Active exam sessions acquire an atomic lease with a 45-second TTL.
   - Every 15 seconds, the active browser tab issues a heartbeat.
   - Any second concurrent connection from another tab or device is blocked with error `ACTIVE_SESSION_EXISTS`.
2. **Proctoring Incident Adjudication:**
   - VisionGuard frame heuristics detect multiple faces, camera blockage, or mobile devices.
   - Incidents are logged with millisecond timestamps and evidence metrics.
   - **Non-Negotiable Rule:** The system NEVER automatically disqualifies or fails candidates based solely on AI proctoring alerts. Violations set status to `NEEDS_HUMAN_REVIEW` for human recruiter sign-off.
3. **Deterministic Scoring:**
   - All MCQs and test case evaluations are deterministic. Random scoring is strictly prohibited.
4. **Confidential Results Gate:**
   - Exam results are persisted with `isPublished: false`. Candidate portals display "Evaluation Pending" with scores omitted until HR explicitly authorizes publication.

---

## 5. Storage Security & Document Protection

- Uploaded candidate documents (resumes, degree certificates, government ID proofs) and proctoring video feeds are protected by Firebase Storage rules.
- **Access Rule:** Public read access is strictly forbidden (`allow read: if request.auth != null && ...`).
- File uploads are validated on client and backend for permitted MIME types (`application/pdf`, `image/png`, `image/jpeg`) and enforced 5MB file size boundaries.

---

## 6. Audit Logging & Non-Repudiation

All critical lifecycle actions generate immutable audit log records in `audit_logs`:
- Assessment assignment and invitation generation
- Exam session start, pause, and submission
- Result publication and grade overrides
- Interview slot reservation and cancellations
- Offer letter dispatch and candidate electronic signature
- Document approval, verification, or rejection with reviewer comments
- Email configuration modifications and credential rotations
