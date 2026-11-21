import React, { useState } from 'react';
import { InterviewSession, InterviewSlot } from '../../../types';
import { Button } from '../../ui/Button';
import { 
    Calendar, 
    Clock, 
    Video, 
    Building2, 
    CheckCircle2, 
    AlertCircle, 
    ExternalLink,
    User
} from 'lucide-react';
import { candidatePortalService } from '../../../services/candidatePortalService';

interface InterviewsTabProps {
    interviews: InterviewSession[];
    candidateUid: string;
    candidateName: string;
    candidateEmail: string;
    candidatePhone?: string;
    onRefresh: () => void;
}

export const InterviewsTab: React.FC<InterviewsTabProps> = ({
    interviews,
    candidateUid,
    candidateName,
    candidateEmail,
    candidatePhone,
    onRefresh
}) => {
    const [bookingSession, setBookingSession] = useState<InterviewSession | null>(null);
    const [selectedSlotId, setSelectedSlotId] = useState<string>('');
    const [bookingLoading, setBookingLoading] = useState(false);
    const [bookingMsg, setBookingMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    // Filter sessions where candidate already has a booked slot
    const bookedInterviews: Array<{ session: InterviewSession; slot: InterviewSlot }> = [];
    const availableForBooking: InterviewSession[] = [];

    interviews.forEach(session => {
        const mySlot = session.slots.find(s => 
            s.isBooked && (s.bookedBy?.email === candidateEmail || (s.bookedBy as any)?.uid === candidateUid)
        );
        if (mySlot) {
            bookedInterviews.push({ session, slot: mySlot });
        } else {
            const hasFreeSlots = session.slots.some(s => !s.isBooked);
            if (hasFreeSlots) {
                availableForBooking.push(session);
            }
        }
    });

    const handleConfirmBooking = async () => {
        if (!bookingSession || !selectedSlotId) return;
        setBookingLoading(true);
        setBookingMsg(null);

        try {
            const res = await candidatePortalService.bookInterviewSlot({
                sessionId: bookingSession.id,
                slotId: selectedSlotId,
                candidateUid,
                candidateName,
                candidateEmail,
                candidatePhone
            });

            if (res.success) {
                setBookingMsg({ type: 'success', text: res.message });
                setTimeout(() => {
                    setBookingSession(null);
                    setSelectedSlotId('');
                    setBookingMsg(null);
                    onRefresh();
                }, 1200);
            } else {
                setBookingMsg({ type: 'error', text: res.message });
            }
        } catch (e: any) {
            setBookingMsg({ type: 'error', text: e?.message || 'Error reserving interview slot.' });
        } finally {
            setBookingLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">My Interviews</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                    Schedule live technical and HR interview rounds with partner organizations.
                </p>
            </div>

            {/* Scheduled / Booked Interviews Section */}
            <div>
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                    Scheduled Interview Appointments ({bookedInterviews.length})
                </h3>

                {bookedInterviews.length === 0 ? (
                    <div className="p-6 bg-white border border-slate-200 rounded-2xl text-center text-slate-400 text-xs">
                        No interview appointments currently scheduled. Check available invitations below.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {bookedInterviews.map(({ session, slot }) => (
                            <div 
                                key={session.id} 
                                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                        Confirmed Appointment
                                    </span>
                                    <span className="text-xs text-slate-500 font-semibold">{session.date}</span>
                                </div>

                                <div>
                                    <h4 className="text-base font-bold text-slate-900">{session.title}</h4>
                                    <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-600">
                                        <div className="flex items-center gap-1">
                                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                                            <span>{slot.timeLabel}</span>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Video className="w-3.5 h-3.5 text-slate-400" />
                                            <span>Online Video Call</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 flex items-center justify-between gap-2">
                                    <div className="text-xs text-slate-700 truncate">
                                        <span className="font-semibold block text-[11px] text-slate-500">Meeting Link:</span>
                                        <a href={session.meetLink} target="_blank" rel="noreferrer" className="text-blue-600 font-medium hover:underline truncate">
                                            {session.meetLink}
                                        </a>
                                    </div>
                                    <a href={session.meetLink} target="_blank" rel="noreferrer">
                                        <Button variant="primary" size="sm" className="text-xs flex items-center gap-1">
                                            <span>Join Call</span>
                                            <ExternalLink className="w-3.5 h-3.5" />
                                        </Button>
                                    </a>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Available Interviews to Book */}
            {availableForBooking.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                        Invitations Waiting for Slot Reservation ({availableForBooking.length})
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {availableForBooking.map((session) => {
                            const freeSlots = session.slots.filter(s => !s.isBooked);
                            return (
                                <div key={session.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
                                    <div className="space-y-2">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                            Slot Booking Available
                                        </span>
                                        <h4 className="text-base font-bold text-slate-900">{session.title}</h4>
                                        <p className="text-xs text-slate-500">
                                            Date: <span className="font-semibold text-slate-800">{session.date}</span> • {freeSlots.length} slots open
                                        </p>
                                    </div>

                                    <div className="pt-4 mt-3 border-t border-slate-100">
                                        <Button 
                                            variant="primary" 
                                            size="sm" 
                                            className="w-full text-xs"
                                            onClick={() => {
                                                setBookingSession(session);
                                                setSelectedSlotId(freeSlots[0]?.id || '');
                                            }}
                                        >
                                            Select Time Slot
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Booking Modal */}
            {bookingSession && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Reserve Interview Appointment</h3>
                                <p className="text-xs text-slate-500">{bookingSession.title}</p>
                            </div>
                            <button onClick={() => setBookingSession(null)} className="text-slate-400 font-bold hover:text-slate-600">✕</button>
                        </div>

                        {bookingMsg && (
                            <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                                bookingMsg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-red-50 text-red-800 border border-red-200'
                            }`}>
                                {bookingMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
                                <span>{bookingMsg.text}</span>
                            </div>
                        )}

                        <div className="space-y-3">
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                                Select from Available Time Slots ({bookingSession.date})
                            </label>

                            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto p-1">
                                {bookingSession.slots.filter(s => !s.isBooked).map((slot) => (
                                    <button
                                        key={slot.id}
                                        type="button"
                                        onClick={() => setSelectedSlotId(slot.id)}
                                        className={`p-2.5 rounded-xl border text-xs font-semibold text-center transition-all ${
                                            selectedSlotId === slot.id
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                                                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                                        }`}
                                    >
                                        {slot.timeLabel}
                                    </button>
                                ))}
                            </div>

                            <p className="text-[11px] text-slate-400">
                                Exclusive booking: this slot will be permanently locked under your name upon confirmation.
                            </p>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                            <Button variant="secondary" size="sm" onClick={() => setBookingSession(null)}>
                                Cancel
                            </Button>
                            <Button 
                                variant="primary" 
                                size="sm" 
                                disabled={!selectedSlotId || bookingLoading}
                                onClick={handleConfirmBooking}
                            >
                                {bookingLoading ? 'Reserving...' : 'Confirm Reservation'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
