import { db } from './db';
import { Exam, Question, QuestionType, RoundConfig, RoundType } from '../types';
import { MOCK_EXAMS } from '../constants';
import { HEAL_BHARAT_ORG_ID } from './migrationService';

export interface PipelineValidationResult {
    isValid: boolean;
    errors: string[];
    warnings: string[];
    stats: {
        totalDuration: number;
        totalMarks: number;
        totalQuestions: number;
        activeRoundsCount: number;
    };
}

const DRAFT_STORAGE_PREFIX = 'sentinel_assessment_draft_';

/**
 * Validate assessment configuration and question integrity
 */
export const validatePipeline = (title: string, rounds: RoundConfig[]): PipelineValidationResult => {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!title || !title.trim()) {
        errors.push("Assessment title is required.");
    }

    const activeRounds = rounds.filter(r => r.isEnabled);

    if (activeRounds.length === 0) {
        errors.push("Assessment must contain at least one active round.");
    }

    let totalDuration = 0;
    let totalMarks = 0;
    let totalQuestions = 0;

    const seenQuestionIds = new Set<string>();

    activeRounds.forEach((round, idx) => {
        const qs = round.questions || [];
        const qCount = qs.length;
        totalQuestions += qCount;
        totalDuration += round.durationMinutes || 0;

        // Calculate marks from questions if present, or fallback to round.totalMarks
        const computedMarks = qs.reduce((sum, q) => sum + (Number(q.points) || 0), 0) || round.totalMarks || 0;
        totalMarks += computedMarks;

        if (round.durationMinutes <= 0) {
            errors.push(`Round ${idx + 1} ("${round.title}") duration must be greater than 0 minutes.`);
        }

        if (round.passingScore < 0 || round.passingScore > 100) {
            errors.push(`Round ${idx + 1} ("${round.title}") passing cutoff must be between 0% and 100%.`);
        }

        if (qCount === 0) {
            if (round.isMandatory !== false) {
                errors.push(`Round ${idx + 1} ("${round.title}") has 0 questions. Add questions or disable the round before publishing.`);
            } else {
                warnings.push(`Optional Round ${idx + 1} ("${round.title}") does not have any questions assigned.`);
            }
        }

        qs.forEach((q, qIdx) => {
            if (!q.id || seenQuestionIds.has(q.id)) {
                errors.push(`Duplicate or missing question ID in Round ${idx + 1}, Question ${qIdx + 1}.`);
            } else {
                seenQuestionIds.add(q.id);
            }

            if (!q.text || !q.text.trim()) {
                errors.push(`Round ${idx + 1}, Question ${qIdx + 1} is missing a prompt.`);
            }

            if (!Number.isFinite(Number(q.points)) || Number(q.points) <= 0) {
                errors.push(`Round ${idx + 1}, Question ${qIdx + 1} has invalid marks (${q.points}).`);
            }

            if (q.type === QuestionType.MCQ) {
                const validOpts = (q.options || []).filter(o => typeof o === 'string' && o.trim().length > 0);
                if (validOpts.length < 2) {
                    errors.push(`Round ${idx + 1}, MCQ Question ${qIdx + 1} must have at least 2 options.`);
                }
                if (
                    q.correctOptionIndex === undefined ||
                    q.correctOptionIndex === null ||
                    q.correctOptionIndex < 0 ||
                    q.correctOptionIndex >= validOpts.length
                ) {
                    errors.push(`Round ${idx + 1}, MCQ Question ${qIdx + 1} is missing a valid correct answer.`);
                }
            }
        });
    });

    if (totalDuration > 360) {
        warnings.push("Total assessment duration exceeds 6 hours (360 minutes). Consider splitting into multiple sessions.");
    }

    return {
        isValid: errors.length === 0,
        errors,
        warnings,
        stats: {
            totalDuration,
            totalMarks,
            totalQuestions,
            activeRoundsCount: activeRounds.length
        }
    };
};

/**
 * Save assessment draft to local storage
 */
export const saveAssessmentDraft = (draft: Partial<Exam>, orgId: string = HEAL_BHARAT_ORG_ID): void => {
    try {
        const key = `${DRAFT_STORAGE_PREFIX}${orgId}`;
        const payload = {
            ...draft,
            updatedAt: new Date().toISOString(),
            isDraft: true
        };
        localStorage.setItem(key, JSON.stringify(payload));
    } catch (e) {
        console.error("Failed to save draft locally:", e);
        throw e;
    }
};

/**
 * Save assessment draft to Firestore (`exams` collection with status='DRAFT')
 */
export const saveAssessmentDraftToCloud = async (
    draft: Partial<Exam>,
    orgId: string = HEAL_BHARAT_ORG_ID
): Promise<Exam> => {
    const activeRounds = (draft.rounds || []).filter(r => r.isEnabled !== false);
    const totalDuration = activeRounds.reduce((acc, r) => acc + (r.durationMinutes || 0), 0);
    const totalQuestionsCount = (draft.rounds || []).reduce((acc, r) => acc + (r.questions?.length || 0), 0);
    const draftId = draft.id || `exam_draft_${orgId}_${Date.now()}`;
    const now = new Date().toISOString();

    const examDraft: Exam = {
        id: draftId,
        title: (draft.title || '').trim() || 'Untitled Assessment Draft',
        description: (draft.description || '').trim() || 'Draft assessment pipeline',
        type: draft.type || 'Mixed',
        difficulty: draft.difficulty || 'Medium',
        durationMinutes: totalDuration || 60,
        questionCount: totalQuestionsCount,
        status: 'DRAFT',
        rounds: draft.rounds || [],
        securityLevel: draft.securityLevel || 'high',
        codingMode: draft.codingMode || 'STANDARD',
        passingScore: draft.passingScore ?? 60,
        targetRole: draft.targetRole || 'Full Stack Software Engineer',
        organizationId: orgId,
        createdAt: draft.createdAt || now,
        updatedAt: now
    };

    await db.saveExam(examDraft);
    saveAssessmentDraft(examDraft, orgId);
    return examDraft;
};

/**
 * Load latest Firestore DRAFT for the given organization
 */
export const loadLatestAssessmentDraftFromCloud = async (
    orgId: string = HEAL_BHARAT_ORG_ID,
    isSuperAdmin: boolean = false
): Promise<Exam | null> => {
    const exams = await db.getExams(orgId, isSuperAdmin);
    const drafts = exams
        .filter(e => e.status === 'DRAFT' && (!orgId || e.organizationId === orgId))
        .sort((a, b) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime());
    return drafts[0] || null;
};

/**
 * Load assessment draft
 */
export const loadAssessmentDraft = (orgId: string = HEAL_BHARAT_ORG_ID): Partial<Exam> | null => {
    try {
        const key = `${DRAFT_STORAGE_PREFIX}${orgId}`;
        const item = localStorage.getItem(key);
        if (!item) return null;
        return JSON.parse(item);
    } catch (e) {
        console.error("Failed to load draft:", e);
        return null;
    }
};

/**
 * Clear draft
 */
export const clearAssessmentDraft = (orgId: string = HEAL_BHARAT_ORG_ID): void => {
    try {
        const key = `${DRAFT_STORAGE_PREFIX}${orgId}`;
        localStorage.removeItem(key);
    } catch (e) {
        console.error("Failed to clear draft:", e);
    }
};

/**
 * Duplicate a round configuration with a new unique ID
 */
export const duplicateRound = (round: RoundConfig, nextOrder: number): RoundConfig => {
    return {
        ...round,
        id: `r_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        title: `${round.title} (Copy)`,
        order: nextOrder,
        questions: round.questions ? round.questions.map(q => ({
            ...q,
            id: `q_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`
        })) : []
    };
};

/**
 * Retrieve assessments
 */
export const getAssessments = async (orgId?: string, isSuperAdmin: boolean = false): Promise<Exam[]> => {
    const exams = await db.getExams(orgId, isSuperAdmin);
    return exams.length > 0 ? exams : (isSuperAdmin ? MOCK_EXAMS : []);
};

/**
 * Create Assessment (backwards compatible helper)
 */
export const createAssessment = async (data: any, orgId?: string): Promise<Exam> => {
    const tenantOrgId = orgId || data.organizationId || HEAL_BHARAT_ORG_ID;

    // Get Questions from DB randomly based on criteria
    const allQuestions = await db.getQuestions(tenantOrgId);
    
    const selectedQuestions = allQuestions
        .filter(q => q.type === (data.type === 'Coding' ? QuestionType.CODING : QuestionType.MCQ) || data.type === 'Mixed')
        .sort(() => 0.5 - Math.random())
        .slice(0, data.questionCount || 10);

    const finalQuestions = selectedQuestions.length > 0 ? selectedQuestions : allQuestions.slice(0, data.questionCount || 10);

    const newExam: Exam = {
        id: `exam-${Date.now()}`,
        title: data.title,
        description: data.description || 'Standard Multi-Stage Assessment',
        type: data.type || 'Mixed',
        difficulty: data.difficulty || 'Medium',
        durationMinutes: data.duration || 60,
        questions: finalQuestions,
        rounds: data.rounds || [],
        status: 'PUBLISHED',
        securityLevel: data.securityLevel || 'high',
        passingScore: data.passingScore || 60,
        questionCount: data.questionCount || finalQuestions.length,
        createdAt: new Date().toISOString(),
        organizationId: tenantOrgId
    };

    await db.saveExam(newExam);
    return newExam;
};
