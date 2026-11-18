import React, { useState, useEffect } from 'react';
import { db } from '../services/db';
import { InterviewSession } from '../types';
import { Calendar, Clock, LogOut, CheckCircle2, XCircle, UserCheck, Shield } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const InterviewerDashboard: React.FC = () => {
    const navigate = useNavigate();
    const [session, setSession] = useState<InterviewSession | null>(null);
    const [hrName, setHrName] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const sessionId = sessionStorage.getItem('hr_session_id');
        const name = sessionStorage.getItem('hr_name');

        if (!sessionId || !name) {
            navigate('/login');
            return;
        }
        setHrName(name);

        const unsub = db.subscribeToInterviewSessions((sessions) => {
            const target = sessions.find(s => s.id === sessionId);
            if (target) {
                setSession(target);
            } else {
                alert("Session is no longer available.");
                navigate('/');
            }
            setLoading(false);
        });

        return () => unsub();
    }, [navigate]);

    const handleLogout = () => {
        sessionStorage.clear();
        navigate('/');
    };

    const handleStatusUpdate = async (slotId: string, status: 'Selected' | 'Rejected') => {
        if (!session) return;

        const slot = session.slots.find(s => s.id === slotId);
        if (!slot || !slot.bookedBy) return;

        const updatedSlots = session.slots.map(s => {
            if (s.id === slotId && s.bookedBy) {
                return { ...s, bookedBy: { ...s.bookedBy, status } };
            }
            return s;
        });

        await db.updateInterviewSession(session.id, { slots: updatedSlots });

        const studentId = slot.bookedBy.email.toLowerCase().replace(/[^a-z0-9]/g, '_');

        if (status === 'Selected') {
            await db.addSelectedStudent({
                id: studentId,
                name: slot.bookedBy.name,
                email: slot.bookedBy.email,
                interviewSessionId: session.id,
                selectedAt: new Date().toISOString(),
                status: 'PENDING_DOCS',
                documents: {}
            });
        } else if (status === 'Rejected') {
            await db.deleteSelectedStudent(studentId);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="flex items-center gap-3 text-slate-600 text-sm">
                    <div className="w-5 h-5 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                    <span>Loading evaluation dashboard...</span>
                </div>
            </div>
        );
    }

    if (!session) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-sm w-full text-center shadow-sm">
                    <p className="text-sm font-semibold text-slate-900 mb-1">Session not found</p>
                    <p className="text-xs text-slate-500">The assigned interview session could not be located.</p>
                </div>
            </div>
        );
    }

    const bookedSlots = session.slots.filter(s => s.isBooked);

    return (
        <div className="min-h-screen bg-slate-50">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-sm">
                            S
                        </div>
                        <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">Sentinel AI</span>
                            <span className="text-slate-300">•</span>
                            <span className="text-xs font-medium text-slate-500">Evaluator portal</span>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 rounded-xl border border-slate-200/80 text-xs">
                            <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                            <span className="font-medium text-slate-700">{hrName}</span>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Sign out"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-7xl mx-auto p-6 md:p-8 space-y-6">
                {/* Session Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2 mb-2">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                    <Shield className="w-3 h-3" /> Interview session
                                </span>
                            </div>
                            <h1 className="text-xl md:text-2xl font-bold text-slate-900">{session.title}</h1>
                        </div>
                        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200">
                                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                <span className="font-medium">{session.date}</span>
                            </div>
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 rounded-lg border border-slate-200">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span className="font-medium">{session.startTime} - {session.endTime}</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Candidate Table Card */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-slate-200 flex justify-between items-center">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Candidate appointments</h2>
                            <p className="text-xs text-slate-500 mt-0.5">Review scheduled candidates and record interview outcome decisions.</p>
                        </div>
                        <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full border border-slate-200">
                            {bookedSlots.length} candidates booked
                        </span>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                                <tr>
                                    <th className="px-6 py-3.5">Time slot</th>
                                    <th className="px-6 py-3.5">Candidate name</th>
                                    <th className="px-6 py-3.5">Email address</th>
                                    <th className="px-6 py-3.5">Evaluation status</th>
                                    <th className="px-6 py-3.5 text-right">Decision action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {bookedSlots.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="text-center py-12 text-slate-400">
                                            No candidates have booked time slots yet for this session.
                                        </td>
                                    </tr>
                                ) : (
                                    bookedSlots.map(slot => (
                                        <tr key={slot.id} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="px-6 py-4 font-semibold text-slate-900">{slot.timeLabel}</td>
                                            <td className="px-6 py-4 font-medium text-slate-900">{slot.bookedBy?.name}</td>
                                            <td className="px-6 py-4 text-slate-600">{slot.bookedBy?.email}</td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                                    slot.bookedBy?.status === 'Selected' 
                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200' 
                                                        : slot.bookedBy?.status === 'Rejected' 
                                                        ? 'bg-red-50 text-red-700 border-red-200' 
                                                        : 'bg-amber-50 text-amber-700 border-amber-200'
                                                }`}>
                                                    {slot.bookedBy?.status || 'Pending'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <div className="flex justify-end gap-2">
                                                    <button
                                                        onClick={() => handleStatusUpdate(slot.id, 'Selected')}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                                                            slot.bookedBy?.status === 'Selected' 
                                                                ? 'bg-emerald-600 text-white border-emerald-600' 
                                                                : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-500 hover:text-emerald-600'
                                                        }`}
                                                        title="Select Candidate"
                                                    >
                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                        <span>Select</span>
                                                    </button>
                                                    <button
                                                        onClick={() => handleStatusUpdate(slot.id, 'Rejected')}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                                                            slot.bookedBy?.status === 'Rejected' 
                                                                ? 'bg-red-600 text-white border-red-600' 
                                                                : 'bg-white text-slate-700 border-slate-200 hover:border-red-500 hover:text-red-600'
                                                        }`}
                                                        title="Reject Candidate"
                                                    >
                                                        <XCircle className="w-3.5 h-3.5" />
                                                        <span>Reject</span>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>
        </div>
    );
};
