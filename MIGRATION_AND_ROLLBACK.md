# Sentinel AI: Multi-Tenant SaaS Migration & Rollback Guide

## 1. Architectural Overview

Sentinel AI has been expanded from an internal single-tenant platform into a **Public Multi-Organization SaaS Architecture** while strictly preserving all existing **Heal Bharat Services** operations, data, user accounts, and workflows.

```
+-----------------------------------------------------------------------------------+
|                               SENTINEL AI PLATFORM                                |
+-----------------------------------------------------------------------------------+
                                         |
            +----------------------------+----------------------------+
            |                                                         |
            v                                                         v
+-------------------------------+                         +-------------------------+
|    HEAL BHARAT SERVICES       |                         |  PUBLIC SAAS TENANTS    |
|   (Internal HQ - Preserved)   |                         |  (Verified via Admin)   |
+-------------------------------+                         +-------------------------+
| - Tenant ID: org_heal_bharat  |                         | - Companies             |
| - Status: APPROVED (Permanent)|                         | - Colleges & Unis       |
| - Plan: INTERNAL_UNLIMITED    |                         | - Training Centers      |
| - Role: SUPER_ADMIN           |                         | - Status: Review Gate   |
| - Full Module Access          |                         | - Isolated Workspaces   |
+-------------------------------+                         +-------------------------+
```

---

## 2. Preserved Heal Bharat Services Operations

* **Permanent Organization ID:** `org_heal_bharat`
* **Super Admin Login:** `admin@sentinel.ai` / `password123`
* **Entitlement Tier:** `INTERNAL_UNLIMITED` (No payment gates, no feature restrictions, no expiration)
* **Automatic Fallback:** Any historical database records (exams, candidates, results, reviews, audit logs) created before the multi-tenant migration that lack an `organizationId` are automatically attributed to `org_heal_bharat`. They are completely hidden from all external organizations.

---

## 3. Multi-Tenant Onboarding Flow

1. **Public Registration (`/register`):**
   * Company (`COMPANY`), College (`COLLEGE`), or Training Center (`TRAINING_CENTER`).
   * Captures entity name, official email, authorized representative, address, registration number, and proof link.
   * Creates initial organization with status `PENDING_APPROVAL` (or `PENDING_EMAIL_VERIFICATION`).
2. **Approval Gateway (`/organization-status`):**
   * Unapproved or pending organizations are blocked from protected workspaces (`RequireAuth` gate).
   * Displays status updates, support contact, and an interactive form to submit additional documents if requested.
3. **Platform Super Admin Review (`/platform-admin`):**
   * Exclusively accessible to `SUPER_ADMIN`.
   * Real-time metrics across all registered organizations.
   * Actions: **Approve**, **Reject**, **Request More Info**, **Suspend**, **Reactivate**, and **Assign Plan**.
4. **Approved Workspace (`/dashboard`):**
   * Once approved, the organization gains independent access to the Sentinel assessment engine.
   * Navigation and terminology dynamically adapt to the sector (Company, College, or Training Center).

---

## 4. Production Deployment Steps

### Step 1: Deploy Firestore Security Rules
Ensure strict tenant isolation rules are deployed:
```bash
firebase deploy --only firestore:rules
```

### Step 2: Deploy Storage Security Rules
Ensure private company vault and candidate proctoring storage rules are deployed:
```bash
firebase deploy --only storage
```

### Step 3: Build & Deploy Frontend Application
```bash
npm run build
firebase deploy --only hosting
```

---

## 5. Database Backup Instructions

Prior to any live schema migration or data operation on production Firebase:

### Using Google Cloud CLI / Firestore Export
```bash
gcloud firestore export gs://[YOUR_BACKUP_BUCKET]/sentinel-ai-backups/$(date +%Y-%m-%d) \
    --project=assessment-platform-2bfc2
```

### Automated Collections Snapshot
The application includes `services/migrationService.ts` which runs non-destructively:
* It checks if `org_heal_bharat` exists; if not, it creates it using `setDoc`.
* It updates the user `admin` with `organizationId: 'org_heal_bharat'` without deleting any other fields.

---

## 6. Rollback Procedure

If you ever need to revert to the single-tenant internal version:

1. **Codebase Rollback:**
   ```bash
   git checkout main
   npm run build
   firebase deploy --only hosting
   ```

2. **Firestore Rules Rollback:**
   Restore previous permissive rules if needed:
   ```bash
   git checkout HEAD~1 firestore.rules storage.rules
   firebase deploy --only firestore:rules,storage
   ```

3. **Data Safety Assurance:**
   * No existing collections were dropped or altered destructively.
   * External tenant records reside alongside existing collections with distinct `organizationId` tags (`org_*`), meaning internal data remains intact and untouched.
