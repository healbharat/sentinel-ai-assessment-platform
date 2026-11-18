import { db } from './firebase';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { Organization, User, UserRole, OrganizationQuota } from '../types';

export const HEAL_BHARAT_ORG_ID = 'org_heal_bharat';
export const HEAL_BHARAT_ORG_NAME = 'Heal Bharat Services';

export const HEAL_BHARAT_DEFAULT_QUOTA: OrganizationQuota = {
    assessmentLimit: 999999,
    candidateLimit: 999999,
    staffLimit: 999999,
    liveProctoring: true,
    customBranding: true,
};

export const HEAL_BHARAT_ORGANIZATION: Organization = {
    id: HEAL_BHARAT_ORG_ID,
    name: HEAL_BHARAT_ORG_NAME,
    type: 'INTERNAL',
    email: 'admin@sentinel.ai',
    phone: '+91-9876543210',
    address: 'Heal Bharat Services Enterprise Center, New Delhi, India',
    city: 'New Delhi',
    state: 'Delhi',
    country: 'India',
    website: 'https://healbharat.org',
    authPersonName: 'Super Admin',
    authPersonDesignation: 'Head of Operations',
    registrationNumber: 'HBS-INTERNAL-001',
    status: 'APPROVED',
    plan: 'INTERNAL_UNLIMITED',
    isInternal: true,
    createdAt: '2023-01-01T00:00:00.000Z',
    approvedAt: '2023-01-01T00:00:00.000Z',
    quota: HEAL_BHARAT_DEFAULT_QUOTA
};

export const HEAL_BHARAT_ADMIN_USER: User & { password?: string } = {
    id: 'admin',
    name: 'Super Admin',
    email: 'admin@sentinel.ai',
    role: UserRole.SUPER_ADMIN,
    organizationId: HEAL_BHARAT_ORG_ID,
    avatarUrl: 'https://ui-avatars.com/api/?name=Super+Admin&background=2563eb&color=fff',
    password: 'password123'
};

/**
 * Ensures Heal Bharat Services organization and administrative accounts exist.
 * This runs automatically and idempotently. It never overwrites customized data.
 */
export const ensureHealBharatOrganization = async (): Promise<Organization> => {
    try {
        const orgRef = doc(db, 'organizations', HEAL_BHARAT_ORG_ID);
        const orgSnap = await getDoc(orgRef);

        if (!orgSnap.exists()) {
            await setDoc(orgRef, HEAL_BHARAT_ORGANIZATION);
            console.log('[Migration] Initialized Heal Bharat Services internal organization.');
        }

        // Ensure user record is updated with organizationId
        const userRef = doc(db, 'users', 'admin');
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
            await setDoc(userRef, HEAL_BHARAT_ADMIN_USER);
            console.log('[Migration] Created initial Super Admin account for Heal Bharat Services.');
        } else {
            const data = userSnap.data();
            if (!data.organizationId) {
                await updateDoc(userRef, { organizationId: HEAL_BHARAT_ORG_ID });
            }
        }
    } catch (err) {
        console.warn('[Migration] Note: Running with local/offline fallback if Firestore is unreachable:', err);
    }

    return HEAL_BHARAT_ORGANIZATION;
};

/**
 * Helper to determine whether an entity belongs to a specific tenant.
 * - Legacy data without an organizationId is safely attributed to Heal Bharat Services.
 * - External organizations only match when organizationId explicitly matches their tenant ID.
 */
export const belongsToTenant = (
    item: { organizationId?: string },
    currentOrgId: string | undefined,
    isSuperAdmin: boolean = false
): boolean => {
    // Super admin has full platform visibility across all tenant and legacy records
    if (isSuperAdmin) {
        return true;
    }

    const itemOrgId = item.organizationId || HEAL_BHARAT_ORG_ID;

    // For Heal Bharat Services, items with no orgId or org_heal_bharat match
    if (currentOrgId === HEAL_BHARAT_ORG_ID) {
        return itemOrgId === HEAL_BHARAT_ORG_ID;
    }

    // For external tenants, must strictly match their organizationId
    return Boolean(currentOrgId && item.organizationId === currentOrgId);
};
