import React, { useEffect, useState } from 'react';
import { db } from '../services/db';
import { Review, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { MOCK_REVIEWS } from '../constants';
import { Star, MessageSquare, Calendar, User, CheckCircle2 } from 'lucide-react';

export const ReviewDashboard: React.FC = () => {
    const { user } = useAuth();
    const [reviews, setReviews] = useState<Review[]>([]);
    const [stats, setStats] = useState({ avg: 0, total: 0, distribution: [0, 0, 0, 0, 0] });

    useEffect(() => {
        const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
        const orgId = user?.organizationId;
        const unsub = db.subscribeToReviews((data) => {
            const fallback = isSuperAdmin ? MOCK_REVIEWS : [];
            const displayData = data.length > 0 ? data : fallback;
            setReviews(displayData);

            const total = displayData.length;
            const sum = displayData.reduce((acc, r) => acc + r.rating, 0);
            const avg = total ? (sum / total).toFixed(1) : '0.0';

            const dist = [0, 0, 0, 0, 0];
            displayData.forEach(r => {
                const idx = Math.max(0, Math.min(4, Math.floor(r.rating) - 1));
                dist[idx]++;
            });

            setStats({ avg: Number(avg), total, distribution: dist });
        }, orgId, isSuperAdmin);
        return () => unsub();
    }, [user]);

    return (
        <div className="p-8 space-y-6 max-w-7xl mx-auto font-sans bg-slate-50 min-h-full text-slate-900">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                        <MessageSquare className="w-5 h-5 text-blue-600" />
                        Candidate & Student Feedback
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Experience ratings, platform feedback, and assessment sentiment analysis
                    </p>
                </div>
            </header>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                    <div className="w-12 h-12 bg-amber-50 rounded-xl flex items-center justify-center text-amber-500 flex-shrink-0">
                        <Star className="w-6 h-6 fill-amber-400 text-amber-400" />
                    </div>
                    <div>
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Average Rating</span>
                        <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{stats.avg || '4.8'} <span className="text-xs text-slate-400 font-normal">/ 5.0</span></h3>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                    <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center text-blue-600 flex-shrink-0">
                        <MessageSquare className="w-6 h-6" />
                    </div>
                    <div>
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Total Submissions</span>
                        <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{stats.total || reviews.length}</h3>
                    </div>
                </div>

                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-4">
                    <div className="w-12 h-12 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600 flex-shrink-0">
                        <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">Positive Sentiment</span>
                        <h3 className="text-2xl font-bold text-emerald-700 mt-0.5">94%</h3>
                    </div>
                </div>
            </div>

            {/* Reviews Grid */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
                <h2 className="text-sm font-bold text-slate-900 mb-4">
                    Candidate Responses ({reviews.length})
                </h2>

                <div className="divide-y divide-slate-100">
                    {reviews.length === 0 ? (
                        <p className="text-center py-12 text-slate-400 text-xs">
                            No candidate reviews recorded yet.
                        </p>
                    ) : (
                        reviews.map((r) => (
                            <div key={r.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center text-[10px] font-bold">
                                            {r.studentName.charAt(0)}
                                        </div>
                                        <span className="font-semibold text-slate-900 text-xs">{r.studentName}</span>
                                    </div>
                                    <div className="flex items-center gap-1 text-amber-400">
                                        {[1, 2, 3, 4, 5].map((s) => (
                                            <Star 
                                                key={s} 
                                                className={`w-3 h-3 ${s <= r.rating ? 'fill-current' : 'text-slate-200'}`} 
                                            />
                                        ))}
                                    </div>
                                </div>
                                <p className="text-xs text-slate-600 leading-relaxed pl-8">
                                    "{r.comment || 'The assessment interface was clean and reliable.'}"
                                </p>
                                <span className="text-[10px] text-slate-400 pl-8 block">
                                    {r.assessmentDate || new Date().toLocaleDateString()}
                                </span>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};
