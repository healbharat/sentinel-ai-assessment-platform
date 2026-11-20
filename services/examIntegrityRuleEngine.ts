// examIntegrityRuleEngine.ts
// Centralized Exam Integrity, Violation Scoring & Warning Rule Engine
// Sentinel Secure Exam Engine 4.0

import { ExamSecurityIncident, ExamIntegrityRule } from '../types';

export const DEFAULT_INTEGRITY_RULES: ExamIntegrityRule[] = [
    {
        id: 'rule_camera_required',
        name: 'Camera Required for Proctored Exams',
        enabled: true,
        severity: 'HIGH',
        category: 'DETERMINISTIC_POLICY',
        warningMessage: 'Video camera feed is required for this proctored assessment. Please reconnect your camera.',
        minDurationSeconds: 3,
        confidenceThreshold: 1.0,
        requiresProctorReview: true
    },
    {
        id: 'rule_no_camera_switching',
        name: 'No Unauthorized Camera Switching',
        enabled: true,
        severity: 'HIGH',
        category: 'DETERMINISTIC_POLICY',
        warningMessage: 'Camera switching detected. You must continue using the verified laptop camera.',
        minDurationSeconds: 1,
        confidenceThreshold: 1.0,
        requiresProctorReview: true
    },
    {
        id: 'rule_mobile_phone',
        name: 'Mobile Phones Not Allowed',
        enabled: true,
        severity: 'HIGH',
        category: 'AI_INFERRED_SUSPICION',
        warningMessage: 'Mobile phone detected in camera view. Mobile phones are not permitted during this assessment. Please remove the device.',
        minDurationSeconds: 2,
        confidenceThreshold: 0.70,
        requiresProctorReview: true
    },
    {
        id: 'rule_one_active_session',
        name: 'One Active Exam Session',
        enabled: true,
        severity: 'CRITICAL',
        category: 'DETERMINISTIC_POLICY',
        warningMessage: 'An exam session is already active on another device or window.',
        minDurationSeconds: 0,
        confidenceThreshold: 1.0,
        requiresProctorReview: true
    },
    {
        id: 'rule_no_tab_switching',
        name: 'No Unauthorized Tab Switching',
        enabled: true,
        severity: 'HIGH',
        category: 'DETERMINISTIC_POLICY',
        warningMessage: 'Navigating away from the examination window is recorded and restricted.',
        minDurationSeconds: 0,
        confidenceThreshold: 1.0,
        requiresProctorReview: false
    },
    {
        id: 'rule_no_copy_paste',
        name: 'No Copy/Paste Where Restricted',
        enabled: true,
        severity: 'LOW',
        category: 'DETERMINISTIC_POLICY',
        warningMessage: 'Copy and paste shortcuts are disabled to maintain assessment integrity.',
        minDurationSeconds: 0,
        confidenceThreshold: 1.0,
        requiresProctorReview: false
    },
    {
        id: 'rule_fullscreen_required',
        name: 'Fullscreen Required Where Supported',
        enabled: true,
        severity: 'HIGH',
        category: 'DETERMINISTIC_POLICY',
        warningMessage: 'Fullscreen mode was exited. Please re-enter fullscreen mode to continue.',
        minDurationSeconds: 0,
        confidenceThreshold: 1.0,
        requiresProctorReview: false
    },
    {
        id: 'rule_multiple_faces',
        name: 'No Unauthorized Assistance',
        enabled: true,
        severity: 'HIGH',
        category: 'AI_INFERRED_SUSPICION',
        warningMessage: 'Multiple persons detected in camera view. This examination must be completed independently.',
        minDurationSeconds: 3,
        confidenceThreshold: 0.75,
        requiresProctorReview: true
    },
    {
        id: 'rule_camera_covered',
        name: 'Camera View Unobstructed',
        enabled: true,
        severity: 'HIGH',
        category: 'DETERMINISTIC_POLICY',
        warningMessage: 'Camera appears covered or dark. Please ensure sufficient room lighting and an unblocked lens.',
        minDurationSeconds: 2,
        confidenceThreshold: 0.85,
        requiresProctorReview: true
    },
    {
        id: 'rule_audio_silence',
        name: 'Quiet Examination Environment',
        enabled: true,
        severity: 'LOW',
        category: 'AI_INFERRED_SUSPICION',
        warningMessage: 'Elevated ambient audio detected. Please maintain a quiet testing environment.',
        minDurationSeconds: 2,
        confidenceThreshold: 0.60,
        requiresProctorReview: false
    }
];

class ExamIntegrityRuleEngine {
    private rules: Map<string, ExamIntegrityRule> = new Map();

    constructor() {
        DEFAULT_INTEGRITY_RULES.forEach(r => this.rules.set(r.id, r));
    }

    getRules(): ExamIntegrityRule[] {
        return Array.from(this.rules.values());
    }

    /**
     * Calculates the aggregate integrity risk score (0 - 100) from logged incidents.
     * High integrity score means clean assessment; higher cheat score means elevated proctor attention.
     */
    calculateCheatScore(incidents: ExamSecurityIncident[]): number {
        if (!incidents || incidents.length === 0) return 0;

        let total = 0;
        incidents.forEach(inc => {
            // Do not penalize if marked as false positive
            if (inc.isFalsePositive) return;

            switch (inc.type) {
                case 'PHONE_DETECTED':
                    total += 25; // Elevated suspicion, requires review
                    break;
                case 'MULTIPLE_FACES':
                    total += 20;
                    break;
                case 'FACE_MISSING':
                    total += 10;
                    break;
                case 'TAB_SWITCH':
                    total += 12;
                    break;
                case 'FULLSCREEN_EXIT':
                    total += 10;
                    break;
                case 'CAMERA_DISCONNECTED':
                case 'CAMERA_COVERED':
                    total += 15;
                    break;
                case 'AUDIO_SPIKE':
                    total += 5;
                    break;
                case 'COPY_PASTE':
                    total += 5;
                    break;
                case 'SESSION_CONCURRENT_BLOCKED':
                    total += 30;
                    break;
                default:
                    total += 5;
            }
        });

        return Math.min(100, total);
    }
}

export const examIntegrityRuleEngine = new ExamIntegrityRuleEngine();
