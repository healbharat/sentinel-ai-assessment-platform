/**
 * Sentinel AI - Email Host Validation & Display Masking Utilities
 *
 * NOTE: Cryptographic encryption/decryption of tenant SMTP/OAuth secrets
 * has been moved strictly to the backend API (server/index.js) using
 * server-only environment keys. No encryption keys or decryption logic
 * are bundled into frontend JavaScript.
 */

const PRIVATE_HOST_PATTERNS = [
    /^localhost$/i,
    /^127\.\d+\.\d+\.\d+$/,
    /^0\.0\.0\.0$/,
    /^10\.\d+\.\d+\.\d+$/,
    /^192\.168\.\d+\.\d+$/,
    /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/,
    /^169\.254\.\d+\.\d+$/, // Link-local / Cloud metadata endpoint
    /^metadata\.google\.internal$/i,
    /^169\.254\.169\.254$/,
    /\.local$/i,
    /\.internal$/i,
    /\.lan$/i
];

export const TRUSTED_SMTP_PRESETS: Record<string, { host: string; port: number; secure: boolean }> = {
    GMAIL: { host: 'smtp.gmail.com', port: 465, secure: true },
    OUTLOOK: { host: 'smtp.office365.com', port: 587, secure: false },
    ZOHO: { host: 'smtppro.zoho.com', port: 465, secure: true },
    TITAN: { host: 'smtp.titan.email', port: 465, secure: true },
    YAHOO: { host: 'smtp.mail.yahoo.com', port: 465, secure: true }
};

/**
 * Validates that an SMTP host is a legitimate public destination and not a private network target (SSRF protection).
 */
export const validateSmtpHost = (host: string): { valid: boolean; reason?: string } => {
    if (!host || typeof host !== 'string') {
        return { valid: false, reason: 'SMTP Host cannot be empty.' };
    }

    const cleanHost = host.trim().toLowerCase();

    for (const pattern of PRIVATE_HOST_PATTERNS) {
        if (pattern.test(cleanHost)) {
            return {
                valid: false,
                reason: 'Security violation: Outbound connections to local/private network destinations are strictly prohibited.'
            };
        }
    }

    const hostRegex = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;
    if (!hostRegex.test(cleanHost) && !/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(cleanHost)) {
        return { valid: false, reason: 'Invalid host format. Please provide a fully-qualified domain name (e.g. smtp.example.com).' };
    }

    return { valid: true };
};

/**
 * Mask credential for secure display in UI (never exposes raw password)
 */
export const maskCredential = (secret?: string): string => {
    if (!secret) return '••••••••••••';
    if (secret.length <= 4) return '••••••••';
    const last4 = secret.slice(-4);
    return `••••••••••••${last4}`;
};
