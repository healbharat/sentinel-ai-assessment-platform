import { User, UserRole, Organization, OrganizationType } from '../types';
import { db } from './db';
import { auth } from './firebase';
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    updateProfile
} from 'firebase/auth';
import {
    HEAL_BHARAT_ORG_ID,
    HEAL_BHARAT_ORGANIZATION,
    ensureHealBharatOrganization
} from './migrationService';
import { apiUrl } from './apiConfig';

const SESSION_KEY = 'sentinel_session';
const ORG_SESSION_KEY = 'sentinel_org_session';

export interface PublicOrgRegistrationForm {
    name: string;
    type: 'COMPANY' | 'COLLEGE' | 'TRAINING_CENTER';
    email: string;
    phone: string;
    authPersonName: string;
    authPersonDesignation: string;
    address: string;
    city: string;
    state: string;
    country: string;
    website?: string;
    registrationNumber?: string;
    registrationProofUrl?: string;
    logoUrl?: string;
    password: string;
    termsAccepted: boolean;
}

export const login = async (email: string, password: string): Promise<User> => {
    const cleanInput = (email || '').trim().toLowerCase();
    const cleanPassword = (password || '').trim();

    if (!cleanInput || !cleanPassword) {
        throw new Error('Email and password are required.');
    }

    // Authenticate strictly via Firebase Authentication
    const userCred = await signInWithEmailAndPassword(auth, cleanInput, cleanPassword);
    const uid = userCred.user.uid;

    ensureHealBharatOrganization().catch(() => {});

    // Load authoritative user profile by verified Firebase UID (fallback to email lookup for migrated users)
    let userRecord = await db.getUserById(uid);
    if (!userRecord) {
        const users = await db.getUsers();
        userRecord = users.find((u: any) => (u.email || '').trim().toLowerCase() === cleanInput) || null;
    }

    if (!userRecord) {
        await signOut(auth);
        throw new Error('No authorized organization profile is linked to this account.');
    }

    const { password: _removed, ...safeUser } = userRecord as any;
    if (!safeUser.organizationId) {
        safeUser.organizationId = HEAL_BHARAT_ORG_ID;
    }

    let org: Organization | null = null;
    try {
        org = await db.getOrganizationById(safeUser.organizationId);
    } catch {
        // Non-blocking fallback
    }

    if (safeUser.role === UserRole.SUPER_ADMIN && !org) {
        org = HEAL_BHARAT_ORGANIZATION;
    }

    localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
    if (org) {
        localStorage.setItem(ORG_SESSION_KEY, JSON.stringify(org));
    }

    return safeUser as User;
};

export const logout = async () => {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(ORG_SESSION_KEY);
    try {
        await signOut(auth);
    } catch {
        // Ignore if already signed out
    }
};

export const getSession = (): User | null => {
    const session = localStorage.getItem(SESSION_KEY);
    return session ? JSON.parse(session) : null;
};

export const getStoredOrganization = (): Organization | null => {
    const org = localStorage.getItem(ORG_SESSION_KEY);
    return org ? JSON.parse(org) : null;
};

export const setStoredOrganization = (org: Organization | null) => {
    if (org) {
        localStorage.setItem(ORG_SESSION_KEY, JSON.stringify(org));
    } else {
        localStorage.removeItem(ORG_SESSION_KEY);
    }
};

/**
 * Public Organization Registration
 * Submits registration, creates pending organization record, and generates the organization admin user.
 */
export const registerPublicOrganization = async (
    form: PublicOrgRegistrationForm
): Promise<{ user: User; organization: Organization }> => {
    const cleanEmail = form.email.trim().toLowerCase();

    // Create Firebase Auth account first (never store plaintext password in Firestore)
    const userCred = await createUserWithEmailAndPassword(auth, cleanEmail, form.password);
    const uid = userCred.user.uid;
    await updateProfile(userCred.user, { displayName: form.authPersonName.trim() }).catch(() => {});

    const idToken = await userCred.user.getIdToken(true);
    const resp = await fetch(apiUrl('/api/organizations/register'), {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({
            name: form.name.trim(),
            type: form.type,
            email: cleanEmail,
            phone: form.phone.trim(),
            address: form.address.trim(),
            city: form.city.trim(),
            state: form.state.trim(),
            country: form.country.trim(),
            website: form.website?.trim() || '',
            authPersonName: form.authPersonName.trim(),
            authPersonDesignation: form.authPersonDesignation.trim(),
            registrationNumber: form.registrationNumber?.trim() || '',
            registrationProofUrl: form.registrationProofUrl || '',
            logoUrl: form.logoUrl || ''
        })
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.success) {
        await userCred.user.delete().catch(() => {});
        throw new Error(data.error || 'Organization registration failed.');
    }

    // Refresh ID token so server-assigned custom claims { role, organizationId } are active immediately
    await userCred.user.getIdToken(true).catch(() => {});

    const newOrg: Organization = data.organization;
    const newAdminUser: User = data.user;

    // Save session
    localStorage.setItem(SESSION_KEY, JSON.stringify(newAdminUser));
    localStorage.setItem(ORG_SESSION_KEY, JSON.stringify(newOrg));

    return { user: newAdminUser, organization: newOrg };
};

export const submitAdditionalInformation = async (
    orgId: string, 
    infoText: string, 
    proofUrl?: string
): Promise<void> => {
    const org = await db.getOrganizationById(orgId);
    if (!org) throw new Error('Organization not found');

    const updates: Partial<Organization> = {
        status: 'PENDING_APPROVAL',
        infoRequestNotes: `[Submitted on ${new Date().toLocaleDateString()}]: ${infoText}`
    };

    if (proofUrl) {
        updates.registrationProofUrl = proofUrl;
    }

    await db.updateOrganization(orgId, updates);
    await db.addLog({
        actor: org.authPersonName,
        action: 'Submitted Additional Information',
        details: `Org ID ${orgId} submitted details: ${infoText}`,
        severity: 'Info',
        organizationId: orgId
    });

    // Update session cache
    const updated = await db.getOrganizationById(orgId);
    if (updated) {
        setStoredOrganization(updated);
    }
};

// Legacy method preserved for compatibility
export const registerOrganizationRequest = async (
    orgDetails: { name: string; type: OrganizationType; email: string; phone: string; authPerson: string; address: string },
    paymentId: string
): Promise<User> => {
    const randomBytes = new Uint8Array(18);
    crypto.getRandomValues(randomBytes);
    const ephemeralPassword = Array.from(randomBytes, b => b.toString(16).padStart(2, '0')).join('');

    const result = await registerPublicOrganization({
        name: orgDetails.name,
        type: orgDetails.type === 'COLLEGE' ? 'COLLEGE' : 'COMPANY',
        email: orgDetails.email,
        phone: orgDetails.phone,
        authPersonName: orgDetails.authPerson,
        authPersonDesignation: 'Administrator',
        address: orgDetails.address,
        city: 'N/A',
        state: 'N/A',
        country: 'India',
        password: ephemeralPassword,
        termsAccepted: true
    });
    return result.user;
};
