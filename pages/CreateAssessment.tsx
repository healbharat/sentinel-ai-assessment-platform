import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { db } from '../services/db';
import { auth } from '../services/firebase';
import { apiUrl } from '../services/apiConfig';
import { fetchVerifiedRuntimes, CODING_LANGUAGE_REGISTRY, CodingLanguageSpec } from '../services/codingRuntimeRegistry';
import type { CodingWorkspaceProps } from '../components/CodingWorkspace';

const CodingWorkspace = React.lazy<React.ComponentType<CodingWorkspaceProps>>(() =>
    import('../components/CodingWorkspace').then(m => ({ default: m.CodingWorkspace }))
);
import { Button } from '../components/ui/Button';
import { 
    RoundConfig, 
    RoundType, 
    Exam, 
    Question, 
    QuestionType, 
    QuestionCategory, 
    QuestionDifficulty,
    TestCase,
    CodingAssessmentMode
} from '../types';
import { useAuth } from '../contexts/AuthContext';
import { HEAL_BHARAT_ORG_ID } from '../services/migrationService';
import { generateAIQuestions, normalizeGeneratedQuestion } from '../services/aiService';
import { 
    validatePipeline, 
    saveAssessmentDraft, 
    loadAssessmentDraft, 
    clearAssessmentDraft, 
    duplicateRound,
    saveAssessmentDraftToCloud,
    loadLatestAssessmentDraftFromCloud
} from '../services/assessmentService';
import { FULL_QUESTION_BANK } from '../data/mockQuestions';
import { 
    Plus, 
    Trash2, 
    GripVertical, 
    Settings as SettingsIcon, 
    Save, 
    ArrowRight, 
    BrainCircuit, 
    Code, 
    MessagesSquare, 
    FlaskConical, 
    Loader2,
    Clock,
    Award,
    CheckCircle2,
    X,
    Sparkles,
    BookOpen,
    Copy,
    AlertCircle,
    ChevronUp,
    ChevronDown,
    Check,
    Database,
    Shield,
    Sliders,
    RefreshCw,
    Wand2,
    FileCode,
    HelpCircle,
    Layers,
    Binary,
    AlertTriangle,
    Eye
} from 'lucide-react';

const ROUND_PRESETS: { label: string; description: string; rounds: RoundConfig[] }[] = [
    {
        label: 'Engineering Full-Stack Pipeline (3 Stages)',
        description: 'Comprehensive screening: Aptitude + Technical Core + Live Algorithmic Coding',
        rounds: [
            {
                id: 'r_eng_1',
                order: 1,
                title: 'Aptitude & Quantitative Logic',
                type: RoundType.APTITUDE,
                isEnabled: true,
                durationMinutes: 30,
                passingScore: 60,
                totalMarks: 30,
                weightage: 25,
                instructions: 'Answer all quantitative and reasoning problems. Calculators are prohibited.',
                isMandatory: true,
                questions: []
            },
            {
                id: 'r_eng_2',
                order: 2,
                title: 'Technical Core & CS Concepts',
                type: RoundType.TECHNICAL_MCQ,
                isEnabled: true,
                durationMinutes: 45,
                passingScore: 60,
                totalMarks: 40,
                weightage: 35,
                instructions: 'Covers data structures, database design, and framework architecture.',
                isMandatory: true,
                questions: []
            },
            {
                id: 'r_eng_3',
                order: 3,
                title: 'Live Coding & Problem Solving',
                type: RoundType.LIVE_CODING,
                isEnabled: true,
                durationMinutes: 60,
                passingScore: 50,
                totalMarks: 50,
                weightage: 40,
                instructions: 'Write production-ready code with optimal time and space complexity.',
                isMandatory: true,
                questions: []
            }
        ]
    },
    {
        label: 'Campus Recruitment Drive (4 Stages)',
        description: 'Structured university evaluation: Aptitude + Logical + Technical + Behavioral',
        rounds: [
            {
                id: 'r_camp_1',
                order: 1,
                title: 'Quantitative Aptitude',
                type: RoundType.APTITUDE,
                isEnabled: true,
                durationMinutes: 25,
                passingScore: 50,
                totalMarks: 25,
                weightage: 25,
                instructions: 'Standard numerical ability and data interpretation.',
                isMandatory: true,
                questions: []
            },
            {
                id: 'r_camp_2',
                order: 2,
                title: 'Logical & Verbal Reasoning',
                type: RoundType.LOGICAL,
                isEnabled: true,
                durationMinutes: 25,
                passingScore: 50,
                totalMarks: 25,
                weightage: 25,
                instructions: 'Analytical reasoning, verbal comprehension, and deduction.',
                isMandatory: true,
                questions: []
            },
            {
                id: 'r_camp_3',
                order: 3,
                title: 'Programming Foundations',
                type: RoundType.PROGRAMMING,
                isEnabled: true,
                durationMinutes: 40,
                passingScore: 50,
                totalMarks: 30,
                weightage: 30,
                instructions: 'Core algorithms and syntax checks.',
                isMandatory: true,
                questions: []
            },
            {
                id: 'r_camp_4',
                order: 4,
                title: 'Behavioral & Situational Judgment',
                type: RoundType.BEHAVIORAL,
                isEnabled: true,
                durationMinutes: 20,
                passingScore: 40,
                totalMarks: 20,
                weightage: 20,
                instructions: 'Workplace scenarios and ethical decision making.',
                isMandatory: false,
                questions: []
            }
        ]
    },
    {
        label: 'Senior Specialist / System Architect (2 Stages)',
        description: 'Advanced architecture & distributed systems focus',
        rounds: [
            {
                id: 'r_arch_1',
                order: 1,
                title: 'System Design & Distributed Scalability',
                type: RoundType.SYSTEM_DESIGN,
                isEnabled: true,
                durationMinutes: 60,
                passingScore: 65,
                totalMarks: 50,
                weightage: 50,
                instructions: 'High-level architecture, caching, partitions, and resilience.',
                isMandatory: true,
                questions: []
            },
            {
                id: 'r_arch_2',
                order: 2,
                title: 'Database Architecture & SQL Optimization',
                type: RoundType.DATABASE_SQL,
                isEnabled: true,
                durationMinutes: 45,
                passingScore: 60,
                totalMarks: 50,
                weightage: 50,
                instructions: 'Complex indexing, transactions, and data modeling.',
                isMandatory: true,
                questions: []
            }
        ]
    }
];

export const CreateAssessment: React.FC = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { user, isLoading: authLoading, isSuperAdmin } = useAuth();
    const tenantOrgId = user?.organizationId || HEAL_BHARAT_ORG_ID;
    const requestedExamId = searchParams.get('examId');

    // Builder Navigation State
    const [activeTab, setActiveTab] = useState<'details' | 'rounds' | 'proctoring' | 'review'>('rounds');

    // Assessment Overview State
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [targetRole, setTargetRole] = useState('Full Stack Software Engineer');
    const [passingCutoff, setPassingCutoff] = useState<number>(60);
    const [securityLevel, setSecurityLevel] = useState<'high' | 'medium' | 'low'>('high');
    const [codingMode, setCodingMode] = useState<CodingAssessmentMode>('STANDARD');

    // Dynamic Rounds State
    const [rounds, setRounds] = useState<RoundConfig[]>(ROUND_PRESETS[0].rounds);
    const [expandedRoundId, setExpandedRoundId] = useState<string | null>(rounds[0]?.id || null);

    // Coding capability check (verified from backend /api/exam/code/runtimes)
    const [codingCapabilities, setCodingCapabilities] = useState<{
        loaded: boolean;
        sandboxEnabled: boolean;
        runtimes: CodingLanguageSpec[];
    }>({
        loaded: false,
        sandboxEnabled: false,
        runtimes: CODING_LANGUAGE_REGISTRY
    });

    // IDE Preview Modal State (works offline without a live compiler)
    const [idePreviewQuestion, setIdePreviewQuestion] = useState<Question | null>(null);
    const [idePreviewCode, setIdePreviewCode] = useState<string>('');
    const [idePreviewLang, setIdePreviewLang] = useState<string>('javascript');
    const [idePreviewInput, setIdePreviewInput] = useState<string>('');

    useEffect(() => {
        let mounted = true;
        auth.currentUser?.getIdToken().catch(() => undefined).then((tok) => {
            fetchVerifiedRuntimes(tok).then((res) => {
                if (!mounted) return;
                setCodingCapabilities({
                    loaded: true,
                    sandboxEnabled: res.sandboxEnabled,
                    runtimes: res.runtimes
                });
            });
        });
        return () => { mounted = false; };
    }, []);

    // Save & Publish State
    const [draftExamId, setDraftExamId] = useState<string>(() => requestedExamId || `exam_draft_${Date.now()}`);
    const [isSaving, setIsSaving] = useState(false);
    const [draftStatus, setDraftStatus] = useState<string>('');
    const [saveError, setSaveError] = useState<string>('');
    const [previewQuestion, setPreviewQuestion] = useState<Question | null>(null);
    const hydratedOrgRef = React.useRef<string | null>(null);
    const publishingLockRef = React.useRef<boolean>(false);
    const publishIdempotencyKeyRef = React.useRef<string>(`pub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

    // Modal States
    const [configRound, setConfigRound] = useState<RoundConfig | null>(null);
    const [deleteRoundConfirmId, setDeleteRoundConfirmId] = useState<string | null>(null);

    // Manual Question Creator Modal State
    const [manualModalRoundId, setManualModalRoundId] = useState<string | null>(null);
    const [editingQuestion, setEditingQuestion] = useState<{ roundId: string; question: Question } | null>(null);
    const [manualQuestionType, setManualQuestionType] = useState<QuestionType>(QuestionType.MCQ);
    const [manualQuestionText, setManualQuestionText] = useState('');
    const [manualDifficulty, setManualDifficulty] = useState<QuestionDifficulty>(QuestionDifficulty.MEDIUM);
    const [manualPoints, setManualPoints] = useState<number>(5);
    const [manualNegativeMarks, setManualNegativeMarks] = useState<number>(1);
    const [manualExplanation, setManualExplanation] = useState('');
    // MCQ specific
    const [manualOptions, setManualOptions] = useState<string[]>(['', '', '', '']);
    const [manualCorrectIndex, setManualCorrectIndex] = useState<number>(0);
    // Coding specific
    const [manualLanguage, setManualLanguage] = useState<string>('javascript');
    const [manualStarterCode, setManualStarterCode] = useState('');
    const [manualConstraints, setManualConstraints] = useState('');
    const [manualTestCases, setManualTestCases] = useState<TestCase[]>([
        { input: 'input1', output: 'output1', hidden: false }
    ]);
    // Subjective specific
    const [manualRubric, setManualRubric] = useState('');
    const [manualWordLimit, setManualWordLimit] = useState<number>(300);

    // AI Generation Modal State
    const [aiModalRoundId, setAiModalRoundId] = useState<string | null>(null);
    const [aiTopic, setAiTopic] = useState('React 19, Modern Hooks, Async Rendering & TypeScript');
    const [aiRole, setAiRole] = useState('Senior Frontend Developer');
    const [aiDifficulty, setAiDifficulty] = useState<QuestionDifficulty>(QuestionDifficulty.MEDIUM);
    const [aiCount, setAiCount] = useState<number>(5);
    const [aiCustomCount, setAiCustomCount] = useState<string>('10');
    const [aiSelectedTypes, setAiSelectedTypes] = useState<QuestionType[]>([QuestionType.MCQ]);
    const [isGeneratingAI, setIsGeneratingAI] = useState(false);
    const [aiGeneratedQuestions, setAiGeneratedQuestions] = useState<Question[]>([]);
    const [selectedAiQuestionIds, setSelectedAiQuestionIds] = useState<string[]>([]);
    const [aiSaveToQuestionBank, setAiSaveToQuestionBank] = useState(true);

    // Question Bank Selector State
    const [bankModalRoundId, setBankModalRoundId] = useState<string | null>(null);
    const [bankSearch, setBankSearch] = useState('');
    const [bankCategory, setBankCategory] = useState<string>('All');
    const [bankDifficulty, setBankDifficulty] = useState<string>('All');
    const [selectedBankIds, setSelectedBankIds] = useState<string[]>([]);
    const [allBankQuestions, setAllBankQuestions] = useState<Question[]>(FULL_QUESTION_BANK);

    // Load available Question Bank on mount
    useEffect(() => {
        const loadBank = async () => {
            try {
                const dbQuestions = await db.getQuestions(tenantOrgId);
                if (dbQuestions && dbQuestions.length > 0) {
                    // Combine with seed questions
                    const combined = [...dbQuestions];
                    FULL_QUESTION_BANK.forEach(fq => {
                        if (!combined.some(c => c.id === fq.id || c.text === fq.text)) {
                            combined.push(fq);
                        }
                    });
                    setAllBankQuestions(combined);
                }
            } catch (err) {
                console.error("Error loading question bank:", err);
            }
        };
        loadBank();
    }, [tenantOrgId]);

    // Load saved draft from Firestore (by ?examId= or latest org draft) with localStorage fallback
    useEffect(() => {
        if (authLoading) return;
        const hydrateKey = `${tenantOrgId}::${requestedExamId || 'latest'}`;
        if (hydratedOrgRef.current === hydrateKey) return;
        hydratedOrgRef.current = hydrateKey;

        let cancelled = false;
        const hydrate = async () => {
            try {
                let cloudDraft: Exam | null = null;
                if (requestedExamId) {
                    const fetched = await db.getExamById(requestedExamId);
                    if (fetched && (isSuperAdmin || !fetched.organizationId || fetched.organizationId === tenantOrgId)) {
                        cloudDraft = fetched;
                    }
                } else {
                    cloudDraft = await loadLatestAssessmentDraftFromCloud(tenantOrgId, isSuperAdmin).catch(() => null);
                }

                const localDraft = loadAssessmentDraft(tenantOrgId);
                const chosen: Partial<Exam> | null = cloudDraft || localDraft;
                const hasQuestions = Boolean(chosen?.rounds?.some(r => (r.questions?.length || 0) > 0));

                if (!cancelled && chosen && (chosen.title || hasQuestions)) {
                    if (chosen.id) setDraftExamId(chosen.id);
                    if (chosen.title) setTitle(chosen.title);
                    if (chosen.description) setDescription(chosen.description);
                    if (chosen.targetRole) setTargetRole(chosen.targetRole);
                    if (chosen.passingScore) setPassingCutoff(chosen.passingScore);
                    if (chosen.securityLevel) setSecurityLevel(chosen.securityLevel);
                    if (chosen.codingMode) setCodingMode(chosen.codingMode);
                    if (chosen.rounds && chosen.rounds.length > 0) {
                        setRounds(chosen.rounds);
                        setExpandedRoundId(chosen.rounds[0].id);
                    }
                    setDraftStatus(cloudDraft ? 'Loaded saved cloud draft' : 'Loaded local draft');
                    setTimeout(() => setDraftStatus(''), 4000);
                }
            } catch (err: any) {
                if (!cancelled) {
                    console.error('Draft hydration error:', err);
                    setSaveError(`Could not load saved draft from database: ${err?.message || 'Unknown error'}`);
                }
            }
        };
        hydrate();
        return () => { cancelled = true; };
    }, [authLoading, tenantOrgId, requestedExamId, isSuperAdmin]);

    // Auto-persist local draft whenever rounds or assessment metadata change after hydration
    useEffect(() => {
        if (authLoading || !hydratedOrgRef.current) return;
        const hasAnyQuestions = rounds.some(r => (r.questions?.length || 0) > 0);
        if (!title.trim() && !hasAnyQuestions) return;
        try {
            saveAssessmentDraft({
                id: draftExamId,
                title,
                description,
                targetRole,
                passingScore: passingCutoff,
                securityLevel,
                codingMode,
                rounds
            }, tenantOrgId);
        } catch {
            // Non-blocking localStorage quota fallback
        }
    }, [authLoading, draftExamId, title, description, targetRole, passingCutoff, securityLevel, codingMode, rounds, tenantOrgId]);

    // Live Pipeline Validation
    const validation = useMemo(() => {
        return validatePipeline(title, rounds);
    }, [title, rounds]);

    const persistDraftSnapshot = async (nextRounds: RoundConfig[], silent: boolean = false) => {
        setSaveError('');
        saveAssessmentDraft({
            id: draftExamId,
            title,
            description,
            targetRole,
            passingScore: passingCutoff,
            securityLevel,
            codingMode,
            rounds: nextRounds
        }, tenantOrgId);

        if (!user) return;
        try {
            const saved = await saveAssessmentDraftToCloud({
                id: draftExamId,
                title,
                description,
                targetRole,
                passingScore: passingCutoff,
                securityLevel,
                codingMode,
                rounds: nextRounds
            }, tenantOrgId);
            if (saved.id && searchParams.get('examId') !== saved.id) {
                hydratedOrgRef.current = `${tenantOrgId}::${saved.id}`;
                setSearchParams({ examId: saved.id }, { replace: true });
            }
            if (!silent) {
                setDraftStatus('Draft saved to cloud');
                setTimeout(() => setDraftStatus(''), 3000);
            }
        } catch (err: any) {
            console.error('Firestore draft persistence error:', err);
            setSaveError(`Database draft sync failed: ${err?.message || 'Missing permissions or offline'}. Questions remain preserved locally.`);
        }
    };

    // Handle manual draft save
    const handleSaveDraft = async () => {
        setIsSaving(true);
        try {
            await persistDraftSnapshot(rounds, false);
        } finally {
            setIsSaving(false);
        }
    };

    // Round helpers
    const toggleRound = (id: string) => {
        setRounds(prev => prev.map(r => r.id === id ? { ...r, isEnabled: !r.isEnabled } : r));
    };

    const updateRoundConfig = (id: string, updates: Partial<RoundConfig>) => {
        setRounds(prev => prev.map(r => r.id === id ? { ...r, ...updates } : r));
    };

    const moveRound = (index: number, direction: 'up' | 'down') => {
        const newRounds = [...rounds];
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= newRounds.length) return;
        const temp = newRounds[index];
        newRounds[index] = newRounds[targetIndex];
        newRounds[targetIndex] = temp;
        // Re-assign order
        newRounds.forEach((r, idx) => r.order = idx + 1);
        setRounds(newRounds);
    };

    const handleDeleteRound = (id: string) => {
        setRounds(prev => {
            const filtered = prev.filter(r => r.id !== id);
            filtered.forEach((r, idx) => r.order = idx + 1);
            return filtered;
        });
        setDeleteRoundConfirmId(null);
        if (expandedRoundId === id) {
            setExpandedRoundId(rounds.find(r => r.id !== id)?.id || null);
        }
    };

    const handleDuplicateRound = (round: RoundConfig) => {
        const duplicated = duplicateRound(round, rounds.length + 1);
        setRounds(prev => [...prev, duplicated]);
        setExpandedRoundId(duplicated.id);
    };

    const handleAddNewRound = (type: RoundType = RoundType.CUSTOM) => {
        const newRound: RoundConfig = {
            id: `r_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            order: rounds.length + 1,
            title: `New ${type.replace(/_/g, ' ')} Round`,
            type: type,
            isEnabled: true,
            durationMinutes: 30,
            passingScore: 60,
            totalMarks: 30,
            weightage: 20,
            instructions: 'Read instructions carefully before answering questions.',
            isMandatory: true,
            questions: []
        };
        setRounds(prev => [...prev, newRound]);
        setExpandedRoundId(newRound.id);
    };

    const handleApplyPreset = (presetRounds: RoundConfig[]) => {
        const mapped = presetRounds.map(r => ({
            ...r,
            id: `r_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
        }));
        setRounds(mapped);
        setExpandedRoundId(mapped[0]?.id || null);
    };

    // Question deletion, duplication & reordering
    const handleDeleteQuestion = (roundId: string, questionId: string) => {
        setRounds(prev => prev.map(r => {
            if (r.id !== roundId) return r;
            const updatedQs = (r.questions || []).filter(q => q.id !== questionId);
            return {
                ...r,
                questions: updatedQs,
                totalMarks: updatedQs.reduce((sum, q) => sum + (q.points || 0), 0)
            };
        }));
    };

    const handleDuplicateQuestion = (roundId: string, question: Question) => {
        const cloned: Question = {
            ...question,
            id: `q_dup_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            text: `${question.text} (Copy)`
        };
        setRounds(prev => prev.map(r => {
            if (r.id !== roundId) return r;
            const updatedQs = [...(r.questions || []), cloned];
            return {
                ...r,
                questions: updatedQs,
                totalMarks: updatedQs.reduce((sum, q) => sum + (q.points || 0), 0)
            };
        }));
        setExpandedRoundId(roundId);
    };

    const handlePreviewQuestionCard = (q: Question) => {
        if (q.type === QuestionType.CODING) {
            const lang = q.language || 'javascript';
            setIdePreviewLang(lang);
            setIdePreviewCode(q.starterCode || CODING_LANGUAGE_REGISTRY.find(r => r.id === lang)?.starterCode || '');
            setIdePreviewInput(q.testCases?.[0]?.input || '');
            setIdePreviewQuestion(q);
        } else {
            setPreviewQuestion(q);
        }
    };

    const handleMoveQuestion = (roundId: string, questionIndex: number, direction: 'up' | 'down') => {
        setRounds(prev => prev.map(r => {
            if (r.id !== roundId || !r.questions) return r;
            const targetIdx = direction === 'up' ? questionIndex - 1 : questionIndex + 1;
            if (targetIdx < 0 || targetIdx >= r.questions.length) return r;
            const qs = [...r.questions];
            const temp = qs[questionIndex];
            qs[questionIndex] = qs[targetIdx];
            qs[targetIdx] = temp;
            return { ...r, questions: qs };
        }));
    };

    // Open Manual Question Modal
    const openManualQuestionModal = (roundId: string, questionToEdit?: Question) => {
        setManualModalRoundId(roundId);
        if (questionToEdit) {
            setEditingQuestion({ roundId, question: questionToEdit });
            setManualQuestionType(questionToEdit.type);
            setManualQuestionText(questionToEdit.text);
            setManualDifficulty(questionToEdit.difficulty || QuestionDifficulty.MEDIUM);
            setManualPoints(questionToEdit.points || 5);
            setManualNegativeMarks(questionToEdit.negativeMarks || 1);
            setManualExplanation(questionToEdit.explanation || '');
            setManualOptions(questionToEdit.options || ['', '', '', '']);
            setManualCorrectIndex(questionToEdit.correctOptionIndex ?? 0);
            setManualLanguage(questionToEdit.language || 'javascript');
            setManualStarterCode(questionToEdit.starterCode || '');
            setManualConstraints(questionToEdit.constraints || '');
            setManualTestCases(questionToEdit.testCases || [{ input: '1', output: '1', hidden: false }]);
            setManualRubric(questionToEdit.rubric || '');
            setManualWordLimit(questionToEdit.wordLimit || 300);
        } else {
            setEditingQuestion(null);
            setManualQuestionType(QuestionType.MCQ);
            setManualQuestionText('');
            setManualDifficulty(QuestionDifficulty.MEDIUM);
            setManualPoints(5);
            setManualNegativeMarks(1);
            setManualExplanation('');
            setManualOptions(['Option A', 'Option B', 'Option C', 'Option D']);
            setManualCorrectIndex(0);
            setManualLanguage('javascript');
            setManualStarterCode('// Write your function here\nfunction solve(input) {\n  \n}');
            setManualConstraints('Assume valid inputs.');
            setManualTestCases([{ input: '1', output: '1', hidden: false }]);
            setManualRubric('Clear explanation of technical concepts and practical implications.');
            setManualWordLimit(300);
        }
    };

    // Save Manual Question
    const handleSaveManualQuestion = () => {
        if (!manualModalRoundId || !manualQuestionText.trim()) {
            alert('Please enter the question prompt.');
            return;
        }

        const targetRoundId = manualModalRoundId;
        const qId = editingQuestion
            ? editingQuestion.question.id
            : `q_manual_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const newQuestion: Question = {
            id: qId,
            text: manualQuestionText,
            type: manualQuestionType,
            difficulty: manualDifficulty,
            points: Number(manualPoints) || 5,
            negativeMarks: manualQuestionType === QuestionType.MCQ ? (Number(manualNegativeMarks) || 0) : 0,
            explanation: manualExplanation,
            options: manualQuestionType === QuestionType.MCQ ? manualOptions.filter(o => o.trim().length > 0) : undefined,
            correctOptionIndex: manualQuestionType === QuestionType.MCQ ? manualCorrectIndex : undefined,
            starterCode: manualQuestionType === QuestionType.CODING ? manualStarterCode : undefined,
            language: manualQuestionType === QuestionType.CODING ? manualLanguage : undefined,
            constraints: manualQuestionType === QuestionType.CODING ? manualConstraints : undefined,
            testCases: manualQuestionType === QuestionType.CODING ? manualTestCases : undefined,
            rubric: (manualQuestionType === QuestionType.SUBJECTIVE || manualQuestionType === QuestionType.SCENARIO) ? manualRubric : undefined,
            wordLimit: (manualQuestionType === QuestionType.SUBJECTIVE || manualQuestionType === QuestionType.SCENARIO) ? manualWordLimit : undefined,
            organizationId: tenantOrgId,
            roundId: targetRoundId,
            assessmentId: draftExamId
        };

        const nextRounds = rounds.map(r => {
            if (r.id !== targetRoundId) return r;
            const existingQs = r.questions || [];
            const updatedQs = editingQuestion
                ? existingQs.map(q => q.id === editingQuestion.question.id ? newQuestion : q)
                : [...existingQs, newQuestion];
            return {
                ...r,
                questions: updatedQs,
                totalMarks: updatedQs.reduce((sum, q) => sum + (q.points || 0), 0)
            };
        });

        setRounds(nextRounds);
        setExpandedRoundId(targetRoundId);
        setManualModalRoundId(null);
        setEditingQuestion(null);
        void persistDraftSnapshot(nextRounds, true);
    };

    // Open AI Generator Modal
    const openAIGeneratorModal = (roundId: string) => {
        const targetR = rounds.find(r => r.id === roundId);
        setAiModalRoundId(roundId);
        setAiGeneratedQuestions([]);
        setSelectedAiQuestionIds([]);
        if (targetR) {
            setAiTopic(`${targetR.title}: Core Principles, Edge Cases & Practical Application`);
            if (targetR.type === RoundType.CODING || targetR.type === RoundType.LIVE_CODING || targetR.type === RoundType.PROGRAMMING) {
                setAiSelectedTypes([QuestionType.CODING]);
            } else if (targetR.type === RoundType.SYSTEM_DESIGN || targetR.type === RoundType.BEHAVIORAL) {
                setAiSelectedTypes([QuestionType.SUBJECTIVE, QuestionType.SCENARIO]);
            } else {
                setAiSelectedTypes([QuestionType.MCQ]);
            }
        }
    };

    // Execute Real AI Question Generation
    const handleRunAIGeneration = async () => {
        if (!aiTopic.trim()) {
            alert('Please enter a topic or syllabus for question generation.');
            return;
        }

        setIsGeneratingAI(true);
        setSaveError('');
        try {
            const countToGen = aiCount === -1 ? (Number(aiCustomCount) || 10) : aiCount;
            const targetR = rounds.find(r => r.id === aiModalRoundId);

            const generated = await generateAIQuestions({
                topic: aiTopic,
                roundType: targetR?.type || RoundType.TECHNICAL_MCQ,
                targetRole: aiRole,
                difficulty: aiDifficulty,
                count: countToGen,
                questionTypes: aiSelectedTypes
            });

            if (!Array.isArray(generated) || generated.length === 0) {
                throw new Error('AI generator returned 0 questions. Please refine the topic and try again.');
            }

            const normalized = generated.map((q, idx) =>
                normalizeGeneratedQuestion(q, idx, {
                    topic: aiTopic,
                    difficulty: aiDifficulty,
                    fallbackType: aiSelectedTypes[0] || QuestionType.MCQ,
                    organizationId: tenantOrgId,
                    roundId: aiModalRoundId || undefined,
                    assessmentId: draftExamId
                })
            );

            setAiGeneratedQuestions(normalized);
            setSelectedAiQuestionIds(normalized.map(q => q.id));
        } catch (error: any) {
            console.error('AI Generation error:', error);
            setSaveError(`AI Question Generation failed: ${error.message || 'Please try again.'}`);
            alert(`AI Question Generation encountered an issue: ${error.message || 'Please try again.'}`);
        } finally {
            setIsGeneratingAI(false);
        }
    };

    // Commit AI Generated Questions into Active Round
    const handleCommitAIQuestions = async () => {
        if (!aiModalRoundId || aiGeneratedQuestions.length === 0) return;

        const targetRoundId = aiModalRoundId;
        const chosenQuestions = aiGeneratedQuestions.filter(q => selectedAiQuestionIds.includes(q.id));
        if (chosenQuestions.length === 0) {
            alert('Select at least one generated question to add to this round.');
            return;
        }

        const normalizedQuestions = chosenQuestions.map((q, idx) =>
            normalizeGeneratedQuestion(q, idx, {
                topic: aiTopic,
                difficulty: aiDifficulty,
                fallbackType: q.type,
                organizationId: tenantOrgId,
                roundId: targetRoundId,
                assessmentId: draftExamId
            })
        );

        const nextRounds = rounds.map(r => {
            if (r.id !== targetRoundId) return r;
            const existing = r.questions || [];
            const merged = [...existing, ...normalizedQuestions];
            return {
                ...r,
                questions: merged,
                totalMarks: merged.reduce((sum, q) => sum + (q.points || 0), 0)
            };
        });

        setRounds(nextRounds);
        setExpandedRoundId(targetRoundId);

        // If requested, also sync into Question Bank
        if (aiSaveToQuestionBank) {
            let bankFailures = 0;
            for (const q of normalizedQuestions) {
                try {
                    await db.addQuestion({
                        ...q,
                        organizationId: tenantOrgId
                    });
                } catch (e) {
                    bankFailures++;
                    console.warn("Failed to sync question to bank:", e);
                }
            }
            if (bankFailures > 0) {
                setSaveError(`${bankFailures} generated question(s) were added to the round, but could not be synced to the organization Question Bank.`);
            }
        }

        setAiModalRoundId(null);
        setAiGeneratedQuestions([]);
        setSelectedAiQuestionIds([]);
        await persistDraftSnapshot(nextRounds, true);
    };

    // Question Bank Import Handling
    const openQuestionBankModal = (roundId: string) => {
        setBankModalRoundId(roundId);
        setSelectedBankIds([]);
        setBankSearch('');
        setBankCategory('All');
        setBankDifficulty('All');
    };

    const filteredBankQuestions = useMemo(() => {
        const targetR = rounds.find(r => r.id === bankModalRoundId);
        const existingIds = new Set((targetR?.questions || []).map(q => q.id));

        return allBankQuestions.filter(q => {
            if (bankCategory !== 'All' && q.category !== bankCategory) return false;
            if (bankDifficulty !== 'All' && q.difficulty !== bankDifficulty) return false;
            if (bankSearch.trim()) {
                const searchLower = bankSearch.toLowerCase();
                const textMatches = q.text.toLowerCase().includes(searchLower);
                const topicMatches = q.topic?.toLowerCase().includes(searchLower);
                if (!textMatches && !topicMatches) return false;
            }
            return true;
        }).map(q => ({
            ...q,
            isAlreadyAdded: existingIds.has(q.id)
        }));
    }, [allBankQuestions, bankCategory, bankDifficulty, bankSearch, bankModalRoundId, rounds]);

    const handleImportSelectedBankQuestions = () => {
        if (!bankModalRoundId || selectedBankIds.length === 0) return;

        const questionsToAdd = allBankQuestions.filter(q => selectedBankIds.includes(q.id));

        const targetRoundId = bankModalRoundId;
        const nextRounds = rounds.map(r => {
            if (r.id !== targetRoundId) return r;
            const existing = r.questions || [];
            // Filter duplicates and stamp round/assessment/org ownership
            const nonDuplicates = questionsToAdd
                .filter(qa => !existing.some(e => e.id === qa.id || e.text === qa.text))
                .map((qa, idx) => ({
                    ...qa,
                    id: qa.id || `q_bank_${Date.now()}_${idx}`,
                    roundId: targetRoundId,
                    assessmentId: draftExamId,
                    organizationId: tenantOrgId
                }));
            const merged = [...existing, ...nonDuplicates];
            return {
                ...r,
                questions: merged,
                totalMarks: merged.reduce((sum, q) => sum + (q.points || 0), 0)
            };
        });

        setRounds(nextRounds);
        setExpandedRoundId(targetRoundId);
        setBankModalRoundId(null);
        setSelectedBankIds([]);
        void persistDraftSnapshot(nextRounds, true);
    };

    // Save and Publish Assessment (atomic, idempotent, same workflow for all Publish buttons)
    const handlePublishAssessment = async () => {
        if (publishingLockRef.current || isSaving) return;
        setSaveError('');

        if (!title.trim()) {
            setSaveError('Cannot publish: Assessment title is required. Please enter a title in "1. Overview & Role".');
            setActiveTab('details');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        if (!validation.isValid) {
            setSaveError(`Cannot publish assessment due to validation errors: ${validation.errors.join(' | ')}`);
            setActiveTab('rounds');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        const activeRounds = rounds.filter(r => r.isEnabled);
        const hasCodingRoundOrQuestion = activeRounds.some(
            r =>
                r.type === RoundType.CODING ||
                r.type === RoundType.LIVE_CODING ||
                (r.questions || []).some(q => q.type === QuestionType.CODING)
        );
        if (hasCodingRoundOrQuestion && codingMode === 'ENTERPRISE' && !codingCapabilities.sandboxEnabled) {
            setSaveError('Enterprise Coding Mode requires a verified external Linux compiler sandbox, which is currently offline. Switch to Standard Coding Mode to publish for manual evaluator review, or save as a draft.');
            setActiveTab('rounds');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        }

        publishingLockRef.current = true;
        setIsSaving(true);
        try {
            const totalDuration = activeRounds.reduce((acc, r) => acc + (r.durationMinutes || 0), 0);
            const totalQuestionsCount = activeRounds.reduce((acc, r) => acc + (r.questions?.length || 0), 0);
            const totalMarksCount = activeRounds.reduce(
                (acc, r) => acc + ((r.questions || []).reduce((qs, q) => qs + (Number(q.points) || 0), 0) || r.totalMarks || 0),
                0
            );
            const normalizedRounds = activeRounds.map(r => ({
                ...r,
                totalMarks: (r.questions || []).reduce((qs, q) => qs + (Number(q.points) || 0), 0) || r.totalMarks || 0
            }));

            const targetExamId = (draftExamId && !draftExamId.startsWith('exam_draft_'))
                ? draftExamId
                : `exam_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

            const newExam: Exam = {
                id: targetExamId,
                title: title.trim(),
                description: description.trim() || `${normalizedRounds.length}-Round Comprehensive Assessment`,
                type: hasCodingRoundOrQuestion ? 'Coding' : 'Mixed',
                difficulty: 'Medium',
                durationMinutes: totalDuration,
                questionCount: totalQuestionsCount,
                status: 'PUBLISHED',
                rounds: normalizedRounds,
                securityLevel: securityLevel,
                codingMode: codingMode,
                passingScore: passingCutoff,
                targetRole: targetRole,
                organizationId: tenantOrgId,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            let publishedExam: Exam | null = null;
            const useEmulator = (import.meta as any).env?.VITE_USE_FIREBASE_EMULATOR === 'true';
            const idToken = !useEmulator ? await auth.currentUser?.getIdToken().catch(() => null) : null;

            if (idToken) {
                try {
                    const resp = await fetch(apiUrl('/api/assessments/publish'), {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${idToken}`
                        },
                        body: JSON.stringify({
                            examId: targetExamId,
                            draftId: draftExamId,
                            idempotencyKey: publishIdempotencyKeyRef.current,
                            title: newExam.title,
                            description: newExam.description,
                            targetRole: newExam.targetRole,
                            passingScore: newExam.passingScore,
                            securityLevel: newExam.securityLevel,
                            codingMode: newExam.codingMode,
                            rounds: normalizedRounds,
                            organizationId: tenantOrgId
                        })
                    });
                    const payload = await resp.json().catch(() => ({}));
                    if (resp.ok && payload.success && payload.exam) {
                        publishedExam = payload.exam as Exam;
                    } else if (resp.status >= 400 && resp.status < 500 && resp.status !== 404) {
                        throw new Error(payload.error || `Publish rejected (${resp.status}).`);
                    }
                } catch (apiErr: any) {
                    if (apiErr?.message && /Publish rejected|required|invalid|SANDBOX_DISABLED|Cross-tenant/i.test(apiErr.message)) {
                        throw apiErr;
                    }
                    // Network/cold-start fallback to Firestore atomic transaction
                }
            }

            if (!publishedExam) {
                publishedExam = await db.publishExamTransaction(newExam, draftExamId);
                await db.addLog({
                    actor: user?.name || 'Administrator',
                    action: 'Assessment Published',
                    details: `Published "${publishedExam.title}" (${publishedExam.id}) with ${normalizedRounds.length} stages, ${totalQuestionsCount} questions, and ${totalMarksCount} marks.`,
                    severity: 'Info',
                    organizationId: tenantOrgId
                }).catch(() => {});
            }

            clearAssessmentDraft(tenantOrgId);
            navigate(`/assessments/${publishedExam.id}`, { state: { justPublished: true } });
        } catch (error: any) {
            console.error("Publishing error:", error);
            setSaveError(`Failed to publish assessment: ${error?.message || 'Unknown database error'}. Your draft remains preserved.`);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } finally {
            publishingLockRef.current = false;
            setIsSaving(false);
        }
    };

    const getRoundIcon = (type: RoundType) => {
        switch (type) {
            case RoundType.APTITUDE: 
            case RoundType.LOGICAL: 
            case RoundType.VERBAL: 
                return <BrainCircuit className="w-4 h-4 text-blue-600" />;
            case RoundType.TECHNICAL_MCQ: 
            case RoundType.TECHNICAL: 
                return <FlaskConical className="w-4 h-4 text-teal-600" />;
            case RoundType.CODING: 
            case RoundType.LIVE_CODING: 
            case RoundType.PROGRAMMING: 
                return <Code className="w-4 h-4 text-purple-600" />;
            case RoundType.DATABASE_SQL: 
                return <Database className="w-4 h-4 text-emerald-600" />;
            case RoundType.SYSTEM_DESIGN: 
                return <Layers className="w-4 h-4 text-indigo-600" />;
            case RoundType.BEHAVIORAL: 
            case RoundType.HR_INTERVIEW: 
                return <MessagesSquare className="w-4 h-4 text-amber-600" />;
            default: 
                return <Sliders className="w-4 h-4 text-slate-600" />;
        }
    };

    return (
        <div className="bg-slate-50 min-h-screen font-sans text-slate-900 pb-16">
            {/* Top Fixed Header */}
            <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                            <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-base font-bold text-slate-900">
                                    Assessment Pipeline Builder
                                </h1>
                                <span className="text-[11px] font-semibold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-200">
                                    Enterprise Dynamic
                                </span>
                            </div>
                            <p className="text-xs text-slate-500">
                                Multi-stage rounds, AI question generator & proctored delivery
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                        {draftStatus && (
                            <span className="text-xs text-emerald-600 font-medium flex items-center gap-1 mr-2">
                                <Check className="w-3.5 h-3.5" /> {draftStatus}
                            </span>
                        )}
                        <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={handleSaveDraft}
                            className="text-xs"
                        >
                            <Save className="w-3.5 h-3.5 mr-1 text-slate-500" /> Save Draft
                        </Button>
                        <Button 
                            variant="secondary" 
                            size="sm" 
                            onClick={() => navigate('/dashboard')} 
                            className="text-xs"
                        >
                            Cancel
                        </Button>
                        <Button 
                            variant="primary" 
                            size="sm" 
                            onClick={handlePublishAssessment}
                            disabled={isSaving}
                            className="text-xs shadow-xs"
                        >
                            {isSaving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />}
                            Publish Assessment
                        </Button>
                    </div>
                </div>

                {saveError && (
                    <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-900 flex items-center justify-between gap-2">
                        <span className="flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                            <span>{saveError}</span>
                        </span>
                        <button type="button" onClick={() => setSaveError('')} className="text-red-500 hover:text-red-700 font-semibold">
                            Dismiss
                        </button>
                    </div>
                )}

                {/* Coding Assessment Mode Selector & Mode-Specific Availability */}
                <div className="mb-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="font-semibold text-slate-700">Coding Mode:</span>
                        <button
                            type="button"
                            onClick={() => setCodingMode('STANDARD')}
                            className={`px-3 py-1.5 rounded-md font-semibold border transition-colors ${
                                codingMode === 'STANDARD'
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            Standard Coding Mode
                        </button>
                        <button
                            type="button"
                            onClick={() => setCodingMode('ENTERPRISE')}
                            className={`px-3 py-1.5 rounded-md font-semibold border transition-colors ${
                                codingMode === 'ENTERPRISE'
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                        >
                            Enterprise Coding Mode
                        </button>
                    </div>
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-md border ${
                        codingMode === 'STANDARD'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : codingCapabilities.loaded && codingCapabilities.sandboxEnabled
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                : 'bg-amber-50 border-amber-200 text-amber-900'
                    }`}>
                        {codingMode === 'STANDARD' ? (
                            <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>
                                    <strong>Standard Mode Ready:</strong> Publish &amp; schedule enabled. Includes Monaco IDE, browser JS/Python practice runner (practice-only, unverified), and source code submission for manual review.
                                </span>
                            </>
                        ) : codingCapabilities.loaded && codingCapabilities.sandboxEnabled ? (
                            <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                <span>
                                    <strong>Enterprise Sandbox Active:</strong> {codingCapabilities.runtimes.filter(r => r.available).length} verified server runtimes ready for automated grading.
                                </span>
                            </>
                        ) : (
                            <>
                                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                                <span>
                                    <strong>Enterprise Compiler Offline:</strong> Automated server grading &amp; hidden tests disabled until external Linux sandbox is connected. Drafts &amp; IDE Preview work; switch to Standard Mode to publish now.
                                </span>
                            </>
                        )}
                    </div>
                </div>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex gap-6 text-xs font-semibold border-t border-slate-100">
                    <button
                        onClick={() => setActiveTab('details')}
                        className={`py-3 flex items-center gap-1.5 border-b-2 transition-colors ${
                            activeTab === 'details' 
                                ? 'border-blue-600 text-blue-600' 
                                : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        <span>1. Overview & Role</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('rounds')}
                        className={`py-3 flex items-center gap-1.5 border-b-2 transition-colors ${
                            activeTab === 'rounds' 
                                ? 'border-blue-600 text-blue-600' 
                                : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        <span>2. Dynamic Pipeline & Questions</span>
                        <span className="ml-1 bg-blue-100 text-blue-700 rounded-full px-1.5 py-0.2 text-[10px]">
                            {rounds.filter(r => r.isEnabled).length} active
                        </span>
                    </button>
                    <button
                        onClick={() => setActiveTab('proctoring')}
                        className={`py-3 flex items-center gap-1.5 border-b-2 transition-colors ${
                            activeTab === 'proctoring' 
                                ? 'border-blue-600 text-blue-600' 
                                : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        <span>3. Proctoring & Integrity</span>
                    </button>
                    <button
                        onClick={() => setActiveTab('review')}
                        className={`py-3 flex items-center gap-1.5 border-b-2 transition-colors ${
                            activeTab === 'review' 
                                ? 'border-blue-600 text-blue-600' 
                                : 'border-transparent text-slate-500 hover:text-slate-800'
                        }`}
                    >
                        <span>4. Review & Checklist</span>
                        {validation.errors.length > 0 && (
                            <span className="ml-1 bg-red-100 text-red-700 rounded-full px-1.5 py-0.2 text-[10px]">
                                {validation.errors.length}
                            </span>
                        )}
                    </button>
                </div>
            </header>

            {/* Main Content Layout */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    
                    {/* Left 2 Columns: Active Tab Panel */}
                    <div className="lg:col-span-2 space-y-6">

                        {/* TAB 1: DETAILS */}
                        {activeTab === 'details' && (
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900 tracking-tight">Assessment Overview</h2>
                                    <p className="text-xs text-slate-500 mt-1">Specify title, target job profile, and overarching qualification criteria.</p>
                                </div>

                                <div className="space-y-4 text-xs">
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1.5">
                                            Assessment Title <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={title}
                                            onChange={(e) => setTitle(e.target.value)}
                                            placeholder="e.g. Senior Full-Stack Engineer Hiring Drive 2026"
                                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block font-semibold text-slate-700 mb-1.5">
                                                Target Role / Designation
                                            </label>
                                            <input
                                                type="text"
                                                value={targetRole}
                                                onChange={(e) => setTargetRole(e.target.value)}
                                                placeholder="e.g. Senior Frontend Developer"
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>

                                        <div>
                                            <label className="block font-semibold text-slate-700 mb-1.5">
                                                Overall Qualification Cutoff (%)
                                            </label>
                                            <input
                                                type="number"
                                                min={0}
                                                max={100}
                                                value={passingCutoff}
                                                onChange={(e) => setPassingCutoff(Number(e.target.value))}
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1.5">
                                            Candidate Instructions / Scope
                                        </label>
                                        <textarea
                                            rows={4}
                                            value={description}
                                            onChange={(e) => setDescription(e.target.value)}
                                            placeholder="Provide instructions regarding assessment guidelines, allowed libraries, proctoring requirements, and submission rules..."
                                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>

                                    <div className="pt-4 border-t border-slate-100 flex justify-end">
                                        <Button variant="primary" size="sm" onClick={() => setActiveTab('rounds')}>
                                            Proceed to Round Architecture <ArrowRight className="w-3.5 h-3.5 ml-1" />
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 2: DYNAMIC ROUNDS & QUESTIONS */}
                        {activeTab === 'rounds' && (
                            <div className="space-y-6">
                                {/* Presets Bar */}
                                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                                            <Wand2 className="w-3.5 h-3.5 text-blue-600" /> Pipeline Templates
                                        </span>
                                        <span className="text-[11px] text-slate-500">
                                            Quickly scaffold industry-standard assessment workflows
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                        {ROUND_PRESETS.map((p, idx) => (
                                            <button
                                                key={idx}
                                                onClick={() => handleApplyPreset(p.rounds)}
                                                className="text-left p-3 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-all text-xs"
                                            >
                                                <p className="font-bold text-slate-900">{p.label}</p>
                                                <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{p.description}</p>
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Rounds Header */}
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h2 className="text-base font-bold text-slate-900">
                                            Assessment Rounds ({rounds.length})
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            Add custom rounds, reorder stages, and configure questions.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => handleAddNewRound(RoundType.TECHNICAL_MCQ)}
                                            className="text-xs"
                                        >
                                            <Plus className="w-3.5 h-3.5 mr-1 text-blue-600" /> Add Round
                                        </Button>
                                    </div>
                                </div>

                                {/* Rounds List */}
                                <div className="space-y-4">
                                    {rounds.map((round, index) => {
                                        const isExpanded = expandedRoundId === round.id;
                                        const qCount = round.questions?.length || 0;
                                        const computedMarks = round.questions?.reduce((sum, q) => sum + (q.points || 0), 0) || round.totalMarks;

                                        return (
                                            <div
                                                key={round.id}
                                                className={`rounded-2xl border transition-all overflow-hidden ${
                                                    !round.isEnabled 
                                                        ? 'bg-slate-50/60 border-slate-200 opacity-60' 
                                                        : isExpanded 
                                                            ? 'bg-white border-blue-400 shadow-md ring-1 ring-blue-500/10' 
                                                            : 'bg-white border-slate-200 shadow-xs'
                                                }`}
                                            >
                                                {/* Round Card Header */}
                                                <div className="p-4 sm:p-5 flex items-center justify-between gap-4">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <div className="flex flex-col gap-0.5">
                                                            <button
                                                                disabled={index === 0}
                                                                onClick={() => moveRound(index, 'up')}
                                                                className="text-slate-400 hover:text-slate-700 disabled:opacity-30 p-0.5"
                                                                title="Move Up"
                                                            >
                                                                <ChevronUp className="w-3.5 h-3.5" />
                                                            </button>
                                                            <button
                                                                disabled={index === rounds.length - 1}
                                                                onClick={() => moveRound(index, 'down')}
                                                                className="text-slate-400 hover:text-slate-700 disabled:opacity-30 p-0.5"
                                                                title="Move Down"
                                                            >
                                                                <ChevronDown className="w-3.5 h-3.5" />
                                                            </button>
                                                        </div>

                                                        <div className="w-8 h-8 rounded-xl bg-slate-100 flex items-center justify-center font-bold text-xs text-slate-700">
                                                            {index + 1}
                                                        </div>

                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2 mb-0.5">
                                                                {getRoundIcon(round.type)}
                                                                <h3 className="font-bold text-slate-900 text-sm truncate">
                                                                    {round.title}
                                                                </h3>
                                                                <span className="text-[10px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                                                                    {round.type.replace(/_/g, ' ')}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-center gap-3 text-[11px] text-slate-500">
                                                                <span className="flex items-center gap-1">
                                                                    <Clock className="w-3 h-3 text-slate-400" /> {round.durationMinutes}m
                                                                </span>
                                                                <span>•</span>
                                                                <span>Cutoff: {round.passingScore}%</span>
                                                                <span>•</span>
                                                                <span className="font-semibold text-blue-700">
                                                                    {qCount} Questions ({computedMarks} Marks)
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2">
                                                        {/* Enable/Disable Toggle */}
                                                        <button
                                                            onClick={() => toggleRound(round.id)}
                                                            className={`w-9 h-5 rounded-full p-0.5 transition-colors ${
                                                                round.isEnabled ? 'bg-blue-600' : 'bg-slate-300'
                                                            }`}
                                                            title={round.isEnabled ? 'Round Enabled' : 'Round Disabled'}
                                                        >
                                                            <div className={`w-4 h-4 bg-white rounded-full shadow-xs transform transition-transform ${
                                                                round.isEnabled ? 'translate-x-4' : ''
                                                            }`} />
                                                        </button>

                                                        {/* Duplicate */}
                                                        <button
                                                            onClick={() => handleDuplicateRound(round)}
                                                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                                                            title="Duplicate Round"
                                                        >
                                                            <Copy className="w-4 h-4" />
                                                        </button>

                                                        {/* Configure Settings */}
                                                        <button
                                                            onClick={() => setConfigRound(round)}
                                                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                                                            title="Configure Round Settings"
                                                        >
                                                            <SettingsIcon className="w-4 h-4" />
                                                        </button>

                                                        {/* Delete */}
                                                        <button
                                                            onClick={() => setDeleteRoundConfirmId(round.id)}
                                                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                            title="Delete Round"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>

                                                        {/* Expand / Collapse Tray */}
                                                        <Button
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => setExpandedRoundId(isExpanded ? null : round.id)}
                                                            className="text-xs ml-1"
                                                        >
                                                            {isExpanded ? 'Hide Questions' : `Manage Questions (${qCount})`}
                                                        </Button>
                                                    </div>
                                                </div>

                                                {/* Expanded Question Management Tray */}
                                                {isExpanded && (
                                                    <div className="border-t border-slate-100 bg-slate-50/50 p-5 space-y-4">
                                                        {/* Actions Toolbar */}
                                                        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                                                            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                                                <FileCode className="w-4 h-4 text-blue-600" />
                                                                Questions for {round.title} ({qCount})
                                                            </span>

                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <Button
                                                                    variant="primary"
                                                                    size="sm"
                                                                    onClick={() => openAIGeneratorModal(round.id)}
                                                                    className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white shadow-2xs"
                                                                >
                                                                    <Sparkles className="w-3.5 h-3.5 mr-1" />
                                                                    ⚡ AI Question Generator
                                                                </Button>

                                                                <Button
                                                                    variant="secondary"
                                                                    size="sm"
                                                                    onClick={() => openQuestionBankModal(round.id)}
                                                                    className="text-xs"
                                                                >
                                                                    <BookOpen className="w-3.5 h-3.5 mr-1 text-slate-500" />
                                                                    Question Bank
                                                                </Button>

                                                                <Button
                                                                    variant="secondary"
                                                                    size="sm"
                                                                    onClick={() => openManualQuestionModal(round.id)}
                                                                    className="text-xs"
                                                                >
                                                                    <Plus className="w-3.5 h-3.5 mr-1 text-slate-500" />
                                                                    Manual Question
                                                                </Button>
                                                            </div>
                                                        </div>

                                                        {/* Question Items */}
                                                        {qCount === 0 ? (
                                                            <div className="bg-white rounded-xl border border-dashed border-slate-300 p-8 text-center">
                                                                <AlertCircle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                                                                <h4 className="text-sm font-bold text-slate-800">No questions in this round yet</h4>
                                                                <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
                                                                    Use our AI Question Generator to draft 5–30 questions instantly, import from the Question Bank, or create questions manually.
                                                                </p>
                                                                <div className="flex justify-center gap-2">
                                                                    <Button 
                                                                        variant="primary" 
                                                                        size="sm" 
                                                                        onClick={() => openAIGeneratorModal(round.id)}
                                                                        className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                                                                    >
                                                                        <Sparkles className="w-3.5 h-3.5 mr-1" /> Generate with AI
                                                                    </Button>
                                                                    <Button 
                                                                        variant="secondary" 
                                                                        size="sm" 
                                                                        onClick={() => openQuestionBankModal(round.id)}
                                                                        className="text-xs"
                                                                    >
                                                                        <BookOpen className="w-3.5 h-3.5 mr-1" /> Browse Bank
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="space-y-2.5">
                                                                {round.questions?.map((q, qIdx) => (
                                                                    <div
                                                                        key={q.id}
                                                                        className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all flex items-start justify-between gap-3 text-xs"
                                                                    >
                                                                        <div className="flex items-start gap-2.5 min-w-0">
                                                                            <span className="w-5 h-5 rounded-md bg-slate-100 flex items-center justify-center font-bold text-[10px] text-slate-600 shrink-0 mt-0.5">
                                                                                {qIdx + 1}
                                                                            </span>

                                                                            <div className="min-w-0 space-y-1">
                                                                                <div className="flex items-center gap-2">
                                                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                                                                        q.type === QuestionType.CODING 
                                                                                            ? 'bg-purple-100 text-purple-700' 
                                                                                            : q.type === QuestionType.SUBJECTIVE || q.type === QuestionType.SCENARIO 
                                                                                                ? 'bg-amber-100 text-amber-700' 
                                                                                                : 'bg-blue-100 text-blue-700'
                                                                                    }`}>
                                                                                        {q.type}
                                                                                    </span>

                                                                                    <span className="text-[10px] text-slate-500 font-medium bg-slate-100 px-1.5 py-0.5 rounded">
                                                                                        {q.difficulty || 'Medium'}
                                                                                    </span>

                                                                                    <span className="font-bold text-slate-800">
                                                                                        {q.points} Points
                                                                                    </span>

                                                                                    {q.negativeMarks ? (
                                                                                        <span className="text-[10px] text-red-600 font-medium">
                                                                                            (-{q.negativeMarks} neg)
                                                                                        </span>
                                                                                    ) : null}
                                                                                </div>

                                                                                <p className="text-slate-900 font-medium text-xs leading-relaxed">
                                                                                    {q.text}
                                                                                </p>

                                                                                {/* Options Preview for MCQ */}
                                                                                {q.type === QuestionType.MCQ && q.options && (
                                                                                    <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px] text-slate-600">
                                                                                        {q.options.map((opt, oIdx) => (
                                                                                            <span
                                                                                                key={oIdx}
                                                                                                className={`px-2 py-1 rounded truncate ${
                                                                                                    oIdx === q.correctOptionIndex 
                                                                                                        ? 'bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200' 
                                                                                                        : 'bg-slate-50 text-slate-600'
                                                                                                }`}
                                                                                            >
                                                                                                {String.fromCharCode(65 + oIdx)}. {opt}
                                                                                            </span>
                                                                                        ))}
                                                                                    </div>
                                                                                )}

                                                                                {/* Coding Details */}
                                                                                {q.type === QuestionType.CODING && (
                                                                                    <div className="text-[11px] text-slate-500 flex items-center gap-3 pt-0.5">
                                                                                        <span>Language: <strong className="text-slate-700">{q.language || 'JS/Python'}</strong></span>
                                                                                        <span>Test Cases: <strong className="text-slate-700">{q.testCases?.length || 2}</strong></span>
                                                                                    </div>
                                                                                )}
                                                                            </div>
                                                                        </div>

                                                                        <div className="flex items-center gap-1 shrink-0">
                                                                            <button
                                                                                disabled={qIdx === 0}
                                                                                onClick={() => handleMoveQuestion(round.id, qIdx, 'up')}
                                                                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                                                                title="Move Up"
                                                                            >
                                                                                <ChevronUp className="w-3.5 h-3.5" />
                                                                            </button>
                                                                            <button
                                                                                disabled={qIdx === (round.questions?.length || 1) - 1}
                                                                                onClick={() => handleMoveQuestion(round.id, qIdx, 'down')}
                                                                                className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                                                                                title="Move Down"
                                                                            >
                                                                                <ChevronDown className="w-3.5 h-3.5" />
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handlePreviewQuestionCard(q)}
                                                                                className="p-1 text-slate-400 hover:text-indigo-600"
                                                                                title="Preview Question"
                                                                            >
                                                                                <Eye className="w-3.5 h-3.5" />
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleDuplicateQuestion(round.id, q)}
                                                                                className="p-1 text-slate-400 hover:text-emerald-600"
                                                                                title="Duplicate Question"
                                                                            >
                                                                                <Copy className="w-3.5 h-3.5" />
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => openManualQuestionModal(round.id, q)}
                                                                                className="p-1 text-slate-400 hover:text-blue-600"
                                                                                title="Edit Question"
                                                                            >
                                                                                <SettingsIcon className="w-3.5 h-3.5" />
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleDeleteQuestion(round.id, q.id)}
                                                                                className="p-1 text-slate-400 hover:text-red-600"
                                                                                title="Delete Question"
                                                                            >
                                                                                <Trash2 className="w-3.5 h-3.5" />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* TAB 3: PROCTORING & INTEGRITY */}
                        {activeTab === 'proctoring' && (
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900 tracking-tight">Proctoring & Integrity Safeguards</h2>
                                    <p className="text-xs text-slate-500 mt-1">Configure automated real-time deterrence, gaze detection, and violation cutoffs.</p>
                                </div>

                                <div className="space-y-4 text-xs">
                                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 flex items-start gap-3">
                                        <Shield className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
                                        <div>
                                            <h4 className="font-bold text-slate-900">VisionGuard Live Biometric Monitoring</h4>
                                            <p className="text-slate-500 text-[11px] mt-0.5">
                                                Enforces active single-face presence, detects multi-face anomalies, and flags periodic gaze deflection.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                                        <div>
                                            <label className="block font-semibold text-slate-700 mb-1.5">
                                                Proctoring Security Profile
                                            </label>
                                            <select
                                                value={securityLevel}
                                                onChange={(e: any) => setSecurityLevel(e.target.value)}
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            >
                                                <option value="high">High (Webcam + Gaze + Strict Fullscreen + Clipboard Block)</option>
                                                <option value="medium">Medium (Webcam + Tab Switching Alerts)</option>
                                                <option value="low">Low (Standard Practice Mode / Honor Code)</option>
                                            </select>
                                        </div>

                                        <div>
                                            <label className="block font-semibold text-slate-700 mb-1.5">
                                                Max Allowed Tab Switches Before Auto-Submit
                                            </label>
                                            <input
                                                type="number"
                                                defaultValue={3}
                                                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* TAB 4: REVIEW & CHECKLIST */}
                        {activeTab === 'review' && (
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 space-y-6">
                                <div>
                                    <h2 className="text-lg font-bold text-slate-900 tracking-tight">Review Pipeline & Readiness</h2>
                                    <p className="text-xs text-slate-500 mt-1">Review the complete assessment schedule prior to publishing.</p>
                                </div>

                                <div className="space-y-4 text-xs">
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                            <span className="text-[11px] text-slate-500">Active Stages</span>
                                            <p className="text-base font-bold text-slate-900 mt-0.5">{validation.stats.activeRoundsCount}</p>
                                        </div>
                                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                            <span className="text-[11px] text-slate-500">Total Questions</span>
                                            <p className="text-base font-bold text-slate-900 mt-0.5">{validation.stats.totalQuestions}</p>
                                        </div>
                                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                            <span className="text-[11px] text-slate-500">Total Marks</span>
                                            <p className="text-base font-bold text-slate-900 mt-0.5">{validation.stats.totalMarks}</p>
                                        </div>
                                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                                            <span className="text-[11px] text-slate-500">Total Duration</span>
                                            <p className="text-base font-bold text-slate-900 mt-0.5">{validation.stats.totalDuration} mins</p>
                                        </div>
                                    </div>

                                    {/* Warnings / Errors */}
                                    {validation.errors.length > 0 && (
                                        <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-800 space-y-1">
                                            <h4 className="font-bold flex items-center gap-1.5">
                                                <AlertCircle className="w-4 h-4 text-red-600" />
                                                Action Required Before Publishing:
                                            </h4>
                                            <ul className="list-disc list-inside space-y-0.5 pl-2 text-[11px]">
                                                {validation.errors.map((err, idx) => (
                                                    <li key={idx}>{err}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}

                                    {validation.warnings.length > 0 && (
                                        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 space-y-1">
                                            <h4 className="font-bold flex items-center gap-1.5">
                                                <AlertCircle className="w-4 h-4 text-amber-600" />
                                                Pipeline Warnings:
                                            </h4>
                                            <ul className="list-disc list-inside space-y-0.5 pl-2 text-[11px]">
                                                {validation.warnings.map((warn, idx) => (
                                                    <li key={idx}>{warn}</li>
                                                ))}
                                            </ul>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                    </div>

                    {/* Right Column: Live Sticky Pipeline Summary */}
                    <div className="space-y-6">
                        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs sticky top-24 text-xs space-y-5">
                            <div>
                                <h3 className="font-bold text-slate-900 text-sm">Pipeline Live Summary</h3>
                                <p className="text-[11px] text-slate-500 mt-0.5">Real-time candidate journey progression</p>
                            </div>

                            {/* Sequential Stages Flow */}
                            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                                {rounds.filter(r => r.isEnabled).map((r, i, arr) => {
                                    const qCount = r.questions?.length || 0;
                                    const computedMarks = r.questions?.reduce((sum, q) => sum + (q.points || 0), 0) || r.totalMarks;

                                    return (
                                        <div key={r.id}>
                                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-3">
                                                <div className="w-6 h-6 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
                                                    {i + 1}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-bold text-slate-900 truncate">{r.title}</p>
                                                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                                                        <span>{r.durationMinutes}m</span>
                                                        <span>•</span>
                                                        <span>{qCount} Questions</span>
                                                        <span>•</span>
                                                        <span>{computedMarks} pts</span>
                                                    </div>
                                                </div>
                                            </div>
                                            {i < arr.length - 1 && (
                                                <div className="flex justify-center py-1">
                                                    <ArrowRight className="w-3.5 h-3.5 text-slate-300 rotate-90" />
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}

                                {rounds.filter(r => r.isEnabled).length === 0 && (
                                    <div className="text-center py-8 text-slate-400">
                                        No active stages configured.
                                    </div>
                                )}
                            </div>

                            {/* Aggregates Breakdown */}
                            <div className="pt-4 border-t border-slate-100 space-y-2 text-xs">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Total Stages:</span>
                                    <span className="font-bold text-slate-900">{validation.stats.activeRoundsCount} of {rounds.length}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Total Questions:</span>
                                    <span className="font-bold text-slate-900">{validation.stats.totalQuestions} questions</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Total Marks:</span>
                                    <span className="font-bold text-slate-900">{validation.stats.totalMarks} marks</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Total Duration:</span>
                                    <span className="font-bold text-slate-900">{validation.stats.totalDuration} minutes</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-slate-500">Security Mode:</span>
                                    <span className="font-bold text-blue-600 uppercase text-[11px]">{securityLevel} Integrity</span>
                                </div>
                            </div>

                            {/* Publish CTA Button */}
                            <div className="pt-4 border-t border-slate-100">
                                <Button
                                    variant="primary"
                                    onClick={handlePublishAssessment}
                                    disabled={isSaving}
                                    className="w-full text-xs shadow-xs"
                                >
                                    {isSaving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
                                    Publish Assessment
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* MODAL: Configure Round Settings */}
            {configRound && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 border border-slate-200">
                        <div className="flex justify-between items-center pb-3 mb-4 border-b border-slate-100">
                            <h3 className="text-base font-bold text-slate-900">
                                Configure Stage: {configRound.title}
                            </h3>
                            <button onClick={() => setConfigRound(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Round Title</label>
                                <input
                                    type="text"
                                    value={configRound.title}
                                    onChange={(e) => updateRoundConfig(configRound.id, { title: e.target.value })}
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Round Type</label>
                                    <select
                                        value={configRound.type}
                                        onChange={(e: any) => updateRoundConfig(configRound.id, { type: e.target.value })}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value={RoundType.APTITUDE}>Aptitude & Quantitative</option>
                                        <option value={RoundType.LOGICAL}>Logical Reasoning</option>
                                        <option value={RoundType.VERBAL}>Verbal Ability</option>
                                        <option value={RoundType.TECHNICAL_MCQ}>Technical Core MCQ</option>
                                        <option value={RoundType.LIVE_CODING}>
                                            Live Algorithmic Coding ({codingMode === 'STANDARD' ? 'Standard Mode — Manual Review' : codingCapabilities.sandboxEnabled ? 'Enterprise Sandbox Active' : 'Enterprise — Draft / Preview Only'})
                                        </option>
                                        <option value={RoundType.PROGRAMMING}>Programming Foundations</option>
                                        <option value={RoundType.DATABASE_SQL}>Database & SQL Querying</option>
                                        <option value={RoundType.SYSTEM_DESIGN}>System Architecture & Design</option>
                                        <option value={RoundType.BEHAVIORAL}>Behavioral & Leadership</option>
                                        <option value={RoundType.HR_INTERVIEW}>HR Screening Interview</option>
                                        <option value={RoundType.DESCRIPTIVE}>Subjective & Descriptive</option>
                                        <option value={RoundType.CUSTOM}>Custom Specialized Round</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Duration (minutes)</label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={configRound.durationMinutes}
                                        onChange={(e) => updateRoundConfig(configRound.id, { durationMinutes: Number(e.target.value) })}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Passing Cutoff (%)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={configRound.passingScore}
                                        onChange={(e) => updateRoundConfig(configRound.id, { passingScore: Number(e.target.value) })}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>

                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Final Score Weight (%)</label>
                                    <input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={configRound.weightage}
                                        onChange={(e) => updateRoundConfig(configRound.id, { weightage: Number(e.target.value) })}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Stage Instructions</label>
                                <textarea
                                    rows={3}
                                    value={configRound.instructions || ''}
                                    onChange={(e) => updateRoundConfig(configRound.id, { instructions: e.target.value })}
                                    placeholder="Instructions displayed to candidates before starting this round..."
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </div>

                        <div className="mt-6 flex justify-end">
                            <Button variant="primary" size="sm" onClick={() => setConfigRound(null)}>
                                Save & Done
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Delete Round Confirmation */}
            {deleteRoundConfirmId && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 border border-slate-200 text-center">
                        <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto mb-3">
                            <Trash2 className="w-6 h-6" />
                        </div>
                        <h3 className="font-bold text-slate-900 text-base">Delete Assessment Round?</h3>
                        <p className="text-xs text-slate-500 mt-1 mb-6">
                            This will remove the round and all attached questions from this pipeline.
                        </p>
                        <div className="flex justify-center gap-3">
                            <Button variant="secondary" size="sm" onClick={() => setDeleteRoundConfirmId(null)}>
                                Cancel
                            </Button>
                            <Button 
                                variant="primary" 
                                size="sm" 
                                onClick={() => handleDeleteRound(deleteRoundConfirmId)}
                                className="bg-red-600 hover:bg-red-700 text-white"
                            >
                                Delete Round
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: AI Question Generator Workspace */}
            {aiModalRoundId && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl my-8 border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
                        {/* Header */}
                        <div className="p-6 border-b border-slate-200 flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50/50">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                                    <Sparkles className="w-5 h-5" />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                        AI Question Generator
                                    </h3>
                                    <p className="text-xs text-slate-600">
                                        Synthesize real, curriculum-grounded assessment questions for {rounds.find(r => r.id === aiModalRoundId)?.title}
                                    </p>
                                </div>
                            </div>
                            <button onClick={() => setAiModalRoundId(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6 overflow-y-auto space-y-5 text-xs flex-1">
                            {/* Generation Parameters */}
                            <div className="space-y-4 bg-slate-50/80 p-4 rounded-xl border border-slate-200">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">
                                        Topic / Syllabus / Technology Stack <span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        value={aiTopic}
                                        onChange={(e) => setAiTopic(e.target.value)}
                                        placeholder="e.g. React 19, Hooks, Redux Toolkit, Context API & Web Performance"
                                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Target Seniority / Role</label>
                                        <input
                                            type="text"
                                            value={aiRole}
                                            onChange={(e) => setAiRole(e.target.value)}
                                            placeholder="e.g. Senior Frontend Engineer"
                                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Difficulty</label>
                                        <select
                                            value={aiDifficulty}
                                            onChange={(e: any) => setAiDifficulty(e.target.value)}
                                            className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        >
                                            <option value={QuestionDifficulty.EASY}>Easy / Fundamentals</option>
                                            <option value={QuestionDifficulty.MEDIUM}>Medium / Standard</option>
                                            <option value={QuestionDifficulty.HARD}>Hard / Senior Architecture</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Question Count</label>
                                        <div className="flex gap-1.5">
                                            {[1, 5, 10, 20, 30].map(cnt => (
                                                <button
                                                    key={cnt}
                                                    type="button"
                                                    onClick={() => setAiCount(cnt)}
                                                    className={`px-2.5 py-1.5 rounded-lg border font-semibold transition-all ${
                                                        aiCount === cnt 
                                                            ? 'bg-blue-600 text-white border-blue-600' 
                                                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                                                    }`}
                                                >
                                                    {cnt}
                                                </button>
                                            ))}
                                            <button
                                                type="button"
                                                onClick={() => setAiCount(-1)}
                                                className={`px-2 py-1.5 rounded-lg border font-semibold text-[11px] ${
                                                    aiCount === -1 
                                                        ? 'bg-blue-600 text-white border-blue-600' 
                                                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                                                }`}
                                            >
                                                Custom
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {aiCount === -1 && (
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Enter Custom Quantity (1–50)</label>
                                        <input
                                            type="number"
                                            min={1}
                                            max={50}
                                            value={aiCustomCount}
                                            onChange={(e) => setAiCustomCount(e.target.value)}
                                            className="w-32 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 text-xs"
                                        />
                                    </div>
                                )}

                                <div className="flex items-center justify-between pt-2">
                                    <div className="flex items-center gap-3">
                                        <span className="font-semibold text-slate-700">Question Formats:</span>
                                        {[QuestionType.MCQ, QuestionType.CODING, QuestionType.SUBJECTIVE].map(t => (
                                                <label key={t} className="flex items-center gap-1.5 cursor-pointer">
                                                    <input
                                                        type="checkbox"
                                                        checked={aiSelectedTypes.includes(t)}
                                                        onChange={(e) => {
                                                            if (e.target.checked) {
                                                                setAiSelectedTypes([...aiSelectedTypes, t]);
                                                            } else if (aiSelectedTypes.length > 1) {
                                                                setAiSelectedTypes(aiSelectedTypes.filter(st => st !== t));
                                                            }
                                                        }}
                                                        className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                    />
                                                    <span className="text-slate-800">{t}</span>
                                                </label>
                                        ))}
                                    </div>

                                    <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={handleRunAIGeneration}
                                        disabled={isGeneratingAI}
                                        className="bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
                                    >
                                        {isGeneratingAI ? (
                                            <>
                                                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                                                Generating {aiCount === -1 ? aiCustomCount : aiCount} Questions...
                                            </>
                                        ) : (
                                            <>
                                                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                                                Generate Questions
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </div>

                            {/* Generated Questions Review Tray */}
                            {aiGeneratedQuestions.length > 0 && (
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                            Generated ({aiGeneratedQuestions.length}) Questions • {selectedAiQuestionIds.length} Selected
                                        </h4>
                                        <div className="flex items-center gap-2 text-[11px]">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setSelectedAiQuestionIds(
                                                        selectedAiQuestionIds.length === aiGeneratedQuestions.length
                                                            ? []
                                                            : aiGeneratedQuestions.map(q => q.id)
                                                    )
                                                }
                                                className="text-blue-600 hover:underline font-semibold"
                                            >
                                                {selectedAiQuestionIds.length === aiGeneratedQuestions.length ? 'Deselect All' : 'Select All'}
                                            </button>
                                            <span className="text-slate-400">|</span>
                                            <span className="text-slate-500">Uncheck or delete unwanted questions</span>
                                        </div>
                                    </div>

                                    <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                                        {aiGeneratedQuestions.map((q, idx) => {
                                            const isSelected = selectedAiQuestionIds.includes(q.id);
                                            return (
                                            <div
                                                key={q.id}
                                                className={`bg-white p-3.5 rounded-xl border shadow-2xs space-y-2 ${isSelected ? 'border-blue-300' : 'border-slate-200 opacity-65'}`}
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex items-start gap-2 min-w-0">
                                                        <input
                                                            type="checkbox"
                                                            checked={isSelected}
                                                            onChange={(e) => {
                                                                if (e.target.checked) {
                                                                    setSelectedAiQuestionIds(prev => [...prev, q.id]);
                                                                } else {
                                                                    setSelectedAiQuestionIds(prev => prev.filter(id => id !== q.id));
                                                                }
                                                            }}
                                                            className="mt-1 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                                        />
                                                        <span className="w-5 h-5 rounded-md bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                                                            {idx + 1}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <span className="bg-slate-100 text-slate-700 font-bold px-1.5 py-0.5 rounded text-[10px]">
                                                                    {q.type}
                                                                </span>
                                                                <span className="font-semibold text-slate-800">
                                                                    {q.points} Pts
                                                                </span>
                                                                <span className="text-slate-400">•</span>
                                                                <span className="text-slate-500">{q.difficulty}</span>
                                                            </div>
                                                            <p className="font-medium text-slate-900 leading-snug">
                                                                {q.text}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setAiGeneratedQuestions(prev => prev.filter(x => x.id !== q.id));
                                                            setSelectedAiQuestionIds(prev => prev.filter(id => id !== q.id));
                                                        }}
                                                        className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                                                        title="Remove this question"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>

                                                {/* MCQ Options */}
                                                {q.type === QuestionType.MCQ && q.options && (
                                                    <div className="grid grid-cols-2 gap-1.5 pl-7 text-[11px]">
                                                        {q.options.map((opt, oIdx) => (
                                                            <span
                                                                key={oIdx}
                                                                className={`px-2 py-1 rounded truncate ${
                                                                    oIdx === q.correctOptionIndex 
                                                                        ? 'bg-emerald-50 text-emerald-800 font-bold border border-emerald-200' 
                                                                        : 'bg-slate-50 text-slate-600'
                                                                }`}
                                                            >
                                                                {String.fromCharCode(65 + oIdx)}. {opt}
                                                            </span>
                                                        ))}
                                                    </div>
                                                )}

                                                {q.explanation && (
                                                    <p className="text-[11px] text-slate-500 pl-7 italic">
                                                        <strong>Explanation:</strong> {q.explanation}
                                                    </p>
                                                )}
                                            </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
                            <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700">
                                <input
                                    type="checkbox"
                                    checked={aiSaveToQuestionBank}
                                    onChange={(e) => setAiSaveToQuestionBank(e.target.checked)}
                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                <span>Also save generated questions to organization Question Bank</span>
                            </label>

                            <div className="flex items-center gap-2">
                                <Button variant="secondary" size="sm" onClick={() => setAiModalRoundId(null)}>
                                    Cancel
                                </Button>
                                <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={selectedAiQuestionIds.length === 0}
                                    onClick={handleCommitAIQuestions}
                                    className="bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                    Add ({selectedAiQuestionIds.length}) Questions to Round
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Question Bank Selector */}
            {bankModalRoundId && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl my-8 border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                                    <BookOpen className="w-5 h-5 text-blue-600" /> Import from Question Bank
                                </h3>
                                <p className="text-xs text-slate-500">
                                    Select certified questions from your organization repository
                                </p>
                            </div>
                            <button onClick={() => setBankModalRoundId(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Filters */}
                        <div className="p-4 border-b border-slate-100 bg-slate-50 flex flex-wrap gap-3 text-xs">
                            <div className="flex-1 min-w-[200px]">
                                <input
                                    type="text"
                                    value={bankSearch}
                                    onChange={(e) => setBankSearch(e.target.value)}
                                    placeholder="Search questions by keyword or topic..."
                                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <select
                                value={bankCategory}
                                onChange={(e) => setBankCategory(e.target.value)}
                                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900"
                            >
                                <option value="All">All Categories</option>
                                <option value="Aptitude">Aptitude</option>
                                <option value="Logical Reasoning">Logical Reasoning</option>
                                <option value="Verbal">Verbal</option>
                                <option value="Technical">Technical</option>
                                <option value="Coding">Coding</option>
                                <option value="System Design">System Design</option>
                                <option value="Database & SQL">Database & SQL</option>
                            </select>

                            <select
                                value={bankDifficulty}
                                onChange={(e) => setBankDifficulty(e.target.value)}
                                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900"
                            >
                                <option value="All">All Difficulties</option>
                                <option value="Easy">Easy</option>
                                <option value="Medium">Medium</option>
                                <option value="Hard">Hard</option>
                            </select>
                        </div>

                        {/* Questions List */}
                        <div className="p-6 overflow-y-auto space-y-2.5 flex-1 max-h-[400px]">
                            {filteredBankQuestions.length === 0 ? (
                                <p className="text-center py-10 text-xs text-slate-500">
                                    No questions matched your search criteria.
                                </p>
                            ) : (
                                filteredBankQuestions.map(q => {
                                    const isSelected = selectedBankIds.includes(q.id);
                                    return (
                                        <div
                                            key={q.id}
                                            onClick={() => {
                                                if (q.isAlreadyAdded) return;
                                                setSelectedBankIds(prev => 
                                                    isSelected ? prev.filter(id => id !== q.id) : [...prev, q.id]
                                                );
                                            }}
                                            className={`p-3.5 rounded-xl border text-xs transition-all flex items-start gap-3 ${
                                                q.isAlreadyAdded 
                                                    ? 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed' 
                                                    : isSelected 
                                                        ? 'bg-blue-50/80 border-blue-500 cursor-pointer shadow-xs' 
                                                        : 'bg-white border-slate-200 hover:border-slate-300 cursor-pointer'
                                            }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={isSelected || q.isAlreadyAdded}
                                                disabled={q.isAlreadyAdded}
                                                onChange={() => {}}
                                                className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                            />

                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className="font-bold text-slate-900">{q.type}</span>
                                                    <span className="text-slate-400">•</span>
                                                    <span className="text-slate-600 font-medium">{q.category || 'General'}</span>
                                                    <span className="text-slate-400">•</span>
                                                    <span className="text-slate-500">{q.difficulty || 'Medium'}</span>
                                                    <span className="text-slate-400">•</span>
                                                    <span className="font-semibold text-blue-700">{q.points || 5} Pts</span>

                                                    {q.isAlreadyAdded && (
                                                        <span className="ml-auto text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.2 rounded font-semibold">
                                                            Already in round
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-slate-800 leading-snug">{q.text}</p>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Footer */}
                        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
                            <span className="text-xs text-slate-600">
                                <strong>{selectedBankIds.length}</strong> questions selected
                            </span>
                            <div className="flex gap-2">
                                <Button variant="secondary" size="sm" onClick={() => setBankModalRoundId(null)}>
                                    Cancel
                                </Button>
                                <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={selectedBankIds.length === 0}
                                    onClick={handleImportSelectedBankQuestions}
                                    className="bg-blue-600 hover:bg-blue-700 text-white"
                                >
                                    Import Selected ({selectedBankIds.length})
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* MODAL: Manual Question Creator / Editor */}
            {manualModalRoundId && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl my-8 border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
                        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900">
                                {editingQuestion ? 'Edit Question' : 'Create Custom Question'}
                            </h3>
                            <button onClick={() => setManualModalRoundId(null)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Type Selector Tabs */}
                        <div className="px-6 pt-4 flex gap-4 border-b border-slate-100 text-xs font-semibold">
                            {[QuestionType.MCQ, QuestionType.CODING, QuestionType.SUBJECTIVE, QuestionType.SCENARIO].map(t => (
                                    <button
                                        key={t}
                                        onClick={() => setManualQuestionType(t)}
                                        className={`pb-2.5 border-b-2 transition-colors ${
                                            manualQuestionType === t
                                                ? 'border-blue-600 text-blue-600'
                                                : 'border-transparent text-slate-500 hover:text-slate-800'
                                        }`}
                                    >
                                        {t}
                                    </button>
                            ))}
                        </div>

                        {/* Form Fields */}
                        <div className="p-6 overflow-y-auto space-y-4 text-xs flex-1">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">
                                    Question Prompt <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    rows={3}
                                    value={manualQuestionText}
                                    onChange={(e) => setManualQuestionText(e.target.value)}
                                    placeholder="Enter question statement or problem description..."
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div className="grid grid-cols-3 gap-3">
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Points</label>
                                    <input
                                        type="number"
                                        min={1}
                                        value={manualPoints}
                                        onChange={(e) => setManualPoints(Number(e.target.value))}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Negative Marks</label>
                                    <input
                                        type="number"
                                        min={0}
                                        value={manualNegativeMarks}
                                        onChange={(e) => setManualNegativeMarks(Number(e.target.value))}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    />
                                </div>
                                <div>
                                    <label className="block font-semibold text-slate-700 mb-1">Difficulty</label>
                                    <select
                                        value={manualDifficulty}
                                        onChange={(e: any) => setManualDifficulty(e.target.value)}
                                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                    >
                                        <option value={QuestionDifficulty.EASY}>Easy</option>
                                        <option value={QuestionDifficulty.MEDIUM}>Medium</option>
                                        <option value={QuestionDifficulty.HARD}>Hard</option>
                                    </select>
                                </div>
                            </div>

                            {/* MCQ Specific Options */}
                            {manualQuestionType === QuestionType.MCQ && (
                                <div className="space-y-2 pt-2">
                                    <label className="block font-semibold text-slate-700">Answer Options (Select correct radio)</label>
                                    {manualOptions.map((opt, oIdx) => (
                                        <div key={oIdx} className="flex items-center gap-2">
                                            <input
                                                type="radio"
                                                name="mcq_correct"
                                                checked={manualCorrectIndex === oIdx}
                                                onChange={() => setManualCorrectIndex(oIdx)}
                                                className="text-blue-600 focus:ring-blue-500"
                                            />
                                            <span className="font-bold text-slate-600 w-4">{String.fromCharCode(65 + oIdx)}.</span>
                                            <input
                                                type="text"
                                                value={opt}
                                                onChange={(e) => {
                                                    const updated = [...manualOptions];
                                                    updated[oIdx] = e.target.value;
                                                    setManualOptions(updated);
                                                }}
                                                placeholder={`Option ${String.fromCharCode(65 + oIdx)} text...`}
                                                className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs"
                                            />
                                            {manualOptions.length > 2 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const updated = manualOptions.filter((_, idx) => idx !== oIdx);
                                                        setManualOptions(updated);
                                                        if (manualCorrectIndex >= updated.length) setManualCorrectIndex(0);
                                                    }}
                                                    className="text-slate-400 hover:text-red-600 p-1"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                    {manualOptions.length < 6 && (
                                        <button
                                            type="button"
                                            onClick={() => setManualOptions([...manualOptions, ''])}
                                            className="text-blue-600 hover:underline font-semibold text-[11px] mt-1 inline-flex items-center gap-1"
                                        >
                                            <Plus className="w-3 h-3" /> Add Option
                                        </button>
                                    )}

                                    <div className="pt-2">
                                        <label className="block font-semibold text-slate-700 mb-1">Explanation / Rationale</label>
                                        <textarea
                                            rows={2}
                                            value={manualExplanation}
                                            onChange={(e) => setManualExplanation(e.target.value)}
                                            placeholder="Explain why the selected option is correct..."
                                            className="w-full px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Coding Specific Options */}
                            {manualQuestionType === QuestionType.CODING && (
                                <div className="space-y-3 pt-2">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="block font-semibold text-slate-700 mb-1">Language</label>
                                            <select
                                                value={manualLanguage}
                                                onChange={(e) => setManualLanguage(e.target.value)}
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                            >
                                                <option value="javascript">JavaScript (Node.js)</option>
                                                <option value="python">Python 3</option>
                                                <option value="java">Java 17</option>
                                                <option value="cpp">C++ (g++ 11)</option>
                                                <option value="sql">SQL (PostgreSQL / ANSI)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block font-semibold text-slate-700 mb-1">Constraints</label>
                                            <input
                                                type="text"
                                                value={manualConstraints}
                                                onChange={(e) => setManualConstraints(e.target.value)}
                                                placeholder="e.g. 1 <= N <= 10^5, O(N) time"
                                                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Starter Code Template</label>
                                        <textarea
                                            rows={4}
                                            value={manualStarterCode}
                                            onChange={(e) => setManualStarterCode(e.target.value)}
                                            placeholder="function solve(arr) {\n  // Code here\n}"
                                            className="w-full px-3 py-2 font-mono bg-slate-900 text-emerald-400 rounded-lg text-xs"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Test Cases</label>
                                        {manualTestCases.map((tc, tcIdx) => (
                                            <div key={tcIdx} className="grid grid-cols-3 gap-2 mb-2">
                                                <input
                                                    type="text"
                                                    value={tc.input}
                                                    onChange={(e) => {
                                                        const updated = [...manualTestCases];
                                                        updated[tcIdx].input = e.target.value;
                                                        setManualTestCases(updated);
                                                    }}
                                                    placeholder="Input"
                                                    className="px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                                                />
                                                <input
                                                    type="text"
                                                    value={tc.output}
                                                    onChange={(e) => {
                                                        const updated = [...manualTestCases];
                                                        updated[tcIdx].output = e.target.value;
                                                        setManualTestCases(updated);
                                                    }}
                                                    placeholder="Expected Output"
                                                    className="px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                                                />
                                                <label className="flex items-center gap-1.5 text-[11px] text-slate-600">
                                                    <input
                                                        type="checkbox"
                                                        checked={tc.hidden || false}
                                                        onChange={(e) => {
                                                            const updated = [...manualTestCases];
                                                            updated[tcIdx].hidden = e.target.checked;
                                                            setManualTestCases(updated);
                                                        }}
                                                    />
                                                    Hidden Test
                                                </label>
                                            </div>
                                        ))}
                                        <button
                                            type="button"
                                            onClick={() => setManualTestCases([...manualTestCases, { input: '', output: '', hidden: true }])}
                                            className="text-blue-600 hover:underline text-[11px] font-semibold"
                                        >
                                            + Add Test Case
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Subjective Specific Options */}
                            {(manualQuestionType === QuestionType.SUBJECTIVE || manualQuestionType === QuestionType.SCENARIO) && (
                                <div className="space-y-3 pt-2">
                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Evaluation Rubric & Key Discussion Points</label>
                                        <textarea
                                            rows={3}
                                            value={manualRubric}
                                            onChange={(e) => setManualRubric(e.target.value)}
                                            placeholder="Criteria for scoring candidate responses..."
                                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs"
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-semibold text-slate-700 mb-1">Word Limit</label>
                                        <input
                                            type="number"
                                            value={manualWordLimit}
                                            onChange={(e) => setManualWordLimit(Number(e.target.value))}
                                            className="w-32 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                            <div>
                                {manualQuestionType === QuestionType.CODING && (
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => {
                                            const draftQ: Question = {
                                                id: editingQuestion?.question.id || `preview_${Date.now()}`,
                                                text: manualQuestionText || 'Coding Problem Preview',
                                                type: QuestionType.CODING,
                                                category: QuestionCategory.CODING,
                                                difficulty: manualDifficulty,
                                                points: manualPoints,
                                                language: manualLanguage,
                                                starterCode: manualStarterCode,
                                                constraints: manualConstraints,
                                                testCases: manualTestCases
                                            };
                                            setIdePreviewLang(manualLanguage || 'javascript');
                                            setIdePreviewCode(manualStarterCode || CODING_LANGUAGE_REGISTRY.find(r => r.id === (manualLanguage || 'javascript'))?.starterCode || '');
                                            setIdePreviewInput(manualTestCases[0]?.input || '');
                                            setIdePreviewQuestion(draftQ);
                                        }}
                                    >
                                        <Code className="w-3.5 h-3.5 mr-1.5" /> Preview IDE
                                    </Button>
                                )}
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="secondary" size="sm" onClick={() => setManualModalRoundId(null)}>
                                    Cancel
                                </Button>
                                <Button variant="primary" size="sm" onClick={handleSaveManualQuestion}>
                                    {editingQuestion ? 'Update Question' : 'Add Question to Round'}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* General Question Preview Modal (MCQ / Subjective / Scenario) */}
            {previewQuestion && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden">
                        <div className="px-5 py-3 bg-slate-900 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2 text-xs font-semibold">
                                <Eye className="w-4 h-4 text-blue-400" />
                                <span>Question Preview ({previewQuestion.type})</span>
                            </div>
                            <button type="button" onClick={() => setPreviewQuestion(null)} className="text-slate-400 hover:text-white p-1">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-5 space-y-4 text-xs">
                            <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">{previewQuestion.type}</span>
                                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">{previewQuestion.difficulty || 'Medium'}</span>
                                <span className="font-bold text-slate-800">{previewQuestion.points} Points</span>
                            </div>
                            <p className="text-sm text-slate-900 font-medium leading-relaxed">{previewQuestion.text}</p>
                            {previewQuestion.options && previewQuestion.options.length > 0 && (
                                <div className="space-y-1.5">
                                    {previewQuestion.options.map((opt, idx) => (
                                        <div key={idx} className={`px-3 py-2 rounded border ${idx === previewQuestion.correctOptionIndex ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                                            {String.fromCharCode(65 + idx)}. {opt}
                                        </div>
                                    ))}
                                </div>
                            )}
                            {previewQuestion.rubric && (
                                <div className="p-3 rounded bg-amber-50 border border-amber-200 text-amber-900">
                                    <strong>Evaluation Rubric:</strong> {previewQuestion.rubric}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Lazy-Loaded IDE Preview Modal (works without live compiler) */}
            {idePreviewQuestion && (
                <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-6xl h-[85vh] flex flex-col overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
                            <div className="flex items-center gap-2 text-xs font-semibold">
                                <Code className="w-4 h-4 text-blue-400" />
                                <span>Coding IDE Preview — {idePreviewQuestion.title || 'Draft Question'}</span>
                                <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px]">
                                    {codingCapabilities.sandboxEnabled ? 'Sandbox Ready' : 'Offline Preview Mode'}
                                </span>
                            </div>
                            <button
                                onClick={() => setIdePreviewQuestion(null)}
                                className="text-slate-400 hover:text-white p-1"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="flex-1 overflow-auto p-3 bg-slate-100">
                            <React.Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Loading Coding IDE Preview...</div>}>
                                <CodingWorkspace
                                    question={idePreviewQuestion}
                                    code={idePreviewCode}
                                    language={idePreviewLang}
                                    availableRuntimes={codingCapabilities.runtimes}
                                    sandboxEnabled={codingCapabilities.sandboxEnabled}
                                    codingMode={codingMode}
                                    customInput={idePreviewInput}
                                    onCustomInputChange={setIdePreviewInput}
                                    onCodeChange={setIdePreviewCode}
                                    onLanguageChange={(lang) => {
                                        setIdePreviewLang(lang);
                                        const spec = codingCapabilities.runtimes.find(r => r.id === lang);
                                        if (spec && !idePreviewCode.trim()) setIdePreviewCode(spec.starterCode);
                                    }}
                                    onRunCode={() => {}}
                                    onRunCustomInput={() => {}}
                                    onSubmitCode={() => {}}
                                    onCancelExecution={() => {}}
                                    onClearConsole={() => {}}
                                    isRunning={false}
                                    isSubmitting={false}
                                    executionState={{
                                        stdout: '',
                                        stderr: '',
                                        compileOutput: '',
                                        testCaseResults: [],
                                        message: codingCapabilities.sandboxEnabled ? undefined : 'Preview Mode: Live code execution is disabled until the isolated compiler sandbox is active.'
                                    }}
                                    submissions={[]}
                                    saveStatus="Preview Draft"
                                />
                            </React.Suspense>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
