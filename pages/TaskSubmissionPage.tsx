import React, { useState } from 'react';
import { db } from '../services/db';
import { CheckCircle2, AlertCircle, Send, Code2, Link as LinkIcon, Phone, Mail, User, ShieldCheck } from 'lucide-react';
import { TaskSubmission } from '../types';
import { Button } from '../components/ui/Button';

export const TaskSubmissionPage: React.FC = () => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        liveLink: '',
        githubLink: ''
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState('');

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);

        try {
            const submission: TaskSubmission = {
                ...formData,
                submittedAt: new Date().toISOString()
            };
            await db.addTaskSubmission(submission);
            setSuccess(true);
            setFormData({ name: '', email: '', phone: '', liveLink: '', githubLink: '' });
        } catch (err: any) {
            console.error(err);
            setError('Failed to submit task. Please try again later.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-4">
                    <Code2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Project assignment</span>
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-slate-900">
                    Submit your completed task
                </h1>
                <p className="mt-1.5 text-xs text-slate-600">
                    Provide your live project demo and public code repository for evaluator review.
                </p>
            </div>

            <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
                <div className="bg-white py-8 px-6 sm:px-8 rounded-2xl border border-slate-200 shadow-sm">
                    {success ? (
                        <div className="p-6 text-center space-y-4">
                            <div className="w-14 h-14 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto text-emerald-600">
                                <CheckCircle2 className="w-8 h-8" />
                            </div>
                            <div>
                                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-2">
                                    Submitted
                                </span>
                                <h3 className="text-lg font-bold text-slate-900">Submission recorded</h3>
                                <p className="text-xs text-slate-600 mt-1">Your code repository and deployment links are under review by the evaluation team.</p>
                            </div>
                            <Button
                                variant="secondary"
                                onClick={() => setSuccess(false)}
                                className="w-full text-xs mt-2"
                            >
                                Submit another project
                            </Button>
                        </div>
                    ) : (
                        <form className="space-y-4" onSubmit={handleSubmit}>
                            {error && (
                                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-700 text-xs">
                                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                                    <span>{error}</span>
                                </div>
                            )}

                            <div>
                                <label htmlFor="name" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Full name <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <input
                                        id="name"
                                        name="name"
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={handleChange}
                                        className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        placeholder="Alex Johnson"
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="email" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Email address <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        required
                                        value={formData.email}
                                        onChange={handleChange}
                                        className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        placeholder="alex@example.com"
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="phone" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Phone number <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <input
                                        id="phone"
                                        name="phone"
                                        type="tel"
                                        required
                                        value={formData.phone}
                                        onChange={handleChange}
                                        className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        placeholder="+91 98765 43210"
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="liveLink" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    Live deployment URL <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <LinkIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <input
                                        id="liveLink"
                                        name="liveLink"
                                        type="url"
                                        required
                                        value={formData.liveLink}
                                        onChange={handleChange}
                                        className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        placeholder="https://my-app.vercel.app"
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="githubLink" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                    GitHub repository URL <span className="text-red-500">*</span>
                                </label>
                                <div className="relative">
                                    <Code2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <input
                                        id="githubLink"
                                        name="githubLink"
                                        type="url"
                                        required
                                        value={formData.githubLink}
                                        onChange={handleChange}
                                        className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                        placeholder="https://github.com/username/project"
                                    />
                                </div>
                            </div>

                            <Button
                                type="submit"
                                variant="primary"
                                disabled={isSubmitting}
                                className="w-full py-2.5 text-sm flex items-center justify-center gap-2 mt-6"
                            >
                                {isSubmitting ? (
                                    <>
                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        <span>Submitting task...</span>
                                    </>
                                ) : (
                                    <>
                                        <span>Submit task</span>
                                        <Send className="w-3.5 h-3.5" />
                                    </>
                                )}
                            </Button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};
