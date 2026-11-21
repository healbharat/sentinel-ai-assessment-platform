import React, { useState } from 'react';
import { Button } from '../../ui/Button';
import { Settings, Lock, Bell, Shield, CheckCircle2, AlertCircle } from 'lucide-react';
import { useCandidateAuth } from '../../../contexts/CandidateAuthContext';

export const SettingsTab: React.FC = () => {
    const { candidateProfile, sendPasswordReset } = useCandidateAuth();
    const [emailAlerts, setEmailAlerts] = useState(true);
    const [smsAlerts, setSmsAlerts] = useState(false);
    const [resetMsg, setResetMsg] = useState('');

    const handlePasswordReset = async () => {
        if (!candidateProfile?.email) return;
        try {
            await sendPasswordReset(candidateProfile.email);
            setResetMsg(`Password reset link dispatched to ${candidateProfile.email}.`);
        } catch (e: any) {
            setResetMsg(e?.message || 'Error dispatching password reset link.');
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Account Settings</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                    Manage authentication credentials, notification preferences, and privacy controls.
                </p>
            </div>

            {/* Security & Password */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <Lock className="w-4 h-4 text-blue-600" />
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Password & Credentials</h3>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h4 className="text-xs font-bold text-slate-900">Change Password</h4>
                        <p className="text-xs text-slate-500">
                            We will send a secure password reset link to <span className="font-semibold text-slate-700">{candidateProfile?.email}</span>.
                        </p>
                    </div>

                    <Button
                        variant="secondary"
                        size="sm"
                        className="text-xs font-semibold"
                        onClick={handlePasswordReset}
                    >
                        Send Password Reset Link
                    </Button>
                </div>

                {resetMsg && (
                    <div className="p-3 bg-blue-50 text-blue-800 rounded-xl text-xs flex items-center gap-2 border border-blue-200">
                        <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-blue-600" />
                        <span>{resetMsg}</span>
                    </div>
                )}
            </div>

            {/* Communication Preferences */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <Bell className="w-4 h-4 text-purple-600" />
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Communication Preferences</h3>
                </div>

                <div className="space-y-3">
                    <label className="flex items-center justify-between cursor-pointer">
                        <div>
                            <span className="text-xs font-bold text-slate-900 block">Assessment & Interview Email Notifications</span>
                            <span className="text-[11px] text-slate-500">Receive transactional emails when recruiters assign assessments or schedule slots.</span>
                        </div>
                        <input
                            type="checkbox"
                            checked={emailAlerts}
                            onChange={(e) => setEmailAlerts(e.target.checked)}
                            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                        />
                    </label>

                    <label className="flex items-center justify-between cursor-pointer pt-3 border-t border-slate-100">
                        <div>
                            <span className="text-xs font-bold text-slate-900 block">SMS Critical Reminders</span>
                            <span className="text-[11px] text-slate-500">Receive SMS alert 1 hour prior to scheduled live interview sessions.</span>
                        </div>
                        <input
                            type="checkbox"
                            checked={smsAlerts}
                            onChange={(e) => setSmsAlerts(e.target.checked)}
                            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                        />
                    </label>
                </div>
            </div>

            {/* Privacy & Compliance */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
                    <Shield className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Data Privacy & Consent</h3>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                    Sentinel AI adheres strictly to data protection guidelines. Your proctoring recordings, assessment responses, and credential documents are exclusively accessible to authorized HR recruiters belonging to the organizations you have interacted with. No data is sold or shared with unauthorized third parties.
                </p>
            </div>
        </div>
    );
};
