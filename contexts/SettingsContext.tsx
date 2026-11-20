import React, { createContext, useContext, useState, useEffect } from 'react';
import { OrganizationSettings } from '../types';
import { db } from '../services/db';

const DEFAULT_SETTINGS: OrganizationSettings = {
    orgName: 'Sentinel AI',
    orgLogoUrl: '',
    theme: 'light',
    securityLevel: 'high',
    emailBranding: true,
    plan: 'Free',
    primaryColor: '#2563eb', // Blue-600
    secondaryColor: '#0d9488', // Teal-600
    fontFamily: 'Inter, sans-serif',
    emailEnabled: true,
    officialEmail: 'admin@sentinel.ai',
    phone: '+1 (555) 019-2834',
    website: 'https://sentinel.ai',
    address: '100 Enterprise Way, Suite 400',
    city: 'San Francisco',
    state: 'CA',
    country: 'United States',
    authPersonName: 'Super Admin',
    authPersonDesignation: 'Platform Administrator',
    notifyOnCompletion: true,
    notifyOnIntegrityFlag: true,
    proctoringSensitivity: 'high',
    tabSwitchLimit: 3,
    fullscreenRequired: true,
    audioMonitoring: true
};

interface SettingsContextType {
    settings: OrganizationSettings;
    updateSettings: (newSettings: Partial<OrganizationSettings>) => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [settings, setSettings] = useState<OrganizationSettings>(DEFAULT_SETTINGS);

    const getTenantOrgId = () => {
        try {
            const authUserRaw = localStorage.getItem('sentinel_auth_user');
            if (authUserRaw) {
                const parsed = JSON.parse(authUserRaw);
                if (parsed.organizationId) return parsed.organizationId;
            }
        } catch {}
        return 'org_heal_bharat';
    };

    useEffect(() => {
        const stored = localStorage.getItem('sentinel_org_settings');
        if (stored) {
            setSettings(JSON.parse(stored));
        }

        const orgId = getTenantOrgId();
        const unsub = db.subscribeToOrgSettings(orgId, (liveSettings) => {
            if (liveSettings) {
                setSettings(prev => ({ ...prev, ...liveSettings }));
                localStorage.setItem('sentinel_org_settings', JSON.stringify({ ...settings, ...liveSettings }));
            }
        });

        return () => unsub();
    }, []);

    const updateSettings = (newSettings: Partial<OrganizationSettings>) => {
        setSettings(prev => {
            const updated = { ...prev, ...newSettings };
            localStorage.setItem('sentinel_org_settings', JSON.stringify(updated));
            const orgId = getTenantOrgId();
            db.saveOrgSettings(orgId, updated).catch(() => {});
            return updated;
        });
    };

    // Apply Theme & Branding
    useEffect(() => {
        document.documentElement.setAttribute('data-theme', settings.theme);
        if (settings.theme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }

        // Apply Branding Colors
        const styleId = 'dynamic-theme-styles';
        let styleTag = document.getElementById(styleId);
        if (!styleTag) {
            styleTag = document.createElement('style');
            styleTag.id = styleId;
            document.head.appendChild(styleTag);
        }

        styleTag.innerHTML = `
            :root { --color-primary: ${settings.primaryColor}; }
            .font-sans, body { font-family: ${settings.fontFamily} !important; }
            /* Global Color Overrides */
            .text-indigo-600, .text-indigo-700, .text-purple-600 { color: ${settings.primaryColor} !important; }
            .bg-indigo-600, .bg-indigo-700, .bg-purple-600 { background-color: ${settings.primaryColor} !important; }
            .bg-indigo-50, .bg-indigo-100 { background-color: ${settings.primaryColor}15 !important; } /* 10-20% opacity */
            .border-indigo-600, .border-indigo-200 { border-color: ${settings.primaryColor} !important; }
            .focus\\:ring-indigo-500:focus { --tw-ring-color: ${settings.primaryColor} !important; }
        `;

    }, [settings.theme, settings.primaryColor, settings.secondaryColor, settings.fontFamily]);

    // Apply Title
    useEffect(() => {
        document.title = `${settings.orgName} | Assessment Platform`;
    }, [settings.orgName]);

    return (
        <SettingsContext.Provider value={{ settings, updateSettings }}>
            {children}
        </SettingsContext.Provider>
    );
};

export const useSettings = () => {
    const context = useContext(SettingsContext);
    if (context === undefined) {
        throw new Error('useSettings must be used within a SettingsProvider');
    }
    return context;
};
