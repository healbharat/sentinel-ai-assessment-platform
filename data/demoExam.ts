import { Exam, QuestionDifficulty, QuestionType, QuestionCategory, RoundType } from '../types';
import { FULL_QUESTION_BANK } from './mockQuestions';

export const DEMO_EXAM_ID = 'DEMO-CLIENT-EXAM';

/**
 * Generates a realistic multi-round Demo Assessment with MCQs and Coding challenges
 * for client demonstrations and evaluator walkthroughs.
 */
export const createDemoExam = (organizationId: string = 'heal_bharat'): Exam => {
    const mcqQuestions = FULL_QUESTION_BANK.filter(q => q.type === QuestionType.MCQ).slice(0, 5);
    const codingQuestions = FULL_QUESTION_BANK.filter(q => q.type === QuestionType.CODING).slice(0, 2);

    const curatedCloudMcq = {
        id: 'demo-cloud-1',
        type: QuestionType.MCQ,
        category: QuestionCategory.TECHNICAL,
        difficulty: QuestionDifficulty.MEDIUM,
        points: 5,
        text: 'Which HTTP status code indicates that a client request was valid, authenticated, and authorized, but the requested resource was not found?',
        options: ['401 Unauthorized', '403 Forbidden', '404 Not Found', '502 Bad Gateway'],
        correctOptionIndex: 2
    };

    const round1Questions = [...mcqQuestions, curatedCloudMcq];
    const round2Questions = codingQuestions.map((q, idx) => ({
        ...q,
        testCases: idx === 0
            ? [
                { input: 'racecar', output: 'true', expectedOutput: 'true', isHidden: false },
                { input: 'A man, a plan, a canal: Panama', output: 'true', expectedOutput: 'true', isHidden: false },
                { input: 'hello', output: 'false', expectedOutput: 'false', isHidden: true }
            ]
            : [
                { input: '0', output: '0', expectedOutput: '0', isHidden: false },
                { input: '5', output: '5', expectedOutput: '5', isHidden: false },
                { input: '7', output: '13', expectedOutput: '13', isHidden: true }
            ]
    }));

    return {
        id: DEMO_EXAM_ID,
        title: 'Sentinel AI — Full-Stack & Aptitude Live Demo',
        description: 'Interactive client demonstration featuring multi-round MCQs, live coding sandbox, and real-time VisionGuard, FocusGuard & AudioGuard proctoring.',
        status: 'PUBLISHED',
        questionCount: round1Questions.length + round2Questions.length,
        organizationId,
        durationMinutes: 30,
        passingScore: 60,
        instructions: 'All AI proctoring sensors (camera face tracking, phone detection, tab-focus guard, and audio monitor) are active in real time.',
        rounds: [
            {
                id: 'demo-round-1',
                title: 'Technical & Aptitude MCQs',
                type: RoundType.APTITUDE,
                order: 1,
                durationMinutes: 15,
                passingScore: 60,
                totalMarks: 30,
                weightage: 50,
                isEnabled: true,
                questions: round1Questions
            },
            {
                id: 'demo-round-2',
                title: 'Live Coding Sandbox',
                type: RoundType.CODING,
                order: 2,
                durationMinutes: 15,
                passingScore: 60,
                totalMarks: 50,
                weightage: 50,
                isEnabled: true,
                questions: round2Questions
            }
        ]
    };
};
