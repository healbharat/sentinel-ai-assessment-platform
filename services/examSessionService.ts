// examSessionService.ts
// Secure Single-Session & Device Enforcement for Sentinel Secure Exam Engine 4.0
// Guarantees: One candidate, one active exam session across all devices.

import { db } from './db';
import { ExamSessionLease, Invitation } from '../types';
import { validateToken } from './candidateService';

export interface DeviceInfo {
    browser: string;
    os: string;
    isMobile: boolean;
    screenResolution: string;
    cameraLabel?: string;
    isBuiltInCamera?: boolean;
}

export interface ClaimSessionResult {
    success: boolean;
    session?: ExamSessionLease;
    error?: string;
    code?: 'ACTIVE_SESSION_EXISTS' | 'INVALID_TOKEN' | 'EXAM_UNAVAILABLE' | 'SESSION_ERROR';
    existingSession?: {
        deviceId: string;
        browser: string;
        lastActive: string;
    };
}

class ExamSessionService {
    private activeHeartbeatTimer: any = null;
    private currentSessionId: string | null = null;

    /**
     * Inspect browser and hardware metadata to identify integrated cameras
     */
    detectDeviceInfo(cameraLabel?: string): DeviceInfo {
        if (typeof window === 'undefined') {
            return {
                browser: 'Node / Server',
                os: 'Linux',
                isMobile: false,
                screenResolution: '1920x1080',
                cameraLabel: cameraLabel || 'Default Camera',
                isBuiltInCamera: true
            };
        }

        const ua = navigator.userAgent;
        let browser = 'Unknown Browser';
        if (ua.includes('Firefox')) browser = 'Firefox';
        else if (ua.includes('Edg/')) browser = 'Microsoft Edge';
        else if (ua.includes('Chrome/')) browser = 'Google Chrome';
        else if (ua.includes('Safari/')) browser = 'Safari';

        let os = 'Unknown OS';
        if (ua.includes('Win')) os = 'Windows';
        else if (ua.includes('Mac')) os = 'macOS';
        else if (ua.includes('Linux')) os = 'Linux';
        else if (ua.includes('Android')) os = 'Android';
        else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';

        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
        const screenResolution = `${window.screen.width}x${window.screen.height}`;
        const isBuiltInCamera = this.isLikelyBuiltInCamera(cameraLabel || '');

        return {
            browser,
            os,
            isMobile,
            screenResolution,
            cameraLabel,
            isBuiltInCamera
        };
    }

    /**
     * Heuristic analysis of camera device label to detect built-in / integrated laptop webcam
     */
    isLikelyBuiltInCamera(label: string): boolean {
        if (!label) return false;
        const lower = label.toLowerCase();
        const builtInKeywords = [
            'integrated',
            'internal',
            'built-in',
            'facetime',
            'webcam internal',
            'pc camera',
            'front camera',
            'camera front',
            'hp truevision',
            'dell integrated',
            'lenovo easycamera',
            'asus uvc'
        ];
        return builtInKeywords.some(keyword => lower.includes(keyword));
    }

    /**
     * Generates or retrieves unique persistent device fingerprint
     */
    getOrCreateDeviceId(): string {
        if (typeof window === 'undefined') return 'server_device_' + Date.now();
        let devId = localStorage.getItem('sentinel_device_id');
        if (!devId) {
            devId = 'dev_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
            localStorage.setItem('sentinel_device_id', devId);
        }
        return devId;
    }

    /**
     * Attempts to claim an exclusive active session lease for the candidate attempt
     */
    async claimSession(
        candidateId: string,
        candidateEmail: string,
        examId: string,
        attemptId: string,
        organizationId: string,
        cameraLabel?: string
    ): Promise<ClaimSessionResult> {
        const deviceId = this.getOrCreateDeviceId();
        const deviceInfo = this.detectDeviceInfo(cameraLabel);
        const sessionId = `sess_${attemptId}`;

        try {
            // Check if active lease already exists
            const existingLease = await db.getSessionLease(sessionId);
            const now = Date.now();

            if (existingLease && existingLease.active) {
                const leaseExpiry = new Date(existingLease.leaseExpiresAt).getTime();
                // If lease has not expired and belongs to another device, block concurrent session
                if (leaseExpiry > now && existingLease.deviceId !== deviceId) {
                    return {
                        success: false,
                        code: 'ACTIVE_SESSION_EXISTS',
                        error: 'An exam session is already active on another device or browser tab.',
                        existingSession: {
                            deviceId: existingLease.deviceId,
                            browser: existingLease.deviceInfo?.browser || 'Other Device',
                            lastActive: existingLease.lastHeartbeat
                        }
                    };
                }
            }

            // Create / Renew Session Lease
            const newLease: ExamSessionLease = {
                id: sessionId,
                candidateId,
                candidateEmail,
                examId,
                attemptId,
                organizationId,
                sessionToken: `stok_${Math.random().toString(36).substring(2, 12)}_${Date.now()}`,
                deviceId,
                deviceInfo,
                active: true,
                leaseExpiresAt: new Date(now + 45000).toISOString(), // 45 seconds rolling lease
                lastHeartbeat: new Date(now).toISOString(),
                createdAt: existingLease?.createdAt || new Date(now).toISOString()
            };

            await db.claimSessionLease(newLease);
            this.currentSessionId = sessionId;
            this.startHeartbeat(sessionId);

            return {
                success: true,
                session: newLease
            };
        } catch (err: any) {
            console.error('[ExamSessionService] Claim lease error:', err);
            return {
                success: false,
                code: 'SESSION_ERROR',
                error: err.message || 'Failed to claim exam session lease.'
            };
        }
    }

    /**
     * Start continuous 15-second heartbeat to renew the active session lease
     */
    startHeartbeat(sessionId: string): void {
        this.stopHeartbeat();
        this.currentSessionId = sessionId;

        this.activeHeartbeatTimer = setInterval(async () => {
            try {
                await db.heartbeatSessionLease(sessionId);
            } catch (e) {
                console.warn('[ExamSessionService] Heartbeat ping failed:', e);
            }
        }, 15000);
    }

    /**
     * Stop session lease heartbeat
     */
    stopHeartbeat(): void {
        if (this.activeHeartbeatTimer) {
            clearInterval(this.activeHeartbeatTimer);
            this.activeHeartbeatTimer = null;
        }
    }

    /**
     * Authorizes recovery of an abandoned session from another device
     */
    async recoverSession(
        candidateId: string,
        candidateEmail: string,
        examId: string,
        attemptId: string,
        organizationId: string,
        cameraLabel?: string
    ): Promise<ClaimSessionResult> {
        const sessionId = `sess_${attemptId}`;
        try {
            // Revoke old session lease first
            await db.releaseSessionLease(sessionId);

            // Re-claim lease on new device
            return await this.claimSession(
                candidateId,
                candidateEmail,
                examId,
                attemptId,
                organizationId,
                cameraLabel
            );
        } catch (err: any) {
            return {
                success: false,
                code: 'SESSION_ERROR',
                error: err.message || 'Failed to authorize exam session recovery.'
            };
        }
    }

    /**
     * Release active lease cleanly on exam submit or finish
     */
    async releaseSession(attemptId?: string): Promise<void> {
        this.stopHeartbeat();
        const sessionId = attemptId 
            ? (attemptId.startsWith('sess_') ? attemptId : `sess_${attemptId}`) 
            : this.currentSessionId;
        if (!sessionId) return;
        try {
            await db.releaseSessionLease(sessionId);
            this.currentSessionId = null;
        } catch (e) {
            console.warn('[ExamSessionService] Failed to release session lease:', e);
        }
    }
}

export const examSessionService = new ExamSessionService();
