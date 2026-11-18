import express from 'express';
import cors from 'cors';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        hasGeminiKey: Boolean(process.env.GEMINI_API_KEY || process.env.API_KEY)
    });
});

/**
 * Intelligent topic taxonomy data for deterministic high-precision question generation
 */
const TOPIC_TEMPLATES = {
    react: {
        category: 'Technical',
        mcq: [
            {
                text: "When using React 18/19, what happens when state updates are scheduled inside standard async callbacks (like setTimeout or fetch)?",
                options: [
                    "They are automatically batched together into a single re-render",
                    "Each state update triggers an immediate separate re-render",
                    "React throws an async render warning error",
                    "Updates are queued and run only during the next microtask cycle"
                ],
                correctOptionIndex: 0,
                explanation: "Starting in React 18 with createRoot, Automatic Batching groups all state updates even inside promises, setTimeout, and native event handlers."
            },
            {
                text: "What is the primary benefit of the `useId` hook in React?",
                options: [
                    "Generates globally unique cryptographic hashes for session state",
                    "Generates unique IDs stable across client and server to prevent hydration mismatches in accessibility attributes",
                    "Tracks component render counts across lifecycle phases",
                    "Caches memoized functions between hot reloads"
                ],
                correctOptionIndex: 1,
                explanation: "useId produces unique identifiers that match between SSR-rendered HTML and client hydration, crucial for aria-describedby and form associations."
            },
            {
                text: "Why should you pass a callback function to `setState` (e.g. `setCount(prev => prev + 1)`) instead of `setCount(count + 1)`?",
                options: [
                    "To ensure the update reads the latest committed state rather than a stale closure value",
                    "Because direct state updates are deprecated in modern React",
                    "To prevent React from rendering child components",
                    "It executes synchronously on the UI thread without yielding"
                ],
                correctOptionIndex: 0,
                explanation: "Functional updates guarantee that state transitions compute from the true pending state rather than stale captured props or lexical closures."
            },
            {
                text: "In React, what is the key difference between `useMemo` and `useCallback`?",
                options: [
                    "`useMemo` caches the calculated value of a function, while `useCallback` caches the function reference itself",
                    "`useCallback` executes asynchronously, whereas `useMemo` is strictly synchronous",
                    "`useMemo` is for DOM nodes, `useCallback` is for React fibers",
                    "There is no difference; `useCallback(fn, deps)` is merely syntax sugar for `useEffect`"
                ],
                correctOptionIndex: 0,
                explanation: "useMemo stores the result of invoking a factory function, whereas useCallback stores the function definition itself across renders."
            }
        ],
        coding: [
            {
                title: "Custom Hook: useDebounce",
                text: "Implement a custom React hook `useDebounce(value, delay)` that delays updating the returned value until the specified delay has elapsed without new changes.",
                language: "javascript",
                starterCode: "import { useState, useEffect } from 'react';\n\nexport function useDebounce(value, delay) {\n  // Implement debounced state hook\n}",
                constraints: "Delay is in milliseconds (non-negative). Clean up previous timers on value or delay change.",
                sampleInput: "value = 'search', delay = 300",
                sampleOutput: "'search' returned after 300ms idle",
                testCases: [
                    { input: "value: 'a', delay: 200", output: "'a' after 200ms", hidden: false },
                    { input: "rapid updates ['a', 'ab', 'abc'] in 50ms interval with delay: 300", output: "'abc' after 300ms", hidden: true }
                ]
            }
        ],
        subjective: [
            {
                text: "Explain how React Server Components (RSC) differ from traditional Client Components and Server-Side Rendering (SSR). Discuss bundle size implications.",
                rubric: "1. RSC code never downloads to client bundle. 2. Client components handle interactivity. 3. SSR renders initial HTML string; RSC stream serialized component tree. 4. Zero client JavaScript footprint for server-only logic.",
                wordLimit: 300
            }
        ]
    },
    javascript: {
        category: 'Technical',
        mcq: [
            {
                text: "What will `console.log(typeof null)` and `console.log(typeof NaN)` evaluate to in JavaScript?",
                options: [
                    "'object' and 'number'",
                    "'null' and 'NaN'",
                    "'undefined' and 'number'",
                    "'object' and 'undefined'"
                ],
                correctOptionIndex: 0,
                explanation: "In JavaScript, typeof null is historically 'object', and NaN (Not a Number) is technically a numeric data type."
            },
            {
                text: "What is the execution order of Microtasks (e.g. Promise.then) vs Macrotasks (e.g. setTimeout) in the JavaScript Event Loop?",
                options: [
                    "All microtasks in the queue are executed immediately after the current synchronous script and before the next macrotask",
                    "Macrotasks always take priority over microtasks",
                    "They run in parallel on separate browser threads",
                    "One microtask runs after every macrotask in strict alternating order"
                ],
                correctOptionIndex: 0,
                explanation: "The event loop processes all pending microtasks until the queue is completely empty before picking the next macrotask from the task queue."
            },
            {
                text: "Which of the following creates a deep clone of a nested object without prototype references in modern JavaScript?",
                options: [
                    "structuredClone(obj)",
                    "Object.assign({}, obj)",
                    "{ ...obj }",
                    "Object.freeze(obj)"
                ],
                correctOptionIndex: 0,
                explanation: "structuredClone() is the built-in browser and Node.js standard for deep copying structured objects including Maps, Sets, and Date objects."
            }
        ],
        coding: [
            {
                title: "Deep Object Flattening",
                text: "Write a function `flattenObject(obj)` that transforms a deeply nested JavaScript object into a single-level object with dot-delimited property paths as keys.",
                language: "javascript",
                starterCode: "function flattenObject(obj, prefix = '') {\n  // Return single flat object\n}",
                constraints: "Assume plain JSON object without circular references.",
                sampleInput: "{ user: { name: 'Alice', address: { city: 'Pune' } } }",
                sampleOutput: "{ 'user.name': 'Alice', 'user.address.city': 'Pune' }",
                testCases: [
                    { input: "{ a: { b: 1 } }", output: "{ 'a.b': 1 }", hidden: false },
                    { input: "{ x: 10, y: { z: 20, w: { v: 30 } } }", output: "{ x: 10, 'y.z': 20, 'y.w.v': 30 }", hidden: true }
                ]
            }
        ]
    },
    python: {
        category: 'Technical',
        mcq: [
            {
                text: "What is the consequence of using a mutable default argument in a Python function (e.g. `def append_to(item, target=[])`)?",
                options: [
                    "The default list is created once when the function is defined and persists across subsequent calls",
                    "Python creates a fresh new list on every invocation",
                    "A TypeError is raised at compile time",
                    "The list is garbage collected as soon as the function returns"
                ],
                correctOptionIndex: 0,
                explanation: "In Python, default arguments are evaluated only once at definition time, meaning mutable objects like lists or dicts retain mutations across invocations."
            },
            {
                text: "What is the Global Interpreter Lock (GIL) in standard CPython?",
                options: [
                    "A mutex that prevents multiple native OS threads from executing Python bytecodes simultaneously in a single process",
                    "A mechanism for encrypting Python source code in bytecode",
                    "A database lock for concurrent SQLite connections",
                    "A memory allocator lock that prevents stack overflows"
                ],
                correctOptionIndex: 0,
                explanation: "The GIL protects CPython memory management and reference counting by ensuring only one thread executes Python bytecode at any given moment."
            }
        ],
        coding: [
            {
                title: "LRU Cache Implementation",
                text: "Implement an `LRUCache` class with `get(key)` and `put(key, value)` operations operating in O(1) average time complexity.",
                language: "python",
                starterCode: "class LRUCache:\n    def __init__(self, capacity: int):\n        self.capacity = capacity\n\n    def get(self, key: int) -> int:\n        pass\n\n    def put(self, key: int, value: int) -> None:\n        pass",
                constraints: "1 <= capacity <= 3000. All operations must run in O(1) average time.",
                sampleInput: "capacity = 2, put(1, 1), put(2, 2), get(1), put(3, 3), get(2)",
                sampleOutput: "[1, -1] (2 was evicted as least recently used)",
                testCases: [
                    { input: "cap=2, put(1,1), put(2,2), get(1), put(3,3), get(2)", output: "1, -1", hidden: false }
                ]
            }
        ]
    },
    sql: {
        category: 'Database & SQL',
        mcq: [
            {
                text: "What is the difference between `RANK()` and `DENSE_RANK()` window functions in SQL when there are ties?",
                options: [
                    "`RANK()` skips subsequent ranks after a tie (e.g. 1, 1, 3), whereas `DENSE_RANK()` leaves no gaps (e.g. 1, 1, 2)",
                    "`DENSE_RANK()` skips ranks, whereas `RANK()` does not",
                    "`RANK()` can only be used with PARTITION BY, while `DENSE_RANK()` cannot",
                    "They produce identical results in ANSI SQL-92"
                ],
                correctOptionIndex: 0,
                explanation: "RANK() leaves rank numbers proportional to the total preceding rows, while DENSE_RANK() increments sequentially without skipping integers."
            },
            {
                text: "Which isolation level prevents Dirty Reads and Non-Repeatable Reads, but may still permit Phantom Reads?",
                options: [
                    "REPEATABLE READ",
                    "READ COMMITTED",
                    "SERIALIZABLE",
                    "READ UNCOMMITTED"
                ],
                correctOptionIndex: 0,
                explanation: "REPEATABLE READ locks existing rows accessed in a transaction, preventing non-repeatable reads, but may allow phantom inserts unless range locks are applied."
            }
        ],
        coding: [
            {
                title: "Second Highest Salary",
                text: "Write an SQL query to find the second highest salary from the Employee table. If there is no second highest salary, return NULL.",
                language: "sql",
                starterCode: "-- Write SQL query\nSELECT MAX(salary) AS SecondHighestSalary\nFROM Employee\nWHERE ...",
                constraints: "Employee schema: id INT PRIMARY KEY, salary INT.",
                sampleInput: "Employee table with salaries: [100, 200, 300]",
                sampleOutput: "200",
                testCases: [
                    { input: "Salaries: 100, 200, 300", output: "200", hidden: false },
                    { input: "Salaries: 100", output: "NULL", hidden: true }
                ]
            }
        ]
    },
    aptitude: {
        category: 'Aptitude',
        mcq: [
            {
                text: "A train running at 72 km/h crosses a 250m long platform in 25 seconds. What is the length of the train?",
                options: ["250 meters", "200 meters", "300 meters", "180 meters"],
                correctOptionIndex: 0,
                explanation: "Speed = 72 * (5/18) = 20 m/s. Total distance in 25s = 20 * 25 = 500m. Length of train = 500 - 250 = 250m."
            },
            {
                text: "Pipe A can fill a tank in 12 hours and Pipe B can fill it in 15 hours. If both pipes are opened together, how long will it take to fill the tank?",
                options: ["6 hours 40 minutes", "7 hours 30 minutes", "8 hours", "5 hours 20 minutes"],
                correctOptionIndex: 0,
                explanation: "Rate = 1/12 + 1/15 = 9/60 = 3/20 per hour. Time = 20/3 hours = 6 hours and 40 minutes."
            },
            {
                text: "A shopkeeper marks an item 40% above cost price and allows a discount of 25%. What is his net profit percentage?",
                options: ["5%", "10%", "15%", "12%"],
                correctOptionIndex: 0,
                explanation: "Let CP = 100. MP = 140. SP = 140 * 0.75 = 105. Net profit = (105 - 100) = 5%."
            }
        ]
    },
    system_design: {
        category: 'System Design',
        mcq: [
            {
                text: "In distributed systems, which strategy ensures that requests with the same key always route to the same cache server even when nodes are added or removed?",
                options: [
                    "Consistent Hashing with Virtual Nodes",
                    "Round-Robin DNS Routing",
                    "Least Connections Load Balancing",
                    "Modulus Hashing (hash(key) % N)"
                ],
                correctOptionIndex: 0,
                explanation: "Consistent Hashing maps both servers and keys to a circular ring, minimizing key reshuffling to k/N when node count fluctuates."
            },
            {
                text: "What is the primary trade-off highlighted by the CAP theorem?",
                options: [
                    "In the presence of a network partition (P), a distributed system must choose between Consistency (C) and Availability (A)",
                    "A database cannot have both fast reads and fast writes",
                    "Security cannot coexist with horizontal scalability",
                    "Latency is inversely proportional to storage capacity"
                ],
                correctOptionIndex: 0,
                explanation: "The CAP theorem states that distributed data stores can provide at most two of Consistency, Availability, and Partition Tolerance, and network partitions are inevitable."
            }
        ],
        subjective: [
            {
                text: "Design a scalable URL shortening service (like Bitly) capable of handling 500 million new URLs per month. Describe the key generation mechanism, database schema, caching strategy, and redirection flow.",
                rubric: "1. Base62 encoding / distributed counter (Snowflake or pre-generated keys). 2. Key-value or NoSQL storage schema. 3. Redis LRU cache for high-frequency 80/20 reads. 4. HTTP 301 vs 302 redirect trade-offs.",
                wordLimit: 400
            }
        ]
    }
};

/**
 * Call Google Gemini REST API
 */
async function callGeminiApi(promptText, apiKey) {
    const key = apiKey || process.env.GEMINI_API_KEY || process.env.API_KEY;
    if (!key) {
        throw new Error('NO_GEMINI_KEY');
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key}`;
    const payload = {
        contents: [
            {
                parts: [
                    {
                        text: promptText
                    }
                ]
            }
        ],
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
        const errorText = await res.text();
        throw new Error(`Gemini API Error: ${res.status} - ${errorText}`);
    }

    const data = await res.json();
    const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!candidateText) {
        throw new Error('Empty response from Gemini API');
    }

    return JSON.parse(candidateText);
}

/**
 * High-precision fallback generator
 */
function generateStructuredCurriculumQuestions({
    roundType,
    topic,
    targetRole,
    difficulty = 'Medium',
    count = 5,
    questionTypes = ['MCQ']
}) {
    const cleanTopic = (topic || '').toLowerCase();
    let templateGroup = TOPIC_TEMPLATES.react;

    if (cleanTopic.includes('python')) templateGroup = TOPIC_TEMPLATES.python;
    else if (cleanTopic.includes('sql') || cleanTopic.includes('database')) templateGroup = TOPIC_TEMPLATES.sql;
    else if (cleanTopic.includes('system') || cleanTopic.includes('architecture')) templateGroup = TOPIC_TEMPLATES.system_design;
    else if (cleanTopic.includes('aptitude') || cleanTopic.includes('math') || cleanTopic.includes('logic')) templateGroup = TOPIC_TEMPLATES.aptitude;
    else if (cleanTopic.includes('js') || cleanTopic.includes('javascript') || cleanTopic.includes('node') || cleanTopic.includes('typescript')) templateGroup = TOPIC_TEMPLATES.javascript;
    else if (roundType === 'CODING' || roundType === 'PROGRAMMING') templateGroup = TOPIC_TEMPLATES.javascript;
    else if (roundType === 'DATABASE_SQL') templateGroup = TOPIC_TEMPLATES.sql;
    else if (roundType === 'SYSTEM_DESIGN') templateGroup = TOPIC_TEMPLATES.system_design;
    else if (roundType === 'APTITUDE' || roundType === 'LOGICAL') templateGroup = TOPIC_TEMPLATES.aptitude;

    const results = [];
    const now = Date.now();

    // Determine how many of each type
    const wantsCoding = questionTypes.includes('CODING') || roundType === 'CODING' || roundType === 'PROGRAMMING';
    const wantsSubjective = questionTypes.includes('SUBJECTIVE') || questionTypes.includes('SCENARIO') || roundType === 'BEHAVIORAL' || roundType === 'SYSTEM_DESIGN';

    let index = 1;
    while (results.length < count) {
        const remaining = count - results.length;
        const currentType = wantsCoding && (index % 3 === 0 || remaining === 1)
            ? 'CODING'
            : (wantsSubjective && index % 4 === 0)
                ? 'SUBJECTIVE'
                : 'MCQ';

        const qId = `q_ai_${now}_${index}`;
        const points = currentType === 'CODING' ? 20 : (currentType === 'SUBJECTIVE' ? 15 : 5);

        if (currentType === 'CODING' && templateGroup.coding?.length) {
            const template = templateGroup.coding[(index - 1) % templateGroup.coding.length];
            results.push({
                id: qId,
                text: `${template.title}: ${template.text}`,
                type: 'CODING',
                category: templateGroup.category,
                difficulty: difficulty,
                topic: topic || templateGroup.category,
                starterCode: template.starterCode,
                language: template.language,
                constraints: template.constraints,
                sampleInput: template.sampleInput,
                sampleOutput: template.sampleOutput,
                testCases: template.testCases,
                points,
                timeLimitSeconds: 60
            });
        } else if (currentType === 'SUBJECTIVE' && templateGroup.subjective?.length) {
            const template = templateGroup.subjective[(index - 1) % templateGroup.subjective.length];
            results.push({
                id: qId,
                text: template.text,
                type: 'SUBJECTIVE',
                category: templateGroup.category,
                difficulty: difficulty,
                topic: topic || templateGroup.category,
                rubric: template.rubric,
                wordLimit: template.wordLimit,
                points
            });
        } else {
            // MCQ
            const pool = templateGroup.mcq || TOPIC_TEMPLATES.react.mcq;
            const template = pool[(index - 1) % pool.length];
            // Provide slight variations for batch diversity
            const variation = Math.floor((index - 1) / pool.length);
            const questionText = variation > 0 
                ? `[Variant ${variation + 1}] ${template.text}` 
                : template.text;

            results.push({
                id: qId,
                text: questionText,
                type: 'MCQ',
                category: templateGroup.category,
                difficulty: difficulty,
                topic: topic || templateGroup.category,
                options: [...template.options],
                correctOptionIndex: template.correctOptionIndex,
                explanation: template.explanation,
                negativeMarks: 1,
                points
            });
        }
        index++;
    }

    return results;
}

/**
 * POST /api/assessments/generate-questions
 */
app.post('/api/assessments/generate-questions', async (req, res) => {
    try {
        const {
            roundType = 'TECHNICAL_MCQ',
            topic = 'General Software Engineering',
            targetRole = 'Software Engineer',
            difficulty = 'Medium',
            count = 5,
            questionTypes = ['MCQ'],
            apiKey
        } = req.body;

        const targetCount = Math.max(1, Math.min(50, Number(count) || 5));

        // Prompt formulation for Gemini
        const systemPrompt = `You are an expert technical assessment creator for Sentinel AI.
Generate exactly ${targetCount} assessment questions for the topic: "${topic}".
Target Candidate Role / Level: "${targetRole}"
Difficulty Level: "${difficulty}"
Assessment Round Type: "${roundType}"
Allowed Question Types: ${JSON.stringify(questionTypes)}

Return a JSON array of question objects strictly following this schema:
[
  {
    "id": "gen_1",
    "text": "Detailed, clear question prompt",
    "type": "MCQ" | "CODING" | "SUBJECTIVE" | "SCENARIO",
    "category": "Technical" | "Aptitude" | "Coding" | "System Design" | "Database & SQL" | "Behavioral",
    "difficulty": "${difficulty}",
    "topic": "${topic}",
    "points": 5 (for MCQ) or 20 (for Coding) or 10 (for Subjective),
    "negativeMarks": 1 (for MCQ),
    "options": ["Option A", "Option B", "Option C", "Option D"] (required for MCQ, at least 4 options),
    "correctOptionIndex": 0 | 1 | 2 | 3 (required for MCQ),
    "explanation": "Clear explanation of why this answer is correct",
    "starterCode": "Optional starter code function template for coding questions",
    "language": "javascript" | "python" | "sql",
    "constraints": "Optional constraints string",
    "testCases": [
      { "input": "...", "output": "...", "hidden": false },
      { "input": "...", "output": "...", "hidden": true }
    ],
    "rubric": "Evaluation rubric for subjective/scenario questions",
    "wordLimit": 250
  }
]
Important: Ensure realistic, high-quality, practical interview-grade questions. Do not generate trivial placeholders. Return JSON only without markdown ticks.`;

        let questions = [];

        try {
            // Attempt Gemini API call
            const geminiResult = await callGeminiApi(systemPrompt, apiKey);
            if (Array.isArray(geminiResult) && geminiResult.length > 0) {
                questions = geminiResult.map((q, idx) => ({
                    ...q,
                    id: `ai_${Date.now()}_${idx + 1}`,
                    points: q.points || (q.type === 'CODING' ? 20 : 5)
                }));
            }
        } catch (apiErr) {
            console.warn('Gemini API call skipped or failed, using high-precision curriculum generator:', apiErr.message);
        }

        // If Gemini did not return enough questions, fill using structured curriculum generator
        if (!questions || questions.length < targetCount) {
            const fallbackBatch = generateStructuredCurriculumQuestions({
                roundType,
                topic,
                targetRole,
                difficulty,
                count: targetCount - questions.length,
                questionTypes
            });
            questions = [...questions, ...fallbackBatch];
        }

        res.json({
            success: true,
            count: questions.length,
            roundType,
            topic,
            questions
        });
    } catch (error) {
        console.error('Question generation failed:', error);
        res.status(500).json({
            success: false,
            error: error.message || 'Failed to generate questions'
        });
    }
});

export { generateStructuredCurriculumQuestions, callGeminiApi };

// Only listen if run directly
if (process.argv[1] && process.argv[1].endsWith('server/index.js')) {
    app.listen(PORT, () => {
        console.log(`[Sentinel AI] Backend assessment server running on http://localhost:${PORT}`);
    });
}

export default app;
