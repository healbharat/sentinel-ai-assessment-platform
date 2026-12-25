import { db } from './firebase';
import {
    collection, getDocs, getDoc, addDoc, setDoc, doc, deleteDoc,
    query, where, orderBy, onSnapshot, Timestamp, writeBatch, runTransaction
} from 'firebase/firestore';
import { 
    User, Exam, CandidateResult, CandidateProfile, Invitation, 
    Question, QuestionType, AuditLog, Organization, OrganizationStatus, OrganizationPlan,
    Review, InterviewSession, InterviewAccess, SelectedStudent, TaskSubmission, InternshipSubmission,
    OrganizationSubscription, PlatformInvoice, SecurityIncident, EmergencyActionLog, PlatformSupportTicket,
    GlobalSystemConfig, PlatformUpdateRelease, SubscriptionPlanDef, OrganizationSettings,
    ExamAttemptState, ExamSessionLease, ExamSecurityIncident,
    CandidateAccountProfile, CandidateAssignment, CandidateNotification, CandidateOffer,
    CandidateDocumentItem, CandidateOnboardingCase, CandidateSupportTicket,
    TenantEmailConfig, TenantEmailLog
} from '../types';
import { FULL_QUESTION_BANK } from '../data/mockQuestions';
import { 
    HEAL_BHARAT_ORG_ID, 
    HEAL_BHARAT_ORGANIZATION, 
    ensureHealBharatOrganization, 
    belongsToTenant 
} from './migrationService';

// Collection Names
const COLS = {
    USERS: 'users',
    EXAMS: 'exams',
    RESULTS: 'results',
    CANDIDATES: 'candidates',
    INVITATIONS: 'invitations',
    QUESTIONS: 'questions',
    LOGS: 'audit_logs',
    ORGS: 'organizations',
    REVIEWS: 'reviews',
    INTERVIEWS: 'interviews',
    INTERVIEW_ACCESS: 'interview_access',
    SELECTED_STUDENTS: 'selected_students',
    TASK_SUBMISSIONS: 'task_submissions',
    INTERNSHIP_SUBMISSIONS: 'internship_submissions',
    SUBSCRIPTIONS: 'subscriptions',
    INVOICES: 'invoices',
    SECURITY_INCIDENTS: 'security_incidents',
    EMERGENCY_ACTIONS: 'emergency_actions',
    SUPPORT_TICKETS: 'support_tickets',
    SYSTEM_CONFIG: 'system_config',
    PLATFORM_RELEASES: 'platform_releases',
    SUBSCRIPTION_PLANS: 'subscription_plans',
    SETTINGS: 'settings',
    EXAM_ATTEMPTS: 'exam_attempts',
    EXAM_SESSIONS: 'exam_sessions',
    EXAM_INCIDENTS: 'exam_incidents',
    CANDIDATE_ACCOUNTS: 'candidate_profiles',
    CANDIDATE_ASSIGNMENTS: 'candidate_assignments',
    CANDIDATE_NOTIFICATIONS: 'candidate_notifications',
    CANDIDATE_OFFERS: 'candidate_offers',
    CANDIDATE_DOCUMENTS: 'candidate_documents',
    CANDIDATE_ONBOARDING: 'candidate_onboarding',
    CANDIDATE_SUPPORT_TICKETS: 'candidate_support_tickets',
    TENANT_EMAIL_CONFIGS: 'organization_email_configs',
    TENANT_EMAIL_LOGS: 'tenant_email_logs'
};

const SEED_QUESTIONS: Question[] = [
    { id: 'seed-1', text: 'Sample Question', type: QuestionType.MCQ, options: ['A', 'B', 'C'], correctOptionIndex: 0, points: 5, organizationId: HEAL_BHARAT_ORG_ID },
    ...FULL_QUESTION_BANK.map(q => ({ ...q, organizationId: HEAL_BHARAT_ORG_ID }))
];

class DatabaseService {
    constructor() {
        // Run migration check in background
        ensureHealBharatOrganization().catch(() => {});
    }

    // --- HELPER GENERIC METHODS ---
    public async getAll<T>(colName: string): Promise<T[]> {
        try {
            const snap = await getDocs(collection(db, colName));
            return snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as T));
        } catch (e) {
            console.error(`Error get ${colName}`, e);
            return [];
        }
    }

    public async update<T>(colName: string, id: string, updates: Partial<T>): Promise<void> {
        try {
            const clean = this.sanitize(updates);
            await setDoc(doc(db, colName, id), clean, { merge: true });
        } catch (e) {
            console.error(`Error updating in ${colName}:`, e);
        }
    }

    private sanitize<T>(obj: T): T {
        if (obj === null || obj === undefined) return obj;
        if (typeof obj !== 'object') return obj;
        if (Array.isArray(obj)) {
            return obj
                .filter(item => item !== undefined)
                .map(item => this.sanitize(item)) as unknown as T;
        }
        const cleaned: Record<string, any> = {};
        for (const [key, value] of Object.entries(obj as Record<string, any>)) {
            if (value !== undefined) {
                cleaned[key] = this.sanitize(value);
            }
        }
        return cleaned as T;
    }

    private async add<T>(colName: string, data: any, customId?: string) {
        try {
            const cleanData = this.sanitize(data);
            if (customId) {
                await setDoc(doc(db, colName, customId), cleanData);
                return { id: customId, ...cleanData };
            } else {
                const docRef = await addDoc(collection(db, colName), cleanData);
                return { id: docRef.id, ...cleanData };
            }
        } catch (e) {
            console.error(`Error add ${colName}`, e);
            throw e;
        }
    }

    private buildTenantQuery(colName: string, orgId?: string, isSuperAdmin: boolean = false) {
        if (!isSuperAdmin && orgId) {
            return query(collection(db, colName), where('organizationId', '==', orgId));
        }
        return query(collection(db, colName));
    }

    // --- INTERVIEWS ---
    subscribeToInterviewSessions(callback: (data: InterviewSession[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.INTERVIEWS, orgId, isSuperAdmin);
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as InterviewSession))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin))
                .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
            callback(list);
        }, (err) => {
            console.error("Error subscribing to interviews:", err);
            callback([]);
        });
    }

    async bookInterviewSlotTransaction(
        sessionId: string,
        slotId: string,
        bookedBy: { name: string; email: string; phone?: string; status?: any }
    ): Promise<{ session: InterviewSession; bookedSlot: any }> {
        const sessionRef = doc(db, COLS.INTERVIEWS, sessionId);
        return await runTransaction(db, async (transaction) => {
            const snap = await transaction.get(sessionRef);
            if (!snap.exists()) {
                throw new Error('Interview schedule not found.');
            }
            const session = { id: snap.id, ...snap.data() } as InterviewSession;
            const slotIndex = (session.slots || []).findIndex(s => s.id === slotId);
            if (slotIndex === -1) {
                throw new Error('Selected interview slot does not exist.');
            }
            const targetSlot = session.slots[slotIndex];
            if (targetSlot.isBooked) {
                throw new Error('This slot was just booked by another candidate. Please choose another available slot.');
            }

            const now = new Date().toISOString();
            const updatedSlot = {
                ...targetSlot,
                isBooked: true,
                bookedBy,
                bookedAt: now
            };
            const updatedSlots = [...session.slots];
            updatedSlots[slotIndex] = updatedSlot;

            transaction.update(sessionRef, {
                slots: this.sanitize(updatedSlots),
                updatedAt: now
            });

            return {
                session: { ...session, slots: updatedSlots },
                bookedSlot: updatedSlot
            };
        });
    }

    async addInterviewSession(session: InterviewSession) {
        return this.add(COLS.INTERVIEWS, session, session.id);
    }

    async getInterviewSession(id: string) {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.INTERVIEWS, id)));
            if (snap.exists()) return { id: snap.id, ...snap.data() } as InterviewSession;
        } catch (e) {
            console.error(e);
        }
        return null;
    }

    async updateInterviewSession(id: string, updates: Partial<InterviewSession>) {
        try {
            await setDoc(doc(db, COLS.INTERVIEWS, id), updates, { merge: true });
        } catch (e) {
            console.error("Error update session", e);
        }
    }

    async deleteInterviewSession(id: string) {
        try {
            await deleteDoc(doc(db, COLS.INTERVIEWS, id));
        } catch (e) {
            console.error("Error delete session", e);
        }
    }

    async createInterviewAccess(access: InterviewAccess) {
        return this.add(COLS.INTERVIEW_ACCESS, access, access.id);
    }

    async getInterviewAccess(id: string) {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.INTERVIEW_ACCESS, id)));
            if (snap.exists()) return { id: snap.id, ...snap.data() } as InterviewAccess;
        } catch (e) {
            console.error(e);
        }
        return null;
    }

    // --- SELECTED STUDENTS ---
    async addSelectedStudent(student: SelectedStudent) {
        return this.add(COLS.SELECTED_STUDENTS, student, student.id);
    }

    async updateSelectedStudent(id: string, updates: Partial<SelectedStudent>) {
        try {
            await setDoc(doc(db, COLS.SELECTED_STUDENTS, id), updates, { merge: true });
        } catch (e) {
            console.error("Error update selected student", e);
        }
    }

    async getSelectedStudent(id: string) {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.SELECTED_STUDENTS, id)));
            if (snap.exists()) return { id: snap.id, ...snap.data() } as SelectedStudent;
        } catch (e) {
            console.error(e);
        }
        return null;
    }

    subscribeToSelectedStudents(callback: (data: SelectedStudent[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = query(collection(db, COLS.SELECTED_STUDENTS));
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as SelectedStudent))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to selected students:", err);
            callback([]);
        });
    }

    async deleteSelectedStudent(id: string) {
        try {
            await deleteDoc(doc(db, COLS.SELECTED_STUDENTS, id));
        } catch (e) {
            console.error("Error delete selected student", e);
        }
    }

    // --- REALTIME LISTENERS ---
    subscribeToCandidates(callback: (data: CandidateProfile[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.CANDIDATES, orgId, isSuperAdmin);
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateProfile))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to candidates:", err);
            callback([]);
        });
    }

    subscribeToResults(callback: (data: CandidateResult[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.RESULTS, orgId, isSuperAdmin);
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateResult))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to results:", err);
            callback([]);
        });
    }

    subscribeToReviews(callback: (data: Review[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.REVIEWS, orgId, isSuperAdmin);
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as Review))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin))
                .sort((a, b) => new Date((b as any).createdAt || 0).getTime() - new Date((a as any).createdAt || 0).getTime());
            callback(list);
        }, (err) => {
            console.error("Error subscribing to reviews:", err);
            callback([]);
        });
    }

    async addReview(review: Review) {
        return this.add(COLS.REVIEWS, review);
    }

    async deleteReview(id: string) {
        try {
            await deleteDoc(doc(db, COLS.REVIEWS, id));
        } catch (e) {
            console.error("Error deleting review", e);
        }
    }

    subscribeToQuestions(callback: (data: Question[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = query(collection(db, COLS.QUESTIONS));
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as Question))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin) || !item.organizationId);
            callback(list.length > 0 ? list : SEED_QUESTIONS);
        }, (err) => {
            console.error("Error subscribing to questions:", err);
            callback(SEED_QUESTIONS);
        });
    }

    // --- USERS ---
    async getUsers(orgId?: string, isSuperAdmin: boolean = false) { 
        const users = await this.getAll<User>(COLS.USERS);
        if (!orgId && isSuperAdmin) return users;
        if (orgId) return users.filter(u => u.organizationId === orgId);
        return users;
    }

    async addUser(user: User) { return this.add(COLS.USERS, user, user.id); }

    async getUserById(id: string) {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.USERS, id)));
            if (snap.exists()) return { id: snap.id, ...snap.data() } as User;
        } catch (e) {
            console.error("Error get user", e);
        }
        return null;
    }

    subscribeToUsers(callback: (data: User[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = query(collection(db, COLS.USERS));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as User));
            if (!orgId && isSuperAdmin) {
                callback(list);
            } else if (orgId) {
                callback(list.filter(u => u.organizationId === orgId));
            } else {
                callback(list);
            }
        }, (err) => {
            console.error("Error subscribing to users:", err);
            callback([]);
        });
    }

    async updateUser(id: string, updates: Partial<User>) {
        try {
            await setDoc(doc(db, COLS.USERS, id), updates, { merge: true });
        } catch (e) {
            console.error("Error updating user:", e);
        }
    }

    // --- EXAMS ---
    async getExams(orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.EXAMS, orgId, isSuperAdmin);
        const snap = await getDocs(q);
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() } as unknown as Exam))
            .filter(e => belongsToTenant(e, orgId, isSuperAdmin));
    }

    subscribeToExams(callback: (data: Exam[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.EXAMS, orgId, isSuperAdmin);
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as Exam))
                .filter(e => belongsToTenant(e, orgId, isSuperAdmin));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to exams:", err);
            callback([]);
        });
    }

    async saveExam(exam: Exam) { return this.add(COLS.EXAMS, exam, exam.id); }

    async publishExamTransaction(exam: Exam, draftIdToDelete?: string): Promise<Exam> {
        const cleanExam = this.sanitize(exam);
        await runTransaction(db, async (tx) => {
            let shouldDeleteDraft = false;
            const draftRef = draftIdToDelete && draftIdToDelete !== cleanExam.id
                ? doc(db, COLS.EXAMS, draftIdToDelete)
                : null;
            if (draftRef) {
                const draftSnap = await tx.get(draftRef);
                shouldDeleteDraft = draftSnap.exists() && draftSnap.data()?.status === 'DRAFT';
            }
            const examRef = doc(db, COLS.EXAMS, cleanExam.id);
            tx.set(examRef, cleanExam, { merge: true });
            if (draftRef && shouldDeleteDraft) {
                tx.delete(draftRef);
            }
        });
        return cleanExam;
    }

    async getExamById(id: string) {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.EXAMS, id)));
            if (snap.exists()) return { id: snap.id, ...snap.data() } as Exam;
        } catch (e) {
            console.error("Error get exam", e);
        }
        const list = await this.getAll<Exam>(COLS.EXAMS);
        return list.find(e => e.id === id);
    }

    // --- QUESTIONS ---
    async getQuestions(orgId?: string, isSuperAdmin: boolean = false) {
        const qs = await this.getAll<Question>(COLS.QUESTIONS);
        if (qs.length === 0) return SEED_QUESTIONS;
        return qs.filter(q => belongsToTenant(q, orgId, isSuperAdmin) || !q.organizationId);
    }

    async addQuestion(q: Question) { return this.add(COLS.QUESTIONS, q, q.id); }

    async deleteQuestion(id: string) {
        try {
            await deleteDoc(doc(db, COLS.QUESTIONS, id));
        } catch (e) {
            console.error("Error delete question", e);
        }
    }

    // --- CANDIDATES ---
    async getCandidates(orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.CANDIDATES, orgId, isSuperAdmin);
        const snap = await getDocs(q);
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateProfile))
            .filter(c => belongsToTenant(c, orgId, isSuperAdmin));
    }

    async getCandidateById(id: string) {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.CANDIDATES, id)));
            if (snap.exists()) return { id: snap.id, ...snap.data() } as unknown as CandidateProfile;
        } catch (e) {
            console.error("Error get candidate by ID", e);
        }
        const all = await this.getAll<CandidateProfile>(COLS.CANDIDATES);
        return all.find(c => c.id === id);
    }

    async addCandidate(c: CandidateProfile) {
        return this.add(COLS.CANDIDATES, c, c.id);
    }

    async updateCandidate(id: string, updates: Partial<CandidateProfile>) {
        try {
            const cleanUpdates = this.sanitize(updates);
            await setDoc(doc(db, COLS.CANDIDATES, id), cleanUpdates, { merge: true });
        } catch (e) {
            console.error("Error updating candidate:", e);
        }
    }

    async deleteCandidate(id: string) {
        try {
            await deleteDoc(doc(db, COLS.CANDIDATES, id));
        } catch (e) {
            console.error("Error delete candidate", e);
        }
    }

    async clearAllCandidates(orgId?: string) {
        try {
            const snap = await getDocs(collection(db, COLS.CANDIDATES));
            if (snap.empty) return;

            let batch = writeBatch(db);
            let count = 0;

            for (const d of snap.docs) {
                const data = d.data();
                if (!orgId || data.organizationId === orgId || (!data.organizationId && orgId === HEAL_BHARAT_ORG_ID)) {
                    batch.delete(d.ref);
                    count++;
                    if (count >= 400) {
                        await batch.commit();
                        batch = writeBatch(db);
                        count = 0;
                    }
                }
            }
            if (count > 0) {
                await batch.commit();
            }
        } catch (e) {
            console.error("Error clearing candidates", e);
            throw e;
        }
    }

    // --- INVITATIONS ---
    async getInvitations(orgId?: string, isSuperAdmin: boolean = false) { 
        const list = await this.getAll<Invitation>(COLS.INVITATIONS); 
        return list.filter(inv => belongsToTenant(inv, orgId, isSuperAdmin));
    }

    async addInvitation(inv: Invitation) { 
        const id = inv.id || `inv-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
        return this.add(COLS.INVITATIONS, { ...inv, id }, id); 
    }

    async updateInvitation(id: string, updates: Partial<Invitation>) {
        try {
            const cleanUpdates = this.sanitize(updates);
            await setDoc(doc(db, COLS.INVITATIONS, id), cleanUpdates, { merge: true });
        } catch (e) {
            console.error("Error updating invitation:", e);
        }
    }

    async deleteInvitation(id: string) {
        try {
            await deleteDoc(doc(db, COLS.INVITATIONS, id));
        } catch (e) {
            console.error("Error delete invitation", e);
        }
    }

    async getInvitation(token: string) {
        const q = query(collection(db, COLS.INVITATIONS), where('token', '==', token));
        const snap = await getDocs(q);
        if (snap.empty) return undefined;
        return { id: snap.docs[0].id, ...snap.docs[0].data() } as unknown as Invitation;
    }

    subscribeToInvitations(callback: (data: Invitation[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.INVITATIONS, orgId, isSuperAdmin);
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as Invitation))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to invitations:", err);
            callback([]);
        });
    }

    // --- RESULTS ---
    async getResults(orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.RESULTS, orgId, isSuperAdmin);
        const snap = await getDocs(q);
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateResult))
            .filter(res => belongsToTenant(res, orgId, isSuperAdmin));
    }

    async getResultById(id: string) {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.RESULTS, id)));
            if (snap.exists()) return { id: snap.id, ...snap.data() } as unknown as CandidateResult;
        } catch (e) {
            console.error("Error getting result by ID", e);
        }
        const all = await this.getAll<CandidateResult>(COLS.RESULTS);
        return all.find(r => r.id === id);
    }

    async saveResult(res: CandidateResult) { 
        const id = res.id || `res-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`;
        return this.add(COLS.RESULTS, { ...res, id }, id); 
    }

    async updateResult(id: string, updates: Partial<CandidateResult>) {
        try {
            await setDoc(doc(db, COLS.RESULTS, id), updates, { merge: true });
        } catch (e) {
            console.error("Error update result", e);
        }
    }

    async deleteResult(id: string) {
        try {
            await deleteDoc(doc(db, COLS.RESULTS, id));
        } catch (e) {
            console.error("Error delete result", e);
        }
    }

    // --- LOGS ---
    async getLogs(orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.LOGS, orgId, isSuperAdmin);
        const snap = await getDocs(q);
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() } as unknown as AuditLog))
            .filter(log => belongsToTenant(log, orgId, isSuperAdmin));
    }

    async addLog(log: any) {
        const newLog = {
            ...log,
            timestamp: new Date().toLocaleString(),
            createdAt: Timestamp.now()
        };
        return this.add(COLS.LOGS, newLog);
    }

    subscribeToLogs(callback: (data: AuditLog[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = this.buildTenantQuery(COLS.LOGS, orgId, isSuperAdmin);
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as AuditLog))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin))
                .sort((a, b) => new Date((b as any).timestamp || 0).getTime() - new Date((a as any).timestamp || 0).getTime());
            callback(list);
        }, (err) => {
            console.error("Error subscribing to logs:", err);
            callback([]);
        });
    }

    // --- ORGANIZATIONS ---
    async getOrganizations(): Promise<Organization[]> { 
        const orgs = await this.getAll<Organization>(COLS.ORGS); 
        // Ensure Heal Bharat Services is always represented
        if (!orgs.some(o => o.id === HEAL_BHARAT_ORG_ID)) {
            orgs.unshift(HEAL_BHARAT_ORGANIZATION);
        }
        return orgs;
    }

    async addOrganization(org: Organization) { 
        return this.add(COLS.ORGS, org, org.id); 
    }

    async getOrganizationById(id: string): Promise<Organization | null> {
        if (id === HEAL_BHARAT_ORG_ID) {
            try {
                const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.ORGS, id)));
                if (snap.exists()) return { id: snap.id, ...snap.data() } as Organization;
            } catch (e) {}
            return HEAL_BHARAT_ORGANIZATION;
        }

        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.ORGS, id)));
            if (snap.exists()) return { id: snap.id, ...snap.data() } as Organization;
        } catch (e) {
            console.error("Error get org by id", e);
        }
        const list = await this.getOrganizations();
        return list.find(o => o.id === id) || null;
    }

    async updateOrganization(id: string, updates: Partial<Organization>) {
        try {
            await setDoc(doc(db, COLS.ORGS, id), updates, { merge: true });
        } catch (e) {
            console.error("Error update organization", e);
            throw e;
        }
    }

    async updateOrganizationStatus(
        id: string, 
        status: OrganizationStatus, 
        metadata?: { rejectionReason?: string; infoNotes?: string; plan?: OrganizationPlan }
    ) {
        // Prevent accidental suspension of internal Heal Bharat Services
        if (id === HEAL_BHARAT_ORG_ID && (status === 'SUSPENDED' || status === 'REJECTED')) {
            throw new Error('Heal Bharat Services internal organization cannot be suspended or rejected.');
        }

        const updates: Partial<Organization> = {
            status,
            ...(status === 'APPROVED' ? { approvedAt: new Date().toISOString() } : {}),
            ...(metadata?.rejectionReason ? { rejectionReason: metadata.rejectionReason } : {}),
            ...(metadata?.infoNotes ? { infoRequestNotes: metadata.infoNotes } : {}),
            ...(metadata?.plan ? { plan: metadata.plan } : {})
        };

        await this.updateOrganization(id, updates);
        await this.addLog({
            actor: 'Platform Super Admin',
            action: `Organization Status Changed to ${status}`,
            details: `Organization ID: ${id}. ${metadata?.rejectionReason || metadata?.infoNotes || ''}`,
            severity: status === 'REJECTED' || status === 'SUSPENDED' ? 'Warning' : 'Info'
        });
    }

    subscribeToOrganizations(callback: (data: Organization[]) => void) {
        const q = query(collection(db, COLS.ORGS), orderBy('createdAt', 'desc'));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as Organization));
            if (!list.some(o => o.id === HEAL_BHARAT_ORG_ID)) {
                list.unshift(HEAL_BHARAT_ORGANIZATION);
            }
            callback(list);
        }, (err) => {
            console.error("Error subscribing to orgs:", err);
            callback([HEAL_BHARAT_ORGANIZATION]);
        });
    }

    subscribeToOrganization(orgId: string, callback: (org: Organization | null) => void) {
        if (!orgId) {
            callback(null);
            return () => {};
        }
        return onSnapshot(doc(db, COLS.ORGS, orgId), (snap) => {
            if (snap.exists()) {
                callback({ id: snap.id, ...snap.data() } as unknown as Organization);
            } else if (orgId === HEAL_BHARAT_ORG_ID) {
                callback(HEAL_BHARAT_ORGANIZATION);
            } else {
                callback(null);
            }
        }, (err) => {
            console.error(`Error subscribing to org ${orgId}:`, err);
            if (orgId === HEAL_BHARAT_ORG_ID) {
                callback(HEAL_BHARAT_ORGANIZATION);
            } else {
                callback(null);
            }
        });
    }

    // --- TASK SUBMISSIONS ---
    async addTaskSubmission(submission: TaskSubmission) {
        return this.add(COLS.TASK_SUBMISSIONS, submission);
    }

    subscribeToTaskSubmissions(callback: (data: TaskSubmission[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = query(collection(db, COLS.TASK_SUBMISSIONS), orderBy('submittedAt', 'desc'));
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as TaskSubmission))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to tasks:", err);
            callback([]);
        });
    }

    async deleteTaskSubmission(id: string) {
        try {
            await deleteDoc(doc(db, COLS.TASK_SUBMISSIONS, id));
        } catch (e) {
            console.error("Error delete task submission", e);
        }
    }

    // --- INTERNSHIP SUBMISSIONS ---
    async addInternshipSubmission(submission: InternshipSubmission) {
        return this.add(COLS.INTERNSHIP_SUBMISSIONS, submission);
    }

    subscribeToInternshipSubmissions(callback: (data: InternshipSubmission[]) => void, orgId?: string, isSuperAdmin: boolean = false) {
        const q = query(collection(db, COLS.INTERNSHIP_SUBMISSIONS), orderBy('submittedAt', 'desc'));
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as InternshipSubmission))
                .filter(item => belongsToTenant(item, orgId, isSuperAdmin));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to internship submissions:", err);
            callback([]);
        });
    }

    async deleteInternshipSubmission(id: string) {
        try {
            await deleteDoc(doc(db, COLS.INTERNSHIP_SUBMISSIONS, id));
        } catch (e) {
            console.error("Error delete internship submission", e);
        }
    }

    // --- SUBSCRIPTIONS & PLANS ---
    async getSubscriptions(): Promise<OrganizationSubscription[]> {
        return this.getAll<OrganizationSubscription>(COLS.SUBSCRIPTIONS);
    }

    subscribeToSubscriptions(callback: (data: OrganizationSubscription[]) => void) {
        const q = query(collection(db, COLS.SUBSCRIPTIONS));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as OrganizationSubscription));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to subscriptions:", err);
            callback([]);
        });
    }

    async saveSubscription(sub: OrganizationSubscription) {
        return this.add(COLS.SUBSCRIPTIONS, sub, sub.id);
    }

    async updateSubscription(id: string, updates: Partial<OrganizationSubscription>) {
        try {
            await setDoc(doc(db, COLS.SUBSCRIPTIONS, id), updates, { merge: true });
        } catch (e) {
            console.error("Error updating subscription:", e);
        }
    }

    // --- INVOICES ---
    async getInvoices(): Promise<PlatformInvoice[]> {
        return this.getAll<PlatformInvoice>(COLS.INVOICES);
    }

    subscribeToInvoices(callback: (data: PlatformInvoice[]) => void) {
        const q = query(collection(db, COLS.INVOICES));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as PlatformInvoice));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to invoices:", err);
            callback([]);
        });
    }

    async saveInvoice(inv: PlatformInvoice) {
        return this.add(COLS.INVOICES, inv, inv.id);
    }

    async updateInvoice(id: string, updates: Partial<PlatformInvoice>) {
        try {
            await setDoc(doc(db, COLS.INVOICES, id), updates, { merge: true });
        } catch (e) {
            console.error("Error updating invoice:", e);
        }
    }

    // --- SECURITY INCIDENTS (SOC) ---
    async getSecurityIncidents(): Promise<SecurityIncident[]> {
        return this.getAll<SecurityIncident>(COLS.SECURITY_INCIDENTS);
    }

    subscribeToSecurityIncidents(callback: (data: SecurityIncident[]) => void) {
        const q = query(collection(db, COLS.SECURITY_INCIDENTS));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as SecurityIncident));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to security incidents:", err);
            callback([]);
        });
    }

    async saveSecurityIncident(inc: SecurityIncident) {
        return this.add(COLS.SECURITY_INCIDENTS, inc, inc.id);
    }

    async updateSecurityIncident(id: string, updates: Partial<SecurityIncident>) {
        try {
            await setDoc(doc(db, COLS.SECURITY_INCIDENTS, id), updates, { merge: true });
        } catch (e) {
            console.error("Error updating security incident:", e);
        }
    }

    // --- EMERGENCY ACTIONS ---
    async getEmergencyActions(): Promise<EmergencyActionLog[]> {
        return this.getAll<EmergencyActionLog>(COLS.EMERGENCY_ACTIONS);
    }

    subscribeToEmergencyActions(callback: (data: EmergencyActionLog[]) => void) {
        const q = query(collection(db, COLS.EMERGENCY_ACTIONS));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as EmergencyActionLog));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to emergency actions:", err);
            callback([]);
        });
    }

    async saveEmergencyAction(act: EmergencyActionLog) {
        return this.add(COLS.EMERGENCY_ACTIONS, act, act.id);
    }

    // --- SUPPORT TICKETS ---
    async getSupportTickets(): Promise<PlatformSupportTicket[]> {
        return this.getAll<PlatformSupportTicket>(COLS.SUPPORT_TICKETS);
    }

    subscribeToSupportTickets(callback: (data: PlatformSupportTicket[]) => void) {
        const q = query(collection(db, COLS.SUPPORT_TICKETS));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as PlatformSupportTicket));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to support tickets:", err);
            callback([]);
        });
    }

    async saveSupportTicket(ticket: PlatformSupportTicket) {
        return this.add(COLS.SUPPORT_TICKETS, ticket, ticket.id);
    }

    async updateSupportTicket(id: string, updates: Partial<PlatformSupportTicket>) {
        try {
            await setDoc(doc(db, COLS.SUPPORT_TICKETS, id), updates, { merge: true });
        } catch (e) {
            console.error("Error updating support ticket:", e);
        }
    }

    // --- SYSTEM CONFIG ---
    async getSystemConfig(): Promise<GlobalSystemConfig | null> {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.SYSTEM_CONFIG, 'global')));
            if (snap.exists()) return snap.data() as GlobalSystemConfig;
        } catch (e) {
            console.error("Error get system config", e);
        }
        return null;
    }

    subscribeToSystemConfig(callback: (cfg: GlobalSystemConfig | null) => void) {
        return onSnapshot(doc(db, COLS.SYSTEM_CONFIG, 'global'), (snap) => {
            if (snap.exists()) {
                callback(snap.data() as GlobalSystemConfig);
            } else {
                callback(null);
            }
        }, (err) => {
            console.error("Error subscribing to system config:", err);
            callback(null);
        });
    }

    async saveSystemConfig(cfg: GlobalSystemConfig) {
        try {
            await setDoc(doc(db, COLS.SYSTEM_CONFIG, 'global'), cfg, { merge: true });
        } catch (e) {
            console.error("Error saving system config:", e);
        }
    }

    // --- ORGANIZATION SETTINGS & WHITE-LABELING ---
    async getOrgSettings(orgId: string): Promise<OrganizationSettings | null> {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.SETTINGS, orgId)));
            if (snap.exists()) return snap.data() as OrganizationSettings;
        } catch (e) {
            console.error("Error getting org settings:", e);
        }
        return null;
    }

    subscribeToOrgSettings(orgId: string, callback: (settings: OrganizationSettings | null) => void) {
        return onSnapshot(doc(db, COLS.SETTINGS, orgId), (snap) => {
            if (snap.exists()) {
                callback(snap.data() as OrganizationSettings);
            } else {
                callback(null);
            }
        }, (err) => {
            console.error("Error subscribing to settings:", err);
            callback(null);
        });
    }

    async saveOrgSettings(orgId: string, settings: Partial<OrganizationSettings>) {
        try {
            await setDoc(doc(db, COLS.SETTINGS, orgId), settings, { merge: true });
        } catch (e) {
            console.error("Error saving org settings:", e);
        }
    }

    // --- SECURE EXAM ENGINE 4.0: ATTEMPTS & RECOVERY ---
    async getExamAttempt(attemptId: string): Promise<ExamAttemptState | null> {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.EXAM_ATTEMPTS, attemptId)));
            if (snap.exists()) return { attemptId: snap.id, ...snap.data() } as unknown as ExamAttemptState;
        } catch (e) {
            console.error("Error getting exam attempt:", e);
        }
        return null;
    }

    async findActiveAttempt(candidateId: string, examId: string): Promise<ExamAttemptState | null> {
        try {
            const q = query(
                collection(db, COLS.EXAM_ATTEMPTS),
                where('candidateId', '==', candidateId),
                where('examId', '==', examId)
            );
            const snap = await getDocs(q);
            if (!snap.empty) {
                // Find incomplete attempt
                const docs = snap.docs.map(d => ({ attemptId: d.id, ...d.data() } as unknown as ExamAttemptState));
                const active = docs.find(a => a.status === 'IN_PROGRESS' || a.status === 'SYSTEM_CHECK' || a.status === 'PAUSED');
                return active || docs[0] || null;
            }
        } catch (e) {
            console.error("Error finding active attempt:", e);
        }
        return null;
    }

    async saveExamAttempt(attempt: ExamAttemptState): Promise<void> {
        try {
            await setDoc(doc(db, COLS.EXAM_ATTEMPTS, attempt.attemptId), this.sanitize(attempt), { merge: true });
        } catch (e) {
            console.error("Error saving exam attempt:", e);
            throw e;
        }
    }

    async updateExamAttempt(attemptId: string, updates: Partial<ExamAttemptState>): Promise<void> {
        try {
            await setDoc(doc(db, COLS.EXAM_ATTEMPTS, attemptId), this.sanitize(updates), { merge: true });
        } catch (e) {
            console.error("Error updating exam attempt:", e);
            throw e;
        }
    }

    subscribeToExamAttempt(attemptId: string, callback: (attempt: ExamAttemptState | null) => void) {
        return onSnapshot(doc(db, COLS.EXAM_ATTEMPTS, attemptId), (snap) => {
            if (snap.exists()) {
                callback({ attemptId: snap.id, ...snap.data() } as unknown as ExamAttemptState);
            } else {
                callback(null);
            }
        }, (err) => {
            console.error("Error subscribing to exam attempt:", err);
            callback(null);
        });
    }

    subscribeToLiveExamAttempts(callback: (attempts: ExamAttemptState[]) => void, orgId?: string) {
        const q = query(collection(db, COLS.EXAM_ATTEMPTS));
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ attemptId: d.id, ...d.data() } as unknown as ExamAttemptState))
                .filter(item => belongsToTenant(item, orgId, !orgId));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to live exam attempts:", err);
            callback([]);
        });
    }

    // --- ONE CANDIDATE, ONE SESSION LEASE ---
    async getSessionLease(sessionId: string): Promise<ExamSessionLease | null> {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.EXAM_SESSIONS, sessionId)));
            if (snap.exists()) return { id: snap.id, ...snap.data() } as unknown as ExamSessionLease;
        } catch (e) {
            console.error("Error getting session lease:", e);
        }
        return null;
    }

    async claimSessionLease(lease: ExamSessionLease): Promise<void> {
        try {
            await setDoc(doc(db, COLS.EXAM_SESSIONS, lease.id), this.sanitize(lease), { merge: true });
        } catch (e) {
            console.error("Error claiming session lease:", e);
            throw e;
        }
    }

    async releaseSessionLease(sessionId: string): Promise<void> {
        try {
            await setDoc(doc(db, COLS.EXAM_SESSIONS, sessionId), { active: false, releasedAt: new Date().toISOString() }, { merge: true });
        } catch (e) {
            console.error("Error releasing session lease:", e);
        }
    }

    async heartbeatSessionLease(sessionId: string): Promise<void> {
        try {
            const now = new Date();
            const expires = new Date(now.getTime() + 45000); // 45 second rolling lease window
            await setDoc(doc(db, COLS.EXAM_SESSIONS, sessionId), {
                lastHeartbeat: now.toISOString(),
                leaseExpiresAt: expires.toISOString(),
                active: true
            }, { merge: true });
        } catch (e) {
            console.error("Error sending session heartbeat:", e);
        }
    }

    // --- PROCTORING INCIDENTS & EVIDENCE ---
    async saveExamIncident(incident: ExamSecurityIncident): Promise<void> {
        try {
            await setDoc(doc(db, COLS.EXAM_INCIDENTS, incident.incidentId), this.sanitize(incident), { merge: true });
        } catch (e) {
            console.error("Error saving exam incident:", e);
        }
    }

    subscribeToExamIncidents(attemptId: string, callback: (incidents: ExamSecurityIncident[]) => void) {
        const q = query(collection(db, COLS.EXAM_INCIDENTS), where('attemptId', '==', attemptId));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ incidentId: d.id, ...d.data() } as unknown as ExamSecurityIncident));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to incidents:", err);
            callback([]);
        });
    }

    // =========================================================================
    // SENTINEL AI CANDIDATE LIFECYCLE PORTAL 360° DATABASE OPS
    // =========================================================================

    // --- CANDIDATE ACCOUNTS ---
    async getCandidateAccount(uid: string): Promise<CandidateAccountProfile | null> {
        try {
            const snap = await import('firebase/firestore').then(mod => mod.getDoc(mod.doc(db, COLS.CANDIDATE_ACCOUNTS, uid)));
            if (snap.exists()) {
                return { uid: snap.id, ...snap.data() } as CandidateAccountProfile;
            }
        } catch (e) {
            console.error("Error getting candidate account:", e);
        }
        return null;
    }

    async saveCandidateAccount(profile: CandidateAccountProfile): Promise<CandidateAccountProfile> {
        try {
            const clean = this.sanitize(profile);
            await setDoc(doc(db, COLS.CANDIDATE_ACCOUNTS, profile.uid), clean, { merge: true });
            return clean as CandidateAccountProfile;
        } catch (e) {
            console.error("Error saving candidate account:", e);
            throw e;
        }
    }

    // --- CANDIDATE ASSIGNMENTS ---
    async getCandidateAssignments(candidateUid?: string, candidateEmail?: string): Promise<CandidateAssignment[]> {
        if (candidateUid) {
            const snap = await getDocs(query(collection(db, COLS.CANDIDATE_ASSIGNMENTS), where('candidateUid', '==', candidateUid)));
            return snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as CandidateAssignment));
        }
        if (candidateEmail) {
            const cleanEmail = candidateEmail.trim().toLowerCase();
            const snap = await getDocs(query(collection(db, COLS.CANDIDATE_ASSIGNMENTS), where('candidateEmail', '==', cleanEmail)));
            return snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as CandidateAssignment));
        }
        return await this.getAll<CandidateAssignment>(COLS.CANDIDATE_ASSIGNMENTS);
    }

    subscribeToCandidateAssignments(candidateUid: string, callback: (assignments: CandidateAssignment[]) => void) {
        const q = query(collection(db, COLS.CANDIDATE_ASSIGNMENTS), where('candidateUid', '==', candidateUid));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as CandidateAssignment));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to candidate assignments:", err);
            callback([]);
        });
    }

    async addCandidateAssignment(assignment: CandidateAssignment): Promise<CandidateAssignment> {
        return (await this.add(COLS.CANDIDATE_ASSIGNMENTS, assignment, assignment.id)) as unknown as CandidateAssignment;
    }

    async updateCandidateAssignment(id: string, updates: Partial<CandidateAssignment>): Promise<void> {
        await this.update(COLS.CANDIDATE_ASSIGNMENTS, id, updates);
    }

    // --- CANDIDATE NOTIFICATIONS ---
    async getCandidateNotifications(candidateUid: string): Promise<CandidateNotification[]> {
        const snap = await getDocs(query(collection(db, COLS.CANDIDATE_NOTIFICATIONS), where('recipientUid', '==', candidateUid)));
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateNotification))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    subscribeToCandidateNotifications(candidateUid: string, callback: (notifications: CandidateNotification[]) => void) {
        const q = query(collection(db, COLS.CANDIDATE_NOTIFICATIONS), where('recipientUid', '==', candidateUid));
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateNotification))
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callback(list);
        }, (err) => {
            console.error("Error subscribing to notifications:", err);
            callback([]);
        });
    }

    async addCandidateNotification(notification: CandidateNotification): Promise<CandidateNotification> {
        return (await this.add(COLS.CANDIDATE_NOTIFICATIONS, notification, notification.id)) as unknown as CandidateNotification;
    }

    async markCandidateNotificationAsRead(id: string): Promise<void> {
        await this.update(COLS.CANDIDATE_NOTIFICATIONS, id, {
            isRead: true,
            readAt: new Date().toISOString()
        });
    }

    async markAllCandidateNotificationsAsRead(candidateUid: string): Promise<void> {
        const notifications = await this.getCandidateNotifications(candidateUid);
        const unread = notifications.filter(n => !n.isRead);
        for (const n of unread) {
            await this.update(COLS.CANDIDATE_NOTIFICATIONS, n.id, {
                isRead: true,
                readAt: new Date().toISOString()
            });
        }
    }

    // --- CANDIDATE OFFERS ---
    async getCandidateOffers(candidateUid: string): Promise<CandidateOffer[]> {
        const snap = await getDocs(query(collection(db, COLS.CANDIDATE_OFFERS), where('candidateUid', '==', candidateUid)));
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateOffer))
            .sort((a, b) => new Date(b.releasedAt).getTime() - new Date(a.releasedAt).getTime());
    }

    subscribeToCandidateOffers(candidateUid: string, callback: (offers: CandidateOffer[]) => void) {
        const q = query(collection(db, COLS.CANDIDATE_OFFERS), where('candidateUid', '==', candidateUid));
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateOffer))
                .sort((a, b) => new Date(b.releasedAt).getTime() - new Date(a.releasedAt).getTime());
            callback(list);
        }, (err) => {
            console.error("Error subscribing to candidate offers:", err);
            callback([]);
        });
    }

    async addCandidateOffer(offer: CandidateOffer): Promise<CandidateOffer> {
        return (await this.add(COLS.CANDIDATE_OFFERS, offer, offer.id)) as unknown as CandidateOffer;
    }

    async updateCandidateOffer(id: string, updates: Partial<CandidateOffer>): Promise<void> {
        await this.update(COLS.CANDIDATE_OFFERS, id, updates);
    }

    // --- CANDIDATE DOCUMENTS ---
    async getCandidateDocuments(candidateUid: string): Promise<CandidateDocumentItem[]> {
        const snap = await getDocs(query(collection(db, COLS.CANDIDATE_DOCUMENTS), where('candidateUid', '==', candidateUid)));
        return snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as CandidateDocumentItem));
    }

    subscribeToCandidateDocuments(candidateUid: string, callback: (docs: CandidateDocumentItem[]) => void) {
        const q = query(collection(db, COLS.CANDIDATE_DOCUMENTS), where('candidateUid', '==', candidateUid));
        return onSnapshot(q, (snap) => {
            const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as unknown as CandidateDocumentItem));
            callback(list);
        }, (err) => {
            console.error("Error subscribing to candidate documents:", err);
            callback([]);
        });
    }

    async addCandidateDocument(docItem: CandidateDocumentItem): Promise<CandidateDocumentItem> {
        return (await this.add(COLS.CANDIDATE_DOCUMENTS, docItem, docItem.id)) as unknown as CandidateDocumentItem;
    }

    async saveCandidateDocument(docItem: CandidateDocumentItem): Promise<CandidateDocumentItem> {
        return this.addCandidateDocument(docItem);
    }

    async updateCandidateDocument(id: string, updates: Partial<CandidateDocumentItem>): Promise<void> {
        await this.update(COLS.CANDIDATE_DOCUMENTS, id, updates);
    }

    // --- CANDIDATE ONBOARDING CASES ---
    async getCandidateOnboarding(candidateUid: string): Promise<CandidateOnboardingCase | null> {
        const snap = await getDocs(query(collection(db, COLS.CANDIDATE_ONBOARDING), where('candidateUid', '==', candidateUid)));
        if (snap.empty) return null;
        return { id: snap.docs[0].id, ...snap.docs[0].data() } as unknown as CandidateOnboardingCase;
    }

    subscribeToCandidateOnboarding(candidateUid: string, callback: (c: CandidateOnboardingCase | null) => void) {
        const q = query(collection(db, COLS.CANDIDATE_ONBOARDING), where('candidateUid', '==', candidateUid));
        return onSnapshot(q, (snap) => {
            if (snap.empty) {
                callback(null);
            } else {
                const docSnap = snap.docs[0];
                callback({ id: docSnap.id, ...docSnap.data() } as unknown as CandidateOnboardingCase);
            }
        }, (err) => {
            console.error("Error subscribing to onboarding:", err);
            callback(null);
        });
    }

    async addCandidateOnboarding(onboardingCase: CandidateOnboardingCase): Promise<CandidateOnboardingCase> {
        return (await this.add(COLS.CANDIDATE_ONBOARDING, onboardingCase, onboardingCase.id)) as unknown as CandidateOnboardingCase;
    }

    async saveCandidateOnboarding(onboardingCase: CandidateOnboardingCase): Promise<CandidateOnboardingCase> {
        return this.addCandidateOnboarding(onboardingCase);
    }

    async updateCandidateOnboarding(id: string, updates: Partial<CandidateOnboardingCase>): Promise<void> {
        await this.update(COLS.CANDIDATE_ONBOARDING, id, updates);
    }

    // --- CANDIDATE SUPPORT TICKETS ---
    async getCandidateSupportTickets(candidateUid: string): Promise<CandidateSupportTicket[]> {
        const snap = await getDocs(query(collection(db, COLS.CANDIDATE_SUPPORT_TICKETS), where('candidateUid', '==', candidateUid)));
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateSupportTicket))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    subscribeToCandidateSupportTickets(candidateUid: string, callback: (tickets: CandidateSupportTicket[]) => void) {
        const q = query(collection(db, COLS.CANDIDATE_SUPPORT_TICKETS), where('candidateUid', '==', candidateUid));
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as CandidateSupportTicket))
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callback(list);
        }, (err) => {
            console.error("Error subscribing to support tickets:", err);
            callback([]);
        });
    }

    async addCandidateSupportTicket(ticket: CandidateSupportTicket): Promise<CandidateSupportTicket> {
        return (await this.add(COLS.CANDIDATE_SUPPORT_TICKETS, ticket, ticket.id)) as unknown as CandidateSupportTicket;
    }

    async updateCandidateSupportTicket(id: string, updates: Partial<CandidateSupportTicket>): Promise<void> {
        await this.update(COLS.CANDIDATE_SUPPORT_TICKETS, id, updates);
    }

    // --- MULTI-TENANT BRING-YOUR-OWN-EMAIL (BYOE) ---
    async getTenantEmailConfig(orgId: string): Promise<TenantEmailConfig | null> {
        try {
            const snap = await getDoc(doc(db, COLS.TENANT_EMAIL_CONFIGS, orgId));
            if (snap.exists()) {
                return { id: snap.id, ...snap.data() } as TenantEmailConfig;
            }
        } catch (e) {
            console.error("Error fetching tenant email config:", e);
        }
        return null;
    }

    async saveTenantEmailConfig(config: TenantEmailConfig): Promise<TenantEmailConfig> {
        const clean = this.sanitize(config);
        await setDoc(doc(db, COLS.TENANT_EMAIL_CONFIGS, config.organizationId), clean, { merge: true });
        return clean as TenantEmailConfig;
    }

    async updateTenantEmailConfig(orgId: string, updates: Partial<TenantEmailConfig>): Promise<void> {
        await this.update(COLS.TENANT_EMAIL_CONFIGS, orgId, updates);
    }

    async deleteTenantEmailConfig(orgId: string): Promise<void> {
        try {
            await deleteDoc(doc(db, COLS.TENANT_EMAIL_CONFIGS, orgId));
        } catch (e) {
            console.error("Error deleting tenant email config:", e);
        }
    }

    async getAllTenantEmailConfigs(): Promise<TenantEmailConfig[]> {
        return await this.getAll<TenantEmailConfig>(COLS.TENANT_EMAIL_CONFIGS);
    }

    subscribeToTenantEmailConfig(orgId: string, callback: (cfg: TenantEmailConfig | null) => void) {
        return onSnapshot(doc(db, COLS.TENANT_EMAIL_CONFIGS, orgId), (snap) => {
            if (snap.exists()) {
                callback({ id: snap.id, ...snap.data() } as TenantEmailConfig);
            } else {
                callback(null);
            }
        }, (err) => {
            console.error("Error subscribing to email config:", err);
            callback(null);
        });
    }

    async addTenantEmailLog(log: TenantEmailLog): Promise<TenantEmailLog> {
        return (await this.add(COLS.TENANT_EMAIL_LOGS, log, log.id)) as unknown as TenantEmailLog;
    }

    async updateTenantEmailLog(id: string, updates: Partial<TenantEmailLog>): Promise<void> {
        await this.update(COLS.TENANT_EMAIL_LOGS, id, updates);
    }

    async getTenantEmailLogs(orgId: string): Promise<TenantEmailLog[]> {
        const snap = await getDocs(query(collection(db, COLS.TENANT_EMAIL_LOGS), where('organizationId', '==', orgId)));
        return snap.docs
            .map(d => ({ id: d.id, ...d.data() } as unknown as TenantEmailLog))
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    async getAllTenantEmailLogs(): Promise<TenantEmailLog[]> {
        const all = await this.getAll<TenantEmailLog>(COLS.TENANT_EMAIL_LOGS);
        return all.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }

    subscribeToTenantEmailLogs(orgId: string, callback: (logs: TenantEmailLog[]) => void) {
        const q = query(collection(db, COLS.TENANT_EMAIL_LOGS), where('organizationId', '==', orgId));
        return onSnapshot(q, (snap) => {
            const list = snap.docs
                .map(d => ({ id: d.id, ...d.data() } as unknown as TenantEmailLog))
                .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
            callback(list);
        }, (err) => {
            console.error("Error subscribing to email logs:", err);
            callback([]);
        });
    }
}

const dbService = new DatabaseService();
export { dbService as db };
