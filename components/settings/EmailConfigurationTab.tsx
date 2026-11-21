import React, { useState, useEffect } from 'react';
import { 
    TenantEmailConfig, 
    TenantEmailLog, 
    TenantEmailProvider, 
    SentinelEmailEventType 
} from '../../types';
import { tenantEmailService } from '../../services/tenantEmailService';
import { validateSmtpHost, TRUSTED_SMTP_PRESETS } from '../../services/emailEncryptionService';
import { Button } from '../ui/Button';
import { 
    Mail, 
    Server, 
    Key, 
    ShieldCheck, 
    CheckCircle2, 
    AlertCircle, 
    RefreshCw, 
    Send, 
    Trash2, 
    Eye, 
    EyeOff, 
    Lock, 
    Clock, 
    Info, 
    ExternalLink, 
    Sparkles, 
    Check, 
    ChevronRight,
    Loader2
} from 'lucide-react';

interface EmailConfigurationTabProps {
    organizationId: string;
    organizationName: string;
    showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const EmailConfigurationTab: React.FC<EmailConfigurationTabProps> = ({
    organizationId,
    organizationName,
    showToast
}) => {
    const [config, setConfig] = useState<TenantEmailConfig | null>(null);
    const [logs, setLogs] = useState<TenantEmailLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isTesting, setIsTesting] = useState(false);

    // Form states
    const [provider, setProvider] = useState<TenantEmailProvider>('GMAIL_APP_PASSWORD');
    const [senderDisplayName, setSenderDisplayName] = useState(organizationName || '');
    const [senderEmail, setSenderEmail] = useState('');
    const [replyToAddress, setReplyToAddress] = useState('');
    const [smtpHost, setSmtpHost] = useState(TRUSTED_SMTP_PRESETS.GMAIL.host);
    const [smtpPort, setSmtpPort] = useState(TRUSTED_SMTP_PRESETS.GMAIL.port);
    const [smtpSecure, setSmtpSecure] = useState(TRUSTED_SMTP_PRESETS.GMAIL.secure);
    const [smtpUsername, setSmtpUsername] = useState('');
    const [secretCredential, setSecretCredential] = useState('');
    const [showSecret, setShowSecret] = useState(false);
    const [dailyQuota, setDailyQuota] = useState(500);

    // Test email modal state
    const [showTestModal, setShowTestModal] = useState(false);
    const [testRecipientEmail, setTestRecipientEmail] = useState('');
    const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

    // Credential Rotation modal state
    const [showRotateModal, setShowRotateModal] = useState(false);
    const [newCredentialInput, setNewCredentialInput] = useState('');

    // Active log view tab
    const [logFilter, setLogFilter] = useState<'all' | 'SENT' | 'FAILED' | 'QUEUED'>('all');

    // Load initial config and logs
    const loadData = async () => {
        setLoading(true);
        try {
            const savedCfg = await tenantEmailService.getEmailConfig(organizationId);
            if (savedCfg) {
                setConfig(savedCfg);
                setProvider(savedCfg.provider);
                setSenderDisplayName(savedCfg.senderDisplayName || organizationName);
                setSenderEmail(savedCfg.senderEmail);
                setReplyToAddress(savedCfg.replyToAddress || savedCfg.senderEmail);
                setSmtpHost(savedCfg.smtpHost || TRUSTED_SMTP_PRESETS.GMAIL.host);
                setSmtpPort(savedCfg.smtpPort || TRUSTED_SMTP_PRESETS.GMAIL.port);
                setSmtpSecure(savedCfg.smtpSecure ?? true);
                setSmtpUsername(savedCfg.smtpUsername || savedCfg.senderEmail);
                setDailyQuota(savedCfg.dailyQuota || 500);
            } else {
                setSenderDisplayName(organizationName);
            }

            const initialLogs = await tenantEmailService.getLogs(organizationId);
            setLogs(initialLogs);
        } catch (e: any) {
            console.error("Error loading email settings:", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, [organizationId]);

    // Handle provider selection switch
    const handleProviderChange = (newProvider: TenantEmailProvider) => {
        setProvider(newProvider);
        if (newProvider === 'GMAIL_APP_PASSWORD' || newProvider === 'GMAIL_OAUTH2') {
            setSmtpHost(TRUSTED_SMTP_PRESETS.GMAIL.host);
            setSmtpPort(TRUSTED_SMTP_PRESETS.GMAIL.port);
            setSmtpSecure(TRUSTED_SMTP_PRESETS.GMAIL.secure);
            setDailyQuota(500);
        } else if (newProvider === 'OUTLOOK_OAUTH2') {
            setSmtpHost(TRUSTED_SMTP_PRESETS.OUTLOOK.host);
            setSmtpPort(TRUSTED_SMTP_PRESETS.OUTLOOK.port);
            setSmtpSecure(TRUSTED_SMTP_PRESETS.OUTLOOK.secure);
            setDailyQuota(1000);
        } else if (newProvider === 'CUSTOM_SMTP') {
            setSmtpHost('');
            setSmtpPort(587);
            setSmtpSecure(false);
            setDailyQuota(2000);
        }
    };

    // Save Email Configuration
    const handleSaveConfig = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            if (provider === 'CUSTOM_SMTP') {
                const validation = validateSmtpHost(smtpHost);
                if (!validation.valid) {
                    showToast(validation.reason || "Invalid SMTP Host.", 'error');
                    setIsSaving(false);
                    return;
                }
            }

            const updated = await tenantEmailService.saveEmailConfig(organizationId, {
                provider,
                senderDisplayName: senderDisplayName.trim() || organizationName,
                senderEmail: senderEmail.trim(),
                replyToAddress: replyToAddress.trim() || senderEmail.trim(),
                smtpHost: smtpHost.trim(),
                smtpPort: Number(smtpPort),
                smtpSecure,
                smtpUsername: smtpUsername.trim() || senderEmail.trim(),
                secretCredential: secretCredential.trim() || undefined,
                dailyQuota: Number(dailyQuota)
            });

            setConfig(updated);
            setSecretCredential(''); // Clear input for security
            showToast("Email configuration encrypted and saved successfully!");
        } catch (err: any) {
            showToast(err?.message || "Failed to save email configuration.", 'error');
        } finally {
            setIsSaving(false);
        }
    };

    // Send Test Email
    const handleSendTestEmail = async () => {
        if (!testRecipientEmail.trim() || !testRecipientEmail.includes('@')) {
            showToast("Please enter a valid recipient email address for testing.", 'error');
            return;
        }

        setIsTesting(true);
        setTestResult(null);
        try {
            const outcome = await tenantEmailService.sendTestEmail(organizationId, testRecipientEmail.trim());
            setTestResult(outcome);
            if (outcome.success) {
                showToast("Test email successfully delivered!");
                const freshLogs = await tenantEmailService.getLogs(organizationId);
                setLogs(freshLogs);
                const freshConfig = await tenantEmailService.getEmailConfig(organizationId);
                if (freshConfig) setConfig(freshConfig);
            } else {
                showToast(`Test delivery failed: ${outcome.message}`, 'error');
            }
        } catch (err: any) {
            setTestResult({ success: false, message: err?.message || "Handshake error" });
            showToast(err?.message || "Test dispatch failed.", 'error');
        } finally {
            setIsTesting(false);
        }
    };

    // Rotate Credential Submit
    const handleRotateSubmit = async () => {
        if (!newCredentialInput.trim()) {
            showToast("Please enter a new credential secret.", 'error');
            return;
        }

        setIsSaving(true);
        try {
            await tenantEmailService.rotateCredential(organizationId, newCredentialInput.trim());
            showToast("Credential rotated and re-encrypted successfully!");
            setShowRotateModal(false);
            setNewCredentialInput('');
            const freshConfig = await tenantEmailService.getEmailConfig(organizationId);
            if (freshConfig) setConfig(freshConfig);
        } catch (err: any) {
            showToast(err?.message || "Failed to rotate credential.", 'error');
        } finally {
            setIsSaving(false);
        }
    };

    // Disconnect Email
    const handleDisconnect = async () => {
        if (!confirm(`Are you sure you want to disconnect ${config?.senderEmail || 'this email configuration'}? Emails will revert to platform defaults.`)) {
            return;
        }

        setIsSaving(true);
        try {
            await tenantEmailService.disconnectEmail(organizationId);
            setConfig(null);
            setSenderEmail('');
            setSecretCredential('');
            showToast("Email mailbox disconnected.");
        } catch (err: any) {
            showToast(err?.message || "Error disconnecting email.", 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const filteredLogs = logs.filter(l => {
        if (logFilter === 'all') return true;
        return l.status === logFilter;
    });

    if (loading) {
        return (
            <div className="py-16 text-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                <span className="text-xs">Loading organization email infrastructure...</span>
            </div>
        );
    }

    return (
        <div className="space-y-8 text-xs">
            {/* Top Overview & Status Card */}
            <div className="p-6 bg-slate-900 text-white rounded-2xl shadow-sm border border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="font-bold text-base text-white flex items-center gap-2">
                                <Mail className="w-4 h-4 text-sky-400" />
                                Bring-Your-Own-Email (BYOE) Mailbox
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                config?.connectionStatus === 'CONNECTED' 
                                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                    : config?.connectionStatus === 'ERROR'
                                        ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                        : 'bg-slate-700 text-slate-300'
                            }`}>
                                {config?.connectionStatus || 'UNCONFIGURED'}
                            </span>
                        </div>
                        <p className="text-slate-400 text-xs max-w-xl">
                            All assessment invitations, scorecards, interview bookings, and offer letters for <strong>{organizationName}</strong> are dispatched directly from your approved business mailbox.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {config && (
                            <>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => {
                                        setTestRecipientEmail(config.senderEmail);
                                        setShowTestModal(true);
                                    }}
                                    className="bg-slate-800 hover:bg-slate-700 text-white border-slate-700 text-xs"
                                >
                                    <Send className="w-3.5 h-3.5 mr-1 text-sky-400" /> Send Test Email
                                </Button>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setShowRotateModal(true)}
                                    className="bg-slate-800 hover:bg-slate-700 text-white border-slate-700 text-xs"
                                >
                                    <Key className="w-3.5 h-3.5 mr-1 text-amber-400" /> Rotate Credential
                                </Button>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    onClick={handleDisconnect}
                                    className="bg-red-950/40 hover:bg-red-900/60 text-red-400 border-red-800/40 text-xs"
                                >
                                    <Trash2 className="w-3.5 h-3.5 mr-1" /> Disconnect
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                {config && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-800/80 text-[11px]">
                        <div>
                            <span className="text-slate-400 block mb-0.5">Approved Sender</span>
                            <span className="font-semibold text-white truncate block">{config.senderEmail}</span>
                        </div>
                        <div>
                            <span className="text-slate-400 block mb-0.5">Connection Method</span>
                            <span className="font-semibold text-sky-300 block">{config.provider.replace('_', ' ')}</span>
                        </div>
                        <div>
                            <span className="text-slate-400 block mb-0.5">Daily Quota Usage</span>
                            <span className="font-semibold text-emerald-400 block">
                                {config.sentToday || 0} / {config.dailyQuota} sent
                            </span>
                        </div>
                        <div>
                            <span className="text-slate-400 block mb-0.5">Encrypted Secret</span>
                            <span className="font-mono text-slate-400 block">{config.credentialMasked || '••••••••••••'}</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Provider Selection Cards */}
            <div>
                <h3 className="font-bold text-slate-900 text-sm mb-3">1. Select Your Email Connection Method</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Option 1: Gmail / Google Workspace */}
                    <div 
                        onClick={() => handleProviderChange('GMAIL_APP_PASSWORD')}
                        className={`p-5 rounded-xl border cursor-pointer transition-all ${
                            provider.startsWith('GMAIL')
                                ? 'bg-blue-50/60 border-blue-500 ring-2 ring-blue-500/20'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                <span className="w-6 h-6 rounded-lg bg-red-100 text-red-600 flex items-center justify-center font-bold text-xs">G</span>
                                Google Workspace / Gmail
                            </span>
                            {provider.startsWith('GMAIL') && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                        </div>
                        <p className="text-slate-500 text-xs mb-3">
                            Connect your organization's Google Workspace or personal Gmail using a dedicated 16-character App Password.
                        </p>
                        <span className="inline-block text-[10px] font-bold bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-200">
                            Zero Cost • Instant Setup
                        </span>
                    </div>

                    {/* Option 2: Microsoft 365 / Outlook */}
                    <div 
                        onClick={() => handleProviderChange('OUTLOOK_OAUTH2')}
                        className={`p-5 rounded-xl border cursor-pointer transition-all ${
                            provider.startsWith('OUTLOOK')
                                ? 'bg-blue-50/60 border-blue-500 ring-2 ring-blue-500/20'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                <span className="w-6 h-6 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">M</span>
                                Microsoft 365 / Outlook
                            </span>
                            {provider.startsWith('OUTLOOK') && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                        </div>
                        <p className="text-slate-500 text-xs mb-3">
                            Connect corporate Exchange / Microsoft 365 mailboxes with Modern Authentication or SMTP relay.
                        </p>
                        <span className="inline-block text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                            Enterprise Outlook
                        </span>
                    </div>

                    {/* Option 3: Custom Business SMTP */}
                    <div 
                        onClick={() => handleProviderChange('CUSTOM_SMTP')}
                        className={`p-5 rounded-xl border cursor-pointer transition-all ${
                            provider === 'CUSTOM_SMTP'
                                ? 'bg-blue-50/60 border-blue-500 ring-2 ring-blue-500/20'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                    >
                        <div className="flex items-center justify-between mb-2">
                            <span className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                <Server className="w-4 h-4 text-slate-700" />
                                Custom Business SMTP
                            </span>
                            {provider === 'CUSTOM_SMTP' && <CheckCircle2 className="w-4 h-4 text-blue-600" />}
                        </div>
                        <p className="text-slate-500 text-xs mb-3">
                            Connect your college or enterprise mail servers (Zoho, Titan, Sendgrid, Mailgun, or on-premise relay).
                        </p>
                        <span className="inline-block text-[10px] font-bold bg-purple-50 text-purple-700 px-2 py-0.5 rounded border border-purple-200">
                            SSRF-Protected Host
                        </span>
                    </div>
                </div>
            </div>

            {/* Provider-Specific Setup Instructions Accordion */}
            {provider.startsWith('GMAIL') && (
                <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl text-amber-900 space-y-2">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-amber-800">
                        <Info className="w-4 h-4 text-amber-600" />
                        <span>How to get your Google 16-Character App Password (2 Minutes):</span>
                    </div>
                    <ol className="list-decimal list-inside space-y-1 text-xs text-amber-800/90 pl-1">
                        <li>Visit your <strong>Google Account Security</strong> page (<a href="https://myaccount.google.com/security" target="_blank" rel="noreferrer" className="underline font-semibold">myaccount.google.com/security</a>).</li>
                        <li>Ensure <strong>2-Step Verification</strong> is turned ON.</li>
                        <li>Search for <strong>"App Passwords"</strong> or visit <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="underline font-semibold">myaccount.google.com/apppasswords</a>.</li>
                        <li>Enter an app name (e.g. <code>Sentinel AI</code>) and click <strong>Create</strong>.</li>
                        <li>Copy the generated 16-character password and paste it below into <strong>Secret Credential</strong>.</li>
                    </ol>
                </div>
            )}

            {/* Configuration Form */}
            <form onSubmit={handleSaveConfig} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-5">
                <h3 className="font-bold text-slate-900 text-sm pb-3 border-b border-slate-100 flex items-center gap-2">
                    <Lock className="w-4 h-4 text-blue-600" /> 2. Mailbox Parameters & Encrypted Credentials
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Sender Display Name */}
                    <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                            Sender Display Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            required
                            type="text"
                            value={senderDisplayName}
                            onChange={(e) => setSenderDisplayName(e.target.value)}
                            placeholder="e.g. Heal Bharat Recruitment"
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    {/* Sender Email Address */}
                    <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                            Sender Email Address <span className="text-red-500">*</span>
                        </label>
                        <input
                            required
                            type="email"
                            value={senderEmail}
                            onChange={(e) => setSenderEmail(e.target.value)}
                            placeholder="careers@yourorganization.com"
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    {/* Reply-To Address */}
                    <div>
                        <label className="block font-semibold text-slate-700 mb-1">Reply-To Address (Optional)</label>
                        <input
                            type="email"
                            value={replyToAddress}
                            onChange={(e) => setReplyToAddress(e.target.value)}
                            placeholder="hr-replies@yourorganization.com"
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    {/* SMTP Username */}
                    <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                            SMTP Username <span className="text-red-500">*</span>
                        </label>
                        <input
                            required
                            type="text"
                            value={smtpUsername || senderEmail}
                            onChange={(e) => setSmtpUsername(e.target.value)}
                            placeholder="Usually your full email address"
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    {/* SMTP Host (Custom SMTP only) */}
                    {provider === 'CUSTOM_SMTP' && (
                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">
                                SMTP Host <span className="text-red-500">*</span>
                            </label>
                            <input
                                required
                                type="text"
                                value={smtpHost}
                                onChange={(e) => setSmtpHost(e.target.value)}
                                placeholder="smtp.yourserver.com"
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                    )}

                    {/* SMTP Port & TLS (Custom SMTP only) */}
                    {provider === 'CUSTOM_SMTP' && (
                        <div className="grid grid-cols-2 gap-2">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Port</label>
                                <input
                                    type="number"
                                    value={smtpPort}
                                    onChange={(e) => setSmtpPort(Number(e.target.value))}
                                    placeholder="587"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                            <div className="flex items-center pt-5">
                                <label className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                    <input
                                        type="checkbox"
                                        checked={smtpSecure}
                                        onChange={(e) => setSmtpSecure(e.target.checked)}
                                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    <span>SSL / TLS</span>
                                </label>
                            </div>
                        </div>
                    )}

                    {/* Secret Credential Input */}
                    <div className="sm:col-span-2">
                        <label className="block font-semibold text-slate-700 mb-1">
                            {config?.credentialMasked ? 'Update Secret Credential / App Password' : 'Secret Credential / App Password'}
                            <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                            <input
                                required={!config?.encryptedCredential}
                                type={showSecret ? 'text' : 'password'}
                                value={secretCredential}
                                onChange={(e) => setSecretCredential(e.target.value)}
                                placeholder={config?.credentialMasked ? `Currently set: ${config.credentialMasked}` : 'Enter App Password or SMTP password'}
                                className="w-full px-3 py-2 pr-10 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                            />
                            <button
                                type="button"
                                onClick={() => setShowSecret(!showSecret)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            >
                                {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                            Stored with AES-256-GCM symmetric encryption. Never logged or exposed in plaintext.
                        </p>
                    </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                    <span className="text-slate-400 text-[11px]">
                        Tenant Isolation: Credentials strictly bounded to Organization ID: <code>{organizationId}</code>
                    </span>
                    <Button
                        type="submit"
                        variant="primary"
                        disabled={isSaving}
                        className="px-6 py-2 shadow-sm"
                    >
                        {isSaving ? 'Encrypting & Saving...' : 'Save Configuration'}
                    </Button>
                </div>
            </form>

            {/* Delivery Logs Table */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                            <Clock className="w-4 h-4 text-blue-600" /> Delivery Audit Logs ({logs.length})
                        </h3>
                        <p className="text-slate-400 text-xs mt-0.5">
                            Authoritative event log of all assessment invitations and lifecycle dispatches
                        </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <button
                            onClick={() => setLogFilter('all')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                logFilter === 'all' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            All ({logs.length})
                        </button>
                        <button
                            onClick={() => setLogFilter('SENT')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                logFilter === 'SENT' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Sent ({logs.filter(l => l.status === 'SENT').length})
                        </button>
                        <button
                            onClick={() => setLogFilter('FAILED')}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                logFilter === 'FAILED' ? 'bg-red-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            Failed ({logs.filter(l => l.status === 'FAILED').length})
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                                <th className="px-5 py-3">Recipient</th>
                                <th className="px-5 py-3">Event Type</th>
                                <th className="px-5 py-3">Subject</th>
                                <th className="px-4 py-3 text-center">Status</th>
                                <th className="px-4 py-3 text-center">Attempts</th>
                                <th className="px-5 py-3 text-right">Timestamp</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400">
                                        <Mail className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                                        <span>No delivery records found for this filter.</span>
                                    </td>
                                </tr>
                            ) : (
                                filteredLogs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-5 py-3">
                                            <div className="font-semibold text-slate-900">{log.recipientName || 'Candidate'}</div>
                                            <div className="text-[11px] text-slate-400">{log.recipientEmail}</div>
                                        </td>
                                        <td className="px-5 py-3">
                                            <span className="font-mono text-[11px] font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                                                {log.eventType}
                                            </span>
                                        </td>
                                        <td className="px-5 py-3 text-slate-700 max-w-[240px] truncate">
                                            {log.subject}
                                        </td>
                                        <td className="px-4 py-3 text-center">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                log.status === 'SENT' || log.status === 'DELIVERED'
                                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                    : log.status === 'QUEUED' || log.status === 'SENDING'
                                                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                                        : 'bg-red-50 text-red-700 border border-red-200'
                                            }`}>
                                                {log.status}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-center text-slate-500 font-mono text-[11px]">
                                            {log.attemptsCount} / {log.maxAttempts}
                                        </td>
                                        <td className="px-5 py-3 text-right text-slate-400 text-[11px] font-mono">
                                            {new Date(log.sentAt || log.createdAt).toLocaleTimeString()}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* MODAL 1: SEND TEST EMAIL */}
            {showTestModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 p-6 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                <Send className="w-4 h-4 text-blue-600" /> Send Live Test Email
                            </h3>
                            <button onClick={() => setShowTestModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
                        </div>

                        <p className="text-slate-600 text-xs">
                            Sentinel AI will execute a real handshake and send an authenticated test email from <strong>{config?.senderEmail}</strong>.
                        </p>

                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">Send Test To:</label>
                            <input
                                type="email"
                                value={testRecipientEmail}
                                onChange={(e) => setTestRecipientEmail(e.target.value)}
                                placeholder="your-personal-or-test-email@example.com"
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        {testResult && (
                            <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                                testResult.success ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
                            }`}>
                                {testResult.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />}
                                <span>{testResult.message}</span>
                            </div>
                        )}

                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="secondary" size="sm" onClick={() => setShowTestModal(false)}>
                                Close
                            </Button>
                            <Button
                                variant="primary"
                                size="sm"
                                disabled={isTesting}
                                onClick={handleSendTestEmail}
                                className="bg-blue-600 hover:bg-blue-700"
                            >
                                {isTesting ? 'Sending Handshake...' : 'Send Test Dispatch'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL 2: ROTATE CREDENTIAL */}
            {showRotateModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 p-6 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                <Key className="w-4 h-4 text-amber-500" /> Rotate Mailbox Credential
                            </h3>
                            <button onClick={() => setShowRotateModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
                        </div>

                        <p className="text-slate-600 text-xs">
                            Update the secret credential for <strong>{config?.senderEmail}</strong>. The new password will immediately be encrypted with AES-256-GCM.
                        </p>

                        <div>
                            <label className="block font-semibold text-slate-700 mb-1">New Password / App Password:</label>
                            <input
                                type="password"
                                value={newCredentialInput}
                                onChange={(e) => setNewCredentialInput(e.target.value)}
                                placeholder="Enter new App Password"
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="secondary" size="sm" onClick={() => setShowRotateModal(false)}>
                                Cancel
                            </Button>
                            <Button
                                variant="primary"
                                size="sm"
                                disabled={isSaving}
                                onClick={handleRotateSubmit}
                                className="bg-amber-600 hover:bg-amber-700 text-white"
                            >
                                {isSaving ? 'Rotating...' : 'Confirm Rotation'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
