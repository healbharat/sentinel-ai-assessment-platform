# Sentinel AI Platform Backup & Disaster Recovery Runbook

## 1. Recovery Objectives
- **RPO (Recovery Point Objective)**: **< 1 Hour** (Maximum acceptable data loss in catastrophic disaster).
- **RTO (Recovery Time Objective)**: **< 2 Hours** (Maximum acceptable platform downtime until restoration).

---

## 2. Automated Backup Strategy
Sentinel AI implements a multi-tier automated backup architecture:
1. **Continuous Point-in-Time Recovery (PITR)**: Google Cloud Firestore maintains 7-day continuous revision tracking for point-in-time rollbacks.
2. **Daily GCS Snapshots**: Scheduled at 02:00 AM IST to Cloud Storage bucket:
   `gs://sentinel-production-backups-asia-south1/snapshots/`
   - Collections backed up: `organizations`, `candidates`, `assessments`, `results`, `audit_logs`, `users`, `subscriptions`, `invoices`.
3. **On-Demand Administrative Snapshots**:
   - Platform Administrators can trigger an immediate full snapshot from `/platform-admin` -> **Data Management & Backups**.
   - Snapshots are compressed, SHA-256 checksummed, and recorded in the audit log.

---

## 3. Disaster Recovery Restoration Procedure
In the event of accidental data corruption or regional cloud outage:

### Step 1: Isolate Platform
Activate `ENABLE_MAINTENANCE_MODE` via the Emergency Controls tab to prevent incoming candidate writes during restoration.

### Step 2: Select Snapshot
Identify the latest healthy snapshot in Google Cloud Storage:
```bash
gcloud storage ls --recursive gs://sentinel-production-backups-asia-south1/snapshots/
```

### Step 3: Execute Restoration
Execute Firestore collection import:
```bash
gcloud firestore import gs://sentinel-production-backups-asia-south1/snapshots/YYYY-MM-DD_HH-MM-SS/
```

### Step 4: Data Validation & Smoke Testing
Run the acceptance test suite against restored staging or canary environment:
```bash
node scripts/test-acceptance.mjs
node scripts/test-super-admin-360.mjs
```

### Step 5: Resume Traffic
Disable maintenance mode via `/platform-admin` -> **Emergency Controls**.
