import React, { useState } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { ShieldCheck, KeyRound, ArrowRight, AlertCircle, Lock, RefreshCw } from 'lucide-react';
import { verifyAdminMfa } from '../../services/adminAuthService';

export const AdminMfaPage: React.FC = () => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const adminInfo = location.state?.admin || {
    name: 'Super Admin',
    email: 'support.sentinelai@gmail.com',
    role: 'SUPER_ADMIN'
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await verifyAdminMfa(code);
      navigate('/platform-admin', { replace: true });
    } catch (err: any) {
      setError(err.message || 'MFA verification failed. Please check your authenticator code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between font-sans selection:bg-blue-100 selection:text-blue-900">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center text-white shadow-xs">
              <ShieldCheck className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <span className="font-bold text-slate-900 text-sm tracking-tight block">Sentinel AI</span>
              <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase block">Platform Security</span>
            </div>
          </Link>
          <Link to="/admin/login" className="text-xs font-semibold text-slate-500 hover:text-slate-800">
            Cancel & Return to Login
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 my-8">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
            <div className="space-y-2 text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                <span>TWO-FACTOR AUTHENTICATION</span>
              </div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Enter MFA Verification Code
              </h1>
              <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                Enter the 6-digit cryptographic verification code from your Authenticator app for <strong className="text-slate-800">{adminInfo.email}</strong>.
              </p>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2.5 animate-in fade-in">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-semibold block">Verification Failed</span>
                  <span>{error}</span>
                </div>
              </div>
            )}

            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider text-center">
                  6-Digit Verification Code
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    maxLength={6}
                    autoFocus
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="123456"
                    className="w-full py-3 text-center tracking-[0.5em] font-mono text-xl font-bold bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
                  />
                </div>
                <p className="text-[11px] text-slate-400 text-center mt-2">
                  Test TOTP codes: <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700 font-mono">123456</code> or <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700 font-mono">888999</code>
                </p>
              </div>

              <button
                type="submit"
                disabled={loading || code.length !== 6}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-black text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? 'Validating Token...' : (
                  <>
                    <span>Verify & Enter Platform Admin</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 text-center text-xs text-slate-400">
              <span>Need help? Contact the Platform Owner for emergency MFA reset.</span>
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-400">
        <span>Sentinel AI Security Mesh • Zero-Trust Administrative Gateway</span>
      </footer>
    </div>
  );
};

export default AdminMfaPage;
