# Sentinel AI Enterprise Super Admin 360° — Technical Architecture

## 1. Executive Overview
**Sentinel AI Enterprise Super Admin 360°** is the centralized, mission-critical administration console for **Heal Bharat Services**. It governs multi-tenant organization verification, subscriptions, billing, security operations, telemetry, AI services, emergency controls, and global system parameters across the Sentinel AI Assessment Platform.

```
+-----------------------------------------------------------------------------------+
|                        SENTINEL AI ENTERPRISE SUPER ADMIN 360°                    |
+-----------------------------------------------------------------------------------+
|                                                                                   |
|  [ Dedicated Admin Auth ]  -->  [ MFA Verification ]  -->  [ 8-Hour Session ]     |
|   /admin/login                   TOTP 6-Digit               Rolling Expire        |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  |                            ROLE & PERMISSION MATRIX                         |  |
|  |  PLATFORM_OWNER | SUPER_ADMIN | SECURITY_ADMIN | FINANCE_ADMIN | AUDITOR     |  |
|  +-----------------------------------------------------------------------------+  |
|                                       |                                           |
|       +-------------------------------+-------------------------------+           |
|       |                               |                               |           |
|       v                               v                               v           |
|  [ Governance & Biz ]          [ Operations & AI ]            [ Security & SOC ]  |
|  - Org Verification & KYC      - Assessment Ops Engine        - SOC Incident Feed |
|  - Subscriptions & Plans       - 9-Service Telemetry Ping     - Dual-Confirm EMG  |
|  - GST (18%) Invoices & Pay    - Gemini AI Allocations        - Audit Log Ledger  |
|  - User Directory & Sessions   - GCS Backup Snapshots         - Rate Limit Shield |
+-----------------------------------------------------------------------------------+
```

---

## 2. Authentication & Identity Isolation
Platform administration is physically and logically decoupled from standard organization HR authentication:
- **Dedicated Entry Routes**: `/admin/login`, `/admin/verify-mfa`, `/admin/forgot-password`, `/admin/security`.
- **MFA Challenge**: Upon successful primary password authentication, an ephemeral 5-minute single-use `tempToken` is issued. The admin must input a 6-digit TOTP code before an authorized 8-hour admin session (`sess_...`) is generated.
- **Brute Force Protection**: Five consecutive invalid password attempts automatically trigger a 15-minute IP/account lockout.
- **Session Revocation**: Real-time server-side session termination (`/api/admin/revoke-session`) purges compromised tokens instantly.
- **Tenant Isolation Exemption**: The Platform Super Admin uses the server-enforced `isSuperAdmin` permission check in Firestore security rules to inspect cross-tenant entities, while standard organizations remain strictly scoped to their `organizationId`.

---

## 3. Modular Console Architecture
The console at `/platform-admin` is built as a single responsive shell (`PlatformAdminDashboard.tsx`) divided into 4 operational domains and 17 dedicated sub-modules:

### Domain A: Business & Governance
1. **Executive Cockpit (`overview`)**: High-level telemetry, MRR, ARR, active organizations, candidate velocity, and quick action bar.
2. **Organization Verification (`organizations`)**: Comprehensive directory with 10-section KYC dossier modal, approval/suspension/rejection workflows, and custom domain verification.
3. **Subscriptions & Plans (`subscriptions`)**: Catalogue manager for Starter, Pro, Enterprise, and Heal Bharat Dedicated HQ plans with dynamic entitlement limits.
4. **Billing & Finance (`billing`)**: 18% GST invoice engine, automated invoice number generator, payment gateway sync, manual settlements, and CSV tax reporting.
5. **Business Analytics (`analytics`)**: Sector-wise distribution (IT, Edu, BFSI), candidate funnel analysis, and financial reporting.

### Domain B: Security & Compliance
6. **Security Operations Center (`security`)**: Live SOC feed tracking unauthorized HMAC tokens, credential anomalies, IP origin geolocations, and severity flags (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`).
7. **Emergency Controls (`emergency`)**: 12 mission-critical platform overrides (Global Maintenance Mode, Exam Sandbox Lock, AI API Kill Switch) guarded by mandatory dual-confirmation strings.
8. **Audit Logs (`audit-logs`)**: Tamper-evident ledger recording all mutating administrator actions with timestamp, actor ID, and metadata; exportable to CSV.
9. **Global Platform Settings (`settings`)**: System-wide policy controls for DPDP data retention (24-36 months), trial periods, and AI rate limits.

### Domain C: Technical Operations
10. **Infrastructure Telemetry (`monitoring`)**: Real-time heartbeat monitoring across 9 core services (Firestore, Firebase Auth, Gemini AI, Razorpay, SendGrid, GCS, Proctoring Engine, Code Runner, CDN).
11. **Platform Updates & Releases (`updates`)**: Release notes, semantic versions, build hashes, and dynamic live feature flag toggles.
12. **Data Management & Backups (`data-management`)**: Automated Firestore-to-GCS snapshots, retention management, and point-in-time recovery verification.
13. **Assessment Operations (`assessments`)**: Global exam operations overview, active concurrency telemetry, and sandbox runtime health.

### Domain D: Support & Communications
14. **User & Identity Management (`users`)**: Global multi-tenant user directory, session states, MFA enrollment status, and one-click account suspension.
15. **Support & Ticket Center (`support`)**: Multi-tenant customer support ticket desk with priority routing, internal communication logs, and resolution tracking.
16. **AI Service Management (`ai-management`)**: Gemini token consumption telemetry, prompt cache hit ratios, per-organization quotas, and cost projections.
17. **Notifications & Broadcasts (`notifications`)**: Email template previews (Invites, KYC status, Billing) and platform-wide emergency banner broadcast composer.

---

## 4. Heal Bharat Services Immunity Guarantee
- Organization ID: `org_heal_bharat`.
- Entitlement Plan: `INTERNAL_UNLIMITED`.
- System Constraint: System logic and API checks explicitly forbid the suspension, rejection, or deletion of the `org_heal_bharat` tenant, preserving all historical candidate records, assessments, and Workday portal operations.
