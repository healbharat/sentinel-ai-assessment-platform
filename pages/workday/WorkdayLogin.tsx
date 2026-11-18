import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { auth } from '../../services/firebase';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { saveUserProfile, Role, getUserProfile, saveCompanyProfile } from '../../services/workdayService';
import { useWorkdayAuth } from '../../contexts/WorkdayAuthContext';
import { ShieldCheck, User, Mail, Lock, Phone, AlertCircle, ArrowRight } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const WorkdayLogin: React.FC = () => {
    const [isSignup, setIsSignup] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [name, setName] = useState('');
    const [mobile, setMobile] = useState('');
    const [role, setRole] = useState<Role>('student');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    
    const navigate = useNavigate();
    const location = useLocation();
    const { refreshProfile } = useWorkdayAuth();

    const queryParams = new URLSearchParams(location.search);
    const redirectUrl = queryParams.get('redirect');
    const requestedRole = queryParams.get('role');

    useEffect(() => {
        if (requestedRole && (requestedRole === 'student' || requestedRole === 'company' || requestedRole === 'admin')) {
            setRole(requestedRole as Role);
            setIsSignup(true);
        }
    }, [requestedRole]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            if (isSignup) {
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                const user = userCredential.user;
                
                await saveUserProfile(user.uid, {
                    userId: user.uid,
                    name,
                    email,
                    role,
                    phone: mobile,
                    createdAt: new Date()
                });

                if (role === 'company') {
                    await saveCompanyProfile(user.uid, {
                        companyId: user.uid,
                        name,
                        email,
                        verified: false,
                        createdAt: new Date()
                    });
                }
            } else {
                try {
                    await signInWithEmailAndPassword(auth, email, password);
                } catch (signErr: any) {
                    // Auto-provision Super Admin in Firebase Auth if needed
                    const isSuperAdmin = email.trim().toLowerCase() === 'admin@sentinel.ai' && password === 'password123';
                    if (isSuperAdmin) {
                        try {
                            const cred = await createUserWithEmailAndPassword(auth, email, password);
                            await saveUserProfile(cred.user.uid, {
                                userId: cred.user.uid,
                                name: 'Super Admin',
                                email: 'admin@sentinel.ai',
                                role: 'admin',
                                phone: '+91-9876543210',
                                createdAt: new Date()
                            });
                        } catch {
                            throw signErr;
                        }
                    } else {
                        throw signErr;
                    }
                }
            }
            
            await refreshProfile();
            const profile = await getUserProfile(auth.currentUser!.uid);
            
            if (redirectUrl) {
                navigate(redirectUrl);
            } else {
                if (profile?.role === 'student') navigate('/workday/student');
                else if (profile?.role === 'company') navigate('/workday/company');
                else if (profile?.role === 'admin') navigate('/workday/admin');
                else navigate('/workday');
            }

        } catch (err: any) {
            setError(err.message || 'An error occurred during authentication.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-md w-full">
                <div className="text-center mb-6">
                    <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center mx-auto mb-3 font-bold text-lg shadow-xs">
                        S
                    </div>
                    <div className="flex items-center justify-center gap-2 mb-2">
                        <span className="text-sm font-semibold text-slate-900">Sentinel AI</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-xs font-semibold text-blue-600">Workday portal</span>
                    </div>
                    <h1 className="text-2xl font-bold text-slate-900">
                        {isSignup ? `Create your ${role} account` : 'Sign in to Workday'}
                    </h1>
                    <p className="text-xs text-slate-500 mt-1">
                        {isSignup ? 'Register to apply for jobs and manage assessment tasks.' : 'Access job listings, applications, and verified credentials.'}
                    </p>
                </div>

                <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm">
                    {error && (
                        <div className="mb-5 bg-red-50 text-red-700 p-3.5 rounded-xl text-xs border border-red-200 flex items-start gap-2.5">
                            <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                            <span>{error}</span>
                        </div>
                    )}

                    {!isSignup && (
                        <div className="mb-5 p-3 rounded-xl bg-blue-50/80 border border-blue-200/80 flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 text-slate-700">
                                <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0" />
                                <span>Super Admin: <code className="font-semibold text-blue-700">admin@sentinel.ai</code></span>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    setEmail('admin@sentinel.ai');
                                    setPassword('password123');
                                }}
                                className="text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-white hover:bg-blue-100/60 px-2.5 py-1 rounded-md border border-blue-200 shadow-2xs transition-colors cursor-pointer"
                            >
                                Auto-fill
                            </button>
                        </div>
                    )}
                    
                    <form className="space-y-4" onSubmit={handleSubmit}>
                        {isSignup && (
                            <div className="grid grid-cols-2 gap-2 mb-2">
                                <button
                                    type="button"
                                    onClick={() => setRole('student')}
                                    className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                                        role === 'student' 
                                            ? 'bg-blue-50 border-blue-600 text-blue-700' 
                                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                    }`}
                                >
                                    Candidate / Student
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setRole('company')}
                                    className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                                        role === 'company' 
                                            ? 'bg-blue-50 border-blue-600 text-blue-700' 
                                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                                    }`}
                                >
                                    Employer / Company
                                </button>
                            </div>
                        )}

                        {isSignup && (
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Full name <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <input
                                        type="text"
                                        required
                                        className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        placeholder="Alex Johnson"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}

                        {isSignup && (
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Mobile number <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <input
                                        type="tel"
                                        required
                                        className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        placeholder="+91 98765 43210"
                                        value={mobile}
                                        onChange={(e) => setMobile(e.target.value)}
                                    />
                                </div>
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                Email address <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                    type="email"
                                    required
                                    className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                    placeholder="alex@company.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                Password <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                <input
                                    type="password"
                                    required
                                    className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                    placeholder="••••••••"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                />
                            </div>
                        </div>

                        <Button
                            type="submit"
                            variant="primary"
                            disabled={loading}
                            className="w-full py-2.5 text-sm flex items-center justify-center gap-2 mt-2"
                        >
                            {loading ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    <span>Processing...</span>
                                </>
                            ) : (
                                <>
                                    <span>{isSignup ? 'Create account' : 'Sign in'}</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </>
                            )}
                        </Button>
                        
                        <div className="text-center pt-2">
                            <button
                                type="button"
                                className="text-xs font-medium text-slate-500 hover:text-blue-600 transition-colors"
                                onClick={() => setIsSignup(!isSignup)}
                            >
                                {isSignup ? 'Already have an account? Sign in' : "Don't have an account? Sign up"}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
};
