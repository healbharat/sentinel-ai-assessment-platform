import React, { useState, useMemo, useEffect, useRef } from 'react';
import { db } from '../services/db';
import { Question, QuestionType, QuestionCategory, QuestionDifficulty, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { 
    Plus, 
    Upload, 
    Search, 
    Database, 
    Sparkles, 
    Filter, 
    Bot, 
    Loader2, 
    Tag, 
    BarChart3, 
    Hash, 
    Trash2,
    Code,
    CheckCircle2
} from 'lucide-react';
import { generateAIQuestions } from '../services/aiService';
import { FULL_QUESTION_BANK } from '../data/mockQuestions';

export const QuestionBank: React.FC = () => {
    const { user } = useAuth();
    const [questions, setQuestions] = useState<Question[]>([]);
    const [activeCategory, setActiveCategory] = useState<string>('All');
    const [difficultyFilter, setDifficultyFilter] = useState<string>('All');
    const [searchQuery, setSearchQuery] = useState('');

    // AI State
    const [aiPrompt, setAiPrompt] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);

    // File Input Ref
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Real-time Data Sync
    useEffect(() => {
        const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
        const orgId = user?.organizationId;
        const unsubscribe = db.subscribeToQuestions((data) => {
            setQuestions(data);
        }, orgId, isSuperAdmin);
        return () => unsubscribe();
    }, [user]);

    const handleImportClick = () => {
        fileInputRef.current?.click();
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (e) => {
            const text = e.target?.result as string;
            const lines = text.split(/\r?\n/).slice(1);
            let count = 0;
            let skipped = 0;

            for (const line of lines) {
                if (!line.trim()) continue;
                const cleanValues = (line.match(/(".*?"|[^",]+)(?=\s*,|\s*$)/g) || line.split(','))
                    .map(v => v.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));

                if (cleanValues.length < 1) {
                    skipped++;
                    continue;
                }

                const qText = cleanValues[0];
                const qTypeRaw = cleanValues[1];
                const qDiffRaw = cleanValues[2];
                const qPoints = cleanValues[3];
                const qOptionsRaw = cleanValues[4];
                const qCorrectIdx = cleanValues[5];

                if (qText) {
                    const type = (qTypeRaw?.trim().toUpperCase() as QuestionType);
                    const validTypes = Object.values(QuestionType);
                    const finalType = validTypes.includes(type) ? type : QuestionType.MCQ;

                    const diff = (qDiffRaw?.trim().toUpperCase() as QuestionDifficulty);
                    const validDiffs = Object.values(QuestionDifficulty);
                    const finalDiff = validDiffs.includes(diff) ? diff : QuestionDifficulty.MEDIUM;

                    let options = ['Option A', 'Option B', 'Option C', 'Option D'];
                    if (finalType === QuestionType.MCQ && qOptionsRaw) {
                        const parsedOpts = qOptionsRaw.split('|').map(o => o.trim());
                        if (parsedOpts.length >= 2) options = parsedOpts;
                    }

                    const newQ: Question = {
                        id: `q-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                        text: qText,
                        type: finalType,
                        difficulty: finalDiff,
                        points: Number(qPoints) || 10,
                        category: QuestionCategory.TECHNICAL,
                        options: finalType === QuestionType.MCQ ? options : undefined,
                        correctOptionIndex: Number(qCorrectIdx) || 0
                    };

                    try {
                        await db.addQuestion(newQ);
                        count++;
                    } catch (err) {
                        console.error("Failed to add question:", err);
                        skipped++;
                    }
                } else {
                    skipped++;
                }
            }
            alert(`Import Report:\nSuccessfully imported: ${count}\nSkipped: ${skipped}`);
        };
        reader.readAsText(file);
        event.target.value = '';
    };

    const handleCreateQuestion = async () => {
        const text = prompt("Enter question text:");
        if (!text) return;

        const newQ: Question = {
            id: `q-${Date.now()}`,
            text: text,
            type: QuestionType.MCQ,
            category: QuestionCategory.TECHNICAL,
            difficulty: QuestionDifficulty.MEDIUM,
            points: 10,
            options: ['Option 1', 'Option 2', 'Option 3', 'Option 4'],
            correctOptionIndex: 0
        };
        await db.addQuestion(newQ);
    };

    const handleDeleteQuestion = async (id: string) => {
        if (confirm("Are you sure you want to delete this question?")) {
            await db.deleteQuestion(id);
        }
    };

    const handleAIGenerate = async () => {
        if (!aiPrompt.trim()) return;
        setIsGenerating(true);
        try {
            const newQuestions = await generateAIQuestions(aiPrompt);
            for (const q of newQuestions) {
                await db.addQuestion({ ...q, id: `ai-${Date.now()}-${Math.random()}` });
            }
            setAiPrompt('');
        } catch (error) {
            console.error(error);
            alert("Failed to generate questions via AI.");
        } finally {
            setIsGenerating(false);
        }
    };

    const handleSeedData = async () => {
        if (!confirm("This will load the curated library of standard assessment questions into your bank. Continue?")) return;

        try {
            let added = 0;
            for (const q of FULL_QUESTION_BANK) {
                await db.addQuestion({ ...q, id: `seed-${q.id}-${Date.now()}` });
                added++;
            }
            alert(`Loaded ${added} questions successfully!`);
        } catch (e) {
            console.error(e);
            alert("Failed to seed question library.");
        }
    };

    const filteredQuestions = useMemo(() => {
        return questions.filter(q => {
            const matchesCategory = activeCategory === 'All' || q.category === activeCategory;
            const matchesDifficulty = difficultyFilter === 'All' || q.difficulty === difficultyFilter;
            const matchesSearch = q.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
                q.topic?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                q.tags?.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));

            return matchesCategory && matchesDifficulty && matchesSearch;
        });
    }, [questions, activeCategory, difficultyFilter, searchQuery]);

    const getDifficultyBadge = (diff?: QuestionDifficulty) => {
        switch (diff) {
            case QuestionDifficulty.EASY: 
                return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">Easy</span>;
            case QuestionDifficulty.MEDIUM: 
                return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">Medium</span>;
            case QuestionDifficulty.HARD: 
                return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">Hard</span>;
            default: 
                return <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">Standard</span>;
        }
    };

    return (
        <div className="bg-slate-50 min-h-full flex flex-col font-sans text-slate-900">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-8 py-6 sticky top-0 z-20">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-7xl mx-auto w-full mb-6">
                    <div>
                        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                            <Database className="w-5 h-5 text-blue-600" />
                            Question Bank & Curriculum Library
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Create, organize, and auto-generate assessment content across aptitude and coding
                        </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                        <input
                            type="file"
                            ref={fileInputRef}
                            className="hidden"
                            accept=".csv"
                            onChange={handleFileChange}
                        />
                        <Button variant="secondary" size="sm" onClick={handleImportClick} className="text-xs">
                            <Upload className="w-3.5 h-3.5 mr-1 text-slate-500" /> Import CSV
                        </Button>
                        <Button onClick={handleCreateQuestion} variant="primary" size="sm" className="text-xs">
                            <Plus className="w-3.5 h-3.5 mr-1" /> New Question
                        </Button>
                    </div>
                </div>

                {/* AI Assistant Banner */}
                <div className="bg-purple-50/70 border border-purple-200/80 p-4 rounded-xl max-w-7xl mx-auto w-full mb-5 flex items-center gap-3.5">
                    <div className="bg-white p-2 rounded-lg text-purple-600 border border-purple-200 shadow-xs flex-shrink-0">
                        <Bot className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-xs font-bold text-purple-950">AI Question Assistant</span>
                            <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded font-bold uppercase">
                                Gemini Powered
                            </span>
                        </div>
                        <div className="flex gap-2">
                            <input
                                value={aiPrompt}
                                onChange={(e) => setAiPrompt(e.target.value)}
                                placeholder="Describe topic (e.g. '5 Intermediate TypeScript questions on Generics' or 'Python DP challenge')"
                                className="flex-1 bg-white border border-purple-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                onKeyDown={(e) => e.key === 'Enter' && handleAIGenerate()}
                            />
                            <Button
                                onClick={handleAIGenerate}
                                disabled={isGenerating || !aiPrompt.trim()}
                                size="sm"
                                variant="purple"
                                className="text-xs flex-shrink-0"
                            >
                                {isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 mr-1" />}
                                Generate
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Filter and Category Bar */}
                <div className="flex flex-col md:flex-row gap-3 justify-between items-center max-w-7xl mx-auto w-full">
                    <div className="flex bg-slate-100 p-1 rounded-lg w-full md:w-auto overflow-x-auto">
                        {['All', ...Object.values(QuestionCategory)].map(cat => (
                            <button
                                key={cat}
                                onClick={() => setActiveCategory(cat)}
                                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
                                    activeCategory === cat
                                        ? 'bg-white text-blue-700 shadow-xs'
                                        : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    <div className="flex items-center gap-2.5 w-full md:w-auto">
                        <div className="relative flex-1 md:w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                            <input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by topic, keyword..."
                                className="w-full pl-9 pr-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <select
                            value={difficultyFilter}
                            onChange={(e) => setDifficultyFilter(e.target.value)}
                            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="All">All Levels</option>
                            <option value={QuestionDifficulty.EASY}>Easy</option>
                            <option value={QuestionDifficulty.MEDIUM}>Medium</option>
                            <option value={QuestionDifficulty.HARD}>Hard</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Questions List */}
            <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
                <div className="flex justify-between items-center mb-4 text-xs font-semibold text-slate-500">
                    <span>Showing {filteredQuestions.length} questions</span>
                    <button onClick={handleSeedData} className="text-blue-600 hover:underline">
                        Restore standard question library
                    </button>
                </div>

                <div className="space-y-3.5">
                    {filteredQuestions.length === 0 ? (
                        <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-slate-300">
                            <Database className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                            <h3 className="font-semibold text-slate-800 text-sm">No questions match your filter</h3>
                            <p className="text-xs text-slate-400 mt-0.5 mb-4">Try clearing filters or loading default questions.</p>
                            <Button variant="secondary" size="sm" onClick={handleSeedData} className="text-xs">
                                Load Standard Curriculum
                            </Button>
                        </div>
                    ) : (
                        filteredQuestions.map((q) => (
                            <div key={q.id} className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all">
                                <div className="flex items-center justify-between mb-2.5">
                                    <div className="flex items-center gap-2">
                                        {getDifficultyBadge(q.difficulty)}
                                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[10px] font-semibold uppercase">
                                            {q.type}
                                        </span>
                                        {q.topic && (
                                            <span className="text-[11px] font-medium text-slate-500">
                                                #{q.topic}
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="text-xs font-bold text-slate-900">
                                            {q.points} <span className="text-[10px] text-slate-400 font-normal">pts</span>
                                        </span>
                                        <button
                                            onClick={() => handleDeleteQuestion(q.id)}
                                            className="text-slate-400 hover:text-red-600 p-1 rounded"
                                            title="Delete question"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>

                                <h3 className="text-sm font-semibold text-slate-900 mb-3 leading-relaxed">
                                    {q.text}
                                </h3>

                                {/* MCQ Options Preview */}
                                {q.type === QuestionType.MCQ && q.options && (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                        {q.options.map((opt, i) => (
                                            <div 
                                                key={i} 
                                                className={`p-2 rounded-lg flex items-center gap-2 ${
                                                    i === q.correctOptionIndex 
                                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                                                        : 'bg-slate-50 text-slate-600 border border-slate-100'
                                                }`}
                                            >
                                                <span className={`w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                                    i === q.correctOptionIndex ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                                                }`}>
                                                    {String.fromCharCode(65 + i)}
                                                </span>
                                                <span className="truncate">{opt}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Coding Question Preview */}
                                {q.type === QuestionType.CODING && (
                                    <div className="bg-slate-900 rounded-lg p-3 font-mono text-xs text-slate-300 border border-slate-800">
                                        <span className="text-slate-500 block mb-1">// Code template preview</span>
                                        <pre className="text-emerald-400">{q.codeTemplate || 'function solution() {\n  // Code here\n}'}</pre>
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </main>
        </div>
    );
};
