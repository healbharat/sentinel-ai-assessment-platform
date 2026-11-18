import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db } from '../services/db';
import { Button } from '../components/ui/Button';
import { Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import { InterviewAccess } from '../types';

export const InterviewerLoginPage: React.FC = () => {
    const { accessId } = useParams<{ accessId: string }>();
    const navigate = useNavigate();
    const [pin, setPin] = useState('');
    const [error, setError] = useState('');
    const [accessData, setAccessData] = useState<InterviewAccess | null>(null);

    useEffect(() => {
        const checkAccess = async () => {
            if (!accessId) return;
            const data = await db.getInterviewAccess(accessId);
            if (data) {
                setAccessData(data);
            } else {
                setError('Invalid Access Link');
            }
        };
        checkAccess();
    }, [accessId]);

    const handleLogin = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!accessData) {
            setError('Access link is invalid or expired.');
            return;
        }

        if (pin === accessData.accessPin) {
            sessionStorage.setItem('hr_access_token', accessId || '');
            sessionStorage.setItem('hr_session_id', accessData.sessionId);
            sessionStorage.setItem('hr_name', accessData.hrName);
            navigate('/interviewer-dashboard');
        } else {
            setError('Incorrect security PIN. Please try again.');
        }
    };

    if (error === 'Invalid Access Link') {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-sm w-full text-center shadow-sm">
                    <div className="w-12 h-12 bg-red-50 border border-red-200 rounded-xl flex items-center justify-center mx-auto mb-4 text-red-600">
                        <AlertCircle className="w-6 h-6" />
                    </div>
                    <h1 className="text-lg font-bold text-slate-900 mb-1">Invalid link</h1>
                    <p className="text-xs text-slate-500">This interviewer evaluation access link is invalid or has expired.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm max-w-sm w-full p-8">
                <div className="text-center mb-6">
                    <div className="w-14 h-14 bg-blue-50 border border-blue-200 rounded-2xl flex items-center justify-center mx-auto mb-4 text-blue-600">
                        <ShieldCheck className="w-7 h-7" />
                    </div>
                    <h1 className="text-xl font-bold text-slate-900">Evaluator access</h1>
                    <p className="text-xs text-slate-500 mt-1">Enter your assigned 4-digit PIN to access candidate assessment records.</p>
                </div>

                <form onSubmit={handleLogin} className="space-y-5">
                    <div>
                        <div className="relative">
                            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                type="password"
                                inputMode="numeric"
                                maxLength={4}
                                required
                                value={pin}
                                onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                                className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-center text-2xl tracking-[0.4em] font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                placeholder="••••"
                                autoFocus
                            />
                        </div>
                        {error && (
                            <p className="text-red-600 text-xs mt-2 text-center font-medium flex items-center justify-center gap-1">
                                <AlertCircle className="w-3.5 h-3.5" />
                                {error}
                            </p>
                        )}
                    </div>

                    <Button type="submit" variant="primary" className="w-full py-2.5">
                        Access dashboard
                    </Button>
                </form>

                {accessData && (
                    <div className="mt-6 pt-4 border-t border-slate-100 text-center text-xs text-slate-500">
                        Assigned evaluator: <span className="font-semibold text-slate-700">{accessData.hrName}</span>
                    </div>
                )}
            </div>
        </div>
    );
};
