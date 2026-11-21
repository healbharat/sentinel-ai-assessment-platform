import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useCandidateAuth } from '../../contexts/CandidateAuthContext';
import { ShieldCheck } from 'lucide-react';

export const RequireCandidateAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { candidateUser, candidateProfile, isLoading } = useCandidateAuth();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center font-sans">
                <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"></div>
                <div className="flex items-center gap-2 text-slate-700 font-semibold text-sm">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                    <span>Verifying candidate credentials...</span>
                </div>
                <span className="text-xs text-slate-400 mt-1">Sentinel AI Single Identity Gateway</span>
            </div>
        );
    }

    if (!candidateUser && !candidateProfile) {
        return <Navigate to="/candidate/login" state={{ from: location }} replace />;
    }

    return <>{children}</>;
};
