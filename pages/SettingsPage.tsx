import React, { useState, useEffect } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { 
  Building, Layout, Award, ShieldCheck, Mail, Phone, Globe, MapPin, 
  User, CheckCircle2, AlertCircle, Sparkles, Sliders, Eye, Lock, 
  Monitor, Smartphone, RefreshCw, Check, ArrowRight, ExternalLink
} from 'lucide-react';
import { HEAL_BHARAT_ORG_ID } from '../services/migrationService';
import { db } from '../services/db';
import { EmailConfigurationTab } from '../components/settings/EmailConfigurationTab';

export const SettingsPage: React.FC = () => {
  const { settings, updateSettings } = useSettings();
  const { organization, isSuperAdmin, refreshOrganization } = useAuth();
  const [activeTab, setActiveTab] = useState<'general' | 'branding' | 'security' | 'billing' | 'email'>('general');
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const isInternal = organization?.id === HEAL_BHARAT_ORG_ID || organization?.isInternal || isSuperAdmin;
  const currentPlan = isInternal ? 'INTERNAL_UNLIMITED' : (organization?.plan || 'STARTER');

  // Form states initialized from settings & organization
  const [orgName, setOrgName] = useState(organization?.name || settings.orgName);
  const [logoUrl, setLogoUrl] = useState(organization?.logoUrl || settings.orgLogoUrl);
  const [officialEmail, setOfficialEmail] = useState(organization?.email || settings.officialEmail || 'admin@sentinel.ai');
  const [phone, setPhone] = useState(organization?.phone || settings.phone || '+1 (555) 019-2834');
  const [website, setWebsite] = useState(organization?.website || settings.website || 'https://sentinel.ai');
  const [address, setAddress] = useState(organization?.address || settings.address || '100 Enterprise Way, Suite 400');
  const [city, setCity] = useState(organization?.city || settings.city || 'San Francisco');
  const [state, setState] = useState(organization?.state || settings.state || 'CA');
  const [country, setCountry] = useState(organization?.country || settings.country || 'United States');
  const [authPersonName, setAuthPersonName] = useState(organization?.authPersonName || settings.authPersonName || 'Super Admin');
  const [authPersonDesignation, setAuthPersonDesignation] = useState(organization?.authPersonDesignation || settings.authPersonDesignation || 'Platform Administrator');

  // Notification toggles
  const [emailEnabled, setEmailEnabled] = useState(settings.emailEnabled ?? true);
  const [notifyOnCompletion, setNotifyOnCompletion] = useState(settings.notifyOnCompletion ?? true);
  const [notifyOnIntegrityFlag, setNotifyOnIntegrityFlag] = useState(settings.notifyOnIntegrityFlag ?? true);

  // Branding states
  const [primaryColor, setPrimaryColor] = useState(settings.primaryColor || '#2563eb');
  const [secondaryColor, setSecondaryColor] = useState(settings.secondaryColor || '#0d9488');
  const [font, setFont] = useState(settings.fontFamily || 'Inter, sans-serif');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  // Security & Proctoring states
  const [proctoringSensitivity, setProctoringSensitivity] = useState<'standard' | 'high' | 'strict'>(settings.proctoringSensitivity || 'high');
  const [tabSwitchLimit, setTabSwitchLimit] = useState<number>(settings.tabSwitchLimit || 3);
  const [fullscreenRequired, setFullscreenRequired] = useState<boolean>(settings.fullscreenRequired ?? true);
  const [audioMonitoring, setAudioMonitoring] = useState<boolean>(settings.audioMonitoring ?? true);

  // Sync when organization loads
  useEffect(() => {
    if (organization) {
      if (organization.name) setOrgName(organization.name);
      if (organization.logoUrl) setLogoUrl(organization.logoUrl);
      if (organization.email) setOfficialEmail(organization.email);
      if (organization.phone) setPhone(organization.phone);
      if (organization.website) setWebsite(organization.website);
      if (organization.address) setAddress(organization.address);
      if (organization.city) setCity(organization.city);
      if (organization.state) setState(organization.state);
      if (organization.country) setCountry(organization.country);
      if (organization.authPersonName) setAuthPersonName(organization.authPersonName);
      if (organization.authPersonDesignation) setAuthPersonDesignation(organization.authPersonDesignation);
    }
  }, [organization]);

  // Preset Color Palettes
  const colorPresets = [
    { name: 'Sentinel Blue', hex: '#2563eb', secondary: '#0d9488' },
    { name: 'Deep Emerald', hex: '#059669', secondary: '#0284c7' },
    { name: 'Royal Indigo', hex: '#4f46e5', secondary: '#7c3aed' },
    { name: 'Amethyst Violet', hex: '#7c3aed', secondary: '#db2777' },
    { name: 'Tech Crimson', hex: '#dc2626', secondary: '#ea580c' },
    { name: 'Slate Executive', hex: '#0f172a', secondary: '#2563eb' }
  ];

  // Save General Profile
  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      // 1. Update SettingsContext
      updateSettings({
        orgName,
        orgLogoUrl: logoUrl,
        officialEmail,
        phone,
        website,
        address,
        city,
        state,
        country,
        authPersonName,
        authPersonDesignation,
        emailEnabled,
        notifyOnCompletion,
        notifyOnIntegrityFlag
      });

      // 2. Persist to Firestore if organization exists
      if (organization?.id) {
        await db.updateOrganization(organization.id, {
          name: orgName,
          logoUrl,
          email: officialEmail,
          phone,
          website,
          address,
          city,
          state,
          country,
          authPersonName,
          authPersonDesignation
        });
        await refreshOrganization();
      }

      showToast("Organization profile updated successfully!", 'success');
    } catch (err) {
      console.error("Failed to update organization profile", err);
      showToast("Failed to save changes. Please try again.", 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save Branding
  const handleSaveBranding = () => {
    setIsSaving(true);
    try {
      updateSettings({
        primaryColor,
        secondaryColor,
        fontFamily: font
      });
      showToast("Custom white-label branding applied globally!", 'success');
    } catch (err) {
      showToast("Failed to apply branding settings.", 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save Security Policy
  const handleSaveSecurity = () => {
    setIsSaving(true);
    try {
      updateSettings({
        proctoringSensitivity,
        tabSwitchLimit,
        fullscreenRequired,
        audioMonitoring
      });
      showToast("Proctoring & security policy saved!", 'success');
    } catch (err) {
      showToast("Failed to save security settings.", 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col p-6 lg:p-8 font-sans text-slate-900 space-y-6 max-w-7xl mx-auto">
      {/* Toast Alert */}
      {toastMessage && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 ${
          toastMessage.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
          toastMessage.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
          'bg-blue-50 border-blue-200 text-blue-800'
        }`}>
          {toastMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-blue-600" />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Header Section */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
            <Building className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              Organization Settings & White-Labeling
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage your organization profile, email notifications, custom branding, and subscription limits.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
            {currentPlan}
          </span>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            {organization?.type || 'COMPANY'}
          </span>
        </div>
      </header>

      {/* Tab Navigation */}
      <div className="flex border-b border-slate-200 bg-white px-2 rounded-xl border shadow-xs overflow-x-auto">
        <button
          onClick={() => setActiveTab('general')}
          className={`px-4 py-3 font-semibold text-xs transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'general' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building className="w-3.5 h-3.5" /> General Profile
        </button>

        <button
          onClick={() => setActiveTab('branding')}
          className={`px-4 py-3 font-semibold text-xs transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'branding' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Layout className="w-3.5 h-3.5" /> Custom Branding
        </button>

        <button
          onClick={() => setActiveTab('security')}
          className={`px-4 py-3 font-semibold text-xs transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'security' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" /> Security & Proctoring
        </button>

        <button
          onClick={() => setActiveTab('billing')}
          className={`px-4 py-3 font-semibold text-xs transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'billing' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Award className="w-3.5 h-3.5" /> Subscription & Plan
        </button>

        <button
          onClick={() => setActiveTab('email')}
          className={`px-4 py-3 font-semibold text-xs transition-colors border-b-2 flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'email' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Mail className="w-3.5 h-3.5" /> Email Configuration
        </button>
      </div>

      {/* Main Content Area */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 lg:p-8 shadow-xs">
        
        {/* ================================================================ */}
        {/* TAB 1: GENERAL PROFILE */}
        {/* ================================================================ */}
        {activeTab === 'general' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-xs">
            {/* Form Column (7 Cols) */}
            <form onSubmit={handleSaveGeneral} className="lg:col-span-7 space-y-6">
              {/* Section 1: Organization Identity */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <Building className="w-3.5 h-3.5 text-blue-600" />
                  <span>Organization Identity & Contact</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Organization Name <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Building className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                      <input
                        type="text"
                        required
                        value={orgName}
                        onChange={(e) => setOrgName(e.target.value)}
                        placeholder="e.g. Acme Corporation"
                        className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Official Work Email <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                      <input
                        type="email"
                        required
                        value={officialEmail}
                        onChange={(e) => setOfficialEmail(e.target.value)}
                        placeholder="hr@acme.com"
                        className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Contact Phone Number
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (555) 000-0000"
                        className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Official Website URL
                    </label>
                    <div className="relative">
                      <Globe className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                      <input
                        type="url"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                        placeholder="https://acme.com"
                        className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Logo Image URL
                  </label>
                  <input
                    type="url"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="https://example.com/logo.png"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Recommended: Transparent PNG or SVG with aspect ratio 1:1 or 4:1.
                  </p>
                </div>
              </div>

              {/* Section 2: Physical Location */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <MapPin className="w-3.5 h-3.5 text-blue-600" />
                  <span>Headquarters & Location</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block font-semibold text-slate-700 mb-1">Street Address</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="100 Enterprise Way, Suite 400"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">State / Province</label>
                    <input
                      type="text"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      placeholder="State"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Country</label>
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="Country"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Authorized Leadership */}
              <div className="space-y-4">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <User className="w-3.5 h-3.5 text-blue-600" />
                  <span>Authorized Representative</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Representative Name</label>
                    <input
                      type="text"
                      value={authPersonName}
                      onChange={(e) => setAuthPersonName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Designation / Role</label>
                    <input
                      type="text"
                      value={authPersonDesignation}
                      onChange={(e) => setAuthPersonDesignation(e.target.value)}
                      placeholder="e.g. Chief HR Officer / Dean"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Email & Communication Preferences */}
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <Mail className="w-3.5 h-3.5 text-blue-600" />
                  <span>Automated Communication & Alerts</span>
                </h3>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <span className="font-semibold text-slate-800 block">Candidate Email Invitations</span>
                      <span className="text-[11px] text-slate-400">Send automatic invitations with encrypted assessment entrance tokens.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEmailEnabled(!emailEnabled)}
                      className={`w-10 h-5.5 rounded-full transition-colors relative p-0.5 shrink-0 ${emailEnabled ? 'bg-blue-600' : 'bg-slate-300'}`}
                    >
                      <span className={`block w-4.5 h-4.5 bg-white rounded-full shadow-xs transform transition-transform ${emailEnabled ? 'translate-x-4.5' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <span className="font-semibold text-slate-800 block">Test Completion Summaries</span>
                      <span className="text-[11px] text-slate-400">Notify authorized staff whenever a candidate submits a final assessment.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifyOnCompletion(!notifyOnCompletion)}
                      className={`w-10 h-5.5 rounded-full transition-colors relative p-0.5 shrink-0 ${notifyOnCompletion ? 'bg-blue-600' : 'bg-slate-300'}`}
                    >
                      <span className={`block w-4.5 h-4.5 bg-white rounded-full shadow-xs transform transition-transform ${notifyOnCompletion ? 'translate-x-4.5' : 'translate-x-0'}`} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <span className="font-semibold text-slate-800 block">VisionGuard Integrity Alerts</span>
                      <span className="text-[11px] text-slate-400">Immediate recruiter alerts when high proctoring risk (&gt; 50%) is detected.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotifyOnIntegrityFlag(!notifyOnIntegrityFlag)}
                      className={`w-10 h-5.5 rounded-full transition-colors relative p-0.5 shrink-0 ${notifyOnIntegrityFlag ? 'bg-blue-600' : 'bg-slate-300'}`}
                    >
                      <span className={`block w-4.5 h-4.5 bg-white rounded-full shadow-xs transform transition-transform ${notifyOnIntegrityFlag ? 'translate-x-4.5' : 'translate-x-0'}`} />
                    </button>
                  </div>
                </div>
              </div>

              <Button type="submit" disabled={isSaving} variant="primary" size="sm" className="w-full py-2.5 text-xs font-semibold">
                {isSaving ? 'Saving Profile Changes...' : 'Save Profile Changes'}
              </Button>
            </form>

            {/* Live Profile & Candidate Portal Dossier (5 Cols) */}
            <div className="lg:col-span-5 space-y-5">
              {/* Card 1: Live Workspace Identity Card */}
              <div className="bg-slate-50/70 p-5 rounded-2xl border border-slate-200 space-y-4">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Workspace Profile Card
                </span>

                <div className="flex items-center gap-3.5">
                  {logoUrl ? (
                    <img 
                      src={logoUrl} 
                      alt="Logo" 
                      className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 p-1 shadow-xs" 
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-base shadow-xs">
                      {(orgName || 'S').charAt(0)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h4 className="font-bold text-slate-900 text-sm truncate">{orgName}</h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        VERIFIED
                      </span>
                    </div>
                    <p className="text-slate-500 text-[11px] truncate mt-0.5">{officialEmail}</p>
                    <p className="text-slate-400 text-[10px] truncate">{city ? `${city}, ${country}` : country}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200/80 space-y-2 text-[11px]">
                  <div className="flex justify-between text-slate-600">
                    <span>Authorized Contact:</span>
                    <span className="font-semibold text-slate-800">{authPersonName} ({authPersonDesignation})</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Organization Tier:</span>
                    <span className="font-semibold text-blue-700">{currentPlan}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Tenant ID:</span>
                    <span className="font-mono text-slate-500">{organization?.id || HEAL_BHARAT_ORG_ID}</span>
                  </div>
                </div>
              </div>

              {/* Card 2: Candidate Invitation Email Preview */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Candidate Email Header Preview
                </span>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold">
                        {(orgName || 'S').charAt(0)}
                      </div>
                      <span className="font-bold text-slate-900 text-[11px]">{orgName || 'Sentinel AI'}</span>
                    </div>
                    <span className="text-[9px] text-slate-400 uppercase font-semibold">Assessment Invite</span>
                  </div>

                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    You have been invited by <strong className="text-slate-900">{orgName}</strong> to take the technical assessment.
                  </p>

                  <div className="bg-blue-600 text-white text-center py-1.5 rounded-lg text-[11px] font-bold shadow-xs">
                    Start Proctored Assessment
                  </div>

                  <p className="text-[9px] text-slate-400 text-center pt-1">
                    Powered by Sentinel AI Enterprise Integrity Framework
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 2: CUSTOM BRANDING & WHITE-LABELING */}
        {/* ================================================================ */}
        {activeTab === 'branding' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-xs">
            {/* Controls Column (6 Cols) */}
            <div className="lg:col-span-6 space-y-6">
              {/* Palette Presets */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                  <span>Preset Brand Palettes</span>
                </h3>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {colorPresets.map(preset => {
                    const isSelected = primaryColor.toLowerCase() === preset.hex.toLowerCase();
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setPrimaryColor(preset.hex);
                          setSecondaryColor(preset.secondary);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                          isSelected ? 'border-blue-600 bg-blue-50/70 shadow-xs' : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div 
                          className="w-5 h-5 rounded-full shrink-0 shadow-xs flex items-center justify-center text-white" 
                          style={{ backgroundColor: preset.hex }}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                        </div>
                        <span className="font-semibold text-slate-800 text-[11px] truncate">{preset.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Color Pickers */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <Sliders className="w-3.5 h-3.5 text-blue-600" />
                  <span>Custom Color Coordinates</span>
                </h3>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5">Primary Accent Color</label>
                    <div className="flex gap-2.5 items-center bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-8 h-8 rounded-lg cursor-pointer border-0 p-0"
                      />
                      <input
                        type="text"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="font-mono text-xs text-slate-800 bg-transparent uppercase focus:outline-none w-20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5">Secondary Accent Color</label>
                    <div className="flex gap-2.5 items-center bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <input
                        type="color"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="w-8 h-8 rounded-lg cursor-pointer border-0 p-0"
                      />
                      <input
                        type="text"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="font-mono text-xs text-slate-800 bg-transparent uppercase focus:outline-none w-20"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Typography Selection */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                  <Layout className="w-3.5 h-3.5 text-blue-600" />
                  <span>Typography Family</span>
                </h3>

                <div className="space-y-2">
                  {[
                    { label: 'Inter (Modern & Clean)', val: 'Inter, sans-serif' },
                    { label: 'Roboto (Google Standard)', val: 'Roboto, sans-serif' },
                    { label: 'Plus Jakarta Sans (Contemporary)', val: 'Plus Jakarta Sans, sans-serif' },
                    { label: 'Outfit (Geometric Technical)', val: 'Outfit, sans-serif' },
                    { label: 'Courier Prime (Technical Monospace)', val: 'Courier Prime, monospace' }
                  ].map(f => (
                    <label 
                      key={f.val} 
                      className={`flex items-center justify-between p-2.5 border rounded-xl cursor-pointer transition-all ${
                        font === f.val ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="font"
                          value={f.val}
                          checked={font === f.val}
                          onChange={(e) => setFont(e.target.value)}
                          className="text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-xs font-medium text-slate-800" style={{ fontFamily: f.val }}>
                          {f.label}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">Aa Bb 123</span>
                    </label>
                  ))}
                </div>
              </div>

              <Button 
                onClick={handleSaveBranding} 
                disabled={isSaving} 
                variant="primary" 
                size="sm" 
                className="w-full py-2.5 text-xs font-semibold"
              >
                {isSaving ? 'Applying Global Branding...' : 'Apply Global White-Label Branding'}
              </Button>
            </div>

            {/* Live Interactive Candidate Exam Preview (6 Cols) */}
            <div className="lg:col-span-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-blue-600" />
                  <span>Live Candidate Exam Window Preview</span>
                </span>

                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                  <button
                    onClick={() => setPreviewDevice('desktop')}
                    className={`p-1 rounded text-xs ${previewDevice === 'desktop' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
                    title="Desktop Preview"
                  >
                    <Monitor className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setPreviewDevice('mobile')}
                    className={`p-1 rounded text-xs ${previewDevice === 'mobile' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'}`}
                    title="Mobile Preview"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Simulated Live Exam Frame */}
              <div className={`mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden transition-all ${
                previewDevice === 'mobile' ? 'max-w-xs' : 'w-full'
              }`}>
                {/* Header with Organization Primary Color */}
                <div 
                  className="px-4 py-3 flex items-center justify-between text-white" 
                  style={{ backgroundColor: primaryColor }}
                >
                  <div className="flex items-center gap-2">
                    {logoUrl ? (
                      <img src={logoUrl} alt="Logo" className="w-5 h-5 rounded object-contain bg-white/20 p-0.5" />
                    ) : (
                      <div className="w-5 h-5 rounded bg-white/20 flex items-center justify-center font-bold text-[10px]">
                        {(orgName || 'S').charAt(0)}
                      </div>
                    )}
                    <span className="font-bold text-xs truncate max-w-[130px]">{orgName}</span>
                  </div>

                  <div className="flex items-center gap-2 text-[10px] bg-black/20 px-2 py-0.5 rounded-full font-mono">
                    <span>42:15 remaining</span>
                  </div>
                </div>

                {/* Question Body */}
                <div className="p-5 space-y-4" style={{ fontFamily: font }}>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Question 4 of 25
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200">
                      VisionGuard Active
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-slate-900 leading-relaxed">
                    Which algorithmic paradigm guarantees the shortest path on graphs with non-negative edge weights?
                  </p>

                  {/* Options */}
                  <div className="space-y-2">
                    <div className="p-2.5 rounded-lg border border-slate-200 text-slate-700 flex items-center gap-2 text-[11px]">
                      <span className="w-4 h-4 rounded-full border border-slate-300 flex items-center justify-center text-[9px] font-bold">A</span>
                      <span>Bellman-Ford Algorithm</span>
                    </div>

                    <div 
                      className="p-2.5 rounded-lg border flex items-center gap-2 text-[11px] font-medium"
                      style={{ 
                        borderColor: primaryColor, 
                        backgroundColor: `${primaryColor}10`,
                        color: primaryColor
                      }}
                    >
                      <span 
                        className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white"
                        style={{ backgroundColor: primaryColor }}
                      >
                        B
                      </span>
                      <span>Dijkstra's Algorithm</span>
                    </div>

                    <div className="p-2.5 rounded-lg border border-slate-200 text-slate-700 flex items-center gap-2 text-[11px]">
                      <span className="w-4 h-4 rounded-full border border-slate-300 flex items-center justify-center text-[9px] font-bold">C</span>
                      <span>Floyd-Warshall Dynamic Programming</span>
                    </div>
                  </div>

                  {/* Navigation Actions */}
                  <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                    <button className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 font-semibold text-[11px]">
                      Previous
                    </button>

                    <button 
                      className="px-4 py-1.5 rounded-lg text-white font-bold text-[11px] shadow-xs"
                      style={{ backgroundColor: primaryColor }}
                    >
                      Save & Next
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 3: SECURITY & PROCTORING DEFAULTS */}
        {/* ================================================================ */}
        {activeTab === 'security' && (
          <div className="max-w-3xl space-y-6 text-xs">
            {/* VisionGuard Strictness */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                <span>VisionGuard AI Proctoring Strictness</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: 'standard',
                    title: 'Standard',
                    desc: 'Balanced for regular quizzes. Flags multi-face & tab switches with grace warnings.',
                    badge: 'Quizzes & Interns'
                  },
                  {
                    id: 'high',
                    title: 'High Strictness',
                    desc: 'Standard for technical recruitment. Continuous head angle & gaze anomaly detection.',
                    badge: 'Recommended'
                  },
                  {
                    id: 'strict',
                    title: 'Maximum Lock',
                    desc: 'Zero tolerance for external windows. Single out-of-frame warning before auto-submit.',
                    badge: 'Certification Exams'
                  }
                ].map(tier => (
                  <div
                    key={tier.id}
                    onClick={() => setProctoringSensitivity(tier.id as any)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all space-y-2 ${
                      proctoringSensitivity === tier.id 
                        ? 'bg-blue-50/70 border-blue-600 shadow-xs' 
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 text-xs">{tier.title}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                        tier.id === 'high' ? 'bg-blue-100 text-blue-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {tier.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{tier.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Integrity Controls */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-slate-100">
                <Lock className="w-3.5 h-3.5 text-blue-600" />
                <span>Assessment Integrity Controls</span>
              </h3>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div>
                    <span className="font-semibold text-slate-800 block">Fullscreen Browser Lock Enforcement</span>
                    <span className="text-[11px] text-slate-400">Forces candidate browser into fullscreen and traps escape key presses during exam.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFullscreenRequired(!fullscreenRequired)}
                    className={`w-10 h-5.5 rounded-full transition-colors relative p-0.5 shrink-0 ${fullscreenRequired ? 'bg-blue-600' : 'bg-slate-300'}`}
                  >
                    <span className={`block w-4.5 h-4.5 bg-white rounded-full shadow-xs transform transition-transform ${fullscreenRequired ? 'translate-x-4.5' : 'translate-x-0'}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div>
                    <span className="font-semibold text-slate-800 block">Background Audio & Voice Anomaly Detection</span>
                    <span className="text-[11px] text-slate-400">Captures acoustic decibel thresholds and records whispered speech flags.</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAudioMonitoring(!audioMonitoring)}
                    className={`w-10 h-5.5 rounded-full transition-colors relative p-0.5 shrink-0 ${audioMonitoring ? 'bg-blue-600' : 'bg-slate-300'}`}
                  >
                    <span className={`block w-4.5 h-4.5 bg-white rounded-full shadow-xs transform transition-transform ${audioMonitoring ? 'translate-x-4.5' : 'translate-x-0'}`} />
                  </button>
                </div>

                <div className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                  <div>
                    <span className="font-semibold text-slate-800 block">Tab Switch Tolerance Limit</span>
                    <span className="text-[11px] text-slate-400">Number of window blur events before candidate is locked out.</span>
                  </div>
                  <select
                    value={tabSwitchLimit}
                    onChange={(e) => setTabSwitchLimit(parseInt(e.target.value, 10))}
                    className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={1}>1 Warning (Strict)</option>
                    <option value={3}>3 Warnings (Standard)</option>
                    <option value={5}>5 Warnings (Lenient)</option>
                  </select>
                </div>
              </div>
            </div>

            <Button 
              onClick={handleSaveSecurity} 
              disabled={isSaving} 
              variant="primary" 
              size="sm" 
              className="w-full py-2.5 text-xs font-semibold"
            >
              {isSaving ? 'Saving Security Policy...' : 'Save Proctoring & Security Policy'}
            </Button>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 4: SUBSCRIPTION & PLAN */}
        {/* ================================================================ */}
        {activeTab === 'billing' && (
          <div className="max-w-3xl space-y-6 text-xs">
            {/* Banner */}
            <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">Active Subscription</span>
                <span className="px-3 py-1 bg-blue-600 text-white rounded-full text-xs font-bold uppercase tracking-wider">
                  {currentPlan}
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {isInternal ? 'Heal Bharat Services Dedicated Enterprise Workspace' : `${currentPlan} Tier SaaS License`}
                </h3>
                <p className="text-slate-600 text-xs mt-1 leading-relaxed">
                  {isInternal
                    ? 'Internal organization plan with unlimited assessments, unlimited proctored candidates, custom white-labeling, and complete administrative capability.'
                    : 'Candidate limits, assessment quotas, and proctoring tiers are configured and maintained through the Sentinel AI Platform Admin.'
                  }
                </p>
              </div>
            </div>

            {/* Quota Meters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
                <div className="flex justify-between font-semibold text-slate-700">
                  <span>Monthly Assessments</span>
                  <span className="text-blue-600 font-bold">{isInternal ? 'Unlimited' : (organization?.quota?.assessmentLimit || '100 / mo')}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-blue-600 rounded-full" style={{ width: isInternal ? '100%' : '35%' }} />
                </div>
                <span className="text-[11px] text-slate-400 block">Dynamic round building active</span>
              </div>

              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
                <div className="flex justify-between font-semibold text-slate-700">
                  <span>Candidate Evaluation Capacity</span>
                  <span className="text-teal-600 font-bold">{isInternal ? 'Unlimited' : (organization?.quota?.candidateLimit || '250 / mo')}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-teal-600 rounded-full" style={{ width: isInternal ? '100%' : '20%' }} />
                </div>
                <span className="text-[11px] text-slate-400 block">Bulk CSV invitations enabled</span>
              </div>

              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
                <div className="flex justify-between font-semibold text-slate-700">
                  <span>Administrator Seats</span>
                  <span className="text-purple-600 font-bold">{isInternal ? 'Unlimited' : (organization?.quota?.staffLimit || '5 Seats')}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-purple-600 rounded-full" style={{ width: isInternal ? '100%' : '40%' }} />
                </div>
                <span className="text-[11px] text-slate-400 block">Multi-tenant role-based access</span>
              </div>

              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs space-y-2">
                <div className="flex justify-between font-semibold text-slate-700">
                  <span>VisionGuard AI Proctoring</span>
                  <span className="text-emerald-600 font-bold">Active & Enforced</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-600 rounded-full" style={{ width: '100%' }} />
                </div>
                <span className="text-[11px] text-slate-400 block">Facial gaze & tab switch monitoring</span>
              </div>
            </div>

            {/* Feature Checklist */}
            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Included Enterprise Capabilities
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Unlimited dynamic assessment pipelines</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Real AI question generation & question bank</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Bulk CSV candidate invitations & token hashing</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Executive PDF reporting & CSV roster exports</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Custom white-label branding & typography</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Multi-tenant data isolation & audit logging</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TAB 5: EMAIL CONFIGURATION (BYOE) */}
        {/* ================================================================ */}
        {activeTab === 'email' && (
          <EmailConfigurationTab
            organizationId={organization?.id || HEAL_BHARAT_ORG_ID}
            organizationName={organization?.name || orgName}
            showToast={showToast}
          />
        )}

      </div>
    </div>
  );
};

export default SettingsPage;
