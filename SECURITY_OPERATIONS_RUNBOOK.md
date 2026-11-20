# Sentinel AI Security Operations Center (SOC) Runbook

## 1. Scope & Objective
This runbook provides Standard Operating Procedures (SOPs) for the Sentinel AI Security Operations Center (SOC) team. It addresses incident detection, triage, mitigation, and post-incident compliance logging.

---

## 2. Threat Classification & Severity Matrix

| Severity | Incident Pattern | Potential Impact | SLA Response | Action Required |
|:---|:---|:---|:---:|:---|
| `CRITICAL` | Simultaneous geographic logins, HMAC token forgery, unauthorized privilege escalation attempt. | Total tenant compromise, proctoring integrity bypass. | **< 15 Mins** | Immediate session revocation, IP ban, emergency lock if active. |
| `HIGH` | Brute-force admin login, multiple candidate webcam spoofing flags, database injection patterns. | Candidate data exposure, denial of service. | **< 1 Hour** | Rate-limit enforcement, candidate attempt invalidation. |
| `MEDIUM` | Repeated failed OTP entries, unverified custom domain DNS mismatch. | Unauthorized access attempt, spoofing. | **< 4 Hours** | Domain quarantine, administrator password reset. |
| `LOW` | Minor clock skew on proctoring telemetry, benign browser extensions detected. | Minor reporting discrepancy. | **< 24 Hours** | Log monitoring, candidate warning notification. |

---

## 3. Incident Response Playbooks

### Playbook 1: Brute-Force Administrator Login Attack
1. **Detection**: Alert triggered by 5 consecutive invalid password attempts against an admin account within a 15-minute window.
2. **System Response**: Automated 15-minute IP and account lockout.
3. **Analyst Action**:
   - Verify origin IP in the SOC incidents panel (`/platform-admin` -> **Security Center**).
   - If IP originates from a known VPN/TOR exit node or hostile ASN, permanently block the IP via Cloud Armor / WAF rules.
   - Contact the legitimate administrator to confirm credential hygiene and verify MFA device status.

### Playbook 2: Assessment Token Forgery / HMAC Tampering
1. **Detection**: Candidate interface attempts entry with a cryptographically invalid assessment token.
2. **Analyst Action**:
   - Inspect the incident metadata for token signature failure.
   - Trace the candidate record and referring invitation email.
   - Invalidate candidate attempt session.
   - Issue warning or permanent disqualification flag to the owning organization HR.

---

## 4. Tamper-Evident Audit Logging
Every privileged mutation is cryptographically signed and logged with:
- Timestamp (UTC ISO 8601)
- Admin User ID and Role
- Target Resource (Organization, User, System Flag)
- Action Type (`MFA_VERIFY`, `ORG_STATUS_UPDATE`, `EMERGENCY_OVERRIDE`, etc.)
- Metadata snapshot (Before/After delta)

Logs are strictly append-only. Auditors can export verified logs to CSV for regulatory and compliance filings.
