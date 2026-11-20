import React, { useEffect, useState } from 'react';
import { db } from '../services/db';
import { TaskSubmission, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { MOCK_SUBMISSIONS } from '../constants';
import { Code, Link as LinkIcon, Phone, Mail, User, Trash2, Calendar, FileText, Copy, CheckCircle2, ExternalLink } from 'lucide-react';
import { Button } from '../components/ui/Button';

export const TaskSubmissionsDashboard: React.FC = () => {
    const { user } = useAuth();
    const [submissions, setSubmissions] = useState<TaskSubmission[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
        const orgId = user?.organizationId;
        const unsubscribe = db.subscribeToTaskSubmissions((data) => {
            const fallback = isSuperAdmin ? MOCK_SUBMISSIONS : [];
            setSubmissions(data.length > 0 ? data : fallback);
            setLoading(false);
        }, orgId, isSuperAdmin);

        return () => unsubscribe();
    }, [user]);

    const handleDelete = async (id: string) => {
        if (window.confirm('Are you sure you want to delete this submission?')) {
            try {
                await db.deleteTaskSubmission(id);
            } catch (err) {
                console.error('Failed to delete submission', err);
                setError('Failed to delete submission');
            }
        }
    };

    const copyLink = () => {
        const link = `${window.location.origin}/submit-task`;
        navigator.clipboard.writeText(link);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-6 py-8 font-sans bg-slate-50 min-h-full text-slate-900 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                        <FileText className="w-5 h-5 text-blue-600" />
                        Project & Task Submissions
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Inspect candidate take-home project submissions, live previews, and repository links
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={copyLink}
                        className="flex items-center px-3.5 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200/80 font-semibold text-xs"
                    >
                        {copied ? (
                            <><CheckCircle2 className="w-3.5 h-3.5 mr-1.5 text-emerald-600" /> Copied Form Link!</>
                        ) : (
                            <><Copy className="w-3.5 h-3.5 mr-1.5" /> Share Submission Form</>
                        )}
                    </button>
                    <div className="bg-white px-3.5 py-2 rounded-lg border border-slate-200 flex items-center text-xs shadow-xs">
                        <span className="text-slate-500 mr-2">Total Submissions:</span>
                        <span className="font-bold text-slate-900">{submissions.length}</span>
                    </div>
                </div>
            </div>

            {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                    {error}
                </div>
            )}

            {submissions.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-16 text-center">
                    <FileText className="mx-auto h-8 w-8 text-slate-300 mb-2" />
                    <h3 className="text-sm font-semibold text-slate-800">No task submissions recorded</h3>
                    <p className="text-xs text-slate-400 mt-0.5">Candidates will appear here after submitting their project details.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {submissions.map((sub) => (
                        <div key={sub.id} className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 hover:border-slate-300 transition-all space-y-3">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs">
                                        {(sub.name || 'S').charAt(0)}
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-slate-900 text-sm leading-tight">{sub.name || 'Submission'}</h3>
                                        <span className="text-[11px] text-slate-400">
                                            Submitted on {new Date(sub.submittedAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                </div>
                                <button
                                    onClick={() => sub.id && handleDelete(sub.id)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg"
                                    title="Delete Submission"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                                <div className="flex items-center gap-1.5 text-slate-600 truncate">
                                    <Mail className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                                    <span className="truncate">{sub.email}</span>
                                </div>
                                <div className="flex items-center gap-1.5 text-slate-600 truncate">
                                    <Phone className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                                    <span className="truncate">{sub.phone || 'N/A'}</span>
                                </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
                                {sub.liveLink && (
                                    <a
                                        href={sub.liveLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex-1 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 flex items-center justify-center gap-1 transition-colors"
                                    >
                                        <ExternalLink className="w-3 h-3 text-blue-600" />
                                        <span>Live Demo</span>
                                    </a>
                                )}
                                {sub.githubLink && (
                                    <a
                                        href={sub.githubLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex-1 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 flex items-center justify-center gap-1 transition-colors"
                                    >
                                        <Code className="w-3 h-3 text-purple-600" />
                                        <span>Repository</span>
                                    </a>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
