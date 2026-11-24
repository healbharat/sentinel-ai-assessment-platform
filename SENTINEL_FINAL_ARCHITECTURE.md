# Sentinel AI Assessment Platform — Final System Architecture

**Version:** 4.0.0 Production Pilot Baseline  
**Tenant Classification:** Multi-Tenant Enterprise with Strict Tenant Isolation  
**Primary Operators:** Heal Bharat Services (`org_heal_bharat`), Pilot Company A (`org_pilot_company_a`), Pilot Company B (`org_pilot_company_b`)  
**Production URL:** `https://assessment-platform-2bfc2.web.app`

---

## 1. High-Level System Architecture

Sentinel AI is a cloud-native, real-time assessment, proctoring, and recruitment lifecycle management platform. The system orchestrates candidate evaluations from pre-screening through proctored exam execution, AI-assisted scoring, human interview booking, formal offer release, credential verification, and structured onboarding.

```
+---------------------------------------------------------------------------------------------------+
|                                 CLIENT APPLICATIONS & PORTALS                                     |
|                                                                                                   |
|   +-------------------------------+   +-----------------------------+   +---------------------+   |
|   | Company / College HR Portal   |   | Candidate Lifecycle Portal  |   | Platform Super Admin|   |
|   | - Assessments & Question Bank |   | 360°                        |   | - Tenant Provision  |   |
|   | - Candidate Directory & CRM   |   | - Single Identity Account   |   | - Quotas & Billing  |   |
|   | - Exam Monitor & Proctor Log  |   | - Real-Time Assignments     |   | - Cross-Tenant Logs |   |
|   | - Result Publication Gate     |   | - Exam Engine 4.0 Interface |   | - System Config     |   |
|   | - Interview Slot Scheduler    |   | - Official Scorecards       |   | - Incident Response |   |
|   | - Offer Letter Generator      |   | - Interview Slot Booking    |   +---------------------+   |
|   | - Document Review Panel       |   | - Offer Signing & Induction |                             |
|   | - Onboarding Tracker          |   | - Document Upload Hub       |                             |
|   | - BYOE Mailbox Configuration  |   +-----------------------------+                             |
|   +-------------------------------+                                                               |
+---------------------------------------------------------------------------------------------------+
                                                  |
                                                  v
+---------------------------------------------------------------------------------------------------+
|                                REAL-TIME INTEGRATION ENGINE                                       |
|                                                                                                   |
|   +------------------------------------+   +--------------------------------------------------+   |
|   | companyCandidateIntegrationService |   | pilotTenantService                               |   |
|   | - Canonical UID Linking            |   | - Org A / B / Heal Bharat Partitioning           |   |
|   | - Real-Time Status Propagation     |   | - Plan Quota Enforcement (CONTROLLED_PILOT)      |   |
|   | - Dual-Dashboard State Sync        |   | - Cross-Tenant Access Denial Checks             |   |
|   +------------------------------------+   +--------------------------------------------------+   |
|                                         |                                                         |
|   +-------------------------------------+  +--------------------------------------------------+   |
|   | tenantEmailService (BYOE)           |  | examSessionService & visionGuardService          |   |
|   | - Per-Tenant Mailbox Routing        |  | - Single Device Lease (45s Heartbeat)            |   |
|   | - AES-256-GCM Credential Vault      |  | - Real-Time Frame Heuristics & Phone Detection   |   |
|   | - SSRF Whitelisting & Host Check    |  | - Continuous Auto-Save & Mutation Versioning     |   |
|   +------------------------------------+   +--------------------------------------------------+   |
+---------------------------------------------------------------------------------------------------+
                                                  |
                                                  v
+---------------------------------------------------------------------------------------------------+
|                                DATA & PERSISTENCE LAYER                                           |
|                                                                                                   |
|   +------------------------------------+   +--------------------------------------------------+   |
|   | Google Cloud Firestore             |   | Firebase Authentication                          |   |
|   | - /candidate_profiles/{uid}        |   | - Canonical Student Identity (Email / Password)  |   |
|   | - /candidate_assignments/{id}      |   | - Organization Staff & HR Accounts               |   |
|   | - /organizations/{orgId}           |   | - Email Verification Challenges                  |   |
|   | - /exams/{examId}                  |   +--------------------------------------------------+   |
|   | - /candidates/{id} [org-scoped]    |                                                          |
|   | - /invitations/{id}                |   +--------------------------------------------------+   |
|   | - /results/{id}                    |   | Cloud Storage                                    |   |
|   | - /candidate_offers/{id}           |   | - Candidate Documents (degree, identity)         |   |
|   | - /candidate_documents/{id}        |   | - Proctoring Incident Snapshots                  |   |
|   | - /organization_email_configs/{id} |   | - Non-Public Storage Security Rules              |   |
|   +------------------------------------+   +--------------------------------------------------+   |
+---------------------------------------------------------------------------------------------------+
```

---

## 2. Multi-Tenant Partitioning Model

Every operational and candidate assessment record belongs to a specific tenant (`organizationId`):
1. **Heal Bharat Services (`org_heal_bharat`)**: Internal enterprise tenant. Contains pre-existing students, historical assessment results, Workday job requisitions, and administrative workflows. Access is preserved unconditionally.
2. **NexGen Cloud Technologies (`org_pilot_company_a`)**: External pilot company 1. Operates on `CONTROLLED_PILOT` plan with quotas (100 candidates, 5 team seats, 10 assessments).
3. **Quantum Financial Systems (`org_pilot_company_b`)**: External pilot company 2. Independent environment operating on `CONTROLLED_PILOT` plan.

### Isolation Guarantees:
- **Zero Cross-Tenant Leakage**: Queries to `/candidates`, `/invitations`, `/results`, `/candidate_offers`, and `/organization_email_configs` strictly enforce `where('organizationId', '==', tenantOrgId)`.
- **Tenant Scoped Subscriptions**: Real-time Firestore subscriptions (`subscribeToCandidates`, `subscribeToResults`, etc.) automatically filter by tenant unless an authenticated Super Admin explicitly initiates an audit view.

---

## 3. Candidate Identity Architecture

- **Canonical Identity**: The student's primary identity is their **Firebase Auth UID** (`candidateUser.uid`), backed by `candidate_profiles/{uid}`.
- **Multi-Tenant Federation**: A student registers once with their email and password. When assigned assessments by Company A, Company B, or Heal Bharat Services:
  - Each organization maintains its own isolated candidate record (`candidates/cand_*`).
  - The student's candidate portal pulls all assignments where `candidateUid == auth.uid` or `candidateEmail == auth.email`.
  - The portal features an **Organization Switcher** allowing the student to filter records by tenant or view their unified journey.
- **Pre-Registration Linking**: If an organization invites a candidate prior to account creation, the invitation token and assignment record are securely linked to the candidate's canonical UID immediately upon registration via email matching in `companyCandidateIntegrationService.linkCandidateIdentity()`.

---

## 4. Assessment Engine & Exam Engine 4.0 Runtime

### Question Bank & Dynamic Rounds
- Assessments support MCQ, Short Answer, Coding (Python, JavaScript, Java, C++), Scenario-Based, and Subjective questions.
- Question bank integration allows automated extraction from system banks or custom organization banks.

### Exam Runtime Security (Anti-Cheat)
- **Single-Device Lease**: A 45-second atomic lease prevents multiple concurrent tabs or devices. Heartbeats renew the lease every 15 seconds.
- **VisionGuard Heuristics**: Analyzes canvas video frames for face presence, multiple faces, camera occlusion (luminance < 18), and persistent mobile phone presence (2 consecutive positive frames).
- **Incident Engine**: Violations are flagged with high-resolution audit timestamps. Proctored incidents **never auto-fail candidates automatically**; they set `screeningStatus = 'NEEDS_HUMAN_REVIEW'` for authorized HR adjudication.
- **Continuous Auto-Save**: Answers and code drafts are buffered with debounced auto-save and mutation versioning, resilient against network interruptions and browser crashes.
- **Deterministic Evaluation**: MCQs are graded against exact keys with configurable negative marking. Coding submissions evaluate test cases deterministically. Zero `Math.random()` scoring.

---

## 5. Result Publication Gate & Recruitment Lifecycle

1. **Confidential Evaluation**: Exam submissions generate `results` with `isPublished: false`. Candidate score is concealed from the candidate portal.
2. **HR Publication Gate**: HR reviews proctoring logs and authorized the publication. Upon authorization, `isPublished: true` triggers candidate notification and scorecard unlock.
3. **Transaction-Safe Interview Booking**: Slots in `interviews` use atomic locks (`isBooked: true`, `bookedBy`) to eliminate double-booking.
4. **Offer & Electronic Signature**: HR releases formal offer letters with compensation, title, and deadline. Candidate electronically signs with cryptographic audit record.
5. **Document Verification**: Candidate uploads credentials (PDF/PNG/JPG < 5MB). HR reviews with status transitions (`UPLOADED` -> `VERIFIED` or `REJECTED`).
6. **Structured Onboarding**: Onboarding cases track task checklists, induction schedules, and Day-1 clearances.

---

## 6. Multi-Tenant Bring-Your-Own-Email (BYOE)

- Each organization configures its own mailbox (Gmail, Microsoft 365, or Custom Business SMTP).
- Credentials are encrypted using **AES-256-GCM** with a tenant-unique PBKDF2 salt. Plaintext passwords are never stored in Firestore or exposed in UI.
- SSRF protection blocks RFC 1918 private IPs (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.1`, `localhost`).
- Notifications gracefully queue and fall back if an external SMTP provider experiences an outage, preserving authoritative database records.
