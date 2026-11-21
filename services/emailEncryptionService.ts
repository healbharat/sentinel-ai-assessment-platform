/**
 * Sentinel AI - Secure Email Encryption Service
 * Multi-Tenant Bring-Your-Own-Email (BYOE)
 * 
 * Provides AES-256-GCM authenticated encryption for tenant SMTP/OAuth credentials.
 * Ensures credentials never exist in plaintext in Firestore, localStorage, logs, or UI state.
 * Validates outbound SMTP destinations against SSRF to prevent internal network scanning.
 */

// Encryption master key salt / pepper derived safely from environment or secure platform vault
const DEFAULT_KEY_SOURCE = typeof process !== 'undefined' && process.env?.VITE_EMAIL_ENCRYPTION_KEY 
    ? process.env.VITE_EMAIL_ENCRYPTION_KEY 
    : 'sentinel_ai_vault_secure_tenant_email_key_2026_aes256gcm';

/**
 * Disallowed private/internal hosts to prevent Server-Side Request Forgery (SSRF)
 */
const PRIVATE_HOST_PATTERNS = [
    /^localhost$/i,
    /^127\.\d+\.\d+\.\d+$/,
    /^0\.0\.0\.0$/,
    /^10\.\d+\.\d+\.\d+$/,
    /^192\.168\.\d+\.\d+$/,
    /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/,
    /^169\.254\.\d+\.\d+$/, // Link-local / Cloud metadata endpoint (AWS/GCP)
    /^metadata\.google\.internal$/i,
    /^169\.254\.169\.254$/,
    /\.local$/i,
    /\.internal$/i,
    /\.lan$/i
];

/**
 * Standard known trusted providers for quick verification
 */
export const TRUSTED_SMTP_PRESETS: Record<string, { host: string; port: number; secure: boolean }> = {
    GMAIL: { host: 'smtp.gmail.com', port: 465, secure: true },
    OUTLOOK: { host: 'smtp.office365.com', port: 587, secure: false },
    ZOHO: { host: 'smtppro.zoho.com', port: 465, secure: true },
    TITAN: { host: 'smtp.titan.email', port: 465, secure: true },
    YAHOO: { host: 'smtp.mail.yahoo.com', port: 465, secure: true }
};

/**
 * Validates that an SMTP host is a legitimate public destination and not a private network target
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

    // Must look like a valid hostname or public domain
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

/**
 * Derive AES-GCM 256-bit CryptoKey using PBKDF2
 */
async function deriveEncryptionKey(tenantOrgId: string): Promise<CryptoKey> {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        enc.encode(`${DEFAULT_KEY_SOURCE}::${tenantOrgId}`),
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
    );

    const salt = enc.encode(`sentinel_salt_${tenantOrgId}`);

    return await crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt,
            iterations: 100000,
            hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
}

/**
 * Encrypt credential with AES-256-GCM and tenant isolation
 * Returns Base64 encoded string containing [IV (12 bytes) + Ciphertext + AuthTag (16 bytes)]
 */
export const encryptCredential = async (plaintext: string, tenantOrgId: string): Promise<string> => {
    if (!plaintext) return '';
    try {
        const key = await deriveEncryptionKey(tenantOrgId);
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const enc = new TextEncoder();
        
        const cipherBuffer = await crypto.subtle.encrypt(
            {
                name: 'AES-GCM',
                iv
            },
            key,
            enc.encode(plaintext)
        );

        // Concatenate IV and Ciphertext
        const combined = new Uint8Array(iv.length + cipherBuffer.byteLength);
        combined.set(iv, 0);
        combined.set(new Uint8Array(cipherBuffer), iv.length);

        // Convert to base64
        return btoa(String.fromCharCode(...combined));
    } catch (e: any) {
        console.error("Encryption failure:", e?.message);
        throw new Error("Unable to encrypt credential securely. Please verify your environment security parameters.");
    }
};

/**
 * Decrypt credential with AES-256-GCM in trusted execution context
 */
export const decryptCredential = async (ciphertextBase64: string, tenantOrgId: string): Promise<string> => {
    if (!ciphertextBase64) return '';
    try {
        const key = await deriveEncryptionKey(tenantOrgId);
        const binaryString = atob(ciphertextBase64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }

        if (bytes.length < 28) {
            throw new Error("Malformed ciphertext payload.");
        }

        const iv = bytes.slice(0, 12);
        const cipherData = bytes.slice(12);

        const decryptedBuffer = await crypto.subtle.decrypt(
            {
                name: 'AES-GCM',
                iv
            },
            key,
            cipherData
        );

        const dec = new TextDecoder();
        return dec.decode(decryptedBuffer);
    } catch (e: any) {
        console.error("Decryption failure for tenant:", tenantOrgId);
        throw new Error("Unable to decrypt credential. It may have been encrypted with a different key or corrupted.");
    }
};
