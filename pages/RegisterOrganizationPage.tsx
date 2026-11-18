import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { 
    ShieldCheck, 
    Building2, 
    GraduationCap, 
    BookOpen, 
    Mail, 
    Phone, 
    User, 
    Lock, 
    Globe, 
    MapPin, 
    Check, 
    AlertCircle, 
    ArrowRight,
    Briefcase,
    ChevronRight,
    FileCheck2
} from 'lucide-react';
import { registerPublicOrganization, PublicOrgRegistrationForm } from '../services/authService';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';

export const RegisterOrganizationPage: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const { refreshOrganization } = useAuth();

    const initialType = (searchParams.get('type')?.toUpperCase() || 'COMPANY') as 'COMPANY' | 'COLLEGE' | 'TRAINING_CENTER';
    const [selectedType, setSelectedType] = useState<'COMPANY' | 'COLLEGE' | 'TRAINING_CENTER'>(
        ['COMPANY', 'COLLEGE', 'TRAINING_CENTER'].includes(initialType) ? initialType : 'COMPANY'
    );

    const [form, setForm] = useState<PublicOrgRegistrationForm>({
        name: '',
        type: selectedType,
        email: '',
        phone: '',
        authPersonName: '',
        authPersonDesignation: '',
        address: '',
        city: '',
        state: '',
        country: 'India',
        website: '',
        registrationNumber: '',
        registrationProofUrl: '',
        logoUrl: '',
        password: '',
        termsAccepted: false
    });

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        setForm(prev => ({ ...prev, type: selectedType }));
    }, [selectedType]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value, type } = e.target;
        if (type === 'checkbox') {
            const checked = (e.target as HTMLInputElement).checked;
            setForm(prev => ({ ...prev, [name]: checked }));
        } else {
            setForm(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!form.termsAccepted) {
            setError('Please accept the Terms of Service and Privacy Policy to continue.');
            return;
        }

        if (form.password.length < 6) {
            setError('Password must be at least 6 characters in length.');
            return;
        }

        setLoading(true);
        try {
            await registerPublicOrganization(form);
            await refreshOrganization();
            navigate('/organization-status', { replace: true });
        } catch (err: any) {
            setError(err.message || 'Registration failed. Please review your details and try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col justify-between">
            {/* Header / Navbar */}
            <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">
                                Sentinel<span className="text-blue-600">AI</span>
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-xs font-medium text-slate-500">
                                Organization registration
                            </span>
                        </div>
                    </Link>
                    <div className="flex items-center gap-1.5 text-xs text-slate-600">
                        <span>Already registered?</span>
                        <Link 
                            to="/login" 
                            className="font-semibold text-blue-600 hover:text-blue-700 hover:underline inline-flex items-center gap-0.5"
                        >
                            <span>Sign in</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                </div>
            </header>

            {/* Main Form Content */}
            <main className="flex-1 py-10 px-4 sm:px-6 lg:px-8">
                <div className="max-w-3xl mx-auto">
                    {/* Page Intro */}
                    <div className="text-center mb-8">
                        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                            Create your organization account
                        </h1>
                        <p className="text-sm text-slate-600 mt-2 max-w-lg mx-auto">
                            Register your organization to conduct proctored assessments, manage candidates, and track performance insights.
                        </p>
                    </div>

                    {/* Step 1: Organization Category Selection */}
                    <div className="mb-8">
                        <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-3 text-center">
                            Select your organization category
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {/* Card 1: Company */}
                            <button
                                type="button"
                                onClick={() => setSelectedType('COMPANY')}
                                style={{ minHeight: '170px' }}
                                className={`w-full cursor-pointer rounded-2xl p-5 sm:p-6 border-2 transition-all text-left flex flex-col justify-between relative ${
                                    selectedType === 'COMPANY'
                                        ? 'bg-blue-50/80 border-blue-600 shadow-sm ring-2 ring-blue-600/20'
                                        : 'bg-white border-slate-300 hover:border-slate-400 hover:bg-slate-50/60 shadow-xs'
                                }`}
                            >
                                <div className="flex items-center justify-between w-full mb-3">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                                        selectedType === 'COMPANY' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600'
                                    }`}>
                                        <Building2 className="w-5 h-5" />
                                    </div>
                                    {selectedType === 'COMPANY' ? (
                                        <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                                        </div>
                                    ) : (
                                        <div className="w-6 h-6 rounded-full border-2 border-slate-300" />
                                    )}
                                </div>
                                <div className="w-full">
                                    <h3 className="font-bold text-slate-900 text-base">Company</h3>
                                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                        Technical recruitment & coding evaluations
                                    </p>
                                </div>
                            </button>

                            {/* Card 2: College / University */}
                            <button
                                type="button"
                                onClick={() => setSelectedType('COLLEGE')}
                                style={{ minHeight: '170px' }}
                                className={`w-full cursor-pointer rounded-2xl p-5 sm:p-6 border-2 transition-all text-left flex flex-col justify-between relative ${
                                    selectedType === 'COLLEGE'
                                        ? 'bg-blue-50/80 border-blue-600 shadow-sm ring-2 ring-blue-600/20'
                                        : 'bg-white border-slate-300 hover:border-slate-400 hover:bg-slate-50/60 shadow-xs'
                                }`}
                            >
                                <div className="flex items-center justify-between w-full mb-3">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                                        selectedType === 'COLLEGE' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600'
                                    }`}>
                                        <GraduationCap className="w-5 h-5" />
                                    </div>
                                    {selectedType === 'COLLEGE' ? (
                                        <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                                        </div>
                                    ) : (
                                        <div className="w-6 h-6 rounded-full border-2 border-slate-300" />
                                    )}
                                </div>
                                <div className="w-full">
                                    <h3 className="font-bold text-slate-900 text-base">College / University</h3>
                                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                        Academic exams & placement preparation
                                    </p>
                                </div>
                            </button>

                            {/* Card 3: Training Center / Institute */}
                            <button
                                type="button"
                                onClick={() => setSelectedType('TRAINING_CENTER')}
                                style={{ minHeight: '170px' }}
                                className={`w-full cursor-pointer rounded-2xl p-5 sm:p-6 border-2 transition-all text-left flex flex-col justify-between relative ${
                                    selectedType === 'TRAINING_CENTER'
                                        ? 'bg-blue-50/80 border-blue-600 shadow-sm ring-2 ring-blue-600/20'
                                        : 'bg-white border-slate-300 hover:border-slate-400 hover:bg-slate-50/60 shadow-xs'
                                }`}
                            >
                                <div className="flex items-center justify-between w-full mb-3">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                                        selectedType === 'TRAINING_CENTER' ? 'bg-blue-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600'
                                    }`}>
                                        <BookOpen className="w-5 h-5" />
                                    </div>
                                    {selectedType === 'TRAINING_CENTER' ? (
                                        <div className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
                                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                                        </div>
                                    ) : (
                                        <div className="w-6 h-6 rounded-full border-2 border-slate-300" />
                                    )}
                                </div>
                                <div className="w-full">
                                    <h3 className="font-bold text-slate-900 text-base">Training Center</h3>
                                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                        Student batch certifications & skill tests
                                    </p>
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* Step 2: Form Container */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 md:p-10">
                        {error && (
                            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-600" />
                                <span>{error}</span>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-8">
                            {/* Section: Organization Details */}
                            <div>
                                <div className="flex items-center gap-2 pb-3 border-b border-slate-100 mb-5">
                                    <Building2 className="w-4 h-4 text-blue-600" />
                                    <h4 className="text-sm font-bold text-slate-900">
                                        Organization details
                                    </h4>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Legal organization name <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            name="name"
                                            value={form.name}
                                            onChange={handleChange}
                                            placeholder="e.g. Acme Software Labs Pvt Ltd / St. Xavier's University"
                                            className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Official work email <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="email"
                                                required
                                                name="email"
                                                value={form.email}
                                                onChange={handleChange}
                                                placeholder="contact@organization.com"
                                                className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Contact phone number <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="tel"
                                                required
                                                name="phone"
                                                value={form.phone}
                                                onChange={handleChange}
                                                placeholder="+91 98765 43210"
                                                className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Official website URL (optional)
                                        </label>
                                        <div className="relative">
                                            <Globe className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="url"
                                                name="website"
                                                value={form.website}
                                                onChange={handleChange}
                                                placeholder="https://organization.com"
                                                className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Logo image URL (optional)
                                        </label>
                                        <input
                                            type="url"
                                            name="logoUrl"
                                            value={form.logoUrl}
                                            onChange={handleChange}
                                            placeholder="https://.../logo.png"
                                            className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section: Authorized Representative */}
                            <div>
                                <div className="flex items-center gap-2 pb-3 border-b border-slate-100 mb-5">
                                    <User className="w-4 h-4 text-blue-600" />
                                    <h4 className="text-sm font-bold text-slate-900">
                                        Authorized representative
                                    </h4>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Representative name <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                required
                                                name="authPersonName"
                                                value={form.authPersonName}
                                                onChange={handleChange}
                                                placeholder="e.g. Dr. Rajesh Sharma / Priya Nair"
                                                className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Official designation / title <span className="text-red-500">*</span>
                                        </label>
                                        <div className="relative">
                                            <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                type="text"
                                                required
                                                name="authPersonDesignation"
                                                value={form.authPersonDesignation}
                                                onChange={handleChange}
                                                placeholder="e.g. Head of Talent / Dean of Academics"
                                                className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Section: Location & Registration Verification */}
                            <div>
                                <div className="flex items-center gap-2 pb-3 border-b border-slate-100 mb-5">
                                    <MapPin className="w-4 h-4 text-blue-600" />
                                    <h4 className="text-sm font-bold text-slate-900">
                                        Location & registration details
                                    </h4>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div className="sm:col-span-3">
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Head office / campus address <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            name="address"
                                            value={form.address}
                                            onChange={handleChange}
                                            placeholder="Building, street address, or tech park landmark"
                                            className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            City <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            name="city"
                                            value={form.city}
                                            onChange={handleChange}
                                            placeholder="e.g. Bengaluru"
                                            className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            State <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            name="state"
                                            value={form.state}
                                            onChange={handleChange}
                                            placeholder="e.g. Karnataka"
                                            className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Country <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            required
                                            name="country"
                                            value={form.country}
                                            onChange={handleChange}
                                            className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>

                                    <div className="sm:col-span-2">
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Registration or accreditation number (optional)
                                        </label>
                                        <input
                                            type="text"
                                            name="registrationNumber"
                                            value={form.registrationNumber}
                                            onChange={handleChange}
                                            placeholder="CIN, AISHE, ISO, or trade license number"
                                            className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>

                                    <div className="sm:col-span-1">
                                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                            Verification document URL (optional)
                                        </label>
                                        <input
                                            type="url"
                                            name="registrationProofUrl"
                                            value={form.registrationProofUrl}
                                            onChange={handleChange}
                                            placeholder="https://.../certificate.pdf"
                                            className="w-full px-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Section: Account Password & Terms */}
                            <div>
                                <div className="flex items-center gap-2 pb-3 border-b border-slate-100 mb-5">
                                    <Lock className="w-4 h-4 text-blue-600" />
                                    <h4 className="text-sm font-bold text-slate-900">
                                        Account credentials
                                    </h4>
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                        Create password <span className="text-red-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="password"
                                            required
                                            name="password"
                                            value={form.password}
                                            onChange={handleChange}
                                            placeholder="Minimum 6 characters"
                                            className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        />
                                    </div>
                                </div>

                                <div className="mt-4 pt-4 border-t border-slate-100">
                                    <label className="flex items-start gap-2.5 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            name="termsAccepted"
                                            checked={form.termsAccepted}
                                            onChange={handleChange}
                                            className="mt-1 w-4 h-4 rounded text-blue-600 border-slate-300 focus:ring-blue-500"
                                        />
                                        <span className="text-xs text-slate-600 leading-relaxed">
                                            I confirm that I am authorized to register this organization, and I agree to Sentinel AI's{' '}
                                            <span className="text-blue-600 font-semibold hover:underline">Terms of Service</span> and{' '}
                                            <span className="text-blue-600 font-semibold hover:underline">Privacy Policy</span>.
                                        </span>
                                    </label>
                                </div>
                            </div>

                            {/* Submit Button */}
                            <div className="pt-2">
                                <Button
                                    type="submit"
                                    variant="primary"
                                    disabled={loading}
                                    className="w-full py-3 px-6 text-sm flex items-center justify-center gap-2"
                                >
                                    {loading ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            <span>Submitting registration...</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>Submit organization registration</span>
                                            <ArrowRight className="w-4 h-4" />
                                        </>
                                    )}
                                </Button>
                                <p className="text-[11px] text-slate-400 text-center mt-3">
                                    Applications are reviewed by the Platform Super Admin within 24 hours.
                                </p>
                            </div>
                        </form>
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
                <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform. All rights reserved.</p>
            </footer>
        </div>
    );
};
