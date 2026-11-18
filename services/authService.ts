import { User, UserRole, Organization, OrganizationType, OrganizationStatus, OrganizationPlan } from '../types';
import { db } from './db';
import { 
    HEAL_BHARAT_ORG_ID, 
    HEAL_BHARAT_ORGANIZATION, 
    HEAL_BHARAT_ADMIN_USER,
    ensureHealBharatOrganization 
} from './migrationService';

const SESSION_KEY = 'sentinel_session';
const ORG_SESSION_KEY = 'sentinel_org_session';

// Initialize Mock Users in DB if not present and ensure Heal Bharat Services is active
const seedUsers = async () => {
    try {
        await ensureHealBharatOrganization();
        const users = await db.getUsers();
        if (users.length === 0) {
            await db.addUser({
                id: 'admin',
                name: 'Super Admin',
                email: 'admin@sentinel.ai',
                role: UserRole.SUPER_ADMIN,
                organizationId: HEAL_BHARAT_ORG_ID,
                avatarUrl: 'https://ui-avatars.com/api/?name=Super+Admin&background=2563eb&color=fff',
                // @ts-ignore
                password: 'password123'
            });
        }
    } catch (e) {
        console.warn('Initialization error in authService:', e);
    }
};

seedUsers();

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
    await new Promise(resolve => setTimeout(resolve, 300));

    const cleanInput = (email || '').trim().toLowerCase();
    const cleanPassword = (password || '').trim();
    const isSuperAdmin = (cleanInput === 'admin@sentinel.ai' || cleanInput === 'admin') && cleanPassword === 'password123';

    // 1. Guaranteed Super Admin Login (Offline & Online Safe)
    if (isSuperAdmin) {
        const { password: _, ...safeUser } = HEAL_BHARAT_ADMIN_USER;
        localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
        localStorage.setItem(ORG_SESSION_KEY, JSON.stringify(HEAL_BHARAT_ORGANIZATION));
        
        // Background sync to Firestore without blocking user login
        ensureHealBharatOrganization().catch(() => {});
        return safeUser;
    }

    // 2. Organization / Standard User Login via Database
    try {
        // Ensure database is initialized in background
        ensureHealBharatOrganization().catch(() => {});

        const users = await db.getUsers() as any[];
        const user = users.find((u: any) => {
            const userEmail = (u.email || '').trim().toLowerCase();
            const username = (u.username || u.id || '').trim().toLowerCase();
            return (userEmail === cleanInput || username === cleanInput);
        });

        if (user && (user.password === password || user.password === cleanPassword)) {
            const { password: _, ...safeUser } = user;

            // Default or migrate legacy user without organizationId to Heal Bharat Services
            if (!safeUser.organizationId) {
                safeUser.organizationId = HEAL_BHARAT_ORG_ID;
            }

            let org: Organization | null = null;
            if (safeUser.organizationId) {
                try {
                    org = await db.getOrganizationById(safeUser.organizationId);
                } catch {
                    // Fallback
                }
            }

            // If user is super admin, guarantee Heal Bharat org is attached
            if (safeUser.role === UserRole.SUPER_ADMIN && !org) {
                org = HEAL_BHARAT_ORGANIZATION;
            }

            localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
            if (org) {
                localStorage.setItem(ORG_SESSION_KEY, JSON.stringify(org));
            }

            return safeUser;
        }
    } catch (dbErr) {
        console.warn('Database user lookup error:', dbErr);
    }

    throw new Error('Invalid credentials');
};

export const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(ORG_SESSION_KEY);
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
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Validate email does not conflict with existing user
    const users = await db.getUsers();
    if (users.some(u => u.email.toLowerCase() === form.email.trim().toLowerCase())) {
        throw new Error('An account with this official email already exists. Please sign in instead.');
    }

    const orgId = 'org_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 5);
    const userId = 'user_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 5);

    // Initial role based on Organization Category
    let userRole = UserRole.ORG_ADMIN;
    if (form.type === 'COMPANY') userRole = UserRole.COMPANY_HR;
    else if (form.type === 'COLLEGE') userRole = UserRole.COLLEGE_ADMIN;
    else if (form.type === 'TRAINING_CENTER') userRole = UserRole.TRAINER;

    const newOrg: Organization = {
        id: orgId,
        name: form.name.trim(),
        type: form.type,
        email: form.email.trim(),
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
        logoUrl: form.logoUrl || '',
        status: 'PENDING_APPROVAL',
        plan: 'STARTER',
        createdAt: new Date().toISOString(),
        quota: {
            assessmentLimit: 100,
            candidateLimit: 250,
            staffLimit: 3,
            liveProctoring: false,
            customBranding: false
        }
    };

    const newAdminUser: User = {
        id: userId,
        name: form.authPersonName.trim(),
        email: form.email.trim(),
        role: userRole,
        organizationId: orgId,
        avatarUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(form.authPersonName)}&background=4f46e5&color=fff`
    };

    // Store in DB
    await db.addOrganization(newOrg);
    await db.addUser({ ...newAdminUser, password: form.password } as any);

    // Record Audit Log
    await db.addLog({
        actor: 'Public Portal',
        action: 'Public Organization Registration',
        details: `Organization: ${newOrg.name} (${newOrg.type}) registered by ${newOrg.authPersonName} (${newOrg.email}). Status: PENDING_APPROVAL`,
        severity: 'Info',
        organizationId: orgId
    });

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
        password: 'password123',
        termsAccepted: true
    });
    return result.user;
};
