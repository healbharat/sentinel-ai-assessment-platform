/**
 * Sentinel AI - Multi-Tenant Bring-Your-Own-Email (BYOE) Engine
 * 
 * Provides isolated, organization-specific email delivery using tenant business mailboxes
 * (Google Workspace / Gmail App Passwords, Microsoft 365, Custom Business SMTP).
 * Ensures zero plaintext credentials, strict multi-tenant isolation, idempotency, rate limiting,
 * and seamless fallback without blocking authoritative Candidate Portal state.
 */

import { db } from './db';
import { 
    TenantEmailConfig, 
    TenantEmailLog, 
    TenantEmailProvider, 
    TenantEmailConnectionStatus,
    SentinelEmailEventType
} from '../types';
import { auth } from './firebase';
import { apiUrl } from './apiConfig';
import {
    maskCredential,
    validateSmtpHost,
    TRUSTED_SMTP_PRESETS
} from './emailEncryptionService';
import { generateEventEmail } from './emailTemplateService';
import { HEAL_BHARAT_ORG_ID } from './migrationService';

export interface SaveEmailConfigInput {
    provider: TenantEmailProvider;
    senderDisplayName: string;
    senderEmail: string;
    replyToAddress?: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpSecure?: boolean;
    smtpUsername?: string;
    secretCredential?: string; // New plaintext password/app password (will be encrypted immediately)
    oauthClientId?: string;
    oauthTenantId?: string;
    dailyQuota?: number;
}

export interface DispatchTenantEmailInput {
    organizationId: string;
    recipientEmail: string;
    recipientName?: string;
    eventType: SentinelEmailEventType;
    eventData: Record<string, any>;
    idempotencyKey?: string;
}

export interface EmailDispatchOutcome {
    success: boolean;
    status: 'SENT' | 'QUEUED' | 'FAILED' | 'RATE_LIMITED';
    message: string;
    logId?: string;
    providerUsed: TenantEmailProvider;
}

export class TenantEmailService {
    private inMemoryQueue: TenantEmailLog[] = [];

    /**
     * Get approved email configuration for organization
     */
    async getEmailConfig(orgId: string): Promise<TenantEmailConfig | null> {
        const cleanOrgId = orgId || HEAL_BHARAT_ORG_ID;
        return await db.getTenantEmailConfig(cleanOrgId);
    }

    /**
     * Save or update organization email configuration with encrypted credentials
     */
    async saveEmailConfig(orgId: string, input: SaveEmailConfigInput): Promise<TenantEmailConfig> {
        const cleanOrgId = orgId || HEAL_BHARAT_ORG_ID;
        const cleanEmail = (input.senderEmail || '').trim().toLowerCase();
        
        if (!cleanEmail || !cleanEmail.includes('@')) {
            throw new Error("A valid sender email address is required.");
        }

        // Determine host and port based on provider
        let host = input.smtpHost;
        let port = Number(input.smtpPort);
        let secure = input.smtpSecure ?? true;

        if (input.provider === 'GMAIL_APP_PASSWORD' || input.provider === 'GMAIL_OAUTH2') {
            host = TRUSTED_SMTP_PRESETS.GMAIL.host;
            port = TRUSTED_SMTP_PRESETS.GMAIL.port;
            secure = TRUSTED_SMTP_PRESETS.GMAIL.secure;
        } else if (input.provider === 'OUTLOOK_OAUTH2') {
            host = TRUSTED_SMTP_PRESETS.OUTLOOK.host;
            port = TRUSTED_SMTP_PRESETS.OUTLOOK.port;
            secure = TRUSTED_SMTP_PRESETS.OUTLOOK.secure;
        } else if (input.provider === 'CUSTOM_SMTP') {
            if (!host) throw new Error("SMTP Host is required for custom SMTP connections.");
            const hostValidation = validateSmtpHost(host);
            if (!hostValidation.valid) {
                throw new Error(hostValidation.reason || "Invalid SMTP Host.");
            }
            if (!port || isNaN(port) || port < 1 || port > 65535) {
                port = 587; // standard submission port
                secure = false;
            }
        }

        // Persist & encrypt credentials strictly on the authenticated backend
        const token = await auth.currentUser?.getIdToken().catch(() => null);
        if (!token) {
            throw new Error('Authentication required to save email configuration.');
        }

        const resp = await fetch(apiUrl('/api/email/config'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                organizationId: cleanOrgId,
                provider: input.provider,
                senderDisplayName: (input.senderDisplayName || '').trim() || 'Sentinel AI Assessment Partner',
                senderEmail: cleanEmail,
                replyToAddress: (input.replyToAddress || '').trim().toLowerCase() || cleanEmail,
                smtpHost: host,
                smtpPort: port,
                smtpSecure: secure,
                smtpUsername: (input.smtpUsername || '').trim() || cleanEmail,
                secretCredential: input.secretCredential?.trim() || undefined,
                oauthClientId: input.oauthClientId?.trim(),
                oauthTenantId: input.oauthTenantId?.trim(),
                dailyQuota: input.dailyQuota
            })
        });

        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.success) {
            throw new Error(data.error || 'Failed to save encrypted email configuration on server.');
        }
        return data.config as TenantEmailConfig;
    }

    /**
     * Rotate tenant credential securely on backend
     */
    async rotateCredential(orgId: string, newSecret: string): Promise<void> {
        const cleanOrgId = orgId || HEAL_BHARAT_ORG_ID;
        if (!newSecret || !newSecret.trim()) {
            throw new Error('A new credential is required for rotation.');
        }
        const token = await auth.currentUser?.getIdToken().catch(() => null);
        if (!token) {
            throw new Error('Authentication required to rotate email credentials.');
        }

        const resp = await fetch(apiUrl('/api/email/rotate'), {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
                organizationId: cleanOrgId,
                secretCredential: newSecret.trim()
            })
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.success) {
            throw new Error(data.error || 'Failed to rotate email credential.');
        }
    }

    /**
     * Disconnect tenant email via authenticated backend
     */
    async disconnectEmail(orgId: string): Promise<void> {
        const cleanOrgId = orgId || HEAL_BHARAT_ORG_ID;
        const token = await auth.currentUser?.getIdToken().catch(() => null);
        if (!token) {
            throw new Error('Authentication required to disconnect email.');
        }
        const resp = await fetch(`/api/email/config/${encodeURIComponent(cleanOrgId)}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok || !data.success) {
            throw new Error(data.error || 'Failed to disconnect email configuration.');
        }
    }

    /**
     * Send test email to verify mailbox handshake and delivery
     */
    async sendTestEmail(orgId: string, testRecipientEmail: string): Promise<EmailDispatchOutcome> {
        const cleanOrgId = orgId || HEAL_BHARAT_ORG_ID;
        const config = await this.getEmailConfig(cleanOrgId);

        if (!config) {
            throw new Error("Email configuration must be saved before testing.");
        }

        const cleanRecipient = (testRecipientEmail || config.senderEmail || '').trim().toLowerCase();
        if (!cleanRecipient || !cleanRecipient.includes('@')) {
            throw new Error("A valid recipient email is required for the test dispatch.");
        }

        const orgs = await db.getOrganizations();
        const currentOrg = orgs.find(o => o.id === cleanOrgId);
        const orgName = currentOrg?.name || 'Sentinel AI Organization';

        const outcome = await this.dispatchTenantEmail({
            organizationId: cleanOrgId,
            recipientEmail: cleanRecipient,
            recipientName: 'Administrator',
            eventType: 'TEST_EMAIL',
            eventData: {
                organizationName: orgName,
                recipientName: 'Administrator',
                recipientEmail: cleanRecipient
            },
            idempotencyKey: `test_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`
        });

        if (outcome.success) {
            await db.updateTenantEmailConfig(cleanOrgId, {
                connectionStatus: 'CONNECTED',
                lastTestedAt: new Date().toISOString(),
                lastError: undefined
            });
        } else {
            await db.updateTenantEmailConfig(cleanOrgId, {
                connectionStatus: 'ERROR',
                lastTestedAt: new Date().toISOString(),
                lastError: outcome.message
            });
        }

        return outcome;
    }

    /**
     * Dispatch email on behalf of tenant with idempotency, rate limiting, and fallback resilience
     */
    async dispatchTenantEmail(params: DispatchTenantEmailInput): Promise<EmailDispatchOutcome> {
        const cleanOrgId = params.organizationId || HEAL_BHARAT_ORG_ID;
        const cleanRecipient = (params.recipientEmail || '').trim().toLowerCase();
        const now = new Date().toISOString();
        const todayStr = now.split('T')[0];

        // Idempotency check: prevent duplicate deliveries within short window
        const idempotencyKey = params.idempotencyKey || `idem_${cleanOrgId}_${cleanRecipient}_${params.eventType}_${Math.floor(Date.now() / 60000)}`;
        const existingLogs = await db.getTenantEmailLogs(cleanOrgId);
        const existingDispatch = existingLogs.find(l => l.idempotencyKey === idempotencyKey && l.status === 'SENT');

        if (existingDispatch) {
            return {
                success: true,
                status: 'SENT',
                message: 'Email already dispatched (idempotency match).',
                logId: existingDispatch.id,
                providerUsed: existingDispatch.provider
            };
        }

        // Load organization config
        let config = await this.getEmailConfig(cleanOrgId);
        const orgs = await db.getOrganizations();
        const currentOrg = orgs.find(o => o.id === cleanOrgId);
        const orgName = currentOrg?.name || config?.senderDisplayName || 'Sentinel AI Assessment Partner';

        const provider: TenantEmailProvider = config?.provider || 'PLATFORM_DEFAULT';
        const senderEmail = config?.senderEmail || 'notifications@sentinelai.com';

        // Check Daily Quota and Rate Limit
        if (config) {
            let sentToday = config.sentToday;
            if (config.lastResetDate !== todayStr) {
                sentToday = 0;
            }

            if (sentToday >= config.dailyQuota) {
                const logItem: TenantEmailLog = {
                    id: `elog_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                    organizationId: cleanOrgId,
                    recipientEmail: cleanRecipient,
                    recipientName: params.recipientName,
                    subject: `Rate Limited: ${params.eventType}`,
                    eventType: params.eventType,
                    provider,
                    senderEmail,
                    status: 'FAILED',
                    attemptsCount: 1,
                    maxAttempts: 3,
                    errorDetails: `Daily sending limit reached (${sentToday}/${config.dailyQuota}). Upgrade plan or wait for daily reset.`,
                    idempotencyKey,
                    createdAt: now
                };
                await db.addTenantEmailLog(logItem);

                return {
                    success: false,
                    status: 'RATE_LIMITED',
                    message: `Organization daily email limit reached (${sentToday}/${config.dailyQuota}).`,
                    logId: logItem.id,
                    providerUsed: provider
                };
            }
        }

        // Generate Branded HTML Content
        const emailContent = generateEventEmail(params.eventType, {
            recipientName: params.recipientName || 'Candidate',
            recipientEmail: cleanRecipient,
            organizationName: orgName,
            ...params.eventData
        });

        // Dispatch strictly via authenticated backend SMTP worker (never decrypts secrets in browser)
        try {
            const token = await auth.currentUser?.getIdToken().catch(() => null);
            if (!token) {
                return {
                    success: false,
                    status: 'QUEUED',
                    message: 'Email queued; authenticated backend session required for SMTP dispatch.',
                    providerUsed: provider
                };
            }

            const resp = await fetch(apiUrl('/api/email/send'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    organizationId: cleanOrgId,
                    recipientEmail: cleanRecipient,
                    recipientName: params.recipientName,
                    subject: emailContent.subject,
                    html: emailContent.html,
                    eventType: params.eventType,
                    idempotencyKey
                })
            });

            const data = await resp.json().catch(() => ({}));
            if (resp.status === 429) {
                return {
                    success: false,
                    status: 'RATE_LIMITED',
                    message: data.error || 'Organization daily email limit reached.',
                    logId: data.logId,
                    providerUsed: provider
                };
            }
            if (!resp.ok || !data.success) {
                return {
                    success: false,
                    status: 'FAILED',
                    message: data.error || 'SMTP delivery failed.',
                    logId: data.logId,
                    providerUsed: provider
                };
            }

            return {
                success: true,
                status: 'SENT',
                message: data.message || `Email sent to ${cleanRecipient}`,
                logId: data.logId,
                providerUsed: data.providerUsed || provider
            };
        } catch (err: any) {
            return {
                success: false,
                status: 'FAILED',
                message: err?.message || 'Email delivery service unavailable.',
                providerUsed: provider
            };
        }
    }

    /**
     * Get delivery logs for an organization
     */
    async getLogs(orgId: string): Promise<TenantEmailLog[]> {
        const cleanOrgId = orgId || HEAL_BHARAT_ORG_ID;
        return await db.getTenantEmailLogs(cleanOrgId);
    }

    /**
     * Get platform-wide email statistics for Super Admin dashboard
     */
    async getPlatformEmailStats(): Promise<{
        totalConnected: number;
        totalDisconnected: number;
        totalSentToday: number;
        totalFailedToday: number;
        recentLogs: TenantEmailLog[];
        configs: TenantEmailConfig[];
    }> {
        const configs = await db.getAllTenantEmailConfigs();
        const logs = await db.getAllTenantEmailLogs();

        const connected = configs.filter(c => c.connectionStatus === 'CONNECTED').length;
        const disconnected = configs.filter(c => c.connectionStatus !== 'CONNECTED').length;

        const todayStr = new Date().toISOString().split('T')[0];
        const sentToday = logs.filter(l => l.status === 'SENT' && (l.sentAt || l.createdAt).startsWith(todayStr)).length;
        const failedToday = logs.filter(l => l.status === 'FAILED' && l.createdAt.startsWith(todayStr)).length;

        return {
            totalConnected: connected,
            totalDisconnected: disconnected,
            totalSentToday: sentToday,
            totalFailedToday: failedToday,
            recentLogs: logs.slice(0, 50),
            configs
        };
    }
}

export const tenantEmailService = new TenantEmailService();
