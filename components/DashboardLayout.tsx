import React, { useState } from 'react';
import { useNavigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import {
    LayoutDashboard,
    FileText,
    Users,
    Database,
    BarChart3,
    ShieldAlert,
    Settings,
    LogOut,
    Menu,
    X,
    Briefcase,
    MessageSquare,
    Calendar,
    FolderGit2,
    Star,
    ShieldCheck,
    GraduationCap,
    Building2,
    BookOpen,
    ChevronRight,
    Search,
    Bell,
    ExternalLink,
    Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { HEAL_BHARAT_ORG_ID, HEAL_BHARAT_ORG_NAME } from '../services/migrationService';

export const DashboardLayout: React.FC = () => {
    const { user, organization, isSuperAdmin, logout } = useAuth();
    const { settings } = useSettings();
    const navigate = useNavigate();
    const location = useLocation();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    if (!user) return null;

    const orgType = organization?.type || (isSuperAdmin ? 'INTERNAL' : 'COMPANY');
    const isInternal = organization?.id === HEAL_BHARAT_ORG_ID || organization?.isInternal || isSuperAdmin;
    const orgDisplayName = isInternal 
        ? HEAL_BHARAT_ORG_NAME 
        : (organization?.name || settings.orgName || 'Sentinel AI');

    // Contextual navigation items tailored to organization category
    const getNavItems = () => {
        const baseItems = [];

        // Platform Admin entry for Super Admin
        if (isSuperAdmin) {
            baseItems.push({
                label: 'Platform Admin',
                path: '/platform-admin',
                icon: ShieldCheck,
                badge: 'Super Admin',
                highlight: true
            });
        }

        if (orgType === 'COLLEGE') {
            baseItems.push(
                { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
                { label: 'Examinations', path: '/create-assessment', icon: FileText },
                { label: 'Students', path: '/candidates', icon: Users },
                { label: 'Submissions', path: '/task-submissions', icon: FolderGit2 },
                { label: 'Interviews & Vivas', path: '/interviews', icon: Calendar },
                { label: 'Student Verifications', path: '/verification', icon: Briefcase },
                { label: 'Academic Question Bank', path: '/question-bank', icon: Database },
                { label: 'Department Feedback', path: '/reviews', icon: MessageSquare },
                { label: 'Audit Logs', path: '/audit-logs', icon: ShieldAlert },
                { label: 'Settings', path: '/settings', icon: Settings }
            );
        } else if (orgType === 'TRAINING_CENTER') {
            baseItems.push(
                { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
                { label: 'Skill Assessments', path: '/create-assessment', icon: FileText },
                { label: 'Student Batches', path: '/candidates', icon: Users },
                { label: 'Project Submissions', path: '/task-submissions', icon: FolderGit2 },
                { label: 'Mock Interviews', path: '/interviews', icon: Calendar },
                { label: 'Placement Reviews', path: '/internship-reviews', icon: Star },
                { label: 'Certification Bank', path: '/question-bank', icon: Database },
                { label: 'Student Feedback', path: '/reviews', icon: MessageSquare },
                { label: 'Audit Logs', path: '/audit-logs', icon: ShieldAlert },
                { label: 'Settings', path: '/settings', icon: Settings }
            );
        } else {
            // Corporate / Internal Heal Bharat Services
            baseItems.push(
                { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
                { label: 'Assessments', path: '/create-assessment', icon: FileText },
                { label: 'Candidates', path: '/candidates', icon: Users },
                { label: 'Submissions', path: '/task-submissions', icon: FolderGit2 },
                { label: 'Interviews', path: '/interviews', icon: Calendar },
                { label: 'Onboarding', path: '/verification', icon: Briefcase },
                { label: 'Internship Reviews', path: '/internship-reviews', icon: Star },
                { label: 'Question Bank', path: '/question-bank', icon: Database },
                { label: 'Feedback', path: '/reviews', icon: MessageSquare },
                { label: 'Audit Logs', path: '/audit-logs', icon: ShieldAlert },
                { label: 'Setup Wizard', path: '/onboarding-wizard', icon: Sparkles },
                { label: 'Settings', path: '/settings', icon: Settings }
            );
        }

        return baseItems;
    };

    const navItems = getNavItems();

    // Determine current page title
    const getCurrentPageTitle = () => {
        const currentItem = navItems.find(item => item.path === location.pathname);
        if (currentItem) return currentItem.label;
        if (location.pathname.startsWith('/result-details')) return 'Assessment Report';
        return 'Dashboard';
    };

    const SidebarContent = () => (
        <div className="flex flex-col h-full bg-white text-slate-800 border-r border-slate-200">
            {/* Top Brand Header */}
            <div className="px-5 py-5 border-b border-slate-100 flex items-center justify-between">
                <div 
                    onClick={() => navigate('/dashboard')} 
                    className="flex items-center gap-3 cursor-pointer group"
                >
                    <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                        <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                            <span className="font-bold text-slate-900 text-base leading-tight">Sentinel</span>
                            <span className="font-black text-blue-600 text-base leading-tight">AI</span>
                        </div>
                        <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider block truncate">
                            Enterprise Platform
                        </span>
                    </div>
                </div>
            </div>

            {/* Active Workspace Identifier Card */}
            <div className="p-3 mx-3 my-3 bg-slate-50 rounded-xl border border-slate-200/80">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs flex-shrink-0">
                        {String(orgDisplayName || 'S').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-900 truncate leading-tight">
                            {orgDisplayName}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="text-[10px] font-medium text-slate-500">
                                {isInternal ? 'Internal Workspace' : (organization?.type || 'Tenant')}
                            </span>
                            <span className="text-[9px] font-bold text-teal-700 bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200/60">
                                {organization?.plan || (isInternal ? 'Unlimited' : 'Active')}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Navigation Menu */}
            <nav className="flex-1 px-3 py-2 space-y-1 overflow-y-auto">
                <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Menu
                </p>
                {navItems.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                        <button
                            key={item.path}
                            onClick={() => {
                                navigate(item.path);
                                setIsMobileMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all duration-150 group text-left ${
                                isActive
                                    ? 'bg-blue-50 text-blue-700 font-bold border-l-2 border-blue-600 shadow-xs'
                                    : item.highlight
                                    ? 'text-blue-700 bg-blue-50/60 hover:bg-blue-50'
                                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex items-center gap-2.5 min-w-0">
                                <item.icon className={`w-4 h-4 flex-shrink-0 transition-colors ${
                                    isActive ? 'text-blue-600' : 'text-slate-400 group-hover:text-slate-600'
                                }`} />
                                <span className="truncate">{item.label}</span>
                            </div>
                            {item.badge && (
                                <span className="text-[9px] font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-full flex-shrink-0">
                                    {item.badge}
                                </span>
                            )}
                        </button>
                    );
                })}
            </nav>

            {/* Footer User Profile Card */}
            <div className="p-3 border-t border-slate-200 bg-slate-50/50">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <img 
                            src={user.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'User')}&background=E2E8F0&color=0F172A`} 
                            alt={user.name || 'User'} 
                            className="w-8 h-8 rounded-full border border-slate-200 flex-shrink-0 object-cover" 
                        />
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-800 truncate leading-tight">
                                {user.name}
                            </p>
                            <p className="text-[10px] text-slate-500 truncate capitalize">
                                {user.role?.toLowerCase().replace(/_/g, ' ')}
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={logout}
                        className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors"
                        title="Sign Out"
                    >
                        <LogOut className="w-4 h-4" />
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900">
            {/* Desktop Left Sidebar */}
            <aside className="hidden md:flex flex-col w-64 bg-white flex-shrink-0 border-r border-slate-200 z-20 h-screen sticky top-0">
                <SidebarContent />
            </aside>

            {/* Mobile Header */}
            <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b border-slate-200 z-30 flex items-center px-4 justify-between shadow-xs">
                <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
                        <ShieldCheck className="w-4 h-4" />
                    </div>
                    <span className="font-bold text-slate-900 text-sm truncate max-w-[200px]">
                        {orgDisplayName}
                    </span>
                </div>
                <button 
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} 
                    className="text-slate-700 p-2 hover:bg-slate-100 rounded-lg"
                    aria-label="Toggle Navigation"
                >
                    {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                </button>
            </div>

            {/* Mobile Sidebar Overlay */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="md:hidden fixed inset-0 bg-slate-900/30 backdrop-blur-xs z-40"
                        onClick={() => setIsMobileMenuOpen(false)}
                    >
                        <motion.div
                            initial={{ x: '-100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '-100%' }}
                            transition={{ type: 'tween', duration: 0.2 }}
                            className="w-72 h-full bg-white shadow-xl"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <SidebarContent />
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Main Application Content Area */}
            <div className="flex-1 min-w-0 flex flex-col pt-16 md:pt-0">
                <main className="flex-1 min-w-0 overflow-auto">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};
