import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useWorkdayAuth } from '../../contexts/WorkdayAuthContext';
import { getJobDetails, applyJob, getApplicationsForStudent, Job } from '../../services/workdayService';
import ReactMarkdown from 'react-markdown';
import { 
    ArrowLeft, CheckCircle2, Globe, Briefcase, CreditCard, 
    Calendar, XCircle, FileText, ShieldCheck, Database, 
    Server, Layout, Code2, Copy, Check 
} from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const JobDetailsPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const { profile, user } = useWorkdayAuth();
    const navigate = useNavigate();
    const location = useLocation();
    
    const [job, setJob] = useState<Job | null>(null);
    const [loading, setLoading] = useState(true);
    const [applying, setApplying] = useState(false);
    const [hasApplied, setHasApplied] = useState(false);
    const [message, setMessage] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        const fetchDetails = async () => {
            if (!id) return;
            setLoading(true);
            try {
                const jobPromise = getJobDetails(id);
                const appsPromise = user ? getApplicationsForStudent(user.uid) : Promise.resolve([]);

                const [fetchedJob, studentApps] = await Promise.all([jobPromise, appsPromise]);

                setJob(fetchedJob);
                if (user) {
                    const applied = (studentApps || []).some(app => app.jobId === id);
                    setHasApplied(applied);
                }
            } catch (err) {
                console.error("Failed to fetch details:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchDetails();
    }, [id, user]);

    const handleCopyLink = () => {
        const link = `${window.location.origin}/workday/jobs/${id}`;
        navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleApply = async () => {
        if (!user) {
            navigate(`/workday/login?role=student&redirect=${encodeURIComponent(location.pathname)}`);
            return;
        }

        if (profile?.role !== 'student') {
            setMessage('Only candidate accounts can submit job applications.');
            return;
        }
        
        if (!profile.resumeURL) {
            setMessage('Please configure your resume URL in your profile before applying.');
            return;
        }

        setApplying(true);
        setMessage('');

        try {
            await applyJob({
                jobId: id!,
                userId: user.uid,
                name: profile.name,
                email: profile.email,
                phone: profile.phone || 'N/A',
                resumeURL: profile.resumeURL,
                jobTitle: job?.title,
                companyName: job?.companyName
            });
            setHasApplied(true);
            setMessage('Application submitted successfully.');
        } catch (err: any) {
            setMessage('Error: ' + err.message);
        } finally {
            setApplying(false);
        }
    };

    if (loading) {
        return (
            <div className="max-w-6xl mx-auto py-12 px-4 flex justify-center">
                <div className="flex items-center gap-3 text-slate-600 text-sm">
                    <div className="w-5 h-5 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                    <span>Loading job details...</span>
                </div>
            </div>
        );
    }

    if (!job) {
        return (
            <div className="max-w-md mx-auto py-16 px-4 text-center">
                <p className="text-sm font-semibold text-slate-900 mb-1">Job opening not found</p>
                <p className="text-xs text-slate-500 mb-4">This position may have been closed or removed.</p>
                <Button variant="secondary" onClick={() => navigate('/workday/jobs')} className="text-xs">
                    Back to listings
                </Button>
            </div>
        );
    }

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <button 
                onClick={() => navigate('/workday/jobs')} 
                className="text-slate-500 hover:text-blue-600 flex items-center gap-1.5 text-xs font-semibold transition-colors"
            >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to job listings</span>
            </button>

            {/* Header Hero Card */}
            <div className="bg-white rounded-2xl p-6 md:p-8 border border-slate-200 shadow-xs">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 pb-6 border-b border-slate-100">
                    <div className="flex-1">
                        <div className="inline-flex px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-semibold uppercase tracking-wider mb-2 border border-blue-200">
                            {job.type}
                        </div>
                        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 leading-tight mb-2">{job.title}</h1>
                        <div className="flex items-center gap-2 text-sm text-slate-600">
                            <span className="font-semibold text-slate-900">{job.companyName}</span>
                            <span className="text-slate-300">•</span>
                            <span className="text-xs text-slate-500">Verified employer</span>
                        </div>
                    </div>
                    
                    <div className="flex items-center gap-2 w-full md:w-auto">
                        <button
                            onClick={handleCopyLink}
                            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                            title="Copy link"
                        >
                            {copied ? (
                                <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                                <Copy className="w-4 h-4" />
                            )}
                        </button>
                        
                        {profile?.role !== 'company' && profile?.role !== 'admin' && (
                            <Button
                                variant={hasApplied ? 'teal' : 'primary'}
                                onClick={handleApply}
                                disabled={hasApplied || applying}
                                className="flex-1 md:flex-none text-xs py-2.5 px-6 flex items-center justify-center gap-2"
                            >
                                {hasApplied ? (
                                    <>
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>Applied</span>
                                    </>
                                ) : applying ? (
                                    <>
                                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        <span>Submitting...</span>
                                    </>
                                ) : (
                                    <span>Apply for position</span>
                                )}
                            </Button>
                        )}
                    </div>
                </div>

                {/* Meta details bar */}
                <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4 text-xs text-slate-600">
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Location</span>
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                            <Globe className="w-3.5 h-3.5 text-slate-400" />
                            <span>{job.location}</span>
                        </div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Employment</span>
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                            <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                            <span>{job.type}</span>
                        </div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Compensation</span>
                        <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                            <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                            <span>{job.salary}</span>
                        </div>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                        <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1">Published</span>
                        <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            <span>{job.postedAt?.toDate ? job.postedAt.toDate().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recent'}</span>
                        </div>
                    </div>
                </div>

                {message && (
                    <div className={`mt-4 p-3 rounded-xl text-xs font-medium border flex items-center gap-2 ${
                        hasApplied ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'
                    }`}>
                        {hasApplied ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <XCircle className="w-4 h-4 flex-shrink-0" />}
                        <span>{message}</span>
                    </div>
                )}
            </div>

            {/* Content Split: Description and Requirements */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white rounded-2xl p-6 md:p-8 border border-slate-200 shadow-xs">
                        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                            <FileText className="w-4 h-4 text-blue-600" />
                            <h2 className="text-base font-bold text-slate-900">Role description</h2>
                        </div>
                        <div className="text-slate-700 text-xs sm:text-sm leading-relaxed prose prose-slate max-w-none">
                            <ReactMarkdown
                                components={{
                                    h1: ({node, ...props}) => <h2 className="text-lg font-bold text-slate-900 mt-6 mb-3" {...props} />,
                                    h2: ({node, ...props}) => <h3 className="text-base font-bold text-slate-900 mt-5 mb-2" {...props} />,
                                    h3: ({node, ...props}) => <h4 className="text-sm font-bold text-slate-900 mt-4 mb-2" {...props} />,
                                    p: ({node, ...props}) => <p className="mb-4 leading-relaxed text-slate-700 text-xs sm:text-sm" {...props} />,
                                    ul: ({node, ...props}) => <ul className="list-disc pl-5 mb-4 space-y-1.5 text-xs sm:text-sm" {...props} />,
                                    li: ({node, ...props}) => <li className="text-slate-700 leading-relaxed" {...props} />,
                                    strong: ({node, ...props}) => <strong className="font-semibold text-slate-900" {...props} />,
                                    hr: ({node, ...props}) => <hr className="my-6 border-slate-200" {...props} />,
                                    blockquote: ({node, ...props}) => <blockquote className="border-l-4 border-blue-500 pl-4 py-2 my-4 bg-blue-50/40 text-slate-700 rounded-r-lg text-xs italic" {...props} />,
                                }}
                            >
                                {job.description}
                            </ReactMarkdown>
                        </div>
                    </div>
                </div>
                
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs">
                        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                            <ShieldCheck className="w-4 h-4 text-blue-600" />
                            <h3 className="text-sm font-bold text-slate-900">Key requirements</h3>
                        </div>
                        <div className="space-y-2">
                            {job.requirements.map((req, idx) => {
                                const isMern = req.toLowerCase().includes('mearn') || req.toLowerCase().includes('mern');
                                if (isMern) {
                                    return (
                                        <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                                            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                                                <Code2 className="w-4 h-4 text-blue-600" />
                                                <span>Full MERN Stack</span>
                                            </div>
                                            <div className="grid grid-cols-2 gap-1.5">
                                                <div className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-slate-200 text-xs text-slate-700 font-medium">
                                                    <Database className="w-3.5 h-3.5 text-emerald-600" />
                                                    <span>MongoDB</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-slate-200 text-xs text-slate-700 font-medium">
                                                    <Server className="w-3.5 h-3.5 text-slate-600" />
                                                    <span>Express</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-slate-200 text-xs text-slate-700 font-medium">
                                                    <Layout className="w-3.5 h-3.5 text-blue-600" />
                                                    <span>React</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-slate-200 text-xs text-slate-700 font-medium">
                                                    <Server className="w-3.5 h-3.5 text-emerald-600" />
                                                    <span>Node.js</span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                }

                                return (
                                    <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 flex items-start gap-2">
                                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 flex-shrink-0" />
                                        <span>{req}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Trust card */}
                    <div className="bg-blue-50/50 border border-blue-200 rounded-2xl p-6 text-xs text-blue-900 space-y-2">
                        <div className="flex items-center gap-2 font-bold text-blue-900">
                            <ShieldCheck className="w-4 h-4 text-blue-600" />
                            <span>Sentinel verified opening</span>
                        </div>
                        <p className="text-slate-600 leading-relaxed text-[11px]">
                            This position is monitored by Sentinel AI assessment pipelines and secure proctoring workflows to guarantee transparent evaluation.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};
