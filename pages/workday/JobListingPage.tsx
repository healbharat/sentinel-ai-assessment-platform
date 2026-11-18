import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getJobs, Job } from '../../services/workdayService';
import { Briefcase, ExternalLink, CheckCircle2, MapPin, CreditCard, ArrowRight, Copy } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const JobListingPage: React.FC = () => {
    const [jobs, setJobs] = useState<Job[]>([]);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState<string | null>(null);

    useEffect(() => {
        const fetchJobs = async () => {
            const fetchedJobs = await getJobs();
            setJobs(fetchedJobs);
            setLoading(false);
        };
        fetchJobs();
    }, []);

    const handleCopyLink = (jobId: string) => {
        const link = `${window.location.origin}/workday/jobs/${jobId}`;
        navigator.clipboard.writeText(link);
        setCopied(jobId);
        setTimeout(() => setCopied(null), 2000);
    };

    return (
        <div className="space-y-8 max-w-7xl mx-auto">
            {/* Header */}
            <div className="text-center max-w-2xl mx-auto">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-3">
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Career opportunities</span>
                </span>
                <h1 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight">
                    Explore open roles
                </h1>
                <p className="text-sm text-slate-600 mt-2">
                    Discover verified technical positions and capstone openings from vetted organizations.
                </p>
            </div>
            
            {loading ? (
                <div className="flex flex-col items-center justify-center py-20 space-y-3">
                    <div className="w-8 h-8 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                    <p className="text-xs text-slate-500 font-medium">Loading opportunities...</p>
                </div>
            ) : jobs.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 shadow-xs">
                    <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400 mx-auto mb-3">
                        <Briefcase className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">No active job listings</h3>
                    <p className="text-xs text-slate-500 mt-1">Please check back soon for newly posted positions.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {jobs.map(job => (
                        <div 
                            key={job.jobId} 
                            className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs hover:border-blue-400 hover:shadow-sm transition-all flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-3 mb-4">
                                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold uppercase tracking-wider">
                                        {job.type}
                                    </span>
                                    <button
                                        onClick={() => handleCopyLink(job.jobId!)}
                                        className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                                        title="Copy link"
                                    >
                                        {copied === job.jobId ? (
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                        ) : (
                                            <Copy className="w-4 h-4" />
                                        )}
                                    </button>
                                </div>

                                <h3 className="text-lg font-bold text-slate-900 mb-1 leading-snug">{job.title}</h3>
                                <p className="text-xs font-semibold text-slate-500 mb-5">{job.companyName}</p>
                                
                                <div className="space-y-2 mb-6 text-xs text-slate-600">
                                    <div className="flex items-center gap-2">
                                        <MapPin className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                                        <span>{job.location}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <CreditCard className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                                        <span className="font-semibold text-emerald-700">{job.salary}</span>
                                    </div>
                                </div>
                            </div>
                            
                            <Link to={`/workday/jobs/${job.jobId}`} className="block">
                                <Button variant="primary" className="w-full text-xs flex items-center justify-center gap-1.5 py-2">
                                    <span>View role details</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </Button>
                            </Link>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
