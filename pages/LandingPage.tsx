import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../services/db';
import { Organization, Exam, CandidateResult, CandidateProfile, ExamAttemptState, GlobalSystemConfig } from '../types';
import {
    ShieldCheck,
    Cpu,
    Code2,
    CheckCircle2,
    ArrowRight,
    Users,
    FileText,
    BarChart3,
    Building2,
    GraduationCap,
    BookOpen,
    Layers,
    Lock,
    Sparkles,
    Clock,
    Send,
    Check,
    ExternalLink,
    ChevronRight,
    Star,
    Laptop,
    Eye,
    Briefcase,
    ShieldAlert,
    Zap,
    CheckCircle,
    Award,
    AlertCircle
} from 'lucide-react';

export const LandingPage: React.FC = () => {
    const navigate = useNavigate();

    // In-page Demo Form State
    const [demoForm, setDemoForm] = useState({
        name: '',
        orgName: '',
        email: '',
        orgType: 'COMPANY',
        message: ''
    });
    const [demoSubmitted, setDemoSubmitted] = useState(false);
    const [demoLoading, setDemoLoading] = useState(false);

    // Real-Time Firestore Data States
    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [exams, setExams] = useState<Exam[]>([]);
    const [results, setResults] = useState<CandidateResult[]>([]);
    const [candidates, setCandidates] = useState<CandidateProfile[]>([]);
    const [liveAttempts, setLiveAttempts] = useState<ExamAttemptState[]>([]);
    const [systemConfig, setSystemConfig] = useState<GlobalSystemConfig | null>(null);
    const [cloudSynced, setCloudSynced] = useState(false);

    useEffect(() => {
        const unsubOrgs = db.subscribeToOrganizations((data) => {
            setOrganizations(data);
            setCloudSynced(true);
        });
        const unsubExams = db.subscribeToExams((data) => {
            setExams(data);
        }, undefined, true);
        const unsubResults = db.subscribeToResults((data) => {
            setResults(data);
        }, undefined, true);
        const unsubCandidates = db.subscribeToCandidates((data) => {
            setCandidates(data);
        }, undefined, true);
        const unsubAttempts = db.subscribeToLiveExamAttempts((data) => {
            setLiveAttempts(data);
        });
        const unsubConfig = db.subscribeToSystemConfig((cfg) => {
            setSystemConfig(cfg);
        });

        return () => {
            unsubOrgs();
            unsubExams();
            unsubResults();
            unsubCandidates();
            unsubAttempts();
            unsubConfig();
        };
    }, []);

    const liveMetrics = useMemo(() => {
        const activeOrgs = organizations.filter(
            o => o.status === 'APPROVED' || o.status === 'ACTIVE' || o.isInternal
        ).length;
        const publishedExams = exams.filter(
            e => e.status === 'PUBLISHED' || e.status === 'active'
        ).length;
        const activeSessions = liveAttempts.filter(
            a => a.status === 'IN_PROGRESS' || a.status === 'SYSTEM_CHECK'
        ).length;
        return {
            activeOrgs,
            publishedExams,
            evaluationsCompleted: results.length,
            totalCandidates: candidates.length,
            activeSessions
        };
    }, [organizations, exams, results, candidates, liveAttempts]);

    const handleDemoSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setDemoLoading(true);
        try {
            await db.saveSupportTicket({
                id: `demo_${Date.now()}`,
                organizationId: 'platform',
                organizationName: demoForm.orgName,
                subject: `Demo Request: ${demoForm.orgName} (${demoForm.orgType})`,
                description: `Contact: ${demoForm.name} (${demoForm.email})\nMessage: ${demoForm.message || 'Requested enterprise walkthrough.'}`,
                category: 'OTHER',
                priority: 'HIGH',
                status: 'OPEN',
                submittedBy: demoForm.email,
                createdAt: new Date().toISOString()
            } as any);
            setDemoSubmitted(true);
        } catch (err) {
            console.warn('Demo request persist notice:', err);
            setDemoSubmitted(true);
        } finally {
            setDemoLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
            {/* Top Announcement Bar */}
            <div className="bg-gradient-to-r from-indigo-50 via-blue-50 to-teal-50 border-b border-indigo-100/60 px-4 py-2.5 text-center">
                <p className="text-xs font-semibold text-slate-700 flex items-center justify-center gap-2">
                    <span className="bg-indigo-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                        New
                    </span>
                    <span>Multi-Organization Public SaaS is live. Separate workspaces for Companies, Colleges & Institutes.</span>
                    <button
                        onClick={() => navigate('/register')}
                        className="text-indigo-600 font-bold hover:underline inline-flex items-center gap-1 ml-1"
                    >
                        Register your organization <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                </p>
            </div>

            {/* Header / Navbar */}
            <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-sm transition-all">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
                    {/* Left: Brand */}
                    <div
                        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                        className="flex items-center gap-3 cursor-pointer group"
                    >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-blue-600 flex items-center justify-center text-white shadow-md shadow-indigo-500/20 group-hover:scale-105 transition-transform">
                            <ShieldCheck className="w-6 h-6" />
                        </div>
                        <div>
                            <span className="text-xl font-black tracking-tight text-slate-900 block leading-tight">
                                Sentinel<span className="text-indigo-600">AI</span>
                            </span>
                            <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase block">
                                Assessment Platform
                            </span>
                        </div>
                    </div>

                    {/* Center: Navigation Links */}
                    <nav className="hidden lg:flex items-center gap-8 text-sm font-semibold text-slate-600">
                        <a href="#features" className="hover:text-indigo-600 transition-colors">Features</a>
                        <a href="#solutions" className="hover:text-indigo-600 transition-colors">Solutions</a>
                        <a href="#how-it-works" className="hover:text-indigo-600 transition-colors">How It Works</a>
                        <a href="#pricing" className="hover:text-indigo-600 transition-colors">Pricing</a>
                        <a href="#demo" className="hover:text-indigo-600 transition-colors">Request Demo</a>
                    </nav>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate('/login')}
                            className="text-sm font-bold text-slate-700 hover:text-indigo-600 px-4 py-2 rounded-lg transition-colors"
                        >
                            Sign In
                        </button>
                        <a
                            href="#demo"
                            className="hidden sm:inline-flex text-sm font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 px-4 py-2.5 rounded-xl transition-all"
                        >
                            Request Demo
                        </a>
                        <button
                            onClick={() => navigate('/register')}
                            className="text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 px-5 py-2.5 rounded-xl shadow-md shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all flex items-center gap-1.5"
                        >
                            <span>Register Organization</span>
                            <ArrowRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </header>

            {/* Hero Section */}
            <section className="relative pt-16 pb-20 lg:pt-24 lg:pb-32 overflow-hidden bg-gradient-to-b from-slate-50/80 via-white to-white">
                {/* Soft ambient color accents */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[400px] bg-gradient-to-r from-blue-100/50 via-indigo-100/40 to-teal-100/40 blur-3xl pointer-events-none -z-10" />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-center">
                        {/* Hero Text */}
                        <div className="lg:col-span-6 text-left">
                            <div className="inline-flex items-center gap-2 bg-indigo-50 border border-indigo-200/60 rounded-full px-3.5 py-1.5 text-xs font-bold text-indigo-800 mb-6 shadow-sm">
                                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                                <span>Multi-Tenant Enterprise Assessment Engine</span>
                            </div>

                            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 tracking-tight leading-[1.1] mb-6">
                                Intelligent Assessments. <br />
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-blue-600 to-teal-600">
                                    Verified Organizations.
                                </span> <br />
                                Trusted Decisions.
                            </h1>

                            <p className="text-base sm:text-lg text-slate-600 font-normal leading-relaxed mb-8 max-w-xl">
                                A secure, cloud-based assessment and evaluation platform for companies, colleges, and training centers — with automated proctoring, coding test sandboxes, multi-round analytics, and strict organization-based tenant access control.
                            </p>

                            {/* CTA Button Group */}
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 mb-8">
                                <button
                                    onClick={() => navigate('/register')}
                                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-7 py-3.5 rounded-xl shadow-lg shadow-indigo-600/25 transition-all text-sm flex items-center justify-center gap-2"
                                >
                                    <span>Register Your Organization</span>
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                                <a
                                    href="#demo"
                                    className="bg-white hover:bg-slate-50 text-slate-800 font-bold px-7 py-3.5 rounded-xl border border-slate-200 shadow-sm transition-all text-sm text-center"
                                >
                                    Request a Demo
                                </a>
                            </div>

                            {/* Supporting Trust Line */}
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">
                                Used for technical hiring, academic examinations, and skill evaluation
                            </p>

                            {/* Trust Badges Row */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-4 border-t border-slate-200/80">
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200/70 p-2.5 rounded-lg shadow-xs">
                                    <ShieldCheck className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                    <span className="truncate">Secure Workflows</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200/70 p-2.5 rounded-lg shadow-xs">
                                    <Building2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
                                    <span className="truncate">Multi-Org Access</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200/70 p-2.5 rounded-lg shadow-xs">
                                    <Eye className="w-4 h-4 text-teal-600 flex-shrink-0" />
                                    <span className="truncate">Proctoring Active</span>
                                </div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200/70 p-2.5 rounded-lg shadow-xs">
                                    <Code2 className="w-4 h-4 text-purple-600 flex-shrink-0" />
                                    <span className="truncate">Coding Sandbox</span>
                                </div>
                            </div>
                        </div>

                        {/* Right: SaaS Product Interface Preview */}
                        <div className="lg:col-span-6 relative">
                            {/* Decorative framing element */}
                            <div className="absolute -inset-2 bg-gradient-to-tr from-indigo-500/10 via-blue-500/10 to-teal-500/10 rounded-2xl blur-lg -z-10" />

                            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl shadow-slate-200/60 overflow-hidden">
                                {/* Browser Chrome Header */}
                                <div className="bg-slate-50 border-b border-slate-200/80 px-4 py-3 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div className="w-3 h-3 rounded-full bg-rose-400" />
                                        <div className="w-3 h-3 rounded-full bg-amber-400" />
                                        <div className="w-3 h-3 rounded-full bg-emerald-400" />
                                    </div>
                                    <div className="bg-white border border-slate-200 rounded-md px-4 py-1 text-[11px] font-medium text-slate-500 flex items-center gap-2 shadow-xs">
                                        <Lock className="w-3 h-3 text-emerald-600" />
                                        <span>app.sentinel-ai.com/live-assessment/eng-lead-2026</span>
                                    </div>
                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        Live Proctoring
                                    </span>
                                </div>

                                {/* Dashboard Mockup Body */}
                                <div className="p-5 space-y-4 bg-slate-50/50">
                                    {/* Top Row: Candidate Status & Scoring */}
                                    <div className="grid grid-cols-3 gap-3">
                                        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Candidate</p>
                                            <p className="text-sm font-bold text-slate-900 mt-0.5">Vikram Sengupta</p>
                                            <p className="text-[11px] text-slate-500">React Specialist • CS Dept</p>
                                        </div>
                                        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Score & Trust</p>
                                            <div className="flex items-baseline gap-2 mt-0.5">
                                                <span className="text-base font-black text-indigo-600">92 / 100</span>
                                                <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">98% Trust</span>
                                            </div>
                                            <p className="text-[11px] text-slate-500">Passed Round 3 of 3</p>
                                        </div>
                                        <div className="bg-white p-3.5 rounded-xl border border-slate-200/80 shadow-xs">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">VisionGuard</p>
                                            <p className="text-sm font-bold text-emerald-700 mt-0.5 flex items-center gap-1">
                                                <CheckCircle2 className="w-3.5 h-3.5" /> 0 Violations
                                            </p>
                                            <p className="text-[11px] text-slate-500">Face & Focus Verified</p>
                                        </div>
                                    </div>

                                    {/* Center: In-Browser Code Execution Preview */}
                                    <div className="bg-slate-900 rounded-xl p-4 text-xs font-mono text-slate-200 shadow-md">
                                        <div className="flex items-center justify-between pb-2 border-b border-slate-800 text-[11px] text-slate-400 mb-2.5">
                                            <div className="flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-blue-400" />
                                                <span className="text-slate-200 font-semibold">BinaryTreeSearch.ts</span>
                                            </div>
                                            <span className="text-emerald-400 font-medium">Memory: 24MB • Runtime: 18ms</span>
                                        </div>
                                        <div className="space-y-1 text-slate-300">
                                            <p><span className="text-purple-400">export function</span> <span className="text-blue-400">validateBST</span>(root: TreeNode | <span className="text-teal-400">null</span>): <span className="text-yellow-400">boolean</span> &#123;</p>
                                            <p className="pl-4 text-slate-400">// Automatic proctored sandbox execution with hidden test cases</p>
                                            <p className="pl-4"><span className="text-purple-400">return</span> helper(root, -<span className="text-blue-300">Infinity</span>, <span className="text-blue-300">Infinity</span>);</p>
                                            <p>&#125;</p>
                                        </div>
                                        <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-[11px]">
                                            <span className="text-emerald-400 font-bold flex items-center gap-1.5">
                                                <CheckCircle className="w-3.5 h-3.5" /> All 16 Test Cases Passed (Hidden + Public)
                                            </span>
                                            <span className="bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded font-bold">Execution Clean</span>
                                        </div>
                                    </div>

                                    {/* Bottom: Organization Tenant Badge */}
                                    <div className="bg-white p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-xs">
                                                HB
                                            </div>
                                            <div>
                                                <span className="font-bold text-slate-900 block leading-tight">Heal Bharat Services Workspace</span>
                                                <span className="text-[10px] text-slate-500">Tenant ID: org_heal_bharat • Unlimited Tier</span>
                                            </div>
                                        </div>
                                        <span className="text-[11px] font-bold text-slate-600 bg-slate-100 px-2.5 py-1 rounded-md">
                                            Tenant Isolated
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Real-Time Platform Metric Strip */}
            <section className="py-12 bg-slate-50/70 border-y border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 mb-8">
                        <p className="text-center text-xs font-bold uppercase tracking-widest text-slate-500">
                            Live Platform Telemetry • Real-Time Firestore Data
                        </p>
                        {cloudSynced && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700">
                                <span className="relative flex h-1.5 w-1.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                                </span>
                                {systemConfig?.maintenanceMode ? 'Maintenance' : 'Live Sync'}
                            </span>
                        )}
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
                        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
                            <p className="text-3xl font-black text-indigo-600 tracking-tight">
                                {cloudSynced ? liveMetrics.evaluationsCompleted.toLocaleString() : '—'}
                            </p>
                            <p className="text-xs font-semibold text-slate-600 mt-1">Evaluations Completed</p>
                        </div>
                        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
                            <p className="text-3xl font-black text-blue-600 tracking-tight">
                                {cloudSynced ? liveMetrics.activeOrgs.toLocaleString() : '—'}
                            </p>
                            <p className="text-xs font-semibold text-slate-600 mt-1">Active Organizations</p>
                        </div>
                        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
                            <p className="text-3xl font-black text-teal-600 tracking-tight">
                                {cloudSynced ? liveMetrics.publishedExams.toLocaleString() : '—'}
                            </p>
                            <p className="text-xs font-semibold text-slate-600 mt-1">Published Assessments</p>
                        </div>
                        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-xs">
                            <p className="text-3xl font-black text-purple-600 tracking-tight">
                                {cloudSynced ? liveMetrics.totalCandidates.toLocaleString() : '—'}
                            </p>
                            <p className="text-xs font-semibold text-slate-600 mt-1">
                                Registered Candidates
                                {liveMetrics.activeSessions > 0 && (
                                    <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                                        {liveMetrics.activeSessions} Live
                                    </span>
                                )}
                            </p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Core Features Section */}
            <section id="features" className="py-24 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-3xl mx-auto mb-16">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 border border-indigo-200/60 px-3.5 py-1.5 rounded-full">
                            Comprehensive SaaS Capabilities
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-4 mb-4">
                            Everything Required to Test, Proctor & Decide with Confidence
                        </h2>
                        <p className="text-slate-600 text-base leading-relaxed">
                            Engineered from the ground up for academic integrity and corporate hiring rigor. Sentinel AI unifies proctoring, coding test execution, and multi-tenant management under one roof.
                        </p>
                    </div>

                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                        {/* Feature 1: AI Proctoring Shield */}
                        <div className="bg-white rounded-2xl p-7 border border-slate-200 hover:border-indigo-300 hover:shadow-lg transition-all group flex flex-col justify-between">
                            <div>
                                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-6 border border-blue-100 group-hover:scale-105 transition-transform">
                                    <ShieldCheck className="w-6 h-6" />
                                </div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded">
                                    Integrity Engine
                                </span>
                                <h3 className="text-xl font-bold text-slate-900 mt-2.5 mb-2.5">
                                    AI Proctoring Shield
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed mb-4">
                                    VisionGuard gaze analysis, multi-face presence flags, and FocusGuard tab-switch monitoring run directly in the candidate's browser without intrusive software installs.
                                </p>
                            </div>
                            <div className="pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500 flex items-center justify-between">
                                <span>Signals for human review</span>
                                <Check className="w-4 h-4 text-emerald-600" />
                            </div>
                        </div>

                        {/* Feature 2: In-Browser Coding Sandbox */}
                        <div className="bg-white rounded-2xl p-7 border border-slate-200 hover:border-indigo-300 hover:shadow-lg transition-all group flex flex-col justify-between">
                            <div>
                                <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-6 border border-indigo-100 group-hover:scale-105 transition-transform">
                                    <Code2 className="w-6 h-6" />
                                </div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded">
                                    Developer Testing
                                </span>
                                <h3 className="text-xl font-bold text-slate-900 mt-2.5 mb-2.5">
                                    Coding Assessment Sandbox
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed mb-4">
                                    Evaluate software engineering candidates with live compilers for TypeScript, JavaScript, Python, C++, Java, and SQL with hidden edge-case test validations.
                                </p>
                            </div>
                            <div className="pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500 flex items-center justify-between">
                                <span>Multi-language compilation</span>
                                <Check className="w-4 h-4 text-emerald-600" />
                            </div>
                        </div>

                        {/* Feature 3: Organization Verification */}
                        <div className="bg-white rounded-2xl p-7 border border-slate-200 hover:border-indigo-300 hover:shadow-lg transition-all group flex flex-col justify-between">
                            <div>
                                <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-6 border border-teal-100 group-hover:scale-105 transition-transform">
                                    <Building2 className="w-6 h-6" />
                                </div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-teal-600 bg-teal-50 px-2.5 py-0.5 rounded">
                                    Governance
                                </span>
                                <h3 className="text-xl font-bold text-slate-900 mt-2.5 mb-2.5">
                                    Organization Verification
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed mb-4">
                                    All public organizations submit accreditation/license documentation. Platform Super Admins review and approve entities before granting assessment workspace access.
                                </p>
                            </div>
                            <div className="pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500 flex items-center justify-between">
                                <span>Vetted institutional access</span>
                                <Check className="w-4 h-4 text-emerald-600" />
                            </div>
                        </div>

                        {/* Feature 4: Analytics & PDF/CSV Reports */}
                        <div className="bg-white rounded-2xl p-7 border border-slate-200 hover:border-indigo-300 hover:shadow-lg transition-all group flex flex-col justify-between">
                            <div>
                                <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-6 border border-purple-100 group-hover:scale-105 transition-transform">
                                    <BarChart3 className="w-6 h-6" />
                                </div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-purple-600 bg-purple-50 px-2.5 py-0.5 rounded">
                                    Intelligence
                                </span>
                                <h3 className="text-xl font-bold text-slate-900 mt-2.5 mb-2.5">
                                    Cohort Analytics & Reports
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed mb-4">
                                    Detailed score breakdowns, trust scores, hiring funnel conversion metrics, and one-click exportable PDF/CSV reports for executive boards and accreditation audits.
                                </p>
                            </div>
                            <div className="pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500 flex items-center justify-between">
                                <span>One-click PDF/CSV exports</span>
                                <Check className="w-4 h-4 text-emerald-600" />
                            </div>
                        </div>

                        {/* Feature 5: Workday & Internship Flow */}
                        <div className="bg-white rounded-2xl p-7 border border-slate-200 hover:border-indigo-300 hover:shadow-lg transition-all group flex flex-col justify-between">
                            <div>
                                <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-6 border border-amber-100 group-hover:scale-105 transition-transform">
                                    <Briefcase className="w-6 h-6" />
                                </div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 bg-amber-50 px-2.5 py-0.5 rounded">
                                    Operations
                                </span>
                                <h3 className="text-xl font-bold text-slate-900 mt-2.5 mb-2.5">
                                    Workday & Internship Lifecycle
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed mb-4">
                                    Integrated candidate application tracking, document verification (Aadhar, marksheets), interview slot booking with PINs, and internship completion feedback reviews.
                                </p>
                            </div>
                            <div className="pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500 flex items-center justify-between">
                                <span>Full onboarding lifecycle</span>
                                <Check className="w-4 h-4 text-emerald-600" />
                            </div>
                        </div>

                        {/* Feature 6: Multi-Tenant Tenant Isolation */}
                        <div className="bg-white rounded-2xl p-7 border border-slate-200 hover:border-indigo-300 hover:shadow-lg transition-all group flex flex-col justify-between">
                            <div>
                                <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-6 border border-rose-100 group-hover:scale-105 transition-transform">
                                    <Lock className="w-6 h-6" />
                                </div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded">
                                    Security & Privacy
                                </span>
                                <h3 className="text-xl font-bold text-slate-900 mt-2.5 mb-2.5">
                                    Strict Multi-Tenant Isolation
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed mb-4">
                                    Complete boundary isolation at database and storage layer. Company A never sees College B data. Each approved organization operates an independent private domain.
                                </p>
                            </div>
                            <div className="pt-4 border-t border-slate-100 text-xs font-semibold text-slate-500 flex items-center justify-between">
                                <span>Zero cross-tenant data leakage</span>
                                <Check className="w-4 h-4 text-emerald-600" />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Solutions Section (Companies, Colleges, Training Centers) */}
            <section id="solutions" className="py-24 bg-slate-50/70 border-y border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-3xl mx-auto mb-16">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 border border-indigo-200/60 px-3.5 py-1.5 rounded-full">
                            Purpose-Built Solutions
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-4 mb-4">
                            Tailored for Every Assessment Environment
                        </h2>
                        <p className="text-slate-600 text-base">
                            Whether hiring world-class software teams or managing university-wide semester examinations, Sentinel AI delivers dedicated workflows for your sector.
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8">
                        {/* Solution 1: Companies */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 flex flex-col justify-between hover:shadow-md transition-shadow">
                            <div>
                                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-6 border border-blue-100">
                                    <Building2 className="w-6 h-6" />
                                </div>
                                <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                                    For Companies & Enterprises
                                </span>
                                <h3 className="text-2xl font-bold text-slate-900 mt-1 mb-3">
                                    Technical Hiring & Recruitment
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                                    Cut interview cycle times by 70%. Screen engineering candidates using practical coding challenges and automated proctoring before initial interviews.
                                </p>

                                <ul className="space-y-3 text-sm text-slate-700 mb-8">
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                                        <span>Full-stack coding tests with hidden unit test verification</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                                        <span>AI proctoring alerts for unauthorized tab switching or devices</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                                        <span>Candidate interview scheduling & automated slot distribution</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                                        <span>Workday applicant pipeline & document onboarding checks</span>
                                    </li>
                                </ul>
                            </div>

                            <button
                                onClick={() => navigate('/register?type=company')}
                                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl transition-all text-sm flex items-center justify-center gap-2 shadow-sm"
                            >
                                <span>Register Your Company</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Solution 2: Colleges */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 flex flex-col justify-between hover:shadow-md transition-shadow">
                            <div>
                                <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-6 border border-purple-100">
                                    <GraduationCap className="w-6 h-6" />
                                </div>
                                <span className="text-xs font-bold uppercase tracking-wider text-purple-600">
                                    For Colleges & Universities
                                </span>
                                <h3 className="text-2xl font-bold text-slate-900 mt-1 mb-3">
                                    Academic & Semester Exams
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                                    Administer remote or campus-wide coding examinations, practice tests, and viva evaluations with dependable anti-cheat monitoring.
                                </p>

                                <ul className="space-y-3 text-sm text-slate-700 mb-8">
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" />
                                        <span>Department-wise student cohort and branch grouping</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" />
                                        <span>Subjective, MCQ, and coding mixed examination papers</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" />
                                        <span>Multi-face detection & webcam audit recording timeline</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-purple-600 mt-0.5 flex-shrink-0" />
                                        <span>Official institutional PDF transcripts with grade distribution</span>
                                    </li>
                                </ul>
                            </div>

                            <button
                                onClick={() => navigate('/register?type=college')}
                                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-xl transition-all text-sm flex items-center justify-center gap-2 shadow-sm"
                            >
                                <span>Register Your College</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>

                        {/* Solution 3: Training Centers */}
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 flex flex-col justify-between hover:shadow-md transition-shadow">
                            <div>
                                <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center mb-6 border border-teal-100">
                                    <BookOpen className="w-6 h-6" />
                                </div>
                                <span className="text-xs font-bold uppercase tracking-wider text-teal-600">
                                    For Training Centers & Institutes
                                </span>
                                <h3 className="text-2xl font-bold text-slate-900 mt-1 mb-3">
                                    Placement & Certification Prep
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                                    Prepare learners for corporate placement drives with simulated hiring rounds, mock interviews, and technical benchmarking tests.
                                </p>

                                <ul className="space-y-3 text-sm text-slate-700 mb-8">
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 flex-shrink-0" />
                                        <span>Student batch tracking across week-by-week curriculum stages</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 flex-shrink-0" />
                                        <span>Placement-readiness benchmark scores & gap analytics</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 flex-shrink-0" />
                                        <span>Faculty evaluator scoring for subjective project tasks</span>
                                    </li>
                                    <li className="flex items-start gap-2.5">
                                        <CheckCircle2 className="w-4 h-4 text-teal-600 mt-0.5 flex-shrink-0" />
                                        <span>Mock interview scheduling with video meet links and feedback</span>
                                    </li>
                                </ul>
                            </div>

                            <button
                                onClick={() => navigate('/register?type=training_center')}
                                className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-3 rounded-xl transition-all text-sm flex items-center justify-center gap-2 shadow-sm"
                            >
                                <span>Register Training Center</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* How It Works Section */}
            <section id="how-it-works" className="py-24 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-2xl mx-auto mb-16">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 border border-indigo-200/60 px-3.5 py-1.5 rounded-full">
                            Simple 5-Step Process
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-4 mb-4">
                            How Sentinel AI Works
                        </h2>
                        <p className="text-slate-600 text-base">
                            From verification to insightful grading, get your private organizational testing environment operating smoothly in minutes.
                        </p>
                    </div>

                    <div className="grid md:grid-cols-5 gap-6 relative">
                        {[
                            {
                                step: '01',
                                title: 'Register Organization',
                                desc: 'Submit company, college, or institute registration credentials and verification documents.',
                                icon: Building2,
                                color: 'indigo'
                            },
                            {
                                step: '02',
                                title: 'Super Admin Review',
                                desc: 'Platform administrators verify your organization authenticity before granting access.',
                                icon: ShieldCheck,
                                color: 'blue'
                            },
                            {
                                step: '03',
                                title: 'Configure Tests',
                                desc: 'Build assessments using coding problems, MCQs, or subjective tasks from the question bank.',
                                icon: Cpu,
                                color: 'teal'
                            },
                            {
                                step: '04',
                                title: 'Invite Candidates',
                                desc: 'Send secure, one-time candidate test tokens via email or bulk CSV batch import.',
                                icon: Users,
                                color: 'purple'
                            },
                            {
                                step: '05',
                                title: 'Review & Decide',
                                desc: 'Analyze proctored recordings, cheat scores, code execution, and export PDF reports.',
                                icon: BarChart3,
                                color: 'emerald'
                            }
                        ].map((item, idx) => {
                            const Icon = item.icon;
                            return (
                                <div key={idx} className="bg-slate-50 border border-slate-200/80 rounded-2xl p-6 relative flex flex-col justify-between hover:bg-white hover:shadow-md transition-all">
                                    <div>
                                        <div className="flex items-center justify-between mb-4">
                                            <span className="text-xs font-black text-indigo-600 bg-indigo-50 border border-indigo-200/60 px-2.5 py-1 rounded-md">
                                                {item.step}
                                            </span>
                                            <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-slate-700 shadow-xs">
                                                <Icon className="w-4 h-4 text-indigo-600" />
                                            </div>
                                        </div>
                                        <h4 className="text-base font-bold text-slate-900 mb-2">{item.title}</h4>
                                        <p className="text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Pricing Section */}
            <section id="pricing" className="py-24 bg-slate-50/70 border-y border-slate-200/80">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="text-center max-w-3xl mx-auto mb-16">
                        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 border border-indigo-200/60 px-3.5 py-1.5 rounded-full">
                            Transparent SaaS Tiers
                        </span>
                        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-4 mb-4">
                            Straightforward Plans for Every Scale
                        </h2>
                        <p className="text-slate-600 text-base">
                            Custom entitlements configured per organization. Heal Bharat Services internal access remains permanently unrestricted.
                        </p>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8 items-stretch">
                        {/* Starter Tier */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-8 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Pilot & Small Teams</span>
                                <h3 className="text-2xl font-black text-slate-900 mt-1 mb-2">Starter</h3>
                                <p className="text-xs text-slate-500 mb-6">For department pilots, exploratory tests, and small cohorts.</p>

                                <div className="mb-6 pb-6 border-b border-slate-100">
                                    <span className="text-2xl font-bold text-slate-800">Contact for Pricing</span>
                                    <p className="text-xs text-slate-500 mt-1">Billed per active testing cycle</p>
                                </div>

                                <ul className="space-y-3 text-xs text-slate-700 mb-8">
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>Up to 100 Assessment attempts / mo</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>250 Active candidate profiles</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>2 Staff seats (Recruiter / Faculty)</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>Core MCQ & Coding test execution</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>Standard email support</span>
                                    </li>
                                </ul>
                            </div>

                            <button
                                onClick={() => navigate('/register')}
                                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 rounded-xl transition-colors text-xs uppercase tracking-wider"
                            >
                                Apply for Starter
                            </button>
                        </div>

                        {/* Professional Tier (Recommended) */}
                        <div className="bg-white rounded-2xl border-2 border-indigo-600 p-8 flex flex-col justify-between shadow-xl relative transform md:-translate-y-2">
                            <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-indigo-600 text-white px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-md">
                                Recommended
                            </span>
                            <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">Scaling Organizations</span>
                                <h3 className="text-2xl font-black text-slate-900 mt-1 mb-2">Professional</h3>
                                <p className="text-xs text-slate-500 mb-6">For active corporate recruitment and college departments.</p>

                                <div className="mb-6 pb-6 border-b border-slate-100">
                                    <span className="text-2xl font-bold text-indigo-950">Custom Quote Available</span>
                                    <p className="text-xs text-slate-500 mt-1">Volume-tiered annual agreements</p>
                                </div>

                                <ul className="space-y-3 text-xs text-slate-700 mb-8">
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                        <span className="font-semibold">Up to 1,000 Assessment attempts / mo</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                        <span>2,500 Candidate profiles stored</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                        <span>10 Staff seats with Role-Based Access Control</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                        <span>Full AI Proctoring Shield (VisionGuard & Focus)</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                        <span>Executive PDF & CSV cohort reports</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                        <span>Priority email & account assistance</span>
                                    </li>
                                </ul>
                            </div>

                            <button
                                onClick={() => navigate('/register')}
                                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-md shadow-indigo-600/30 text-xs uppercase tracking-wider"
                            >
                                Apply for Professional
                            </button>
                        </div>

                        {/* Enterprise Tier */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-8 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Large Institutions</span>
                                <h3 className="text-2xl font-black text-slate-900 mt-1 mb-2">Enterprise</h3>
                                <p className="text-xs text-slate-500 mb-6">Unlimited throughput, customized white-labeling, and dedicated SLA.</p>

                                <div className="mb-6 pb-6 border-b border-slate-100">
                                    <span className="text-2xl font-bold text-slate-800">Enterprise Agreement</span>
                                    <p className="text-xs text-slate-500 mt-1">Tailored to university or multi-branch needs</p>
                                </div>

                                <ul className="space-y-3 text-xs text-slate-700 mb-8">
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>Unlimited assessment attempts & candidates</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>Unlimited staff seats & department branches</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>Custom branding, logos, and portal theme</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>Live Proctoring Cockpit with video audit archives</span>
                                    </li>
                                    <li className="flex items-center gap-2.5">
                                        <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                                        <span>Dedicated technical account manager & 99.98% SLA</span>
                                    </li>
                                </ul>
                            </div>

                            <a
                                href="#demo"
                                className="w-full bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 rounded-xl transition-colors text-xs uppercase tracking-wider text-center block"
                            >
                                Request Enterprise Demo
                            </a>
                        </div>
                    </div>
                </div>
            </section>

            {/* In-Page Request Demo Section */}
            <section id="demo" className="py-24 bg-white">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="bg-gradient-to-br from-indigo-50/70 via-white to-blue-50/70 border border-indigo-100 rounded-3xl p-8 sm:p-12 shadow-xl">
                        <div className="grid lg:grid-cols-12 gap-10 items-center">
                            {/* Left Text */}
                            <div className="lg:col-span-5 text-left">
                                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-100/60 border border-indigo-200 px-3 py-1 rounded-full">
                                    Walkthrough
                                </span>
                                <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight mt-4 mb-3">
                                    See Sentinel AI in Action
                                </h2>
                                <p className="text-sm text-slate-600 leading-relaxed mb-6 font-medium">
                                    Book a personalized walkthrough to explore how Sentinel AI supports your hiring, academic examination, or training workflows.
                                </p>

                                <div className="space-y-3 text-xs text-slate-700 font-semibold">
                                    <div className="flex items-center gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                        <span>Live demo of the VisionGuard AI proctoring shield</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                        <span>In-browser coding sandbox compiler walkthrough</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <CheckCircle2 className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                                        <span>Overview of tenant verification and security standards</span>
                                    </div>
                                </div>
                            </div>

                            {/* Right Form */}
                            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
                                {demoSubmitted ? (
                                    <div className="text-center py-10 space-y-3">
                                        <div className="w-14 h-14 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100">
                                            <CheckCircle2 className="w-8 h-8" />
                                        </div>
                                        <h3 className="text-xl font-bold text-slate-900">Demo Request Received!</h3>
                                        <p className="text-xs text-slate-600 max-w-sm mx-auto">
                                            Thank you, <span className="font-semibold text-slate-900">{demoForm.name}</span>. A Sentinel platform specialist will reach out to <span className="font-semibold text-slate-900">{demoForm.email}</span> within 24 hours.
                                        </p>
                                    </div>
                                ) : (
                                    <form onSubmit={handleDemoSubmit} className="space-y-4">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-700 mb-1.5">Your Full Name *</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={demoForm.name}
                                                    onChange={e => setDemoForm({ ...demoForm, name: e.target.value })}
                                                    placeholder="Dr. Anand Verma / Jane Doe"
                                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-700 mb-1.5">Official Work Email *</label>
                                                <input
                                                    type="email"
                                                    required
                                                    value={demoForm.email}
                                                    onChange={e => setDemoForm({ ...demoForm, email: e.target.value })}
                                                    placeholder="name@organization.com"
                                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-700 mb-1.5">Organization Name *</label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={demoForm.orgName}
                                                    onChange={e => setDemoForm({ ...demoForm, orgName: e.target.value })}
                                                    placeholder="Acme Inc. / City University"
                                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-700 mb-1.5">Organization Category *</label>
                                                <select
                                                    value={demoForm.orgType}
                                                    onChange={e => setDemoForm({ ...demoForm, orgType: e.target.value })}
                                                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium bg-white"
                                                >
                                                    <option value="COMPANY">Company / Enterprise</option>
                                                    <option value="COLLEGE">College / University</option>
                                                    <option value="TRAINING_CENTER">Training Center / Institute</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-slate-700 mb-1.5">Testing Needs or Message (Optional)</label>
                                            <textarea
                                                rows={3}
                                                value={demoForm.message}
                                                onChange={e => setDemoForm({ ...demoForm, message: e.target.value })}
                                                placeholder="Tell us about your testing volume, language requirements, or assessment goals..."
                                                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                                            />
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={demoLoading}
                                            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all shadow-md shadow-indigo-600/20 text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                                        >
                                            <Send className="w-3.5 h-3.5" />
                                            <span>{demoLoading ? 'Submitting Request...' : 'Request Demo'}</span>
                                        </button>
                                    </form>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="bg-slate-50 border-t border-slate-200 py-16 text-slate-600 text-xs">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-8 mb-12">
                        {/* Brand Column */}
                        <div className="col-span-2">
                            <div className="flex items-center gap-2.5 mb-3">
                                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">
                                    <ShieldCheck className="w-5 h-5" />
                                </div>
                                <span className="font-black text-lg text-slate-900 tracking-tight">Sentinel AI</span>
                            </div>
                            <p className="text-xs text-slate-500 leading-relaxed max-w-sm mb-4">
                                Intelligent Assessments. Verified Organizations. Trusted Decisions. High-integrity assessment infrastructure for companies, colleges, and training academies.
                            </p>
                            <p className="text-[11px] text-slate-400">
                                © {new Date().getFullYear()} Sentinel AI Platform. All rights reserved.
                            </p>
                        </div>

                        {/* Solutions */}
                        <div>
                            <p className="font-bold uppercase tracking-wider text-slate-900 mb-3 text-[11px]">Solutions</p>
                            <ul className="space-y-2">
                                <li><a href="#solutions" className="hover:text-indigo-600 transition-colors">For Companies</a></li>
                                <li><a href="#solutions" className="hover:text-indigo-600 transition-colors">For Colleges</a></li>
                                <li><a href="#solutions" className="hover:text-indigo-600 transition-colors">For Training Centers</a></li>
                                <li><a href="#features" className="hover:text-indigo-600 transition-colors">AI Proctoring Shield</a></li>
                                <li><a href="#features" className="hover:text-indigo-600 transition-colors">Coding Sandbox</a></li>
                            </ul>
                        </div>

                        {/* Quick Links */}
                        <div>
                            <p className="font-bold uppercase tracking-wider text-slate-900 mb-3 text-[11px]">Platform</p>
                            <ul className="space-y-2">
                                <li><a href="#pricing" className="hover:text-indigo-600 transition-colors">Pricing & Plans</a></li>
                                <li><button onClick={() => navigate('/login')} className="hover:text-indigo-600 transition-colors">Portal Sign In</button></li>
                                <li><button onClick={() => navigate('/register')} className="hover:text-indigo-600 transition-colors">Register Organization</button></li>
                                <li><a href="#demo" className="hover:text-indigo-600 transition-colors">Request a Demo</a></li>
                                <li><button onClick={() => navigate('/login')} className="hover:text-indigo-600 transition-colors">Admin Login</button></li>
                            </ul>
                        </div>

                        {/* Contact & Security */}
                        <div>
                            <p className="font-bold uppercase tracking-wider text-slate-900 mb-3 text-[11px]">Trust & Legal</p>
                            <ul className="space-y-2">
                                <li><span className="text-slate-500">Security & Privacy</span></li>
                                <li><span className="text-slate-500">Terms of Service</span></li>
                                <li><span className="text-slate-500">Tenant Isolation Policy</span></li>
                                <li><span className="text-slate-500">Proctoring Transparency</span></li>
                                <li><a href="mailto:support.sentinelai@gmail.com" className="hover:text-indigo-600 transition-colors">support.sentinelai@gmail.com</a></li>
                            </ul>
                        </div>
                    </div>

                    <div className="pt-8 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500">
                        <p>Sentinel AI • Enterprise Multi-Tenant Assessment & Proctoring Core</p>
                        <p className="mt-2 sm:mt-0">Powered by Heal Bharat Services</p>
                    </div>
                </div>
            </footer>
        </div>
    );
};
