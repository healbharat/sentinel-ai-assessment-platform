import React, { useState } from 'react';
import { db } from '../services/db';
import { Review } from '../types';
import { Star, MessageSquare, CheckCircle2, Send, User, ShieldCheck } from 'lucide-react';
import { Button } from '../components/ui/Button';

export const ReviewPage: React.FC = () => {
    const [rating, setRating] = useState(0);
    const [hoverRating, setHoverRating] = useState(0);
    const [name, setName] = useState('');
    const [comment, setComment] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (rating === 0) {
            alert("Please provide a rating.");
            return;
        }

        setIsSubmitting(true);
        try {
            const newReview: Review = {
                id: `rev-${Date.now()}`,
                studentName: name || 'Anonymous Candidate',
                assessmentDate: new Date().toLocaleDateString(),
                rating: rating,
                comment: comment,
                createdAt: new Date().toISOString()
            };

            await db.addReview(newReview);
            setSubmitted(true);
        } catch (error) {
            console.error("Failed to submit review", error);
            alert("Something went wrong. Please try again.");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (submitted) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 md:p-10 text-center max-w-md w-full">
                    <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto mb-5 text-emerald-600">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-3">
                        Submitted successfully
                    </span>
                    <h2 className="text-2xl font-bold text-slate-900 mb-2">Thank you for your feedback</h2>
                    <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                        Your honest feedback directly informs platform improvements and ensures a fair, high-quality assessment environment.
                    </p>
                    <Button onClick={() => window.location.href = '/'} variant="secondary" className="w-full">
                        Return to home
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 md:p-8">
            <div className="max-w-2xl w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-6 md:p-10">
                <div className="flex items-center gap-2 mb-6">
                    <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                        S
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900 text-sm">Sentinel AI</span>
                        <span className="text-slate-300">•</span>
                        <span className="text-xs font-medium text-slate-500">Candidate feedback</span>
                    </div>
                </div>

                <div className="mb-8">
                    <h1 className="text-2xl font-bold text-slate-900">How was your assessment experience?</h1>
                    <p className="text-sm text-slate-600 mt-1">
                        Please take a moment to evaluate the test interface, question clarity, and system reliability.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Star Rating */}
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                            Overall rating <span className="text-red-500">*</span>
                        </label>
                        <div className="flex items-center gap-2">
                            {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                    key={star}
                                    type="button"
                                    className="focus:outline-none transition-transform hover:scale-105 p-1"
                                    onMouseEnter={() => setHoverRating(star)}
                                    onMouseLeave={() => setHoverRating(0)}
                                    onClick={() => setRating(star)}
                                >
                                    <Star
                                        className={`w-8 h-8 transition-colors ${
                                            star <= (hoverRating || rating)
                                                ? 'fill-amber-400 text-amber-400'
                                                : 'fill-slate-100 text-slate-300'
                                        }`}
                                    />
                                </button>
                            ))}
                            <span className="ml-3 text-xs font-semibold text-blue-600">
                                {hoverRating ? ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'][hoverRating - 1] : (rating ? ['Poor', 'Fair', 'Good', 'Very Good', 'Excellent'][rating - 1] : 'Select rating')}
                            </span>
                        </div>
                    </div>

                    {/* Name (Optional) */}
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                            Candidate name (optional)
                        </label>
                        <div className="relative">
                            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Leave blank to submit anonymously"
                                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                            />
                        </div>
                    </div>

                    {/* Comment */}
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                            Feedback & suggestions <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                            <MessageSquare className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400" />
                            <textarea
                                required
                                value={comment}
                                onChange={(e) => setComment(e.target.value)}
                                rows={4}
                                placeholder="Describe the question clarity, difficulty balance, IDE experience, or any technical observations..."
                                className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all resize-none"
                            />
                        </div>
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <ShieldCheck className="w-4 h-4 text-teal-600" />
                            <span>Submissions are encrypted and reviewed confidentially</span>
                        </div>
                        <Button
                            type="submit"
                            variant="primary"
                            disabled={isSubmitting || !comment || rating === 0}
                            className="w-full sm:w-auto px-6 py-2.5 flex items-center justify-center gap-2"
                        >
                            {isSubmitting ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    <span>Submitting...</span>
                                </>
                            ) : (
                                <>
                                    <span>Submit feedback</span>
                                    <Send className="w-4 h-4" />
                                </>
                            )}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};
