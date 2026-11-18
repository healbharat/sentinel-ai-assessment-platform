import React, { useEffect, useState } from 'react';
import { db } from '../services/db';
import { AuditLog, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Search, ShieldCheck, AlertOctagon, Info, FileText } from 'lucide-react';

export const AuditLogsPage: React.FC = () => {
    const { user } = useAuth();
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [filter, setFilter] = useState('');

    useEffect(() => {
        const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
        const orgId = user?.organizationId;
        const unsubscribe = db.subscribeToLogs((data) => {
            setLogs(data);
        }, orgId, isSuperAdmin);
        return () => unsubscribe();
    }, [user]);

    const filteredLogs = logs.filter(l =>
        l.action.toLowerCase().includes(filter.toLowerCase()) ||
        l.details.toLowerCase().includes(filter.toLowerCase()) ||
        l.actor.toLowerCase().includes(filter.toLowerCase())
    );

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col p-8 font-sans">
            <div className="max-w-6xl mx-auto w-full space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-emerald-600" />
                            Audit & Compliance Logs
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Immutable record of organization activities, assessment creations, proctoring events, and status updates
                        </p>
                    </div>
                </div>

                {/* Filters */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center gap-3">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                        <input
                            type="text"
                            placeholder="Filter audit records by actor, action, or details..."
                            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                        />
                    </div>
                </div>

                {/* Logs Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                            <tr>
                                <th className="px-5 py-3.5">Timestamp</th>
                                <th className="px-5 py-3.5">Actor</th>
                                <th className="px-5 py-3.5">Action</th>
                                <th className="px-5 py-3.5">Details</th>
                                <th className="px-5 py-3.5 text-right">Severity</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredLogs.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                                        No audit entries found.
                                    </td>
                                </tr>
                            ) : (
                                filteredLogs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-5 py-3.5 text-slate-400 font-mono text-[11px] whitespace-nowrap">
                                            {log.timestamp}
                                        </td>
                                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                                            {log.actor}
                                        </td>
                                        <td className="px-5 py-3.5 font-medium text-slate-800">
                                            {log.action}
                                        </td>
                                        <td className="px-5 py-3.5 text-slate-600 max-w-md">
                                            {log.details}
                                        </td>
                                        <td className="px-5 py-3.5 text-right">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                                log.severity === 'Critical' ? 'bg-red-50 text-red-700 border border-red-200' :
                                                log.severity === 'Warning' ? 'bg-amber-50 text-amber-800 border border-amber-200' :
                                                'bg-blue-50 text-blue-700 border border-blue-200'
                                            }`}>
                                                {log.severity}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};
