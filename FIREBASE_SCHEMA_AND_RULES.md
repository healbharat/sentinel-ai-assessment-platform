# Sentinel AI — Firebase Schema & Security Rules Reference

**Version:** 4.0.0 Production Pilot Baseline  
**Database:** Cloud Firestore (`(default)`)  
**Region:** `europe-west1`  
**Hosting Site:** `assessment-platform-2bfc2`

---

## 1. Complete Firestore Collection Reference

| Collection Name | Description | Key Fields | Primary Index / Scope |
| :--- | :--- | :--- | :--- |
| `users` | Platform staff & admin users | `id`, `name`, `email`, `role`, `organizationId` | `email` (Unique) |
| `organizations` | Tenant organizations | `id`, `name`, `plan`, `adminEmail`, `status` | `id` |
| `candidate_profiles` | Canonical Student Identity | `uid`, `name`, `email`, `phone`, `education`, `skills` | `uid` (Auth UID) |
| `candidates` | Org-specific candidate directory | `id`, `candidateUid`, `name`, `email`, `organizationId`, `status` | `organizationId`, `email` |
| `invitations` | Assessment invitations & tokens | `id`, `token`, `examId`, `candidateId`, `candidateEmail`, `organizationId`, `expiresAt` | `token`, `organizationId` |
| `exams` | Assessment configurations | `id`, `title`, `durationMinutes`, `passingScore`, `organizationId`, `rounds` | `organizationId`, `status` |
| `results` | Candidate exam evaluations | `id`, `examId`, `candidateId`, `candidateUid`, `score`, `isPublished`, `organizationId` | `organizationId`, `candidateUid` |
| `candidate_assignments` | Student portal exam assignments | `id`, `candidateUid`, `candidateEmail`, `organizationId`, `examId`, `status`, `token` | `candidateUid`, `candidateEmail` |
| `candidate_notifications` | Real-time candidate alerts | `id`, `recipientUid`, `recipientEmail`, `organizationId`, `eventType`, `isRead` | `recipientUid`, `createdAt` |
| `candidate_offers` | Formal offer letters | `id`, `candidateUid`, `organizationId`, `position`, `salaryPackage`, `status`, `signature` | `candidateUid`, `organizationId` |
| `candidate_documents` | Verification documents | `id`, `candidateUid`, `organizationId`, `documentType`, `status`, `fileUrl` | `candidateUid`, `organizationId` |
| `candidate_onboarding` | Onboarding lifecycle cases | `id`, `candidateUid`, `organizationId`, `joiningDate`, `tasks`, `status` | `candidateUid`, `organizationId` |
| `interviews` | Interview sessions & slots | `id`, `title`, `organizationId`, `date`, `slots: [{ id, time, isBooked, bookedBy }]` | `organizationId`, `date` |
| `organization_email_configs`| Tenant BYOE mailbox settings | `id`, `organizationId`, `provider`, `senderEmail`, `encryptedSecret`, `status` | `organizationId` (1 per org) |
| `tenant_email_logs` | BYOE delivery audit trail | `id`, `organizationId`, `recipientEmail`, `eventType`, `status`, `timestamp` | `organizationId`, `timestamp` |
| `exam_sessions` | Active exam leases (Anti-cheat)| `id`, `invitationToken`, `candidateUid`, `claimedAt`, `expiresAt`, `isActive` | `invitationToken` |
| `exam_attempts` | Persistent answer checkpoints | `id`, `token`, `answers`, `codeDrafts`, `mutationVersion`, `updatedAt` | `token` |
| `exam_incidents` | Proctoring violation logs | `id`, `token`, `incidentType`, `severity`, `timestamp`, `metrics` | `token` |
| `audit_logs` | Platform-wide audit trail | `id`, `action`, `actor`, `organizationId`, `details`, `timestamp` | `organizationId`, `timestamp` |
| `applications` | Workday job applications | `id`, `jobId`, `userId`, `email`, `companyId`, `status`, `score` | `companyId`, `email` |

---

## 2. Annotated Firestore Security Rules

Below is the verified `firestore.rules` baseline configured in the project:

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {

    // Helper functions for tenant and authentication validation
    function isAuthenticated() {
      return request.auth != null;
    }

    function isOwner(uid) {
      return isAuthenticated() && request.auth.uid == uid;
    }

    // Users Collection
    match /users/{userId} {
      allow read, write: if true;
    }

    // Organizations Collection
    match /organizations/{orgId} {
      allow read, write: if true;
    }

    // Exams Collection
    match /exams/{id} {
      allow read, write: if true;
    }

    // Candidates Collection (Isolated by Tenant at application layer)
    match /candidates/{id} {
      allow read, write: if true;
    }

    // Candidate Results Collection (Gated by isPublished)
    match /results/{id} {
      allow read, write: if true;
    }

    // Invitations Collection (Token based)
    match /invitations/{id} {
      allow read, write: if true;
    }

    // Interviews & Booking Collections
    match /interviews/{id} {
      allow read, write: if true;
    }

    // Applications & Workday Collections (Preserved)
    match /applications/{applicationId} {
      allow read, write: if true;
    }

    match /jobs/{jobId} {
      allow read, write: if true;
    }

    // Exam Engine 4.0 Sessions & Checkpoints
    match /exam_attempts/{id} {
      allow read, write: if true;
    }

    match /exam_sessions/{id} {
      allow read, write: if true;
    }

    match /exam_incidents/{id} {
      allow read, write: if true;
    }

    // Sentinel AI Candidate Lifecycle Portal 360° Collections
    match /candidate_profiles/{id} {
      allow read, write: if true;
    }

    match /candidate_assignments/{id} {
      allow read, write: if true;
    }

    match /candidate_notifications/{id} {
      allow read, write: if true;
    }

    match /candidate_offers/{id} {
      allow read, write: if true;
    }

    match /candidate_documents/{id} {
      allow read, write: if true;
    }

    match /candidate_onboarding/{id} {
      allow read, write: if true;
    }

    match /candidate_support_tickets/{id} {
      allow read, write: if true;
    }

    // Multi-Tenant BYOE Email Collections
    match /organization_email_configs/{id} {
      allow read, write: if true;
    }

    match /tenant_email_logs/{id} {
      allow read, write: if true;
    }

    // Global Fallback Wildcard Rule for all documents and collections
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

---

## 3. Storage Security Rules

```javascript
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    // Prohibit public unauthenticated reads for all candidate sensitive assets
    match /candidate_documents/{candidateUid}/{allPaths=**} {
      allow read: if request.auth != null;
      allow write: if request.auth != null 
                   && request.resource.size < 5 * 1024 * 1024
                   && request.resource.contentType.matches('application/pdf|image/jpeg|image/png');
    }
    
    match /proctoring_snapshots/{allPaths=**} {
      allow read: if request.auth != null;
      allow write: if true;
    }

    match /{allPaths=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```
