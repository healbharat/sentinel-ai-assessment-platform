# Sentinel AI Safe Software Update & Rollback Runbook

## 1. Principles of Safe Deployment
Every release to the Sentinel AI Assessment Platform must be zero-downtime, fully verified, and capable of instant rollback without database migration corruption.

---

## 2. Release Identification & Versioning
- Releases follow Semantic Versioning (`MAJOR.MINOR.PATCH`).
- Every production deployment embeds:
  - Git Commit Hash (e.g., `8ebbe20`)
  - Build Timestamp (ISO 8601)
  - Release Channel (`canary`, `stable`, `lts`)
- Administrators can review the currently running build and previous release history under `/platform-admin` -> **Platform Updates & Releases**.

---

## 3. Dynamic Feature Flags
New capabilities are deployed behind server-side and client-side feature flags, enabling canary testing and immediate deactivation if an anomaly is detected:

| Feature Flag Key | Default State | Description |
|:---|:---:|:---|
| `aiScreeningV2` | `true` | Activates deep multi-stage AI reasoning evaluation for candidate submissions. |
| `dynamicCodingSandbox` | `true` | Enables isolated in-browser code execution for programming assessments. |
| `biometricWebcamVerification` | `true` | Enforces continuous face presence & multiple people detection during proctoring. |
| `mfaMandatoryForAdmins` | `true` | Enforces 2FA TOTP verification on all `/platform-admin` logins. |

Flags can be toggled on-the-fly in `/platform-admin` -> **Platform Updates & Releases** without restarting the application or rebuilding containers.

---

## 4. Rollback Procedure
If a production issue is reported following a release:

1. **Feature Flag Deactivation (Instant)**: If the issue is isolated to a specific feature (e.g., AI questions), disable the corresponding feature flag immediately in the Platform Updates tab.
2. **Firebase Hosting Rollback (< 2 Minutes)**:
   - Identify the previous healthy release version in Firebase Hosting.
   - Run:
     ```bash
     firebase hosting:clone <site-name>:<previous-version> <site-name>:live
     ```
   - Verify health telemetry in `/platform-admin` -> **Infrastructure Telemetry**.
3. **Database Schema Backward Compatibility**: All Firestore documents use additive schema modifications. Older software versions can safely read newer documents without crashing.
