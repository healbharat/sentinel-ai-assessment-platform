// focusGuardService.ts
// Browser Focus, Tab Switching, Fullscreen & Clipboard Protection Engine
// Sentinel Secure Exam Engine 4.0

import { ExamSecurityIncident } from '../types';

export type FocusGuardCallback = (event: Omit<ExamSecurityIncident, 'incidentId' | 'attemptId' | 'candidateId' | 'organizationId' | 'timestamp'> & { message: string }) => void;

class FocusGuardService {
    private isMonitoring: boolean = false;
    private onViolation: FocusGuardCallback | null = null;
    private allowCopyPaste: boolean = false;
    private tabSwitchCount: number = 0;
    private fullscreenExitCount: number = 0;
    private lastEventTimes: Record<string, number> = {};
    private eventCooldownMs: number = 2000;

    /**
     * Start active monitoring of browser focus and DOM security events
     */
    start(callback: FocusGuardCallback, options?: { allowCopyPaste?: boolean }): void {
        if (typeof window === 'undefined') return;
        this.stop();
        this.onViolation = callback;
        this.allowCopyPaste = options?.allowCopyPaste || false;
        this.isMonitoring = true;

        document.addEventListener('visibilitychange', this.handleVisibilityChange);
        window.addEventListener('blur', this.handleWindowBlur);
        document.addEventListener('fullscreenchange', this.handleFullscreenChange);
        document.addEventListener('copy', this.handleCopy);
        document.addEventListener('paste', this.handlePaste);
        document.addEventListener('contextmenu', this.handleContextMenu);
        window.addEventListener('keydown', this.handleKeyDown);
    }

    /**
     * Stop event listeners
     */
    stop(): void {
        if (typeof window === 'undefined' || !this.isMonitoring) return;
        this.isMonitoring = false;
        this.onViolation = null;

        document.removeEventListener('visibilitychange', this.handleVisibilityChange);
        window.removeEventListener('blur', this.handleWindowBlur);
        document.removeEventListener('fullscreenchange', this.handleFullscreenChange);
        document.removeEventListener('copy', this.handleCopy);
        document.removeEventListener('paste', this.handlePaste);
        document.removeEventListener('contextmenu', this.handleContextMenu);
        window.removeEventListener('keydown', this.handleKeyDown);
    }

    private emitViolation(
        type: ExamSecurityIncident['type'],
        severity: ExamSecurityIncident['severity'],
        category: ExamSecurityIncident['category'],
        message: string
    ): void {
        const now = Date.now();
        const last = this.lastEventTimes[type] || 0;
        if (now - last < this.eventCooldownMs) return;

        this.lastEventTimes[type] = now;
        if (this.onViolation) {
            this.onViolation({
                type,
                severity,
                category,
                message
            });
        }
    }

    private handleVisibilityChange = (): void => {
        if (document.hidden) {
            this.tabSwitchCount++;
            this.emitViolation(
                'TAB_SWITCH',
                'HIGH',
                'DETERMINISTIC_POLICY',
                `Tab visibility change detected (Tab switch #${this.tabSwitchCount}). You must remain on the exam screen.`
            );
        }
    };

    private handleWindowBlur = (): void => {
        if (!document.hidden) {
            this.emitViolation(
                'WINDOW_BLUR',
                'MEDIUM',
                'DETERMINISTIC_POLICY',
                'Browser window lost focus. Please click back into the examination window.'
            );
        }
    };

    private handleFullscreenChange = (): void => {
        if (!document.fullscreenElement) {
            this.fullscreenExitCount++;
            this.emitViolation(
                'FULLSCREEN_EXIT',
                'HIGH',
                'DETERMINISTIC_POLICY',
                `Fullscreen exited (Event #${this.fullscreenExitCount}). The proctored exam must remain in fullscreen mode.`
            );
        }
    };

    private handleCopy = (e: ClipboardEvent): void => {
        if (!this.allowCopyPaste) {
            e.preventDefault();
            this.emitViolation(
                'COPY_PASTE',
                'LOW',
                'DETERMINISTIC_POLICY',
                'Copying text is restricted during this examination.'
            );
        }
    };

    private handlePaste = (e: ClipboardEvent): void => {
        if (!this.allowCopyPaste) {
            e.preventDefault();
            this.emitViolation(
                'COPY_PASTE',
                'LOW',
                'DETERMINISTIC_POLICY',
                'Pasting external text is restricted during this examination.'
            );
        }
    };

    private handleContextMenu = (e: MouseEvent): void => {
        e.preventDefault();
    };

    private handleKeyDown = (e: KeyboardEvent): void => {
        // Block Inspect Element shortcuts: F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U
        if (
            e.key === 'F12' ||
            (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.key === 'J' || e.key === 'j' || e.key === 'C' || e.key === 'c')) ||
            (e.ctrlKey && (e.key === 'u' || e.key === 'U'))
        ) {
            e.preventDefault();
            this.emitViolation(
                'TAB_SWITCH',
                'MEDIUM',
                'DETERMINISTIC_POLICY',
                'Developer tools and source inspection shortcuts are disabled during examination.'
            );
        }
    };

    getMetrics() {
        return {
            tabSwitchCount: this.tabSwitchCount,
            fullscreenExitCount: this.fullscreenExitCount
        };
    }
}

export const focusGuardService = new FocusGuardService();
