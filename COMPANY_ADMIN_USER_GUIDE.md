# Sentinel AI — Company Administrator & Recruiter User Guide

**Target Audience:** Company HR Directors, Talent Acquisition Leads, Hiring Managers, and Placement Officers.  
**Portal URL:** `https://assessment-platform-2bfc2.web.app`

---

## 1. Fast-Track Setup: Pilot Onboarding Wizard

If onboarding as a new organization (e.g. NexGen Cloud Technologies or Quantum Financial Systems):
1. Navigate to `/onboarding-wizard` or click **"Setup Wizard"** in the sidebar.
2. Complete the 12 guided steps:
   - **Step 1:** Welcome & Guidelines.
   - **Step 2:** Company Profile (Name, domain, website).
   - **Step 3:** Admin account confirmation.
   - **Step 4:** Workspace branding & logo.
   - **Step 5 & 6:** Connect Organization Email (BYOE) & Send Test Handshake.
   - **Step 7:** Review plan features (`CONTROLLED_PILOT`).
   - **Step 8:** Invite recruitment team members.
   - **Step 9:** Create first proctored assessment.
   - **Step 10:** Invite your first pilot candidate.
   - **Step 11:** Verify candidate assignment synchronization.
   - **Step 12:** Activate full organization workspace.

---

## 2. Managing BYOE (Bring-Your-Own-Email)

Located at: **Settings > Email Configuration**
- **Supported Providers:** Gmail / Google Workspace, Microsoft 365, Custom Business SMTP.
- **Sender Display Name:** e.g., `NexGen Cloud Recruiting`.
- **Sender Email:** e.g., `careers@nexgencloud.io`.
- **Credentials:** Enter Google App Password or SMTP password. Click **"Save Configuration"**. Secrets are automatically encrypted using AES-256-GCM.
- **Send Test Email:** Always run a test email to verify credentials and ensure firewall ports (587/465) are accessible.
- **Rotation:** Click **"Rotate Credential"** whenever passwords or app passwords change.

---

## 3. Creating Dynamic Multi-Round Assessments

Navigate to: **Assessments > Create Assessment**
1. Enter Assessment Title, Duration (minutes), and Passing Score.
2. Add assessment rounds:
   - **MCQ / Aptitude Round:** Multiple choice questions with single/multiple select and configurable negative marking.
   - **Coding Challenge Round:** Select languages (Python, Java, JavaScript, C++), write problem statements, and define input/output test cases.
   - **Subjective / Scenario Round:** Technical open-ended questions.
3. Configure Proctoring Constraints:
   - Camera & microphone mandatory.
   - Block mobile devices.
   - Auto-Screening cutoff thresholds.
4. Click **Publish Assessment**.

---

## 4. Inviting Candidates & Tracking Progress

Navigate to: **Candidates Directory** (`/candidates`)
- **Single Invite:** Click **"Invite Candidate"**. Provide candidate Name, Email, Phone, and choose the assigned assessment.
- **Bulk CSV Upload:** Click **"Upload CSV"**. Use standard format (`name,email,phone,assessmentId`). Sentinel AI creates accounts, generates secure 32-character tokens, and queues invitations.
- **Real-Time Analytics:** The summary strip displays:
  `Total` | `Invited` | `Delivered` | `Not Started` | `In Progress` | `Completed` | `Pending Review` | `Shortlisted`
- Candidate status transitions in real time as students start and submit tests.

---

## 5. Reviewing Results & The Publication Gate

1. When a student completes an exam, their submission appears in the directory.
2. Click on the candidate to open the **Candidate Detail Dossier**.
3. Inspect:
   - Deterministic test case scoring & MCQ breakdown.
   - Proctoring incident timeline (AI flags for face absence, multiple faces, or phone detection).
4. **Publish Result:** Results are private by default. When satisfied with the integrity review, click **"Authorize & Publish Scorecard"**. This unlocks the official score in the candidate's personal portal.

---

## 6. Interview Booking, Offers & Onboarding

- **Interviews:** Under **Interviews**, create calendar sessions with 30- or 60-minute slots. Candidates can self-book without email back-and-forth.
- **Offer Letters:** In the candidate detail page, click **"Release Formal Offer"**. Fill in the role, package, joining date, and expiry. The student is notified to sign digitally.
- **Document Verification:** Inspect uploaded identity and educational proofs. Mark them `VERIFIED` or `REJECTED` with feedback.
- **Onboarding:** Track Day-1 induction milestones until 100% completion.
