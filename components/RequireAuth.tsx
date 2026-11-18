import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
    const { isAuthenticated, isLoading, isApprovedOrg, isSuperAdmin, organization } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white font-sans">
                <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-xs font-black uppercase tracking-[0.3em] text-slate-400">Verifying Sentinel Integrity...</p>
            </div>
        );
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // Strict Tenant Gate: If organization is pending approval, suspended, or rejected, redirect to status portal
    if (!isSuperAdmin && !isApprovedOrg && organization) {
        return <Navigate to="/organization-status" replace />;
    }

    return children;
};
