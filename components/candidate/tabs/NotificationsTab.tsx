import React, { useState } from 'react';
import { CandidateNotification } from '../../../types';
import { Button } from '../../ui/Button';
import { Bell, CheckCheck, Clock, ExternalLink, Filter } from 'lucide-react';
import { db } from '../../../services/db';
import { CandidatePortalTab } from '../CandidatePortalLayout';

interface NotificationsTabProps {
    notifications: CandidateNotification[];
    candidateUid: string;
    onNavigateTab: (tab: CandidatePortalTab) => void;
    onRefresh: () => void;
}

export const NotificationsTab: React.FC<NotificationsTabProps> = ({
    notifications,
    candidateUid,
    onNavigateTab,
    onRefresh
}) => {
    const [filter, setFilter] = useState<'ALL' | 'UNREAD'>('ALL');

    const filtered = filter === 'UNREAD' 
        ? notifications.filter(n => !n.isRead) 
        : notifications;

    const handleMarkAllRead = async () => {
        await db.markAllCandidateNotificationsAsRead(candidateUid);
        onRefresh();
    };

    const handleNotificationClick = async (notif: CandidateNotification) => {
        if (!notif.isRead) {
            await db.markCandidateNotificationAsRead(notif.id);
            onRefresh();
        }
        if (notif.targetTab) {
            onNavigateTab(notif.targetTab as CandidatePortalTab);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Notification Center</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Real-time notifications for assessment invitations, interview bookings, scorecards, and offers.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <div className="flex bg-slate-100 p-1 rounded-xl">
                        <button
                            onClick={() => setFilter('ALL')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                filter === 'ALL' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                            }`}
                        >
                            All ({notifications.length})
                        </button>
                        <button
                            onClick={() => setFilter('UNREAD')}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                filter === 'UNREAD' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
                            }`}
                        >
                            Unread ({notifications.filter(n => !n.isRead).length})
                        </button>
                    </div>

                    <Button
                        variant="secondary"
                        size="sm"
                        className="text-xs flex items-center gap-1.5"
                        onClick={handleMarkAllRead}
                    >
                        <CheckCheck className="w-3.5 h-3.5 text-blue-600" />
                        <span>Mark All Read</span>
                    </Button>
                </div>
            </div>

            {/* Notifications List */}
            {filtered.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <Bell className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">No Notifications</h3>
                    <p className="text-xs text-slate-500">
                        {filter === 'UNREAD' ? "You're all caught up! No unread notifications." : "You have no notifications yet."}
                    </p>
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 shadow-xs overflow-hidden">
                    {filtered.map((notif) => (
                        <div
                            key={notif.id}
                            onClick={() => handleNotificationClick(notif)}
                            className={`p-5 hover:bg-slate-50/80 cursor-pointer transition-colors flex items-start justify-between gap-4 ${
                                !notif.isRead ? 'bg-blue-50/30' : ''
                            }`}
                        >
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                        {notif.organizationName}
                                    </span>
                                    <span className="text-xs text-slate-400 flex items-center gap-1">
                                        <Clock className="w-3 h-3" />
                                        {new Date(notif.createdAt).toLocaleString()}
                                    </span>
                                    {!notif.isRead && (
                                        <span className="w-2 h-2 rounded-full bg-blue-600" />
                                    )}
                                </div>

                                <h4 className="text-sm font-bold text-slate-900">{notif.title}</h4>
                                <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">{notif.message}</p>
                            </div>

                            {notif.targetTab && (
                                <span className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1 flex-shrink-0 pt-1">
                                    <span>View</span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
