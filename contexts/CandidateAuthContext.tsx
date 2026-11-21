import React, { createContext, useContext, useState, useEffect } from 'react';
import { auth } from '../services/firebase';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { CandidateAccountProfile } from '../types';
import { 
    loginCandidate, 
    registerCandidate, 
    logoutCandidate, 
    sendCandidatePasswordReset, 
    resendCandidateVerification, 
    getCachedCandidateProfile,
    RegisterCandidateParams 
} from '../services/candidateAuthService';
import { db } from '../services/db';
import { candidatePortalService } from '../services/candidatePortalService';

interface CandidateAuthContextType {
    candidateUser: FirebaseUser | null;
    candidateProfile: CandidateAccountProfile | null;
    isLoading: boolean;
    login: (email: string, pass: string) => Promise<CandidateAccountProfile>;
    register: (params: RegisterCandidateParams) => Promise<CandidateAccountProfile>;
    logout: () => Promise<void>;
    sendPasswordReset: (email: string) => Promise<void>;
    resendVerification: () => Promise<void>;
    refreshProfile: () => Promise<void>;
}

const CandidateAuthContext = createContext<CandidateAuthContextType | undefined>(undefined);

export const CandidateAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [candidateUser, setCandidateUser] = useState<FirebaseUser | null>(null);
    const [candidateProfile, setCandidateProfile] = useState<CandidateAccountProfile | null>(() => getCachedCandidateProfile());
    const [isLoading, setIsLoading] = useState(true);

    const loadProfile = async (uid: string, email?: string | null, displayName?: string | null) => {
        try {
            let prof = await db.getCandidateAccount(uid);
            if (!prof && email) {
                prof = {
                    uid,
                    name: displayName || email.split('@')[0],
                    email: email.toLowerCase(),
                    emailVerified: auth.currentUser?.emailVerified || false,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString()
                };
                await db.saveCandidateAccount(prof);
            }
            if (prof) {
                setCandidateProfile(prof);
                // Background sync matching invitations to assignments
                candidatePortalService.syncCandidateAssignments(uid, prof.email, prof.name).catch(e => 
                    console.warn("Assignment sync background warn:", e)
                );
            }
        } catch (e) {
            console.error("Error loading candidate profile:", e);
        }
    };

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            setCandidateUser(user);
            if (user) {
                await loadProfile(user.uid, user.email, user.displayName);
            } else {
                setCandidateProfile(null);
            }
            setIsLoading(false);
        });

        return () => unsubscribe();
    }, []);

    const login = async (email: string, pass: string) => {
        setIsLoading(true);
        try {
            const profile = await loginCandidate(email, pass);
            setCandidateProfile(profile);
            candidatePortalService.syncCandidateAssignments(profile.uid, profile.email, profile.name).catch(e =>
                console.warn("Background sync warning on login:", e)
            );
            return profile;
        } finally {
            setIsLoading(false);
        }
    };

    const register = async (params: RegisterCandidateParams) => {
        setIsLoading(true);
        try {
            const profile = await registerCandidate(params);
            setCandidateProfile(profile);
            candidatePortalService.syncCandidateAssignments(profile.uid, profile.email, profile.name).catch(e =>
                console.warn("Background sync warning on register:", e)
            );
            return profile;
        } finally {
            setIsLoading(false);
        }
    };

    const logout = async () => {
        await logoutCandidate();
        setCandidateUser(null);
        setCandidateProfile(null);
    };

    const sendPasswordReset = async (email: string) => {
        await sendCandidatePasswordReset(email);
    };

    const resendVerification = async () => {
        await resendCandidateVerification();
    };

    const refreshProfile = async () => {
        if (candidateUser) {
            await loadProfile(candidateUser.uid, candidateUser.email, candidateUser.displayName);
        }
    };

    return (
        <CandidateAuthContext.Provider value={{
            candidateUser,
            candidateProfile,
            isLoading,
            login,
            register,
            logout,
            sendPasswordReset,
            resendVerification,
            refreshProfile
        }}>
            {children}
        </CandidateAuthContext.Provider>
    );
};

export const useCandidateAuth = () => {
    const context = useContext(CandidateAuthContext);
    if (!context) {
        throw new Error('useCandidateAuth must be used within a CandidateAuthProvider');
    }
    return context;
};
