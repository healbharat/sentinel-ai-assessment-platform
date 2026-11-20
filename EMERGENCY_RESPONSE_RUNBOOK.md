# Sentinel AI Emergency Incident Response Runbook

## 1. Principles of Emergency Governance
In the event of an active cyber incident, critical infrastructure failure, or high-risk vulnerability disclosure, authorized administrators (`PLATFORM_OWNER`, `SECURITY_ADMIN`) can activate platform-wide containment controls.

---

## 2. Dual-Confirmation Safeguard
To eliminate accidental activation of disruptive emergency procedures:
- All emergency buttons require explicit input of the cryptographic confirmation string:
  ```
  I CONFIRM THIS EMERGENCY OVERRIDE
  ```
- Submissions missing this exact string are rejected by both client-side validation and the server-side API endpoint (`POST /api/admin/emergency/execute`).

---

## 3. Supported Emergency Control Actions

| Control Code | Trigger Condition | System Effect | Reversal Method |
|:---|:---|:---|:---|
| `ENABLE_MAINTENANCE_MODE` | High-impact database migration, active 0-day exploit in wild. | Renders landing page in 503 maintenance mode. Halts all active tests. | `DISABLE_MAINTENANCE_MODE` |
| `KILL_SWITCH_AI_SANDBOX` | Gemini AI hallucination loop, runaway billing spike, code runner jailbreak. | Disables AI question generator and dynamic coding evaluator. | `RESTORE_AI_SANDBOX` |
| `LOCK_ALL_EXAM_SESSIONS` | Widespread proctoring camera service failure or systemic exam leak. | Freezes all running candidate interfaces; stops countdown timers safely. | `UNLOCK_EXAM_SESSIONS` |
| `QUARANTINE_ORGANIZATION` | Malicious tenant detected conducting phishing or abusive hiring operations. | Instantly suspends the specific tenant and invalidates all active candidate tokens. | `UNQUARANTINE_ORGANIZATION` |

---

## 4. Emergency Escalation Procedures
1. **Initial Assessment (T+0m)**: Identify whether the issue threatens data integrity, exam fairness, or platform availability.
2. **Dual-Confirmation Activation (T+5m)**: Navigate to `/platform-admin` -> **Emergency Controls**. Select the required control, provide an audit justification, type `"I CONFIRM THIS EMERGENCY OVERRIDE"`, and execute.
3. **Broadcast Notification (T+10m)**: Go to **Notifications & Broadcasts** and publish an emergency announcement banner to all logged-in organization HRs.
4. **Remediation & Testing (T+30m - T+2h)**: Apply hotfixes, run test suites (`test-super-admin-360.mjs`, `test-acceptance.mjs`).
5. **Deactivation & Normalization**: Revert the emergency override and confirm 9-service telemetry returns to `HEALTHY`.
6. **Post-Mortem**: Publish an RCA (Root Cause Analysis) document within 24 hours.
