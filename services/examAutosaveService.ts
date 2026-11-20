// examAutosaveService.ts
// Continuous, Zero-Loss Exam State Auto-Save & Checkpointing Engine
// Dual-Tier Architecture: Firestore Real-Time Persistence + IndexedDB Offline Safety

import { db } from './db';
import { indexedDb } from './indexedDbService';
import { ExamAttemptState, CodingDraft } from '../types';

export type AutosaveStatus = 'SAVED' | 'SAVING' | 'OFFLINE_SAVED' | 'SYNCING' | 'ERROR';

export type AutosaveListener = (status: AutosaveStatus, lastSaveTime: Date, unwrittenCount: number) => void;

class ExamAutosaveService {
    private pendingAnswers: Record<string, any> = {};
    private pendingCodingDrafts: Record<string, CodingDraft> = {};
    private pendingFlagged: string[] | null = null;
    private pendingVisited: string[] | null = null;
    private currentRoundIndex: number = 0;
    private currentQuestionIndex: number = 0;
    private attemptId: string | null = null;

    private debounceTimer: any = null;
    private periodicCheckpointTimer: any = null;
    private listeners: Set<AutosaveListener> = new Set();
    private isSaving: boolean = false;
    private hasUnsavedChanges: boolean = false;
    private currentStatus: AutosaveStatus = 'SAVED';
    private lastSaveTime: Date = new Date();
    private mutationVersion: number = 1;

    /**
     * Initializes the auto-save engine for an active candidate attempt
     */
    init(attempt: ExamAttemptState): void {
        this.attemptId = attempt.attemptId;
        this.currentRoundIndex = attempt.currentRoundIndex;
        this.currentQuestionIndex = attempt.currentQuestionIndex;
        this.mutationVersion = attempt.version || 1;
        this.pendingAnswers = { ...attempt.answers };
        this.pendingCodingDrafts = { ...attempt.codingDrafts };
        this.pendingFlagged = [...attempt.flaggedQuestions];
        this.pendingVisited = [...attempt.visitedQuestions];
        this.hasUnsavedChanges = false;
        this.setStatus('SAVED');

        // Setup page visibility flush listener
        if (typeof window !== 'undefined') {
            window.addEventListener('visibilitychange', this.handleVisibilityChange);
            window.addEventListener('beforeunload', this.handleBeforeUnload);
            window.addEventListener('online', this.handleNetworkOnline);
        }

        // Start 30-second periodic checkpoint timer
        this.startPeriodicCheckpoint();
    }

    /**
     * Subscribe to real-time auto-save status changes
     */
    subscribe(listener: AutosaveListener): () => void {
        this.listeners.add(listener);
        listener(this.currentStatus, this.lastSaveTime, this.hasUnsavedChanges ? 1 : 0);
        return () => this.listeners.delete(listener);
    }

    private setStatus(status: AutosaveStatus): void {
        this.currentStatus = status;
        this.listeners.forEach(fn => fn(this.currentStatus, this.lastSaveTime, this.hasUnsavedChanges ? 1 : 0));
    }

    /**
     * Record MCQ / Subjective Answer with 500ms debounce
     */
    recordAnswer(questionId: string, answer: any): void {
        this.pendingAnswers[questionId] = answer;
        this.markUnsaved();

        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
            this.flush();
        }, 500);
    }

    /**
     * Record Coding Editor Draft with 800ms debounce
     */
    recordCodingDraft(questionId: string, draftOrCode: string | CodingDraft, language?: string): void {
        if (typeof draftOrCode === 'string') {
            this.pendingCodingDrafts[questionId] = {
                code: draftOrCode,
                language: language || 'javascript',
                lastSaved: new Date().toISOString()
            };
        } else {
            this.pendingCodingDrafts[questionId] = draftOrCode;
        }
        this.markUnsaved();

        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
            this.flush();
        }, 800);
    }

    recordFlag(questionId: string, isFlagged: boolean): void {
        if (!this.pendingFlagged) this.pendingFlagged = [];
        if (isFlagged && !this.pendingFlagged.includes(questionId)) {
            this.pendingFlagged.push(questionId);
        } else if (!isFlagged) {
            this.pendingFlagged = this.pendingFlagged.filter(id => id !== questionId);
        }
        this.markUnsaved();
        this.flush();
    }

    /**
     * Record navigation between questions or rounds
     */
    recordNavigation(roundIndex: number, questionIndex: number, visitedId?: string): void {
        this.currentRoundIndex = roundIndex;
        this.currentQuestionIndex = questionIndex;
        if (visitedId && this.pendingVisited && !this.pendingVisited.includes(visitedId)) {
            this.pendingVisited.push(visitedId);
        }
        this.markUnsaved();

        // Flush immediately on question transition
        this.flush();
    }

    /**
     * Toggle flagged question state
     */
    toggleFlag(questionId: string): boolean {
        if (!this.pendingFlagged) this.pendingFlagged = [];
        const idx = this.pendingFlagged.indexOf(questionId);
        let flagged = false;
        if (idx >= 0) {
            this.pendingFlagged.splice(idx, 1);
            flagged = false;
        } else {
            this.pendingFlagged.push(questionId);
            flagged = true;
        }
        this.markUnsaved();
        this.flush();
        return flagged;
    }

    private markUnsaved(): void {
        this.hasUnsavedChanges = true;
        this.mutationVersion += 1;
        if (this.currentStatus !== 'SAVING') {
            this.setStatus('SAVING');
        }
    }

    /**
     * Immediately flushes all pending changes to Firestore and IndexedDB
     */
    async flush(): Promise<boolean> {
        if (!this.attemptId || !this.hasUnsavedChanges) return true;
        if (this.isSaving) return false;

        this.isSaving = true;
        this.setStatus('SAVING');

        const now = new Date();
        const payloadUpdates: Partial<ExamAttemptState> = {
            answers: { ...this.pendingAnswers },
            codingDrafts: { ...this.pendingCodingDrafts },
            flaggedQuestions: [...(this.pendingFlagged || [])],
            visitedQuestions: [...(this.pendingVisited || [])],
            currentRoundIndex: this.currentRoundIndex,
            currentQuestionIndex: this.currentQuestionIndex,
            lastSaveAt: now.toISOString(),
            version: this.mutationVersion
        };

        try {
            // Tier 1: Local IndexedDB Checkpoint (guaranteed offline safety)
            await indexedDb.saveCheckpoint({
                attemptId: this.attemptId,
                ...payloadUpdates
            } as ExamAttemptState);

            // Tier 2: Remote Firestore Persistence
            await db.updateExamAttempt(this.attemptId, payloadUpdates);

            this.hasUnsavedChanges = false;
            this.lastSaveTime = now;
            this.setStatus('SAVED');
            return true;
        } catch (err: any) {
            console.warn('[ExamAutosaveService] Remote save failed, preserved in IndexedDB:', err);
            // If offline, indicate local preservation
            if (typeof navigator !== 'undefined' && !navigator.onLine) {
                this.setStatus('OFFLINE_SAVED');
            } else {
                this.setStatus('ERROR');
            }
            return false;
        } finally {
            this.isSaving = false;
        }
    }

    private startPeriodicCheckpoint(): void {
        this.stopPeriodicCheckpoint();
        this.periodicCheckpointTimer = setInterval(() => {
            if (this.hasUnsavedChanges) {
                this.flush();
            }
        }, 30000); // Checkpoint every 30 seconds
    }

    private stopPeriodicCheckpoint(): void {
        if (this.periodicCheckpointTimer) {
            clearInterval(this.periodicCheckpointTimer);
            this.periodicCheckpointTimer = null;
        }
    }

    private handleVisibilityChange = (): void => {
        if (document.hidden && this.hasUnsavedChanges) {
            this.flush();
        }
    };

    private handleBeforeUnload = (e: BeforeUnloadEvent): void => {
        if (this.hasUnsavedChanges) {
            this.flush();
            e.preventDefault();
            e.returnValue = 'You have unsaved exam responses. Are you sure you want to leave?';
        }
    };

    private handleNetworkOnline = (): void => {
        if (this.hasUnsavedChanges || this.currentStatus === 'OFFLINE_SAVED') {
            this.setStatus('SYNCING');
            this.flush();
        }
    };

    /**
     * Cleans up engine on exam completion
     */
    cleanup(): void {
        clearTimeout(this.debounceTimer);
        this.stopPeriodicCheckpoint();
        if (typeof window !== 'undefined') {
            window.removeEventListener('visibilitychange', this.handleVisibilityChange);
            window.removeEventListener('beforeunload', this.handleBeforeUnload);
            window.removeEventListener('online', this.handleNetworkOnline);
        }
        this.listeners.clear();
        this.attemptId = null;
    }

    destroy(): void {
        this.cleanup();
    }

    async flushNow(): Promise<boolean> {
        return await this.flush();
    }
}

export const examAutosaveService = new ExamAutosaveService();
