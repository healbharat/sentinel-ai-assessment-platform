import { auth } from './firebase';
import { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    sendPasswordResetEmail, 
    sendEmailVerification,
    updateProfile,
    User as FirebaseUser 
} from 'firebase/auth';
import { db } from './db';
import { CandidateAccountProfile, CandidateEducation } from '../types';
import { companyCandidateIntegrationService } from './companyCandidateIntegrationService';

export interface RegisterCandidateParams {
    name: string;
    email: string;
    password: string;
    phone?: string;
    education?: CandidateEducation;
    skills?: string[];
    resumeUrl?: string;
    termsAccepted: boolean;
}

const CANDIDATE_STORAGE_KEY = 'sentinel_candidate_account_session';

/**
 * Get cached candidate session from local storage (for instant load and offline resilience)
 */
export const getCachedCandidateProfile = (): CandidateAccountProfile | null => {
    try {
        const stored = localStorage.getItem(CANDIDATE_STORAGE_KEY);
        return stored ? JSON.parse(stored) : null;
    } catch {
        return null;
    }
};

export const setCachedCandidateProfile = (profile: CandidateAccountProfile | null): void => {
    try {
        if (profile) {
            localStorage.setItem(CANDIDATE_STORAGE_KEY, JSON.stringify(profile));
        } else {
            localStorage.removeItem(CANDIDATE_STORAGE_KEY);
        }
    } catch (e) {
        console.warn("Storage access restricted:", e);
    }
};

/**
 * Register a new Student / Candidate account
 */
export const registerCandidate = async (params: RegisterCandidateParams): Promise<CandidateAccountProfile> => {
    if (!params.termsAccepted) {
        throw new Error("You must agree to the Terms of Service and Privacy Policy to register.");
    }

    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName = params.name.trim();

    let uid = '';
    let emailVerified = false;

    try {
        // Create in Firebase Authentication
        const userCred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
        uid = userCred.user.uid;
        emailVerified = userCred.user.emailVerified;

        // Set Display Name
        await updateProfile(userCred.user, { displayName: cleanName });

        // Trigger email verification
        try {
            await sendEmailVerification(userCred.user);
        } catch (emailErr) {
            console.warn("Email verification send warning:", emailErr);
        }
    } catch (firebaseErr: any) {
        // Fallback for offline testing or environments without active Firebase Auth Network
        if (firebaseErr?.code === 'auth/email-already-in-use') {
            throw new Error("An account with this email address already exists. Please log in instead.");
        } else if (firebaseErr?.code === 'auth/weak-password') {
            throw new Error("Password must be at least 6 characters long.");
        } else if (firebaseErr?.code === 'auth/invalid-email') {
            throw new Error("Please provide a valid email address.");
        } else if (typeof window !== 'undefined' && !window.navigator.onLine) {
            uid = `cand_local_${Date.now()}`;
        } else {
            throw firebaseErr;
        }
    }

    const timestamp = new Date().toISOString();

    const profile: CandidateAccountProfile = {
        uid,
        name: cleanName,
        email: cleanEmail,
        emailVerified,
        phone: params.phone?.trim() || '',
        education: params.education || {},
        skills: params.skills || [],
        resumeUrl: params.resumeUrl || '',
        createdAt: timestamp,
        updatedAt: timestamp,
        lastLoginAt: timestamp,
        associatedCandidateIds: []
    };

    // Save authoritative record to Firestore / storage with fallback caching
    setCachedCandidateProfile(profile);
    try {
        await db.saveCandidateAccount(profile);
    } catch (saveErr) {
        console.warn("Candidate profile Firestore save deferred:", saveErr);
    }

    // Initial welcome notification
    try {
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_welcome`,
            recipientUid: uid,
            recipientEmail: cleanEmail,
            organizationId: 'sentinel-platform',
            organizationName: 'Sentinel AI Platform',
            eventType: 'SUPPORT_REPLY',
            title: 'Welcome to Sentinel AI Candidate Portal',
            message: `Hello ${cleanName}, your personal Sentinel AI account has been successfully created. You can now track all your assessments, interviews, and offers in one place.`,
            targetTab: 'overview',
            createdAt: timestamp,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });
    } catch (notifErr) {
        console.warn("Welcome notification dispatch deferred:", notifErr);
    }

    // Auto-link pre-existing invitations & tenant profiles to newly created Firebase UID
    try {
        await companyCandidateIntegrationService.linkCandidateIdentity(uid, cleanEmail, cleanName);
    } catch (linkErr) {
        console.warn("Auto-linking candidate identity deferred:", linkErr);
    }

    return profile;
};

/**
 * Log in candidate
 */
export const loginCandidate = async (email: string, pass: string): Promise<CandidateAccountProfile> => {
    const cleanEmail = email.trim().toLowerCase();
    let uid = '';
    let emailVerified = false;

    try {
        const userCred = await signInWithEmailAndPassword(auth, cleanEmail, pass);
        uid = userCred.user.uid;
        emailVerified = userCred.user.emailVerified;
    } catch (err: any) {
        if (err?.code === 'auth/user-not-found' || err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
            throw new Error("Invalid email or password. Please verify your credentials.");
        }
        throw err;
    }

    let profile = await db.getCandidateAccount(uid);
    const timestamp = new Date().toISOString();

    if (!profile) {
        // In case account exists in Firebase Auth but profile record needs initialization
        profile = {
            uid,
            name: auth.currentUser?.displayName || cleanEmail.split('@')[0],
            email: cleanEmail,
            emailVerified,
            createdAt: timestamp,
            updatedAt: timestamp,
            lastLoginAt: timestamp
        };
    } else {
        profile.emailVerified = emailVerified;
        profile.lastLoginAt = timestamp;
    }

    await db.saveCandidateAccount(profile);
    setCachedCandidateProfile(profile);

    // Auto-link any newly created invites across tenants
    try {
        await companyCandidateIntegrationService.linkCandidateIdentity(profile.uid, cleanEmail, profile.name);
    } catch (linkErr) {
        console.warn("Auto-linking candidate identity on login deferred:", linkErr);
    }

    return profile;
};

/**
 * Send password reset email
 */
export const sendCandidatePasswordReset = async (email: string): Promise<void> => {
    const cleanEmail = email.trim().toLowerCase();
    await sendPasswordResetEmail(auth, cleanEmail);
};

/**
 * Resend verification email
 */
export const resendCandidateVerification = async (): Promise<void> => {
    if (auth.currentUser) {
        await sendEmailVerification(auth.currentUser);
    } else {
        throw new Error("No active user session found to send verification email.");
    }
};

/**
 * Log out candidate
 */
export const logoutCandidate = async (): Promise<void> => {
    try {
        await signOut(auth);
    } catch (e) {
        console.warn("SignOut error:", e);
    }
    setCachedCandidateProfile(null);
};
