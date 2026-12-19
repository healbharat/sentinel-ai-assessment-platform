# 03. Sentinel AI — Database Schema & Security Model

**Database:** Cloud Firestore (`(default)`, `europe-west1`)  
**Rules File:** `firestore.rules` | **Indexes:** `firestore.indexes.json` | **Storage Rules:** `storage.rules`

---

## 1. Core Collections
| Collection | Ownership / Tenant Key | Access Policy (`firestore.rules`) |
| :--- | :--- | :--- |
| `users/{uid}` | `uid`, `organizationId`, `role` | Owner reads own doc; Org Staff reads same-org staff; Super Admin full; self-signup restricted to `STUDENT`/`CANDIDATE`; `role`/`organizationId`/`password` immutable by user. |
| `organizations/{orgId}` | `orgId` | Org Staff / Super Admin; approved orgs readable; self-registration forced to `PENDING_APPROVAL` and `isInternal != true`. |
| `exams/{examId}` | `organizationId` | Org Staff (`isOrgStaff(organizationId)`) + Super Admin; hidden answer keys/test cases protected on backend. |
| `candidates/{candId}` | `organizationId`, `candidateUid` | Isolated to `isOrgStaff(organizationId)` or owning candidate. |
| `exam_attempts/{attemptId}` | `organizationId`, `candidateUid` | Candidate owns active attempt; finalized atomically by backend `/api/exam/submit`. |
| `results/{resultId}` | `organizationId`, `candidateUid`, `isPublished` | Org Staff reads/publishes; Candidate can read **only** when `isPublished == true`; Candidate cannot modify. |
| `invitations/{invId}` | `organizationId`, `candidateEmail` | Org Staff manages; verified candidate reads own invitation. |
| `candidateProfiles/{uid}` | `uid` | Single global candidate profile keyed by Firebase Auth UID. |
| `candidateAssignments/{id}` | `organizationId`, `candidateUid` | Org Staff creates; Candidate reads own authorized assignments. |
| `interviewSlots/{slotId}` | `organizationId`, `bookedByUid` | Transactional booking (`runTransaction`) prevents double-booking. |
| `offers/{offerId}` | `organizationId`, `candidateUid` | HR creates/releases; Candidate reads own & updates `status`/`acceptedAt` only (cannot tamper with compensation). |
| `documentRequests/{id}` | `organizationId`, `candidateUid` | Protected Storage paths `/candidates/{uid}/**` & `/organizations/{orgId}/**`; no public download URLs. |
| `onboardingCases/{id}` | `organizationId`, `candidateUid` | Org Staff manages checklist; Candidate completes assigned tasks. |
| `candidateNotifications/{id}` | `recipientUid`, `organizationId` | Strictly isolated to `recipientUid == request.auth.uid`. |
| `organization_email_configs/{orgId}` | `organizationId` | **Backend-only writes**; encrypted SMTP credentials never exposed to client SDK. |
| `admin_mfa_secrets/{uid}` | `uid` | **Denied to all client SDKs** (`allow read, write: if false;`); Admin SDK only. |
| `audit_logs` / `auditEvents` | `organizationId`, `actor` | Append-only operational & security audit trail. |
