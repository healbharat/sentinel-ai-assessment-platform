import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Mail, ArrowRight, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';
import { db } from '../../services/db';

export const AdminForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Record audit log for recovery attempt
      await db.addLog({
        actor: email,
        action: 'Administrator Password Reset Requested',
        details: `Password recovery dispatch initiated for administrator ${email}`,
        severity: 'Warning'
      });
      setSubmitted(true);
    } catch {
      setSubmitted(true);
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
              <span className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase block">Identity Recovery</span>
            </div>
          </Link>
          <Link to="/admin/login" className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Admin Sign In
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 my-8">
        <div className="w-full max-w-md space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-6">
            {submitted ? (
              <div className="text-center space-y-4">
                <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl border border-emerald-100 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">Recovery Instructions Dispatched</h2>
                <p className="text-xs text-slate-500 leading-relaxed">
                  If <strong className="text-slate-800">{email}</strong> corresponds to an active platform administrator, encrypted recovery instructions and a single-use token have been queued to your authorized email address.
                </p>
                <div className="pt-2">
                  <Link
                    to="/admin/login"
                    className="inline-flex items-center justify-center w-full py-2.5 px-4 bg-slate-900 hover:bg-black text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
                  >
                    Return to Administrator Login
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2 text-center">
                  <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                    Recover Admin Access
                  </h1>
                  <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                    Enter your verified administrator email address to receive secure identity verification instructions.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5 uppercase tracking-wider">
                      Administrator Email
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="support.sentinelai@gmail.com"
                        className="w-full pl-10 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 bg-slate-900 hover:bg-black text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {loading ? 'Transmitting Request...' : (
                      <>
                        <span>Send Recovery Dispatch</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-400">
        <span>Sentinel AI Security Governance • Zero-Trust Password Vault</span>
      </footer>
    </div>
  );
};

export default AdminForgotPasswordPage;
