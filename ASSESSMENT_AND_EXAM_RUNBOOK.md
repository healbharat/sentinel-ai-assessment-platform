# Sentinel AI — Assessment & Exam Operations Runbook

**Audience:** Test Coordinators, Evaluation Leads, Technical Recruiters, and Exam Administrators.  
**Platform Version:** Exam Engine 4.0

---

## 1. Pre-Assessment Checklist (Exam Day Operations)

Before dispatching invitations to a cohort of candidates:
1. **Assessment Configuration:**
   - Verify total duration (minutes) and cutoff passing score.
   - Confirm coding challenge language runtimes and test case assertions (Input / Expected Output).
   - Ensure negative marking rules are clearly documented in the candidate instructions.
2. **Proctoring Settings:**
   - Confirm webcam and microphone requirements are enabled.
   - Verify Mobile Phone Detection sensitivity is set to Standard (2 consecutive frame requirement).
3. **Email Delivery Handshake:**
   - Verify the organization's BYOE status is `CONNECTED`.
   - Dispatch an assessment invite to an internal test email to verify link token generation.

---

## 2. In-Progress Exam Monitoring & Incident Handling

Administrators can monitor live progress under **Candidates Directory**:
- **Candidate Status Transitions:**
  - `INVITED`: Token generated, waiting for student access.
  - `IN_PROGRESS`: Student has completed system checks and is actively answering questions.
  - `EVALUATION_PENDING`: Student has submitted exam; answers are persisted, waiting for HR review.
  - `COMPLETED`: Results officially published to student portal.

### Technical Incident Troubleshooting:
- **Candidate Reports Disconnection / Crash:**
  - Inform the candidate to simply reload the URL in the same browser.
  - The exam session rehydrates all previously selected MCQs and code drafts from the persistent checkpoint.
  - The timer seamlessly recalculates from the absolute server deadline (`deadlineAt`).
- **Second Device Blocked (`ACTIVE_SESSION_EXISTS`):**
  - If a student genuinely switched machines due to hardware failure, their previous session lease expires within 45 seconds of closing the first browser. They can resume immediately once the lease expires.

---

## 3. Proctoring Review & Incident Adjudication

In the Candidate Detail Dossier:
- Inspect the **Incident Timeline**:
  - `FACE_MISSING`: Candidate stepped away or angled away from camera.
  - `MULTIPLE_FACES`: Second individual detected in background.
  - `PHONE_DETECTED`: Mobile phone identified in frame across multiple consecutive frames.
  - `CAMERA_OCCLUDED`: Dark frame or obstructed lens.
- **Rule of Adjudication:** AI alerts are indicators for human review. Never disqualify a student automatically without reviewing the photographic timestamps and context.

---

## 4. Grading, Score Overrides & Publication

1. **MCQs:** Graded automatically against exact keys.
2. **Coding Challenges:** Graded by running test case assertions.
3. **Score Overrides:** If a candidate wrote an innovative algorithm that failed a minor whitespace check, the evaluator can manually adjust test case marks.
4. **Publication Gate:**
   - Click **"Authorize & Publish Scorecard"**.
   - This marks `isPublished = true` and updates the candidate's assignment status to `COMPLETED`.
   - The student receives an in-app portal notification and email with their official scorecard.
