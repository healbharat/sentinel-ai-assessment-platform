# Sentinel AI — Migration, Continuity & Rollback Runbook

**Version:** 4.0.0 Production Pilot Baseline  
**Target:** Sentinel AI Assessment Platform  
**Live Site:** `https://assessment-platform-2bfc2.web.app`

---

## 1. Migration History & Backward Compatibility

### Preserved Subsystems & Data:
1. **Heal Bharat Services Historical Records:** Pre-existing student records, results, questions, and subscriptions are mapped to `organizationId: 'org_heal_bharat'` via `services/migrationService.ts`.
2. **Workday Recruitment System:** Applications, job requisitions, candidate stages, and interview slots remain fully functional with zero schema breaks.
3. **Candidate Lifecycle Portal 360°:** Preserves existing accounts while introducing canonical linking to Firebase Auth UIDs.

### Backward Compatibility Guarantees:
- Legacy invitations referencing raw email strings automatically link to the student's canonical UID upon login or registration.
- Firestore schema writes strictly sanitize objects using `DatabaseService.sanitize()` to ensure backward and forward compatibility without throwing `undefined` field errors.

---

## 2. Emergency Rollback Procedures

If an unexpected critical issue occurs post-deployment:

### Scenario A: Rollback Frontend Build on Firebase Hosting
To roll back to the previously deployed stable release without rebuilding code:
```bash
# List previous deployment versions
firebase hosting:releases:list --site assessment-platform-2bfc2

# Rollback to previous known good release channel
firebase hosting:clone assessment-platform-2bfc2:<PREVIOUS_RELEASE_ID> assessment-platform-2bfc2:live
```

### Scenario B: Git Branch Rollback
If code changes need to be reverted:
```bash
# Return to previous commit on main
git checkout main
git reset --hard a174d23
npm run build
firebase deploy --only hosting
```

---

## 3. Disaster Recovery & Data Protection

- **Production Collection Guardrail:** Cloud Firestore collections (`users`, `organizations`, `candidates`, `results`, `exams`, `applications`) must NEVER be dropped, truncated, or overwritten.
- **Client Cache Fallback:** Local storage caching (`setCachedCandidateProfile`) ensures that temporary network disconnects or transient Firestore permissions errors do not block candidates from accessing their portal or exam session.
