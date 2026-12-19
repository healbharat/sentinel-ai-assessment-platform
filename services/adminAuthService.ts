import { AdminRole, AdminUser } from '../types';
import { db } from './db';
import { auth } from './firebase';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { apiUrl } from './apiConfig';

const ADMIN_SESSION_KEY = 'sentinel_admin_session';
const ADMIN_MFA_PENDING_KEY = 'sentinel_admin_mfa_pending';

export interface AdminLoginResult {
  requiresMfa: boolean;
  mfaToken?: string;
  user?: AdminUser;
  tempUser?: { id: string; email: string; role: AdminRole; name: string };
}

export const DEFAULT_ADMIN_USERS: AdminUser[] = [];

export const checkLoginLockout = (_email: string): { isLocked: boolean; remainingMinutes: number } => {
  // Enforced server-side via Firebase Auth & /api/admin/login
  return { isLocked: false, remainingMinutes: 0 };
};

/**
 * Super Admin Login Initiation
 * Step 1: Authenticates via Firebase Auth and verifies admin role & MFA status on the backend.
 */
export const loginSuperAdmin = async (email: string, pass: string): Promise<AdminLoginResult> => {
  const cleanEmail = (email || '').trim().toLowerCase();
  const cleanPass = (pass || '').trim();

  if (!cleanEmail || !cleanPass) {
    throw new Error('Administrator email and password are required.');
  }

  // 1. Authenticate with Firebase Authentication (never hardcoded passwords)
  const userCred = await signInWithEmailAndPassword(auth, cleanEmail, cleanPass);
  const idToken = await userCred.user.getIdToken(true);

  // 2. Verify privileged role & MFA challenge on backend
  const resp = await fetch(apiUrl('/api/admin/login'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`
    },
    body: JSON.stringify({ email: cleanEmail })
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.success) {
    await signOut(auth).catch(() => {});
    throw new Error(data.error || 'Administrator authorization failed.');
  }

  if (data.requiresMfa) {
    sessionStorage.setItem(ADMIN_MFA_PENDING_KEY, JSON.stringify({
      mfaToken: data.mfaToken,
      adminId: data.admin.id,
      email: data.admin.email,
      role: data.admin.role,
      name: data.admin.name,
      expiresAt: Date.now() + 5 * 60 * 1000
    }));

    return {
      requiresMfa: true,
      mfaToken: data.mfaToken,
      tempUser: data.admin
    };
  }

  const activeAdmin: AdminUser = {
    ...data.admin,
    sessionToken: data.sessionToken,
    sessionExpiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
    lastLogin: new Date().toISOString()
  };
  localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(activeAdmin));
  return { requiresMfa: false, user: activeAdmin };
};

/**
 * Super Admin MFA Code Verification
 * Step 2: Verifies real TOTP code on the backend against server-only secret.
 */
export const verifyAdminMfa = async (code: string): Promise<AdminUser> => {
  const cleanCode = (code || '').trim();
  const rawPending = sessionStorage.getItem(ADMIN_MFA_PENDING_KEY);
  if (!rawPending) {
    throw new Error('MFA session expired or not initialized. Please sign in again.');
  }

  const pending = JSON.parse(rawPending);
  if (Date.now() > pending.expiresAt) {
    sessionStorage.removeItem(ADMIN_MFA_PENDING_KEY);
    throw new Error('MFA verification window expired. Please initiate login again.');
  }

  if (cleanCode.length !== 6 || !/^\d{6}$/.test(cleanCode)) {
    throw new Error('Please enter a valid 6-digit numeric verification code.');
  }

  const idToken = await auth.currentUser?.getIdToken().catch(() => null);
  if (!idToken) {
    throw new Error('Firebase session expired. Please sign in again.');
  }

  const resp = await fetch(apiUrl('/api/admin/verify-mfa'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${idToken}`
    },
    body: JSON.stringify({
      mfaToken: pending.mfaToken,
      code: cleanCode
    })
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data.success) {
    throw new Error(data.error || 'Invalid MFA verification code.');
  }

  sessionStorage.removeItem(ADMIN_MFA_PENDING_KEY);

  const activeAdmin: AdminUser = {
    id: pending.adminId,
    name: pending.name,
    email: pending.email,
    role: pending.role,
    mfaEnabled: true,
    status: 'ACTIVE',
    createdAt: new Date().toISOString(),
    sessionToken: data.sessionToken,
    sessionExpiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
    lastLogin: new Date().toISOString()
  };

  localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(activeAdmin));
  return activeAdmin;
};

export const getAdminSession = (): AdminUser | null => {
  try {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    const session: AdminUser = JSON.parse(raw);

    if (session.sessionExpiresAt && new Date(session.sessionExpiresAt).getTime() < Date.now()) {
      logoutAdmin();
      return null;
    }

    return session;
  } catch {
    return null;
  }
};

export const logoutAdmin = async () => {
  localStorage.removeItem(ADMIN_SESSION_KEY);
  sessionStorage.removeItem(ADMIN_MFA_PENDING_KEY);
  try {
    await signOut(auth);
  } catch {
    // Ignore
  }
};

export const revokeAdminSession = async (token: string, actorName: string = 'Super Admin') => {
  try {
    const idToken = await auth.currentUser?.getIdToken().catch(() => null);
    if (idToken) {
      await fetch(apiUrl('/api/admin/revoke-session'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        body: JSON.stringify({ sessionToken: token })
      });
    }
    await db.addLog({
      actor: actorName,
      action: 'Admin Session Revoked',
      details: `Session token ${token.substring(0, 10)}... revoked.`,
      severity: 'Warning'
    });
  } catch (e) {
    console.error("Failed to revoke session", e);
  }
};

export const hasAdminPermission = (
  role: AdminRole | undefined,
  module:
    | 'ORGANIZATIONS'
    | 'SUBSCRIPTIONS'
    | 'BILLING'
    | 'SECURITY'
    | 'EMERGENCY'
    | 'MONITORING'
    | 'UPDATES'
    | 'AI'
    | 'ASSESSMENTS'
    | 'NOTIFICATIONS'
    | 'SUPPORT'
    | 'DATA'
    | 'AUDIT'
    | 'SETTINGS'
): boolean => {
  if (!role) return false;
  if (role === 'PLATFORM_OWNER' || role === 'SUPER_ADMIN') return true;

  switch (module) {
    case 'SECURITY':
    case 'EMERGENCY':
      return role === 'SECURITY_ADMIN';
    case 'BILLING':
    case 'SUBSCRIPTIONS':
      return role === 'FINANCE_ADMIN';
    case 'SUPPORT':
      return role === 'SUPPORT_ADMIN';
    case 'MONITORING':
    case 'UPDATES':
    case 'ASSESSMENTS':
      return role === 'OPERATIONS_ADMIN';
    case 'AUDIT':
      return role === 'AUDITOR' || role === 'SECURITY_ADMIN';
    default:
      return false;
  }
};
