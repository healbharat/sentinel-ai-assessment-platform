// examRecoveryService.ts
// Automatic Session Recovery & State Rehydration for Sentinel Secure Exam Engine 4.0
// Guarantees: Instant resumption from exact saved state upon browser crash, restart, or refresh.

import { db } from './db';
import { indexedDb } from './indexedDbService';
import { ExamAttemptState, Exam, Invitation } from '../types';
import { validateToken } from './candidateService';

export interface RecoveryCheckResult {
    canResume: boolean;
    attempt?: ExamAttemptState;
    exam?: Exam;
    invitation?: Invitation;
    timeRemainingSeconds: number;
    status: 'RESUMABLE' | 'SUBMITTED' | 'EXPIRED' | 'NOT_STARTED' | 'INVALID_TOKEN';
    message: string;
}

class ExamRecoveryService {
    /**
     * Checks if a returning candidate has an existing attempt that can be resumed
     */
    async checkRecoveryEligibility(token: string): Promise<RecoveryCheckResult> {
        // Step 1: Validate Invitation Token
        const invitation = await validateToken(token);
        if (!invitation) {
            return {
                canResume: false,
                status: 'INVALID_TOKEN',
                timeRemainingSeconds: 0,
                message: 'Invalid or revoked assessment invitation link.'
            };
        }

        const candidateId = invitation.candidateId || invitation.candidateEmail;
        const examId = invitation.examId;

        // Step 2: Fetch assigned assessment
        const exam = await db.getExamById(examId);
        if (!exam) {
            return {
                canResume: false,
                status: 'INVALID_TOKEN',
                timeRemainingSeconds: 0,
                message: 'Assigned examination definition could not be located.'
            };
        }

        // Step 3: Check for existing attempt in Firestore
        let attempt = await db.findActiveAttempt(candidateId, examId);

        // Fallback: Check local IndexedDB checkpoint if Firestore query is empty
        if (!attempt) {
            // Attempt ID pattern
            const potentialAttemptId = `att_${candidateId.replace(/[^a-zA-Z0-9]/g, '_')}_${examId}`;
            attempt = await indexedDb.getCheckpoint(potentialAttemptId);
        }

        if (!attempt) {
            return {
                canResume: false,
                status: 'NOT_STARTED',
                exam,
                invitation,
                timeRemainingSeconds: (exam.durationMinutes || 60) * 60,
                message: 'No previous attempt found. Candidate may start fresh examination.'
            };
        }

        // Step 4: Check if already submitted
        if (attempt.status === 'SUBMITTED') {
            return {
                canResume: false,
                status: 'SUBMITTED',
                attempt,
                exam,
                invitation,
                timeRemainingSeconds: 0,
                message: 'This examination has already been finalized and submitted.'
            };
        }

        // Step 5: Authoritative Server Timer Calculation
        const now = Date.now();
        const deadline = new Date(attempt.deadlineAt).getTime();
        const remainingSeconds = Math.max(0, Math.floor((deadline - now) / 1000));

        if (remainingSeconds <= 0) {
            return {
                canResume: false,
                status: 'EXPIRED',
                attempt,
                exam,
                invitation,
                timeRemainingSeconds: 0,
                message: 'The examination time window has expired.'
            };
        }

        // Step 6: Valid Incomplete Attempt Found -> Eligible for Resume!
        return {
            canResume: true,
            status: 'RESUMABLE',
            attempt,
            exam,
            invitation,
            timeRemainingSeconds: remainingSeconds,
            message: `Existing attempt found from ${new Date(attempt.lastSaveAt).toLocaleTimeString()}. Ready to resume with ${remainingSeconds}s remaining.`
        };
    }

    /**
     * Initializes a fresh attempt or recovers an existing attempt
     */
    async initializeOrResumeAttempt(
        token: string,
        invitation: Invitation,
        exam: Exam,
        durationMinutes: number
    ): Promise<ExamAttemptState> {
        const candidateId = invitation.candidateId || invitation.candidateEmail;
        const examId = invitation.examId;
        const attemptId = `att_${candidateId.replace(/[^a-zA-Z0-9]/g, '_')}_${examId}`;

        // Check if existing attempt exists
        const existing = await db.getExamAttempt(attemptId);
        const now = new Date();

        if (existing && existing.status !== 'SUBMITTED') {
            const deadline = new Date(existing.deadlineAt).getTime();
            const remaining = Math.max(0, Math.floor((deadline - now.getTime()) / 1000));

            // Return preserved attempt without overwriting questions or answers
            return {
                ...existing,
                timeRemainingSeconds: remaining,
                lastSaveAt: now.toISOString()
            };
        }

        // Create new authoritative attempt
        const totalDurationSec = durationMinutes * 60;
        const deadlineDate = new Date(now.getTime() + totalDurationSec * 1000);

        const newAttempt: ExamAttemptState = {
            attemptId,
            candidateId,
            candidateName: invitation.candidateName,
            candidateEmail: invitation.candidateEmail,
            examId,
            examTitle: exam.title,
            organizationId: invitation.organizationId || exam.organizationId || 'org_heal_bharat',
            token,
            status: 'IN_PROGRESS',
            currentRoundIndex: 0,
            currentQuestionIndex: 0,
            answers: {},
            codingDrafts: {},
            flaggedQuestions: [],
            visitedQuestions: [],
            startedAt: now.toISOString(),
            deadlineAt: deadlineDate.toISOString(),
            timeRemainingSeconds: totalDurationSec,
            cheatScore: 0,
            incidents: [],
            version: 1,
            lastSaveAt: now.toISOString()
        };

        await db.saveExamAttempt(newAttempt);
        await indexedDb.saveCheckpoint(newAttempt);

        return newAttempt;
    }
}

export const examRecoveryService = new ExamRecoveryService();
