# Sentinel AI — Platform Super Administrator Guide

**Target Audience:** Sentinel AI Platform Operations, Security Engineers, and Heal Bharat Services System Administrators.  
**Administration Route:** `/admin/enterprise`  
**Super Admin Role:** `SUPER_ADMIN`

---

## 1. Access & Governance

Super Admin accounts are authorized exclusively to oversee multi-tenant health, allocate resource quotas, monitor security incidents, and conduct compliance reviews across tenant organizations.

### Super Admin Privileges:
- Provision, approve, suspend, or configure organizations.
- Define subscription plans and custom quota limits.
- Inspect platform-wide audit logs and proctoring telemetry.
- Execute emergency actions (e.g. system broadcast, tenant lockdown).
- Review consolidated billing, subscriptions, and platform releases.

---

## 2. Organization Provisioning & Quota Management

Navigate to: **Super Admin Console > Organizations Tab**
- To approve a new tenant, inspect the organization's legal name, primary contact, domain, and requested plan.
- **Pilot Plan (`CONTROLLED_PILOT`) Defaults:**
  - `maxAssessments`: 10
  - `maxCandidates`: 100
  - `maxTeamSeats`: 5
  - `emailDailyLimit`: 500
  - `dedicatedStorageGB`: 10
  - `proctoringTier`: Standard VisionGuard (Camera + Audio + Incident Logging)
- To modify quotas or transition a tenant from Pilot to Enterprise, edit the plan in the organization profile drawer.

---

## 3. Cross-Tenant Incident & Security Monitoring

Navigate to: **Super Admin Console > Security & Incidents Tab**
- **SSRF Violation Alerts:** Flagged attempts to connect custom SMTP to loopback or private RFC 1918 subnets.
- **Concurrent Session Anomalies:** Flagged simultaneous exam attempts from distinct IPs or geographic locations.
- **Quota Exceeded Events:** Monitors tenants nearing their monthly candidate invitation or email delivery thresholds.
- **Emergency Lock:** In the event of a suspected security breach, click **"Suspend Tenant Access"** to immediately freeze all active sessions for that organization without impacting other tenants.

---

## 4. Platform Audit Trail & System Configuration

Navigate to: **Super Admin Console > Audit Logs Tab**
- Real-time immutable stream of administrative actions across all organizations.
- Search and filter by `organizationId`, `actor`, `actionType`, or date range.
- Super Admins can export compliance reports in CSV or JSON format for enterprise security certifications.

---

## 5. Non-Negotiable Operational Guardrails

1. **Heal Bharat Services Data Protection:** The internal enterprise tenant (`org_heal_bharat`) holds production historical records and student recruitment pipelines. NEVER delete or reset `org_heal_bharat` collections.
2. **Tenant Privacy:** Never disclose one tenant's assessment questions, candidate scores, or recruiter notes to another organization.
3. **Deterministic Integrity:** Never override candidate test results with artificial or randomized scores.
