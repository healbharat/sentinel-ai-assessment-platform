import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCandidateAuth } from '../../contexts/CandidateAuthContext';
import { 
    ShieldCheck, 
    LayoutDashboard, 
    BookOpen, 
    Award, 
    Briefcase, 
    Calendar, 
    Gift, 
    FileCheck2, 
    CheckSquare, 
    Bell, 
    User, 
    LifeBuoy, 
    Settings, 
    LogOut, 
    ChevronDown, 
    Menu, 
    X,
    Building2,
    ExternalLink
} from 'lucide-react';
import { CandidateNotification } from '../../types';
import { db } from '../../services/db';

export type CandidatePortalTab = 
    | 'overview' 
    | 'assessments' 
    | 'results' 
    | 'applications' 
    | 'interviews' 
    | 'offers' 
    | 'documents' 
    | 'onboarding' 
    | 'notifications' 
    | 'profile' 
    | 'support' 
    | 'settings';

interface CandidatePortalLayoutProps {
    activeTab: CandidatePortalTab;
    onTabChange: (tab: CandidatePortalTab) => void;
    selectedOrgId?: string;
    onOrgChange?: (orgId: string) => void;
    availableOrganizations?: Array<{ id: string; name: string }>;
    children: React.ReactNode;
}

export const CandidatePortalLayout: React.FC<CandidatePortalLayoutProps> = ({
    activeTab,
    onTabChange,
    selectedOrgId = 'all',
    onOrgChange,
    availableOrganizations = [],
    children
}) => {
    const { candidateProfile, candidateUser, logout } = useCandidateAuth();
    const navigate = useNavigate();

    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [notifications, setNotifications] = useState<CandidateNotification[]>([]);

    useEffect(() => {
        if (!candidateProfile?.uid) return;
        const unsub = db.subscribeToCandidateNotifications(candidateProfile.uid, (list) => {
            setNotifications(list);
        });
        return () => unsub();
    }, [candidateProfile?.uid]);

    const unreadCount = notifications.filter(n => !n.isRead).length;

    const handleLogout = async () => {
        await logout();
        navigate('/candidate/login');
    };

    const handleNotificationClick = async (notif: CandidateNotification) => {
        await db.markCandidateNotificationAsRead(notif.id);
        setNotificationsOpen(false);
        if (notif.targetTab) {
            onTabChange(notif.targetTab as CandidatePortalTab);
        }
    };

    const navItems = [
        { id: 'overview' as CandidatePortalTab, label: 'Overview', icon: LayoutDashboard },
        { id: 'assessments' as CandidatePortalTab, label: 'My Assessments', icon: BookOpen },
        { id: 'results' as CandidatePortalTab, label: 'My Results', icon: Award },
        { id: 'applications' as CandidatePortalTab, label: 'My Applications', icon: Briefcase },
        { id: 'interviews' as CandidatePortalTab, label: 'My Interviews', icon: Calendar },
        { id: 'offers' as CandidatePortalTab, label: 'My Offers', icon: Gift },
        { id: 'documents' as CandidatePortalTab, label: 'Document Verification', icon: FileCheck2 },
        { id: 'onboarding' as CandidatePortalTab, label: 'My Onboarding', icon: CheckSquare },
        { id: 'notifications' as CandidatePortalTab, label: 'Notification Center', icon: Bell, badge: unreadCount },
        { id: 'profile' as CandidatePortalTab, label: 'My Profile', icon: User },
        { id: 'support' as CandidatePortalTab, label: 'Support & Appeals', icon: LifeBuoy },
        { id: 'settings' as CandidatePortalTab, label: 'Account Settings', icon: Settings },
    ];

    return (
        <div className="min-h-screen bg-slate-50 font-sans flex flex-col">
            {/* Top Navigation Bar */}
            <header className="sticky top-0 z-30 bg-white border-b border-slate-200 h-16 flex items-center justify-between px-4 sm:px-6">
                <div className="flex items-center gap-4">
                    {/* Mobile Hamburger */}
                    <button 
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                    >
                        {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
                    </button>

                    {/* Logo & Brand */}
                    <Link to="/candidate/dashboard" className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div className="flex flex-col">
                            <span className="text-base font-bold text-slate-900 leading-tight">
                                Sentinel<span className="text-blue-600">AI</span>
                            </span>
                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                Candidate Portal 360°
                            </span>
                        </div>
                    </Link>

                    {/* Organization Switcher Dropdown (Multi-Tenant Isolation) */}
                    {availableOrganizations.length > 0 && onOrgChange && (
                        <div className="hidden sm:flex items-center gap-2 ml-4 pl-4 border-l border-slate-200">
                            <Building2 className="w-4 h-4 text-slate-400" />
                            <select
                                value={selectedOrgId}
                                onChange={(e) => onOrgChange(e.target.value)}
                                className="bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                            >
                                <option value="all">All Organizations ({availableOrganizations.length})</option>
                                {availableOrganizations.map(org => (
                                    <option key={org.id} value={org.id}>{org.name}</option>
                                ))}
                            </select>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-3">
                    {/* Notifications Center Bell with Unread Badge */}
                    <div className="relative">
                        <button
                            onClick={() => setNotificationsOpen(!notificationsOpen)}
                            className="p-2 text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 relative transition-colors"
                            title="Notifications"
                        >
                            <Bell className="w-5 h-5" />
                            {unreadCount > 0 && (
                                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center animate-pulse">
                                    {unreadCount}
                                </span>
                            )}
                        </button>

                        {/* Notifications Dropdown Panel */}
                        {notificationsOpen && (
                            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl py-3 z-50">
                                <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Notifications</h3>
                                        {unreadCount > 0 && (
                                            <span className="text-[10px] font-semibold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-200">
                                                {unreadCount} unread
                                            </span>
                                        )}
                                    </div>
                                    <button 
                                        onClick={() => onTabChange('notifications')}
                                        className="text-[11px] font-semibold text-blue-600 hover:underline"
                                    >
                                        View All
                                    </button>
                                </div>

                                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                                    {notifications.length === 0 ? (
                                        <div className="p-6 text-center text-xs text-slate-400">
                                            No notifications right now.
                                        </div>
                                    ) : (
                                        notifications.slice(0, 5).map(n => (
                                            <div
                                                key={n.id}
                                                onClick={() => handleNotificationClick(n)}
                                                className={`p-3.5 hover:bg-slate-50 cursor-pointer transition-colors ${!n.isRead ? 'bg-blue-50/40' : ''}`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <h4 className="text-xs font-bold text-slate-900">{n.title}</h4>
                                                    <span className="text-[10px] text-slate-400 flex-shrink-0">
                                                        {new Date(n.createdAt).toLocaleDateString()}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                                                    {n.message}
                                                </p>
                                                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                                                    <span>{n.organizationName}</span>
                                                    {!n.isRead && <span className="text-blue-600 font-semibold">• Unread</span>}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Candidate User Profile Chip & Logout */}
                    <div className="flex items-center gap-2.5 pl-3 border-l border-slate-200">
                        <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center border border-blue-200">
                            {String(candidateProfile?.name || candidateUser?.email || 'C').charAt(0).toUpperCase()}
                        </div>
                        <div className="hidden md:flex flex-col text-left">
                            <span className="text-xs font-bold text-slate-900 leading-tight">
                                {candidateProfile?.name || 'Candidate'}
                            </span>
                            <span className="text-[10px] text-slate-400 truncate max-w-[140px]">
                                {candidateProfile?.email || candidateUser?.email}
                            </span>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors ml-1"
                            title="Sign Out"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </header>

            {/* Layout Body */}
            <div className="flex-1 flex overflow-hidden">
                {/* Desktop & Mobile Sidebar */}
                <aside className={`
                    fixed lg:static inset-y-0 left-0 z-20 w-64 bg-white border-r border-slate-200 flex flex-col justify-between py-4
                    transition-transform duration-200 ease-in-out lg:translate-x-0
                    ${mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}
                `}>
                    <div className="px-3 space-y-1 overflow-y-auto">
                        <div className="px-3 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Lifecycle Journey
                        </div>
                        {navItems.map((item) => {
                            const Icon = item.icon;
                            const isActive = activeTab === item.id;
                            return (
                                <button
                                    key={item.id}
                                    onClick={() => {
                                        onTabChange(item.id);
                                        setMobileMenuOpen(false);
                                    }}
                                    className={`
                                        w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all
                                        ${isActive 
                                            ? 'bg-blue-50 text-blue-700 border border-blue-200 shadow-2xs' 
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}
                                    `}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                                        <span>{item.label}</span>
                                    </div>
                                    {Boolean(item.badge && item.badge > 0) && (
                                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-600 text-white">
                                            {item.badge}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Bottom Sidebar Box */}
                    <div className="px-4 pt-4 border-t border-slate-100">
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-600">
                            <span className="text-[11px] font-bold text-slate-900 block">Single Candidate Identity</span>
                            <span className="text-[10px] text-slate-400 block mt-0.5">
                                Verified UID: <span className="font-mono text-slate-600">{candidateProfile?.uid?.slice(0, 10) || 'auth'}...</span>
                            </span>
                        </div>
                    </div>
                </aside>

                {/* Main Content Area */}
                <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
                    <div className="max-w-7xl mx-auto">
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
};
