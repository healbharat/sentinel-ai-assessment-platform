# 09. Sentinel AI — User Manuals (All Roles)

---

## 1. Platform Super Admin (`/admin/login` → `/platform-admin`)
* **Sign In:** Enter administrator email and password at `/admin/login`, then complete RFC 6238 TOTP MFA at `/admin/verify-mfa`.
* **Capabilities:** Approve/reject pending Organizations (`Organizations` tab), assign/override subscription plans (`STARTER`, `PROFESSIONAL`, `ENTERPRISE`, `INTERNAL_UNLIMITED`, `CONTROLLED_PILOT`), monitor Email Operations & service health, review security audit logs, and manage support tickets.

## 2. Organization Admin / College Admin (`/login` → `/dashboard`)
* **First-Time Setup:** Complete `/onboarding-wizard` (profile, branding, BYOE email test, team invites, first assessment).
* **Email Setup (BYOE):** Go to **Settings → Email Configuration**, enter SMTP host/port/sender details, save (encrypted server-side), and click **Send Test Email**.
* **User & Role Isolation:** Only view and manage candidates, exams, and results owned by your organization.

## 3. HR / Recruiter (`/login` → `/candidates`, `/interviews`, `/verification`)
* **Invite Candidates:** Open **Candidates**, select a published assessment, enter candidate email (or CSV), set expiry & attempt limits, and send invitation.
* **Publish Results & Decisions:** Review completed attempts; results stay hidden from candidates until you explicitly publish (`isPublished`).
* **Interviews, Offers & Onboarding:** Open interview slots for shortlisted candidates, release approved offers, verify uploaded documents, and track onboarding checklist completion.

## 4. Faculty / Evaluator (`/login` → `/reviews`, `/result-details`, `/question-bank`)
* **Evaluate & Review:** Review subjective responses and AI-proctoring incident logs; record human-verified evaluation decisions and feedback.

## 5. Candidate / Student (`/candidate/register`, `/candidate/login` → `/candidate/dashboard`)
* **One Account Across Organizations:** Register once, verify your email, and sign in at `/candidate/login`.
* **Dashboard Tabs:** Use the sidebar for **My Assessments** (start/resume exams), **My Results** (published scores & decisions), **My Interviews** (book available slots), **My Offers** (view/accept/decline), **Document Verification**, **My Onboarding**, **Notification Center**, **My Profile**, and **Support & Appeals**.

## 6. Workday Users (`/workday/login` → `/workday/student` | `/workday/company` | `/workday/jobs`)
* **Students:** Browse `/workday/jobs`, submit applications, upload resumes, and submit interview tasks.
* **Companies:** Manage job postings and review applicants under `/workday/company`.
