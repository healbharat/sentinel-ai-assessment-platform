import React, { useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Check, Shield, Zap, Layout, Type, Globe, Building, DollarSign, Award, Layers, ShieldCheck } from 'lucide-react';
import { HEAL_BHARAT_ORG_ID } from '../services/migrationService';

export const SettingsPage: React.FC = () => {
    const { settings, updateSettings } = useSettings();
    const { organization, isSuperAdmin } = useAuth();
    const [activeTab, setActiveTab] = useState<'general' | 'branding' | 'billing'>('general');
    const [isSaving, setIsSaving] = useState(false);

    const isInternal = organization?.id === HEAL_BHARAT_ORG_ID || organization?.isInternal || isSuperAdmin;
    const currentPlan = isInternal ? 'INTERNAL_UNLIMITED' : (organization?.plan || 'STARTER');

    // Local state for forms
    const [orgName, setOrgName] = useState(settings.orgName);
    const [logoUrl, setLogoUrl] = useState(settings.orgLogoUrl);
    const [primaryColor, setPrimaryColor] = useState(settings.primaryColor);
    const [font, setFont] = useState(settings.fontFamily);

    const handleSaveGeneral = () => {
        setIsSaving(true);
        setTimeout(() => {
            updateSettings({ orgName, orgLogoUrl: logoUrl });
            setIsSaving(false);
            alert("Settings saved successfully!");
        }, 600);
    };

    const handleSaveBranding = () => {
        setIsSaving(true);
        setTimeout(() => {
            updateSettings({ primaryColor, fontFamily: font });
            setIsSaving(false);
            alert("Branding applied globally!");
        }, 600);
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col p-8 font-sans text-slate-900">
            <div className="max-w-5xl mx-auto w-full space-y-6">
                <div>
                    <h1 className="text-xl font-bold text-slate-900">Organization Settings & White-Labeling</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Manage your organization profile, email notifications, custom branding, and subscription limits.</p>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-200 bg-white px-4 rounded-xl border">
                    <button
                        onClick={() => setActiveTab('general')}
                        className={`px-5 py-3 font-semibold text-xs transition-colors border-b-2 ${activeTab === 'general' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                            }`}
                    >
                        General Profile
                    </button>
                    <button
                        onClick={() => setActiveTab('branding')}
                        className={`px-5 py-3 font-semibold text-xs transition-colors border-b-2 flex items-center gap-1.5 ${activeTab === 'branding' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                            }`}
                    >
                        <Layout className="w-3.5 h-3.5" /> Custom Branding
                    </button>
                    <button
                        onClick={() => setActiveTab('billing')}
                        className={`px-5 py-3 font-semibold text-xs transition-colors border-b-2 flex items-center gap-1.5 ${activeTab === 'billing' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
                            }`}
                    >
                        <Award className="w-3.5 h-3.5" /> Subscription & Plan
                    </button>
                </div>

                {/* Content Area */}
                <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-xs">
                    {/* GENERAL TAB */}
                    {activeTab === 'general' && (
                        <div className="max-w-md space-y-5 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1.5">Organization Name</label>
                                <div className="relative">
                                    <Building className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                                    <input
                                        type="text"
                                        value={orgName}
                                        onChange={(e) => setOrgName(e.target.value)}
                                        className="w-full pl-9 p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1.5">Logo Image URL</label>
                                <input
                                    type="text"
                                    value={logoUrl}
                                    onChange={(e) => setLogoUrl(e.target.value)}
                                    placeholder="https://example.com/logo.png"
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                                {logoUrl && (
                                    <div className="mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200 flex items-center gap-3">
                                        <img src={logoUrl} alt="Logo preview" className="w-9 h-9 rounded object-cover border border-slate-200" />
                                        <span className="text-slate-500 text-[11px]">Active Logo Preview</span>
                                    </div>
                                )}
                            </div>

                            <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                                <div>
                                    <label className="block font-semibold text-slate-700">Email Notifications</label>
                                    <p className="text-[11px] text-slate-400 mt-0.5">
                                        Send automatic invitation emails with secure assessment links.
                                    </p>
                                </div>
                                <button
                                    onClick={() => updateSettings({ emailEnabled: !settings.emailEnabled })}
                                    className={`w-10 h-5.5 rounded-full transition-colors relative p-0.5 ${settings.emailEnabled ? 'bg-blue-600' : 'bg-slate-300'
                                        }`}
                                >
                                    <span className={`block w-4.5 h-4.5 bg-white rounded-full shadow-xs transform transition-transform ${settings.emailEnabled ? 'translate-x-4.5' : 'translate-x-0'
                                        }`} />
                                </button>
                            </div>

                            <Button onClick={handleSaveGeneral} disabled={isSaving} variant="primary" size="sm" className="w-full mt-2">
                                {isSaving ? 'Saving...' : 'Save Profile Changes'}
                            </Button>
                        </div>
                    )}

                    {/* BRANDING TAB */}
                    {activeTab === 'branding' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-xs">
                            <div className="space-y-5">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1.5">Primary Accent Color</label>
                                    <div className="flex gap-3 items-center">
                                        <input
                                            type="color"
                                            value={primaryColor}
                                            onChange={(e) => setPrimaryColor(e.target.value)}
                                            className="w-10 h-10 rounded-lg cursor-pointer border border-slate-200 p-0.5"
                                        />
                                        <span className="text-slate-700 font-mono font-medium">{primaryColor}</span>
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1.5">Typography Family</label>
                                    <div className="space-y-1.5">
                                        {['Inter, sans-serif', 'Roboto, sans-serif', 'Playfair Display, serif', 'Courier Prime, monospace'].map(f => (
                                            <label key={f} className="flex items-center gap-2.5 p-2.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
                                                <input
                                                    type="radio"
                                                    name="font"
                                                    value={f}
                                                    checked={font === f}
                                                    onChange={(e) => setFont(e.target.value)}
                                                    className="text-blue-600 focus:ring-blue-500"
                                                />
                                                <span style={{ fontFamily: f }}>{f.split(',')[0]} (Sample Typography)</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                <Button onClick={handleSaveBranding} disabled={isSaving} variant="primary" size="sm" className="w-full">
                                    {isSaving ? 'Applying Config...' : 'Apply Global Branding'}
                                </Button>
                            </div>

                            <div className="bg-slate-50 rounded-xl p-6 border border-slate-200 flex flex-col items-center justify-center">
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-4">Branding Preview</span>
                                <div className="w-64 bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
                                    <div className="h-10 flex items-center px-4" style={{ backgroundColor: primaryColor }}>
                                        <div className="w-16 h-2.5 bg-white/40 rounded"></div>
                                    </div>
                                    <div className="p-4 space-y-2.5" style={{ fontFamily: font }}>
                                        <div className="h-3 w-3/4 bg-slate-200 rounded"></div>
                                        <div className="h-16 w-full bg-slate-50 rounded border border-slate-100"></div>
                                        <button className="w-full py-1.5 rounded text-white text-[11px] font-bold" style={{ backgroundColor: primaryColor }}>
                                            Submit Test
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* BILLING & PLAN TAB */}
                    {activeTab === 'billing' && (
                        <div className="max-w-2xl space-y-5 text-xs">
                            <div className="bg-blue-50/70 border border-blue-200/80 rounded-xl p-5 space-y-2">
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Current Subscription</span>
                                    <span className="px-2.5 py-0.5 bg-blue-600 text-white rounded-full text-[10px] font-bold uppercase">
                                        {currentPlan}
                                    </span>
                                </div>
                                <h3 className="text-base font-bold text-slate-900">
                                    {isInternal ? 'Heal Bharat Services Dedicated Workspace' : `${currentPlan} Tier Workspace`}
                                </h3>
                                <p className="text-slate-600 leading-relaxed">
                                    {isInternal
                                        ? 'Internal organization plan with unlimited assessments, unlimited proctored candidates, and complete administrative capability. Zero subscription fees.'
                                        : 'Candidate limits, assessment quotas, and proctoring tiers are configured and maintained through the Sentinel AI Platform Admin.'
                                    }
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                                    <span className="text-slate-400 block mb-0.5 font-medium">Monthly Assessment Limit</span>
                                    <span className="font-bold text-slate-800 text-sm">{isInternal ? 'Unlimited' : (organization?.quota?.assessmentLimit || '100 / mo')}</span>
                                </div>
                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                                    <span className="text-slate-400 block mb-0.5 font-medium">Monthly Candidate Quota</span>
                                    <span className="font-bold text-slate-800 text-sm">{isInternal ? 'Unlimited' : (organization?.quota?.candidateLimit || '250 Candidates')}</span>
                                </div>
                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                                    <span className="text-slate-400 block mb-0.5 font-medium">Administrator Seats</span>
                                    <span className="font-bold text-slate-800 text-sm">{isInternal ? 'Unlimited' : (organization?.quota?.staffLimit || '3 Seats')}</span>
                                </div>
                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                                    <span className="text-slate-400 block mb-0.5 font-medium">AI Proctoring Shield</span>
                                    <span className="font-bold text-emerald-600 text-sm">Active & Enforced</span>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
