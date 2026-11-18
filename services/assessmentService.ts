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

    activeRounds.forEach((round, idx) => {
        const qCount = round.questions?.length || 0;
        totalQuestions += qCount;
        totalDuration += round.durationMinutes || 0;

        // Calculate marks from questions if present, or fallback to round.totalMarks
        const computedMarks = round.questions?.reduce((sum, q) => sum + (q.points || 0), 0) || round.totalMarks || 0;
        totalMarks += computedMarks;

        if (round.durationMinutes <= 0) {
            errors.push(`Round ${idx + 1} ("${round.title}") duration must be greater than 0 minutes.`);
        }

        if (round.passingScore < 0 || round.passingScore > 100) {
            errors.push(`Round ${idx + 1} ("${round.title}") passing cutoff must be between 0% and 100%.`);
        }

        if (qCount === 0) {
            warnings.push(`Round ${idx + 1} ("${round.title}") does not have any questions assigned.`);
        }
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
    }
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
