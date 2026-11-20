import React from 'react';
import { 
  LayoutDashboard, Building2, Award, DollarSign, Users, 
  ShieldCheck, AlertTriangle, Activity, RefreshCw, Sparkles, 
  FileText, Mail, HelpCircle, Database, BarChart3, ShieldAlert, 
  Settings, LogOut, ChevronRight, KeyRound
} from 'lucide-react';
import { AdminRole } from '../../types';

export type AdminModuleTab = 
  | 'overview'
  | 'organizations'
  | 'subscriptions'
  | 'billing'
  | 'users'
  | 'security'
  | 'emergency'
  | 'monitoring'
  | 'updates'
  | 'ai'
  | 'assessments'
  | 'notifications'
  | 'support'
  | 'data'
  | 'analytics'
  | 'audit'
  | 'settings';

interface AdminSidebarProps {
  activeTab: AdminModuleTab;
  onSelectTab: (tab: AdminModuleTab) => void;
  adminRole: AdminRole;
  onLogout: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab,
  onSelectTab,
  adminRole,
  onLogout
}) => {
  const navSections: Array<{
    title: string;
    items: Array<{ id: AdminModuleTab; label: string; icon: React.FC<{ className?: string }> }>;
  }> = [
    {
      title: 'Governance & Core',
      items: [
        { id: 'overview', label: 'Executive Cockpit', icon: LayoutDashboard },
        { id: 'organizations', label: 'Organizations & Dossiers', icon: Building2 },
        { id: 'subscriptions', label: 'Plans & Subscriptions', icon: Award },
        { id: 'billing', label: 'Billing & Invoices', icon: DollarSign },
        { id: 'users', label: 'Users & Permissions', icon: Users }
      ]
    },
    {
      title: 'Security & Operations',
      items: [
        { id: 'security', label: 'Security Center (SOC)', icon: ShieldCheck },
        { id: 'emergency', label: 'Emergency Controls', icon: AlertTriangle },
        { id: 'monitoring', label: 'Platform Health Telemetry', icon: Activity },
        { id: 'updates', label: 'Software Updates & CI/CD', icon: RefreshCw },
        { id: 'ai', label: 'AI Service & Quotas', icon: Sparkles }
      ]
    },
    {
      title: 'Services & Support',
      items: [
        { id: 'assessments', label: 'Assessment Operations', icon: FileText },
        { id: 'notifications', label: 'Emails & Announcements', icon: Mail },
        { id: 'support', label: 'Support & Tickets', icon: HelpCircle },
        { id: 'data', label: 'Data & Backups', icon: Database }
      ]
    },
    {
      title: 'Analytics & Settings',
      items: [
        { id: 'analytics', label: 'Business Analytics', icon: BarChart3 },
        { id: 'audit', label: 'Audit Trail Records', icon: ShieldAlert },
        { id: 'settings', label: 'Platform Configuration', icon: Settings }
      ]
    }
  ];

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 border-r border-slate-800 select-none">
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <span className="font-bold text-white text-xs tracking-tight block">Sentinel AI</span>
            <span className="text-[10px] text-blue-400 font-semibold uppercase tracking-wider block">Super Admin 360°</span>
          </div>
        </div>

        <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-300 border border-slate-700">
          v2.4
        </span>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {navSections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            <span className="px-2.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
              {section.title}
            </span>

            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    isActive 
                      ? 'bg-blue-600 text-white font-semibold shadow-xs' 
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5 opacity-70" />}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Admin User Footer */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40 space-y-2">
        <div className="flex items-center justify-between px-1">
          <div className="min-w-0">
            <span className="text-[11px] font-bold text-white block truncate">Heal Bharat Services</span>
            <span className="text-[10px] text-blue-400 font-semibold block">{adminRole}</span>
          </div>
          <button
            onClick={onLogout}
            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
            title="Secure Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default AdminSidebar;
