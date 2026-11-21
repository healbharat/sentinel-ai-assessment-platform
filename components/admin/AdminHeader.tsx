import React, { useState } from 'react';
import { 
  Search, Bell, ShieldCheck, Activity, KeyRound, 
  AlertTriangle, CheckCircle2, User, LogOut, ExternalLink, X 
} from 'lucide-react';
import { AdminUser } from '../../types';
import { Link } from 'react-router-dom';

interface AdminHeaderProps {
  admin: AdminUser | null;
  onLogout: () => void;
  maintenanceMode: boolean;
  onSearch: (query: string) => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  admin,
  onLogout,
  maintenanceMode,
  onSearch
}) => {
  const [searchVal, setSearchVal] = useState('');
  const [showNotifications, setShowNotifications] = useState(false);

  const notifications = [
    { id: 1, title: 'New University Registered', text: 'Metropolitan University submitted documents for verification.', time: '12m ago', type: 'info' },
    { id: 2, title: 'VisionGuard Integrity Alert', text: 'Candidate cand_902 flagged for consecutive multi-face alerts.', time: '1h ago', type: 'warning' },
    { id: 3, title: 'Invoice Auto-Settled', text: 'INV-2026-002 (₹47,198.82) paid via Bank Wire.', time: '3h ago', type: 'success' }
  ];

  const handleSearchChange = (val: string) => {
    setSearchVal(val);
    onSearch(val);
  };

  return (
    <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shadow-xs">
      {/* Search Input */}
      <div className="relative w-full max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchVal}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="Search organizations, candidates, invoices, tickets..."
          className="w-full pl-9 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
        />
        {searchVal && (
          <button 
            onClick={() => handleSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Maintenance Banner Pill */}
        {maintenanceMode && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 animate-pulse">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            <span>MAINTENANCE MODE ACTIVE</span>
          </div>
        )}

        {/* Health Telemetry Pill */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
          <span>Systems Operational (99.9%)</span>
        </div>

        {/* Notifications Popover Trigger */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg relative transition-colors"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-blue-600 ring-2 ring-white" />
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-slate-200 shadow-xl p-3 z-50 text-xs space-y-2 animate-in fade-in slide-in-from-top-1">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 px-1">
                <span className="font-bold text-slate-900 text-xs">Security & Platform Alerts</span>
                <span className="text-[10px] text-blue-600 font-semibold cursor-pointer">Mark read</span>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {notifications.map(n => (
                  <div key={n.id} className="p-2 rounded-lg bg-slate-50 hover:bg-slate-100/80 transition-colors space-y-0.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 text-[11px]">{n.title}</span>
                      <span className="text-[9px] text-slate-400">{n.time}</span>
                    </div>
                    <p className="text-[10px] text-slate-500 leading-tight">{n.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Admin Profile & Security Link */}
        <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
          <Link
            to="/admin/security"
            className="flex items-center gap-2 p-1 rounded-lg hover:bg-slate-50 transition-colors"
            title="Manage Admin Security & MFA"
          >
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-xs">
              {String(admin?.name || 'A').charAt(0).toUpperCase()}
            </div>
            <div className="hidden md:block text-left text-[11px]">
              <span className="font-bold text-slate-900 block leading-tight">{admin?.name || 'Super Admin'}</span>
              <span className="text-[9px] text-blue-600 font-semibold block uppercase">{admin?.role || 'SUPER_ADMIN'}</span>
            </div>
          </Link>

          <button
            onClick={onLogout}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default AdminHeader;
