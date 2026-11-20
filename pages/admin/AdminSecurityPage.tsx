import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { 
  ShieldCheck, Lock, KeyRound, Smartphone, LogOut, 
  CheckCircle2, AlertTriangle, ArrowLeft, Clock, Globe, ShieldAlert 
} from 'lucide-react';
import { getAdminSession, logoutAdmin, revokeAdminSession } from '../../services/adminAuthService';
import { AdminUser } from '../../types';

export const AdminSecurityPage: React.FC = () => {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [mfaEnabled, setMfaEnabled] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const session = getAdminSession();
    if (!session) {
      navigate('/admin/login', { replace: true });
      return;
    }
    setAdmin(session);
    setMfaEnabled(session.mfaEnabled);
  }, [navigate]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleRevokeSession = async () => {
    if (admin?.sessionToken) {
      await revokeAdminSession(admin.sessionToken, admin.name);
      logoutAdmin();
      navigate('/admin/login', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900 selection:bg-blue-100">
      {/* Toast Alert */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-xl shadow-lg flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('/platform-admin')}
              className="p-2 bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 transition-colors"
              title="Return to Platform Admin"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center text-white shadow-xs">
                <ShieldCheck className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <span className="font-bold text-slate-900 text-sm tracking-tight block">Sentinel AI</span>
                <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase block">Administrator Security & MFA</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              {admin?.role || 'SUPER_ADMIN'}
            </span>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 max-w-4xl mx-auto w-full p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Administrator Security & Access Controls</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage multi-factor authentication, active sessions, credential security, and audit checkpoints for {admin?.email}.
          </p>
        </div>

        {/* Security Profile Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5 text-xs">
          <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-slate-100">
            <Lock className="w-4 h-4 text-blue-600" />
            <span>Multi-Factor Authentication (MFA) Status</span>
          </h3>

          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <span className="font-bold text-slate-900 text-xs block">Time-Based One-Time Password (TOTP)</span>
                <span className="text-[11px] text-slate-500">Google Authenticator, Microsoft Authenticator, or 1Password.</span>
                <span className="text-[10px] text-slate-400 block mt-0.5 font-mono">Bound Secret: {admin?.mfaSecretMasked || '••••-••••-1234'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                mfaEnabled ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-600'
              }`}>
                {mfaEnabled ? 'ENFORCED & ACTIVE' : 'DISABLED'}
              </span>
            </div>
          </div>
        </div>

        {/* Active Sessions */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4 text-xs">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
              <Globe className="w-4 h-4 text-blue-600" />
              <span>Current Active Administrator Session</span>
            </h3>
            <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
              ACTIVE NOW
            </span>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 text-xs block">{admin?.name} ({admin?.role})</span>
                <span className="text-[11px] text-slate-500">Token ID: <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-700 font-mono">{admin?.sessionToken?.substring(0, 16) || 'sat_default_session'}...</code></span>
              </div>

              <button
                onClick={handleRevokeSession}
                className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 font-semibold rounded-lg text-xs border border-red-200 flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" /> Revoke Session
              </button>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-slate-400 pt-1">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>Last Activity: {new Date().toLocaleTimeString()}</span>
              </span>
              <span>•</span>
              <span>Session Expiration: 8 Hours (Rolling Renewal)</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default AdminSecurityPage;
