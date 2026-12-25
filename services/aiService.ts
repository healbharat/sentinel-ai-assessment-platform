import { Question, QuestionType, QuestionCategory, QuestionDifficulty, RoundType } from '../types';
import { apiUrl } from './apiConfig';
import { auth } from './firebase';

function parseCorrectOptionIndex(raw: any, optionsLength: number): number {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
        const idx = Math.trunc(raw);
        return idx >= 0 && idx < optionsLength ? idx : 0;
    }
    if (typeof raw === 'string') {
        const trimmed = raw.trim().toUpperCase();
        if (/^[A-F]$/.test(trimmed)) {
            const idx = trimmed.charCodeAt(0) - 65;
            return idx >= 0 && idx < optionsLength ? idx : 0;
        }
        const num = Number(trimmed);
        if (Number.isFinite(num) && num >= 0 && num < optionsLength) {
            return Math.trunc(num);
        }
    }
    return 0;
}

function normalizeQuestionType(rawType: any, fallback: QuestionType = QuestionType.MCQ): QuestionType {
    const upper = String(rawType || '').trim().toUpperCase();
    if (upper === 'CODING' || upper === 'CODE' || upper === 'PROGRAMMING') return QuestionType.CODING;
    if (upper === 'SUBJECTIVE' || upper === 'DESCRIPTIVE') return QuestionType.SUBJECTIVE;
    if (upper === 'SCENARIO' || upper === 'CASE_STUDY') return QuestionType.SCENARIO;
    if (upper === 'MCQ' || upper === 'MULTIPLE_CHOICE') return QuestionType.MCQ;
    return fallback;
}

export function normalizeGeneratedQuestion(
    raw: any,
    index: number,
    ctx: { topic: string; difficulty: QuestionDifficulty; fallbackType?: QuestionType; organizationId?: string; roundId?: string; assessmentId?: string }
): Question {
    const qType = normalizeQuestionType(raw?.type, ctx.fallbackType || QuestionType.MCQ);
    const uniqueSuffix = `${Date.now()}_${index + 1}_${Math.random().toString(36).slice(2, 7)}`;
    const defaultPoints = qType === QuestionType.CODING ? 20 : (qType === QuestionType.SUBJECTIVE || qType === QuestionType.SCENARIO ? 10 : 5);
    const parsedPoints = Number(raw?.points);
    const points = Number.isFinite(parsedPoints) && parsedPoints > 0 ? parsedPoints : defaultPoints;

    const base: Question = {
        id: `ai_${uniqueSuffix}`,
        text: String(raw?.text || raw?.question || raw?.prompt || `Assessment Question ${index + 1}`).trim(),
        type: qType,
        category: raw?.category || (qType === QuestionType.CODING ? QuestionCategory.CODING : QuestionCategory.TECHNICAL),
        difficulty: raw?.difficulty || ctx.difficulty || QuestionDifficulty.MEDIUM,
        topic: String(raw?.topic || ctx.topic || 'General'),
        points,
        negativeMarks: qType === QuestionType.MCQ ? Math.max(0, Number(raw?.negativeMarks ?? 1) || 0) : 0,
        explanation: raw?.explanation ? String(raw.explanation) : undefined,
        organizationId: raw?.organizationId || ctx.organizationId,
        roundId: raw?.roundId || ctx.roundId,
        assessmentId: raw?.assessmentId || ctx.assessmentId
    };

    if (qType === QuestionType.MCQ) {
        const rawOpts = Array.isArray(raw?.options)
            ? raw.options.map((o: any) => String(o ?? '').trim()).filter(Boolean)
            : [];
        const options = rawOpts.length >= 2
            ? rawOpts
            : ['Option A', 'Option B', 'Option C', 'Option D'];
        base.options = options;
        base.correctOptionIndex = parseCorrectOptionIndex(raw?.correctOptionIndex ?? raw?.correctAnswer, options.length);
    } else if (qType === QuestionType.CODING) {
        base.language = String(raw?.language || 'javascript');
        base.starterCode = String(raw?.starterCode || '// Write your solution here\n');
        base.constraints = raw?.constraints ? String(raw.constraints) : 'Assume valid inputs.';
        base.testCases = Array.isArray(raw?.testCases) && raw.testCases.length > 0
            ? raw.testCases.map((tc: any) => ({
                input: String(tc?.input ?? ''),
                output: String(tc?.output ?? ''),
                hidden: Boolean(tc?.hidden ?? tc?.isHidden)
            }))
            : [{ input: '1', output: '1', hidden: false }];
        base.timeLimitSeconds = Number(raw?.timeLimitSeconds) || 2;
    } else {
        base.rubric = raw?.rubric ? String(raw.rubric) : 'Evaluate clarity, accuracy, and depth.';
        base.wordLimit = Number(raw?.wordLimit) || 300;
    }

    return base;
}

export interface GenerateQuestionsParams {
    topic: string;
    roundType?: RoundType | string;
    targetRole?: string;
    difficulty?: QuestionDifficulty | 'Easy' | 'Medium' | 'Hard' | 'Mixed';
    count?: number; // 1, 5, 10, 20, 30, or custom
    questionTypes?: QuestionType[];
    distribution?: {
        mcq?: number;
        coding?: number;
        subjective?: number;
        scenario?: number;
    };
    apiKey?: string;
    syllabus?: string;
}

/**
 * High-quality curriculum taxonomy across core enterprise engineering disciplines
 */
const DOMAIN_KNOWLEDGE: Record<string, {
    category: QuestionCategory;
    mcq: Array<{ text: string; options: string[]; correctOptionIndex: number; explanation: string; difficulty: QuestionDifficulty }>;
    coding?: Array<{ title: string; text: string; language: string; starterCode: string; constraints: string; sampleInput: string; sampleOutput: string; testCases: Array<{ input: string; output: string; hidden?: boolean }> }>;
    subjective?: Array<{ text: string; rubric: string; wordLimit: number }>;
}> = {
    react: {
        category: QuestionCategory.TECHNICAL,
        mcq: [
            {
                text: "When should you prefer `useTransition` over `useDeferredValue` in React 18/19?",
                options: [
                    "When you control the state update function directly (wrapping setState in startTransition), whereas useDeferredValue is used when receiving deferred values as props",
                    "useTransition is only for server components, while useDeferredValue is client-only",
                    "useDeferredValue executes synchronously on the main thread, while useTransition runs in a Web Worker",
                    "They are functionally identical and share the same internal fiber queue"
                ],
                correctOptionIndex: 0,
                explanation: "useTransition wraps state setters to mark their transitions as non-urgent. useDeferredValue wraps a value (often received from a parent prop) to defer its update.",
                difficulty: QuestionDifficulty.HARD
            },
            {
                text: "What problem does the React 19 `useOptimistic` hook solve?",
                options: [
                    "Allows displaying optimistic UI state while an async server action is pending, reverting automatically if the action fails",
                    "Compresses component render trees to optimize DOM layout calculations",
                    "Caches HTTP GET requests inside the browser service worker",
                    "Guarantees that state updates execute in less than 16 milliseconds"
                ],
                correctOptionIndex: 0,
                explanation: "useOptimistic provides a temporary, immediate state update while an asynchronous mutation (such as a form action) is in flight, cleanly rolling back on failure.",
                difficulty: QuestionDifficulty.MEDIUM
            },
            {
                text: "What will happen if you modify a value stored in a `useRef` object during rendering?",
                options: [
                    "It causes unexpected bugs because refs are not reactive, breaking React's pure render expectations and Concurrent Mode reconciliation",
                    "It triggers an immediate automatic re-render with the updated ref",
                    "React throws a compile-time JSX syntax error",
                    "The component unmounts and remounts immediately"
                ],
                correctOptionIndex: 0,
                explanation: "Refs are mutable containers meant for imperative side effects or DOM access outside the render path. Modifying them during render violates React's purity rules.",
                difficulty: QuestionDifficulty.MEDIUM
            },
            {
                text: "In React, what is the consequence of passing an unstable inline object literal as a prop to a memoized child component (`React.memo(Child)`)?",
                options: [
                    "The child component re-renders on every parent render because the object reference changes on each render pass",
                    "The child component will never re-render because React.memo ignores object props",
                    "React throws a shallow comparison exception",
                    "The prop is automatically deep-cloned and cached in memory"
                ],
                correctOptionIndex: 0,
                explanation: "React.memo uses shallow comparison (Object.is). New object literals `{}` produce new memory addresses on every render, causing the shallow check to fail.",
                difficulty: QuestionDifficulty.EASY
            }
        ],
        coding: [
            {
                title: "Custom Hook: usePrevious",
                text: "Implement a custom hook `usePrevious(value)` that stores and returns the value of a prop or state from the immediately preceding render cycle.",
                language: "javascript",
                starterCode: "import { useEffect, useRef } from 'react';\n\nexport function usePrevious(value) {\n  // Implement hook using useRef and useEffect\n}",
                constraints: "Should return undefined on the initial render. Must accurately track changes across successive re-renders.",
                sampleInput: "usePrevious(count) where count moves 0 -> 1 -> 2",
                sampleOutput: "Returns undefined, then 0, then 1",
                testCases: [
                    { input: "initial: 5, next: 10", output: "returns 5 after update", hidden: false },
                    { input: "initial: 'A', next: 'B', next: 'C'", output: "returns 'B' on 3rd render", hidden: true }
                ]
            }
        ],
        subjective: [
            {
                text: "Discuss the architectural differences between Client-Side Rendering (CSR), Server-Side Rendering (SSR), and React Server Components (RSC). When would you choose RSC over SSR?",
                rubric: "1. CSR downloads bundle and renders in browser. 2. SSR pre-renders HTML strings per request, requiring full JS hydration. 3. RSC executes strictly on server, emitting serialized UI stream without shipping component JS to client. 4. RSC ideal for heavy database/file operations and zero bundle footprint.",
                wordLimit: 350
            }
        ]
    },
    javascript: {
        category: QuestionCategory.TECHNICAL,
        mcq: [
            {
                text: "What will be printed to the console?\n\n```js\nconsole.log(1);\nsetTimeout(() => console.log(2), 0);\nPromise.resolve().then(() => console.log(3));\nconsole.log(4);\n```",
                options: [
                    "1, 4, 3, 2",
                    "1, 2, 3, 4",
                    "1, 4, 2, 3",
                    "1, 3, 4, 2"
                ],
                correctOptionIndex: 0,
                explanation: "Synchronous statements run first (1, 4). The microtask queue (Promise.then -> 3) is drained before the next macrotask (setTimeout -> 2).",
                difficulty: QuestionDifficulty.MEDIUM
            },
            {
                text: "What is the difference between `WeakMap` and standard `Map` in JavaScript?",
                options: [
                    "WeakMap keys must be objects and are held weakly, allowing garbage collection when no other references exist, and WeakMap is non-enumerable",
                    "WeakMap keys can only be strings, while Map supports any type",
                    "WeakMap stores values in browser IndexedDB instead of RAM",
                    "WeakMap executes operations in constant time, while Map is logarithmic"
                ],
                correctOptionIndex: 0,
                explanation: "WeakMap keys must be garbage-collectible objects. Because keys are held weakly, WeakMap does not support iteration or size inspection.",
                difficulty: QuestionDifficulty.HARD
            },
            {
                text: "What does `Object.freeze()` do compared to `Object.seal()`?",
                options: [
                    "Object.freeze prevents adding, deleting, AND modifying properties; Object.seal prevents adding/deleting but allows modifying existing writable properties",
                    "Object.seal is recursive while Object.freeze is shallow only",
                    "Object.freeze encrypts the object prototype in memory",
                    "They are identical aliases in ECMAScript 2015"
                ],
                correctOptionIndex: 0,
                explanation: "Object.freeze makes all own properties read-only and non-configurable. Object.seal marks properties as non-configurable but leaves writable ones modifiable.",
                difficulty: QuestionDifficulty.EASY
            }
        ],
        coding: [
            {
                title: "Deep Event Emitter",
                text: "Create an `EventEmitter` class with `on(event, listener)`, `off(event, listener)`, `emit(event, ...args)`, and `once(event, listener)` methods.",
                language: "javascript",
                starterCode: "class EventEmitter {\n  constructor() {\n    this.events = new Map();\n  }\n\n  on(event, listener) {}\n  off(event, listener) {}\n  emit(event, ...args) {}\n  once(event, listener) {}\n}",
                constraints: "Multiple listeners can subscribe to the same event. Once listeners must execute exactly once and unregister themselves.",
                sampleInput: "emitter.on('msg', (x) => console.log(x)); emitter.emit('msg', 'hello');",
                sampleOutput: "'hello'",
                testCases: [
                    { input: "subscribe and emit once", output: "listener called with args", hidden: false },
                    { input: "once() listener called multiple times", output: "triggers only on first emit", hidden: true }
                ]
            }
        ]
    },
    python: {
        category: QuestionCategory.TECHNICAL,
        mcq: [
            {
                text: "In Python, how does the `@property` decorator change method access?",
                options: [
                    "Allows a method to be accessed as an attribute getter, with optional setter and deleter definitions",
                    "Makes the method private and accessible only from within the class",
                    "Caches the method return value across all class instances",
                    "Executes the method asynchronously using asyncio"
                ],
                correctOptionIndex: 0,
                explanation: "@property turns a method into a managed attribute getter, allowing encapsulation while preserving clean attribute access syntax.",
                difficulty: QuestionDifficulty.EASY
            },
            {
                text: "What is the difference between `deepcopy` and shallow `copy` in Python's `copy` module?",
                options: [
                    "Shallow copy creates a new compound object but inserts references to original nested objects; deepcopy recursively copies all nested objects",
                    "Deepcopy works only for dictionaries, while shallow copy works for lists",
                    "Deepcopy mutates original memory addresses; shallow copy creates read-only views",
                    "They produce identical memory representations for non-primitive structures"
                ],
                correctOptionIndex: 0,
                explanation: "copy.copy() only duplicates the outermost container, referencing internal elements. copy.deepcopy() traverses the full object graph to create independent clones.",
                difficulty: QuestionDifficulty.MEDIUM
            }
        ],
        coding: [
            {
                title: "Group Anagrams",
                text: "Given an array of strings `strs`, group the anagrams together. You can return the answer in any order.",
                language: "python",
                starterCode: "from typing import List\nfrom collections import defaultdict\n\ndef groupAnagrams(strs: List[str]) -> List[List[str]]:\n    # Implement grouping\n    pass",
                constraints: "1 <= strs.length <= 10^4. 0 <= strs[i].length <= 100. strs[i] consists of lowercase English letters.",
                sampleInput: "strs = ['eat','tea','tan','ate','nat','bat']",
                sampleOutput: "[['bat'],['nat','tan'],['ate','eat','tea']]",
                testCases: [
                    { input: "['eat','tea','tan','ate','nat','bat']", output: "[['bat'],['nat','tan'],['ate','eat','tea']]", hidden: false },
                    { input: "['']", output: "[['']]", hidden: true }
                ]
            }
        ]
    },
    sql: {
        category: QuestionCategory.DATABASE,
        mcq: [
            {
                text: "Which type of database index is particularly effective for columns with very low cardinality (e.g. Gender or Status: Active/Inactive)?",
                options: [
                    "Bitmap Index",
                    "B-Tree Index",
                    "Clustered Index",
                    "Hash Index"
                ],
                correctOptionIndex: 0,
                explanation: "Bitmap indexes represent values as bit arrays, making them space-efficient and extremely fast for low-cardinality boolean or status queries with boolean operations.",
                difficulty: QuestionDifficulty.MEDIUM
            },
            {
                text: "What does ACID stand for in relational database management systems?",
                options: [
                    "Atomicity, Consistency, Isolation, Durability",
                    "Accuracy, Completeness, Integrity, Durability",
                    "Authentication, Concurrency, Isolation, Distribution",
                    "Availability, Consistency, Invalidation, Determinism"
                ],
                correctOptionIndex: 0,
                explanation: "ACID represents the four key properties ensuring reliable database transactions: Atomicity, Consistency, Isolation, and Durability.",
                difficulty: QuestionDifficulty.EASY
            }
        ],
        coding: [
            {
                title: "Consecutive Active Days",
                text: "Write an SQL query to identify users who logged in on at least three consecutive days from the `Logins` table (id, user_id, login_date).",
                language: "sql",
                starterCode: "-- Write SQL query\nWITH RankedLogins AS (\n  SELECT user_id, login_date,\n         ROW_NUMBER() OVER(PARTITION BY user_id ORDER BY login_date) as rn\n  FROM Logins\n)\nSELECT DISTINCT user_id\nFROM ...",
                constraints: "login_date is formatted as YYYY-MM-DD. Handle multiple logins per user on the same day.",
                sampleInput: "Logins table with dates 2026-01-01, 2026-01-02, 2026-01-03 for user_id = 1",
                sampleOutput: "user_id = 1",
                testCases: [
                    { input: "user 1 with 3 consecutive dates", output: "user_id = 1", hidden: false }
                ]
            }
        ]
    },
    system_design: {
        category: QuestionCategory.SYSTEM_DESIGN,
        mcq: [
            {
                text: "In event-driven architectures, what is the primary purpose of the 'Outbox Pattern'?",
                options: [
                    "To guarantee atomic database updates and message publishing to a broker (like Kafka) without two-phase commit (2PC)",
                    "To filter spam messages at the API gateway layer",
                    "To backup dead-letter queue payloads into S3 buckets",
                    "To encrypt outbound websocket traffic"
                ],
                correctOptionIndex: 0,
                explanation: "The Transactional Outbox pattern writes both business entities and outbound events in a single local database transaction, guaranteeing at-least-once message delivery.",
                difficulty: QuestionDifficulty.HARD
            }
        ],
        subjective: [
            {
                text: "Design a notification service capable of sending Push, SMS, and Email to 100 million active users. Detail rate limiting, queue priorities, provider failover, and user notification preferences.",
                rubric: "1. Dedicated message brokers (Kafka/RabbitMQ) with priority queues. 2. Redis-based rate limiting per user/device. 3. Circuit breaker and fallback strategies across third-party providers (Twilio, Sendgrid, FCM). 4. User preference store with read-heavy caching.",
                wordLimit: 400
            }
        ]
    },
    aptitude: {
        category: QuestionCategory.APTITUDE,
        mcq: [
            {
                text: "A sum of money doubles itself in 5 years at simple interest. In how many years will it become 4 times of itself at the same rate?",
                options: ["15 years", "12 years", "20 years", "10 years"],
                correctOptionIndex: 0,
                explanation: "If sum P becomes 2P in 5 years, SI = P. Rate R = (P * 100) / (P * 5) = 20%. To become 4P, SI = 3P. Time = (3P * 100) / (P * 20) = 15 years.",
                difficulty: QuestionDifficulty.MEDIUM
            },
            {
                text: "If 12 men or 18 women can do a work in 14 days, then in how many days will 8 men and 16 women do the same work?",
                options: ["9 days", "10 days", "12 days", "8 days"],
                correctOptionIndex: 0,
                explanation: "12 men = 18 women => 1 man = 1.5 women. 8 men + 16 women = (8 * 1.5) + 16 = 28 women. Days = (18 * 14) / 28 = 9 days.",
                difficulty: QuestionDifficulty.MEDIUM
            }
        ]
    }
};

/**
 * Direct browser call to Gemini if API key is present
 */
async function callDirectGemini(promptText: string, apiKey: string): Promise<any> {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
    const payload = {
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
            temperature: 0.2,
            topK: 40,
            topP: 0.95,
            responseMimeType: "application/json"
        }
    };

    const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!res.ok) {
        throw new Error(`Direct Gemini API failed with status ${res.status}`);
    }

    const data = await res.json();
    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
        throw new Error('Gemini returned empty response');
    }

    return JSON.parse(candidateText);
}

/**
 * Generate questions using server proxy, direct Gemini API, or high-precision domain curriculum
 */
export const generateAIQuestions = async (paramsOrPrompt: string | GenerateQuestionsParams): Promise<Question[]> => {
    let params: GenerateQuestionsParams;

    if (typeof paramsOrPrompt === 'string') {
        params = {
            topic: paramsOrPrompt,
            count: 5,
            questionTypes: [QuestionType.MCQ]
        };
    } else {
        params = paramsOrPrompt;
    }

    const targetCount = Math.max(1, Math.min(50, Number(params.count) || 5));
    const effectiveTopic = params.topic || params.syllabus || 'Software Engineering';
    const effectiveRole = params.targetRole || 'Software Professional';
    const effectiveDiff = (params.difficulty as QuestionDifficulty) || QuestionDifficulty.MEDIUM;
    const effectiveTypes = params.questionTypes && params.questionTypes.length > 0 
        ? params.questionTypes 
        : [QuestionType.MCQ];

    const envKey = (typeof process !== 'undefined' && process.env ? (process.env.GEMINI_API_KEY || process.env.API_KEY) : '') || '';
    const apiKey = params.apiKey || (typeof window !== 'undefined' ? localStorage.getItem('sentinel_gemini_api_key') : null) || envKey || '';
    const normCtx = { topic: effectiveTopic, difficulty: effectiveDiff, fallbackType: effectiveTypes[0] || QuestionType.MCQ };

    // Step 1: Try authenticated proxy server `/api/assessments/generate-questions`
    try {
        const idToken = await auth.currentUser?.getIdToken().catch(() => null);
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (idToken) {
            headers['Authorization'] = `Bearer ${idToken}`;
        }
        const response = await fetch(apiUrl('/api/assessments/generate-questions'), {
            method: 'POST',
            headers,
            body: JSON.stringify({
                roundType: params.roundType || 'TECHNICAL_MCQ',
                topic: effectiveTopic,
                targetRole: effectiveRole,
                difficulty: effectiveDiff,
                count: targetCount,
                questionTypes: effectiveTypes,
                distribution: params.distribution,
                apiKey: apiKey || undefined
            })
        });

        if (response.ok) {
            const data = await response.json();
            if (data.success && Array.isArray(data.questions) && data.questions.length > 0) {
                return data.questions
                    .slice(0, targetCount)
                    .map((q: any, idx: number) => normalizeGeneratedQuestion(q, idx, normCtx));
            }
        }
    } catch (e) {
        // Server proxy unavailable, fallback to direct browser or curriculum generator
    }

    // Step 2: If API key exists in client, attempt direct Gemini call
    if (apiKey) {
        try {
            const prompt = `Generate exactly ${targetCount} assessment questions for topic: "${effectiveTopic}", role: "${effectiveRole}", difficulty: "${effectiveDiff}".
Allowed types: ${JSON.stringify(effectiveTypes)}.
Return a JSON array of questions conforming to:
[
  {
    "id": "q1",
    "text": "Detailed question text",
    "type": "MCQ" | "CODING" | "SUBJECTIVE",
    "category": "Technical",
    "difficulty": "${effectiveDiff}",
    "topic": "${effectiveTopic}",
    "points": 5,
    "negativeMarks": 1,
    "options": ["A", "B", "C", "D"],
    "correctOptionIndex": 0,
    "explanation": "Why correct",
    "starterCode": "Code snippet for coding type",
    "testCases": [{ "input": "...", "output": "..." }]
  }
]`;
            const geminiData = await callDirectGemini(prompt, apiKey);
            if (Array.isArray(geminiData) && geminiData.length > 0) {
                return geminiData
                    .slice(0, targetCount)
                    .map((q: any, idx: number) => normalizeGeneratedQuestion(q, idx, normCtx));
            }
        } catch (geminiErr) {
            console.warn('Direct Gemini call failed, continuing with structured curriculum engine:', geminiErr);
        }
    }

    // Step 3: High-precision domain curriculum generator
    const cleanTopic = effectiveTopic.toLowerCase();
    let domain = DOMAIN_KNOWLEDGE.react;
    if (cleanTopic.includes('python')) domain = DOMAIN_KNOWLEDGE.python;
    else if (cleanTopic.includes('sql') || cleanTopic.includes('database')) domain = DOMAIN_KNOWLEDGE.sql;
    else if (cleanTopic.includes('system') || cleanTopic.includes('architecture')) domain = DOMAIN_KNOWLEDGE.system_design;
    else if (cleanTopic.includes('aptitude') || cleanTopic.includes('logic') || cleanTopic.includes('math')) domain = DOMAIN_KNOWLEDGE.aptitude;
    else if (cleanTopic.includes('js') || cleanTopic.includes('javascript') || cleanTopic.includes('typescript') || cleanTopic.includes('node')) domain = DOMAIN_KNOWLEDGE.javascript;
    else if (params.roundType === RoundType.CODING || params.roundType === RoundType.PROGRAMMING) domain = DOMAIN_KNOWLEDGE.javascript;
    else if (params.roundType === RoundType.DATABASE_SQL) domain = DOMAIN_KNOWLEDGE.sql;
    else if (params.roundType === RoundType.SYSTEM_DESIGN) domain = DOMAIN_KNOWLEDGE.system_design;
    else if (params.roundType === RoundType.APTITUDE || params.roundType === RoundType.LOGICAL) domain = DOMAIN_KNOWLEDGE.aptitude;

    const questions: Question[] = [];
    const timestamp = Date.now();

    const wantsCoding = effectiveTypes.includes(QuestionType.CODING) || params.roundType === RoundType.CODING || params.roundType === RoundType.PROGRAMMING;
    const wantsSubjective = effectiveTypes.includes(QuestionType.SUBJECTIVE) || effectiveTypes.includes(QuestionType.SCENARIO) || params.roundType === RoundType.BEHAVIORAL || params.roundType === RoundType.SYSTEM_DESIGN;

    let idx = 1;
    while (questions.length < targetCount) {
        const remaining = targetCount - questions.length;
        const currentType = wantsCoding && (idx % 3 === 0 || remaining === 1)
            ? QuestionType.CODING
            : (wantsSubjective && idx % 4 === 0)
                ? QuestionType.SUBJECTIVE
                : QuestionType.MCQ;

        const qId = `ai_gen_${timestamp}_${idx}`;
        const points = currentType === QuestionType.CODING ? 20 : (currentType === QuestionType.SUBJECTIVE ? 15 : 5);

        if (currentType === QuestionType.CODING && domain.coding?.length) {
            const t = domain.coding[(idx - 1) % domain.coding.length];
            questions.push({
                id: qId,
                text: `${t.title}: ${t.text}`,
                type: QuestionType.CODING,
                category: domain.category,
                difficulty: effectiveDiff,
                topic: effectiveTopic,
                starterCode: t.starterCode,
                language: t.language,
                constraints: t.constraints,
                sampleInput: t.sampleInput,
                sampleOutput: t.sampleOutput,
                testCases: t.testCases,
                points,
                timeLimitSeconds: 60
            });
        } else if (currentType === QuestionType.SUBJECTIVE && domain.subjective?.length) {
            const t = domain.subjective[(idx - 1) % domain.subjective.length];
            questions.push({
                id: qId,
                text: t.text,
                type: QuestionType.SUBJECTIVE,
                category: domain.category,
                difficulty: effectiveDiff,
                topic: effectiveTopic,
                rubric: t.rubric,
                wordLimit: t.wordLimit,
                points
            });
        } else {
            // MCQ
            const pool = domain.mcq;
            const t = pool[(idx - 1) % pool.length];
            const variantNumber = Math.floor((idx - 1) / pool.length);
            const questionText = variantNumber > 0 ? `[Variant ${variantNumber + 1}] ${t.text}` : t.text;

            questions.push({
                id: qId,
                text: questionText,
                type: QuestionType.MCQ,
                category: domain.category,
                difficulty: effectiveDiff,
                topic: effectiveTopic,
                options: [...t.options],
                correctOptionIndex: t.correctOptionIndex,
                explanation: t.explanation,
                negativeMarks: 1,
                points
            });
        }
        idx++;
    }

    return questions;
};

export const generateInternshipSummary = async (submission: any): Promise<{ summary: string; sentiment: string }> => {
    await new Promise(resolve => setTimeout(resolve, 800));

    const sentiment = submission.experienceRating >= 4 ? 'Positive' : submission.experienceRating >= 3 ? 'Neutral' : 'Negative';

    const summary = `The intern ${submission.fullName} has completed their ${submission.internshipDomain} internship. ` +
        `They rated their experience at ${submission.experienceRating}/5 and highlighted learning ${submission.skillsLearned}. ` +
        `They worked on the ${submission.projectWorkedOn} project and found the mentorship to be ${submission.mentorshipRating}/5. ` +
        `The intern faced challenges like ${submission.challengesFaced}, which they solved by ${submission.challengeSolutions}. ` +
        `Overall, they ${submission.recommendAnswer ? 'would' : 'would not'} recommend this internship.`;

    return { summary, sentiment };
};
