import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useWorkdayAuth } from '../../contexts/WorkdayAuthContext';
import { ShieldCheck, LogOut, Briefcase, LayoutDashboard, Settings } from 'lucide-react';

export const WorkdayLayout: React.FC = () => {
    const { profile, logout, isLoading } = useWorkdayAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const handleLogout = async () => {
        await logout();
        navigate('/workday/login');
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="flex items-center gap-3 text-slate-600 text-sm">
                    <div className="w-5 h-5 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                    <span>Loading portal...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
            <nav className="bg-white sticky top-0 z-50 border-b border-slate-200 shadow-xs">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between h-16">
                        <div className="flex items-center">
                            <Link to="/workday" className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                                    S
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-slate-900 text-sm">Sentinel AI</span>
                                    <span className="text-slate-300">•</span>
                                    <span className="text-xs font-semibold text-blue-600">Workday</span>
                                </div>
                            </Link>
                            {profile && (
                                <div className="hidden sm:ml-8 sm:flex sm:space-x-1">
                                    {profile.role === 'student' && (
                                        <>
                                            <Link 
                                                to="/workday/student" 
                                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                                    location.pathname === '/workday/student' 
                                                        ? 'bg-blue-50 text-blue-700' 
                                                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                                }`}
                                            >
                                                Dashboard
                                            </Link>
                                            <Link 
                                                to="/workday/jobs" 
                                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                                    location.pathname.startsWith('/workday/jobs') 
                                                        ? 'bg-blue-50 text-blue-700' 
                                                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                                }`}
                                            >
                                                Browse opportunities
                                            </Link>
                                        </>
                                    )}
                                    {profile.role === 'company' && (
                                        <Link 
                                            to="/workday/company" 
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                                location.pathname === '/workday/company' 
                                                    ? 'bg-blue-50 text-blue-700' 
                                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                            }`}
                                        >
                                            Company dashboard
                                        </Link>
                                    )}
                                    {profile.role === 'admin' && (
                                        <Link 
                                            to="/workday/admin" 
                                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                                location.pathname === '/workday/admin' 
                                                    ? 'bg-blue-50 text-blue-700' 
                                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                                            }`}
                                        >
                                            Admin control
                                        </Link>
                                    )}
                                </div>
                            )}
                        </div>
                        <div className="flex items-center gap-4">
                            {profile ? (
                                <div className="flex items-center gap-3">
                                    <div className="hidden md:flex flex-col items-end">
                                        <span className="text-xs font-bold text-slate-900 leading-tight">{profile.name}</span>
                                        <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">{profile.role}</span>
                                    </div>
                                    <div className="w-8 h-8 bg-blue-50 border border-blue-200 rounded-full flex items-center justify-center text-blue-700 font-bold text-xs">
                                        {(profile.name || 'U').charAt(0)}
                                    </div>
                                    <button 
                                        onClick={handleLogout} 
                                        className="text-xs text-slate-600 hover:text-slate-900 hover:bg-slate-100 px-3 py-1.5 rounded-lg font-medium border border-slate-200 transition-colors flex items-center gap-1.5"
                                    >
                                        <LogOut className="w-3.5 h-3.5" />
                                        <span>Sign out</span>
                                    </button>
                                </div>
                            ) : (
                                <Link 
                                    to="/workday/login" 
                                    className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold transition-colors"
                                >
                                    Sign in
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            </nav>

            <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
                <Outlet />
            </main>
        </div>
    );
};
