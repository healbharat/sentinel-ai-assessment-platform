import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { db } from '../services/db';
import { InterviewSession, InterviewSlot } from '../types';
import { Button } from '../components/ui/Button';
import { Calendar, Clock, CheckCircle2, User, Mail, Video, ArrowLeft, ShieldCheck } from 'lucide-react';

export const InterviewBookingPage: React.FC = () => {
    const { sessionId } = useParams<{ sessionId: string }>();
    const [session, setSession] = useState<InterviewSession | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    // Booking Form
    const [selectedSlot, setSelectedSlot] = useState<InterviewSlot | null>(null);
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [isBooking, setIsBooking] = useState(false);
    const [bookingSuccess, setBookingSuccess] = useState(false);

    useEffect(() => {
        const loadSession = async () => {
            if (!sessionId) return;
            const data = await db.getInterviewSession(sessionId);
            if (data) {
                setSession(data);
            } else {
                setError("Session not found or expired.");
            }
            setLoading(false);
        };
        loadSession();
    }, [sessionId]);

    const handleBookSlot = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedSlot || !session) return;
        setIsBooking(true);

        const freshSession = await db.getInterviewSession(session.id);
        if (!freshSession) return;

        const freshSlot = freshSession.slots.find(s => s.id === selectedSlot.id);
        if (freshSlot?.isBooked) {
            alert("This slot was just booked by another candidate. Please choose another available slot.");
            setSession(freshSession);
            setIsBooking(false);
            return;
        }

        const updatedSlots = freshSession.slots.map(s => {
            if (s.id === selectedSlot.id) {
                return {
                    ...s,
                    isBooked: true,
                    bookedBy: { name, email },
                    bookedAt: new Date().toISOString()
                };
            }
            return s;
        });

        await db.updateInterviewSession(session.id, { slots: updatedSlots });
        setBookingSuccess(true);
        setIsBooking(false);
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="flex items-center gap-3 text-slate-600 text-sm">
                    <div className="w-5 h-5 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                    <span>Loading interview session...</span>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center shadow-sm">
                    <p className="text-red-600 font-semibold mb-2">{error}</p>
                    <p className="text-xs text-slate-500">Please check your invitation link or contact your recruiter.</p>
                </div>
            </div>
        );
    }

    if (bookingSuccess) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 md:p-10 text-center max-w-md w-full">
                    <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto mb-5 text-emerald-600">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-3">
                        Confirmed
                    </span>
                    <h2 className="text-2xl font-bold text-slate-900 mb-2">Interview scheduled</h2>
                    <p className="text-sm text-slate-600 mb-6">
                        You are booked for <span className="font-semibold text-slate-900">{session?.date}</span> at <span className="font-semibold text-slate-900">{selectedSlot?.timeLabel}</span>.
                    </p>

                    <div className="bg-slate-50 p-4 rounded-xl mb-6 text-left border border-slate-200">
                        <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">Meeting details</h4>
                        <div className="flex items-center gap-2 text-blue-600 text-sm font-medium break-all">
                            <Video className="w-4 h-4 flex-shrink-0 text-slate-500" />
                            <a href={session?.meetLink} target="_blank" rel="noreferrer" className="hover:underline">
                                {session?.meetLink}
                            </a>
                        </div>
                    </div>

                    <p className="text-xs text-slate-500">A calendar invite and link has been dispatched to {email}.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 py-10 px-4">
            <div className="max-w-4xl mx-auto">
                <div className="text-center mb-8">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-3">
                        <Calendar className="w-3.5 h-3.5" /> Direct scheduling
                    </span>
                    <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Schedule your technical interview</h1>
                    <p className="text-sm text-slate-600 mt-1">Select an available time slot that fits your schedule.</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col md:flex-row min-h-[500px]">
                    {/* Left Info Panel */}
                    <div className="md:w-1/3 bg-slate-50 p-6 md:p-8 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
                        <div>
                            <div className="w-12 h-12 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-center text-blue-600 mb-5">
                                <Calendar className="w-6 h-6" />
                            </div>
                            <h2 className="text-lg font-bold text-slate-900 mb-1">{session?.title}</h2>
                            <p className="text-xs font-medium text-slate-500 mb-6">Slot duration: {session?.slotDuration} minutes</p>

                            <div className="space-y-3 text-xs text-slate-600">
                                <div className="flex items-center gap-2.5">
                                    <Clock className="w-4 h-4 text-slate-400" />
                                    <span>{session?.startTime} - {session?.endTime}</span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                    <Video className="w-4 h-4 text-slate-400" />
                                    <span>Google Meet session</span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                    <ShieldCheck className="w-4 h-4 text-teal-600" />
                                    <span>Proctored interview room</span>
                                </div>
                            </div>
                        </div>

                        <div className="text-xs text-slate-400 pt-6 border-t border-slate-200/80">
                            Slots are reserved instantaneously upon confirmation.
                        </div>
                    </div>

                    {/* Right Booking Area */}
                    <div className="md:w-2/3 p-6 md:p-8 bg-white relative flex flex-col">
                        {!selectedSlot ? (
                            <div className="h-full flex flex-col">
                                <div className="flex items-center justify-between mb-6">
                                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                                        Available time slots
                                    </h3>
                                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                        {session?.slots.filter(s => !s.isBooked).length} open
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 overflow-y-auto max-h-[380px] pr-1">
                                    {session?.slots.map(slot => (
                                        <button
                                            key={slot.id}
                                            disabled={slot.isBooked}
                                            onClick={() => setSelectedSlot(slot)}
                                            className={`
                                                p-3 rounded-xl text-xs font-medium border text-center transition-all
                                                ${slot.isBooked
                                                    ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed opacity-60'
                                                    : 'bg-white border-slate-200 text-slate-800 hover:border-blue-500 hover:bg-blue-50/40 hover:text-blue-700'
                                                }
                                            `}
                                        >
                                            <div className="font-semibold">{slot.timeLabel}</div>
                                            {slot.isBooked ? (
                                                <span className="block text-[10px] uppercase font-bold mt-1 text-slate-400">Booked</span>
                                            ) : (
                                                <span className="block text-[10px] font-medium mt-1 text-emerald-600">Available</span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ) : (
                            <div className="h-full flex flex-col">
                                <button
                                    onClick={() => setSelectedSlot(null)}
                                    className="text-xs font-medium text-slate-500 hover:text-blue-600 mb-6 flex items-center gap-1.5 self-start"
                                >
                                    <ArrowLeft className="w-3.5 h-3.5" />
                                    <span>Choose a different slot</span>
                                </button>

                                <div className="flex-1 max-w-sm mx-auto w-full">
                                    <h3 className="text-xl font-bold text-slate-900 mb-1">Confirm your booking</h3>
                                    <p className="text-xs text-slate-500 mb-4">Enter your candidate details to secure the interview slot.</p>

                                    <div className="bg-blue-50/60 border border-blue-200 p-3.5 rounded-xl mb-6 flex items-center gap-3">
                                        <Clock className="w-4 h-4 text-blue-600 flex-shrink-0" />
                                        <div>
                                            <div className="text-[11px] font-semibold text-blue-900 uppercase">Selected time</div>
                                            <div className="text-sm font-bold text-blue-700">{selectedSlot.timeLabel}</div>
                                        </div>
                                    </div>

                                    <form onSubmit={handleBookSlot} className="space-y-4">
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                Full name <span className="text-red-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                                <input
                                                    required
                                                    value={name}
                                                    onChange={e => setName(e.target.value)}
                                                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    placeholder="Alex Johnson"
                                                />
                                            </div>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                                                Email address <span className="text-red-500">*</span>
                                            </label>
                                            <div className="relative">
                                                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                                <input
                                                    type="email"
                                                    required
                                                    value={email}
                                                    onChange={e => setEmail(e.target.value)}
                                                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all"
                                                    placeholder="alex.johnson@example.com"
                                                />
                                            </div>
                                        </div>

                                        <Button
                                            type="submit"
                                            variant="primary"
                                            disabled={isBooking}
                                            className="w-full py-2.5 text-sm mt-4"
                                        >
                                            {isBooking ? 'Securing slot...' : 'Confirm appointment'}
                                        </Button>
                                    </form>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
