import React, { useState, useEffect } from 'react';
import { subscribeToApplicationsForStudent, Application } from '../../../services/workdayService';
import { Button } from '../../ui/Button';
import { Briefcase, Building2, Calendar, CheckCircle2, Clock, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';

interface ApplicationsTabProps {
    candidateUid: string;
}

export const ApplicationsTab: React.FC<ApplicationsTabProps> = ({ candidateUid }) => {
    const [applications, setApplications] = useState<Application[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!candidateUid) return;
        const unsub = subscribeToApplicationsForStudent(candidateUid, (apps) => {
            setApplications(apps);
            setLoading(false);
        });
        return () => unsub();
    }, [candidateUid]);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900">My Job & Internship Applications</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Track Workday applications, hiring pipeline progress, and interview invitations.
                    </p>
                </div>
                <Link to="/workday/jobs">
                    <Button variant="primary" size="sm" className="text-xs flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5" />
                        <span>Explore Open Positions</span>
                    </Button>
                </Link>
            </div>

            {applications.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <Briefcase className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">No Job Applications Found</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                        You have not submitted any job or internship applications yet. Browse active openings to apply.
                    </p>
                    <Link to="/workday/jobs">
                        <Button variant="primary" size="sm" className="text-xs mt-2">
                            Browse Job Listings
                        </Button>
                    </Link>
                </div>
            ) : (
                <div className="space-y-4">
                    {applications.map((app) => (
                        <div 
                            key={app.applicationId} 
                            className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-200">
                                        {app.companyName || 'Hiring Partner'}
                                    </span>
                                    <span className="text-xs text-slate-400 flex items-center gap-1">
                                        <Calendar className="w-3.5 h-3.5" />
                                        {app.appliedAt ? new Date(app.appliedAt.toDate ? app.appliedAt.toDate() : app.appliedAt).toLocaleDateString() : 'Recent'}
                                    </span>
                                </div>
                                <h3 className="text-base font-bold text-slate-900">{app.jobTitle || 'Software Engineer'}</h3>
                                <p className="text-xs text-slate-500">Applicant: {app.name} ({app.email})</p>
                            </div>

                            <div className="flex items-center gap-3">
                                <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
                                    app.status === 'Selected' 
                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                        : app.status === 'Rejected'
                                        ? 'bg-red-50 text-red-700 border-red-200'
                                        : 'bg-blue-50 text-blue-700 border-blue-200'
                                }`}>
                                    {app.status}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};
