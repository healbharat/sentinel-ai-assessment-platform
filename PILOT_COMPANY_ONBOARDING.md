# Sentinel AI — Pilot Company Onboarding Specification

**Program:** Sentinel AI 360° Real-Company External Pilot  
**Target Environments:**
1. **Heal Bharat Services (`org_heal_bharat`)**: Internal student baseline.
2. **NexGen Cloud Technologies (`org_pilot_company_a`)**: External enterprise pilot 1.
3. **Quantum Financial Systems (`org_pilot_company_b`)**: External enterprise pilot 2.

---

## 1. Pilot Program Objectives & Scope

The pilot program validates that external companies can independently:
- Register their organization and configure administrators.
- Connect their corporate email mailbox (BYOE) securely.
- Author multi-round proctored technical assessments.
- Invite candidates individually or via CSV bulk upload.
- Conduct real proctored exams with Exam Engine 4.0.
- Review results behind the confidential HR publication gate.
- Schedule and conduct technical interviews with collision-safe slot booking.
- Release formal digital offer letters with electronic signatures.
- Verify candidate educational and identity credentials.
- Track candidates through structured Day-1 onboarding.

---

## 2. Pilot Organization Provisioning Baseline

The pilot environments are configured in `services/pilotTenantService.ts`:

```typescript
// Pilot Tenant 1: NexGen Cloud Technologies
export const PILOT_ORG_NEXGEN: Organization = {
  id: 'org_pilot_company_a',
  name: 'NexGen Cloud Technologies',
  domain: 'nexgencloud.io',
  industry: 'Cloud Architecture & DevOps',
  plan: OrganizationPlan.CONTROLLED_PILOT,
  status: OrganizationStatus.ACTIVE,
  verified: true,
  adminEmail: 'recruiting@nexgencloud.io',
  pilotLimits: {
    maxAssessments: 10,
    maxCandidates: 100,
    maxTeamSeats: 5,
    emailDailyLimit: 500
  }
};

// Pilot Tenant 2: Quantum Financial Systems
export const PILOT_ORG_QUANTUM: Organization = {
  id: 'org_pilot_company_b',
  name: 'Quantum Financial Systems',
  domain: 'quantumfinancial.com',
  industry: 'FinTech & Quantitative Engineering',
  plan: OrganizationPlan.CONTROLLED_PILOT,
  status: OrganizationStatus.ACTIVE,
  verified: true,
  adminEmail: 'talent@quantumfinancial.com',
  pilotLimits: {
    maxAssessments: 10,
    maxCandidates: 100,
    maxTeamSeats: 5,
    emailDailyLimit: 500
  }
};
```

---

## 3. Step-by-Step Pilot Company Onboarding Flow

1. **Access Setup Wizard:** Company Admin signs in and accesses `/onboarding-wizard`.
2. **Company Branding:** Admin verifies organization name, uploads company logo, and confirms primary HR contact email.
3. **Email Connection:** Admin enters corporate Gmail App Password or SMTP credentials and validates via test email.
4. **Team Invitation:** Admin invites up to 4 additional recruiters/interviewers to their organization workspace.
5. **Assessment Setup:** Admin authors their first pilot assessment (e.g. "Full Stack Developer Assessment - 90m") with MCQ and Coding rounds.
6. **Candidate Invitation:** Admin invites initial cohort of pilot candidates (up to 100 candidates).
7. **Candidate Experience Verification:** Admin verifies that candidates receive assignments in their Candidate Lifecycle Portal 360°.
8. **Workspace Activation:** Final step marks organization as fully active.

---

## 4. Multi-Tenant Isolation Verification

Before inviting actual applicants:
- Verify that NexGen Cloud Technologies HR cannot see Quantum Financial Systems candidates.
- Verify that candidate test results remain private to the inviting organization.
- Verify that students viewing their unified portal can filter assignments and interviews by company name.
- Verify that Heal Bharat Services internal accounts and Workday jobs remain completely separate and protected.
