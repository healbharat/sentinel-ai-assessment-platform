# Sentinel AI Enterprise Admin Role & Permission Matrix

This document defines the Role-Based Access Control (RBAC) policy for Sentinel AI Platform Administrators. Privileges are strictly governed by the Principle of Least Privilege (PoLP).

---

## 1. Administrative Roles Hierarchy

| Role Code | Role Name | Primary Responsibility |
|:---|:---|:---|
| `PLATFORM_OWNER` | Platform Owner (Heal Bharat Executive) | Supreme platform governance, root configuration, emergency overrides, administrator provisioning. |
| `SUPER_ADMIN` | Platform Super Administrator | Operational SaaS management, organization KYC approvals, subscription adjustments, platform health monitoring. |
| `SECURITY_ADMIN` | Security Operations Officer | SOC surveillance, intrusion alert triage, emergency kill-switch execution, forensic audit logging. |
| `FINANCE_ADMIN` | Financial Controller | Invoicing, GST tax accounting, payment gateway reconciliation, refund issuance, revenue analytics. |
| `SUPPORT_ADMIN` | Customer Operations Support Lead | Customer support ticket resolution, user account password resets, onboarding assistance. |
| `OPERATIONS_ADMIN` | Site Reliability & Technical Operations | Service telemetry, code runner sandbox health, software update releases, feature flag toggles. |
| `AUDITOR` | Compliance & Data Protection Auditor | Read-only inspection of audit logs, DPDP compliance metrics, and business reports. |

---

## 2. Module Permission Matrix

| Operational Module | Route / Tab | PLATFORM_OWNER | SUPER_ADMIN | SECURITY_ADMIN | FINANCE_ADMIN | SUPPORT_ADMIN | OPERATIONS_ADMIN | AUDITOR |
|:---|:---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| **Executive Cockpit** | `overview` | **Full** | **Full** | Read-Only | Read-Only | Read-Only | **Full** | Read-Only |
| **Organization Directory & KYC** | `organizations` | **Full** | **Full** | Read-Only | Read-Only | Read-Only | None | Read-Only |
| **Subscriptions & Plans** | `subscriptions` | **Full** | **Full** | None | **Full** | None | None | Read-Only |
| **Billing & Invoices (GST 18%)**| `billing` | **Full** | **Full** | None | **Full** | None | None | Read-Only |
| **Global User Management** | `users` | **Full** | **Full** | Read-Only | None | **Full** | None | Read-Only |
| **Security Operations (SOC)** | `security` | **Full** | **Full** | **Full** | None | None | None | Read-Only |
| **Emergency Controls & Overrides** | `emergency` | **Full** | Read-Only | **Full** | None | None | None | None |
| **Infrastructure Telemetry** | `monitoring` | **Full** | **Full** | Read-Only | None | None | **Full** | Read-Only |
| **Software Updates & Flags** | `updates` | **Full** | **Full** | None | None | None | **Full** | Read-Only |
| **AI Quotas & Token Usage** | `ai-management`| **Full** | **Full** | None | Read-Only | None | **Full** | Read-Only |
| **Assessment Operations** | `assessments` | **Full** | **Full** | Read-Only | None | None | **Full** | Read-Only |
| **Email & Notifications** | `notifications`| **Full** | **Full** | None | None | Read-Only | **Full** | None |
| **Support & Ticket Center** | `support` | **Full** | **Full** | None | None | **Full** | None | Read-Only |
| **Data Management & Backups** | `data-management`| **Full** | **Full** | Read-Only | None | None | **Full** | None |
| **Business Analytics & Reports** | `analytics` | **Full** | **Full** | None | **Full** | None | None | **Full** |
| **Tamper-Evident Audit Logs** | `audit-logs` | **Full** | **Full** | **Full** | Read-Only | None | Read-Only | **Full** |
| **Global System Configuration** | `settings` | **Full** | **Full** | None | None | None | None | None |

---

## 3. Privileged Action Guardrails
1. **Root Actions**: Modifying global GST rates, altering DPDP retention parameters, and promoting accounts to `PLATFORM_OWNER` strictly requires authentication as `PLATFORM_OWNER`.
2. **Emergency Overrides**: Executing a platform-wide maintenance mode or triggering an AI sandbox kill-switch requires explicit typing of the dual-confirmation string: `"I CONFIRM THIS EMERGENCY OVERRIDE"`.
3. **Internal Organization Safeguard**: Under no circumstances may any administrator role suspend, downgrade, or remove `Heal Bharat Services` (`org_heal_bharat`).
