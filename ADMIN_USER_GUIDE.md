# Sentinel AI Platform Admin User Guide & Manual

Welcome to the **Sentinel AI Enterprise Super Admin 360°** operational manual. This guide explains day-to-day administrative operations for Heal Bharat Services executives, Platform Super Admins, and operations personnel.

---

## 1. Accessing the Platform Admin Console
- **Dedicated Admin URL**: `https://assessment-platform-2bfc2.web.app/admin/login`
- **Initial Setup**: Platform Owners and Administrators log in using their privileged credentials.
- **Two-Factor Authentication**: Enter the 6-digit TOTP code from your authenticator app (or use pre-configured test TOTP `123456` in staging).
- **Session Duration**: Privileged sessions remain valid for 8 rolling hours. Leaving your browser idle or clicking **Sign Out** revokes the session immediately.

---

## 2. Navigating the 17 Operational Modules
The console provides an integrated sidebar structured into 4 logical domains:

### Domain 1: Governance & Business
- **Executive Cockpit (`overview`)**: Monitor Monthly Recurring Revenue (MRR), Annual Recurring Revenue (ARR), total candidate throughput, and platform health at a glance.
- **Organizations (`organizations`)**: 
  - Review newly registered Companies, Colleges, and Training Centers.
  - Click on any organization to view their **10-Section Verification Dossier** (Company profile, CIN/GST registration documents, authorized signatory, domain verification, and billing address).
  - Click **Approve** to grant immediate platform access and assign subscription plan, or **Reject** with a documented justification.
- **Subscriptions (`subscriptions`)**: Assign, upgrade, or adjust quota limits (active assessments, candidate invites per month, AI generations) for any tenant.
- **Billing & Finance (`billing`)**: View, generate, and export 18% GST tax invoices. Reconcile bank payments and manage credit refunds.
- **Business Analytics (`analytics`)**: Inspect industry sector distribution and platform adoption velocity.

### Domain 2: Technical Operations
- **Infrastructure Telemetry (`monitoring`)**: Real-time health indicators for all 9 platform subsystems (Firestore, Auth, Gemini AI, Razorpay, SendGrid, GCS, Proctoring, Code Sandbox, CDN).
- **Platform Updates (`updates`)**: View release notes and toggle live feature flags (`aiScreeningV2`, `dynamicCodingSandbox`, etc.).
- **Data Management (`data-management`)**: Trigger on-demand GCS database backup snapshots and inspect storage utilization.
- **Assessment Operations (`assessments`)**: Monitor live running exams, proctoring server capacity, and candidate concurrency.

### Domain 3: Security & Operations
- **Security Center (`security`)**: Review suspicious login alerts, token tampering attempts, and IP geolocation anomalies.
- **Emergency Controls (`emergency`)**: Trigger global emergency actions (Maintenance Mode, AI Sandbox Kill-Switch) with mandatory dual-confirmation phrases.
- **Audit Logs (`audit-logs`)**: Complete, tamper-evident record of every administrative action; filterable and exportable to CSV.
- **Platform Settings (`settings`)**: Configure global parameters such as default trial duration, grace period, GST percentage, and DPDP data retention.

### Domain 4: Support & Users
- **Global User Directory (`users`)**: Search across all platform users, view MFA status, and suspend compromised accounts with a single click.
- **Support Tickets (`support`)**: Respond to customer inquiries, assign priorities, and mark issues as resolved.
- **AI Service Management (`ai-management`)**: Review Gemini API token consumption, cache performance, and monthly cost allocations.
- **Notifications (`notifications`)**: Preview email notification templates and compose global announcement banners for organizations.

---

## 3. Best Practices & Security Guidelines
1. **Never Share Credentials**: Each administrator must possess an individual account and enroll their own MFA device.
2. **Always Provide Justification**: When approving, rejecting, or suspending an organization, enter a clear, professional reason for audit trails.
3. **Double-Check Emergency Overrides**: Platform Maintenance Mode halts all candidate exams globally. Use only when strictly necessary during critical maintenance or severe security emergencies.
4. **Heal Bharat Services Tenant Protection**: The `org_heal_bharat` internal workspace is protected by system safeguards and cannot be deleted or suspended.
