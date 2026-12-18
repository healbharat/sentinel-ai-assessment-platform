import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole, Organization } from '../types';
import { 
    getSession, 
    getStoredOrganization, 
    setStoredOrganization,
    login as authLogin, 
    logout as authLogout 
} from '../services/authService';
import { db } from '../services/db';
import { HEAL_BHARAT_ORG_ID, HEAL_BHARAT_ORGANIZATION } from '../services/migrationService';

interface AuthContextType {
    user: User | null;
    organization: Organization | null;
    isLoading: boolean;
    login: (email: string, pass: string) => Promise<void>;
    logout: () => void;
    isAuthenticated: boolean;
    isSuperAdmin: boolean;
    isApprovedOrg: boolean;
    refreshOrganization: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [user, setUser] = useState<User | null>(null);
    const [organization, setOrganization] = useState<Organization | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const refreshOrgData = async (userObj: User | null) => {
        if (!userObj) {
            setOrganization(null);
            setStoredOrganization(null);
            return;
        }

        const orgId = userObj.organizationId || HEAL_BHARAT_ORG_ID;
        try {
            const org = await db.getOrganizationById(orgId);
            if (org) {
                setOrganization(org);
                setStoredOrganization(org);
            } else if (userObj.role === UserRole.SUPER_ADMIN) {
                setOrganization(HEAL_BHARAT_ORGANIZATION);
                setStoredOrganization(HEAL_BHARAT_ORGANIZATION);
            }
        } catch (e) {
            const cached = getStoredOrganization();
            if (cached) setOrganization(cached);
        }
    };

    useEffect(() => {
        const init = async () => {
            const session = getSession();
            if (session) {
                setUser(session);
                const storedOrg = getStoredOrganization();
                if (storedOrg) {
                    setOrganization(storedOrg);
                }
                await refreshOrgData(session);
            }
            setIsLoading(false);
        };
        init();
    }, []);

    // Real-time subscription to the authenticated user's organization
    useEffect(() => {
        if (!user) return;
        const orgId = user.organizationId || HEAL_BHARAT_ORG_ID;
        const unsubscribe = db.subscribeToOrganization(orgId, (liveOrg) => {
            if (liveOrg) {
                setOrganization(liveOrg);
                setStoredOrganization(liveOrg);
            } else if (user.role === UserRole.SUPER_ADMIN) {
                setOrganization(HEAL_BHARAT_ORGANIZATION);
                setStoredOrganization(HEAL_BHARAT_ORGANIZATION);
            }
        });
        return () => unsubscribe();
    }, [user?.id, user?.organizationId, user?.role]);

    const login = async (email: string, pass: string) => {
        setIsLoading(true);
        try {
            const loggedInUser = await authLogin(email, pass);
            setUser(loggedInUser);
            await refreshOrgData(loggedInUser);
        } finally {
            setIsLoading(false);
        }
    };

    const logout = () => {
        authLogout();
        setUser(null);
        setOrganization(null);
    };

    const refreshOrganization = async () => {
        await refreshOrgData(user);
    };

    const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
    
    // An organization is approved if it is Heal Bharat Services internal, or status is APPROVED or ACTIVE
    const isApprovedOrg = isSuperAdmin || 
        organization?.isInternal === true || 
        organization?.id === HEAL_BHARAT_ORG_ID ||
        organization?.status === 'APPROVED' || 
        organization?.status === 'ACTIVE';

    return (
        <AuthContext.Provider value={{ 
            user, 
            organization, 
            isLoading, 
            login, 
            logout, 
            isAuthenticated: !!user,
            isSuperAdmin,
            isApprovedOrg,
            refreshOrganization
        }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
