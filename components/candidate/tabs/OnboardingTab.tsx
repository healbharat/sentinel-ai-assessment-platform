import React from 'react';
import { CandidateOnboardingCase } from '../../../types';
import { Button } from '../../ui/Button';
import { 
    CheckSquare, 
    Calendar, 
    Clock, 
    MapPin, 
    User, 
    Mail, 
    CheckCircle2, 
    Sparkles,
    Building2 
} from 'lucide-react';
import { db } from '../../../services/db';

interface OnboardingTabProps {
    onboardingCase: CandidateOnboardingCase | null;
    candidateUid: string;
    onRefresh: () => void;
}

export const OnboardingTab: React.FC<OnboardingTabProps> = ({
    onboardingCase,
    candidateUid,
    onRefresh
}) => {
    // Default mock template case if candidate was selected but case not initialized
    const currentCase: CandidateOnboardingCase = onboardingCase || {
        id: `onb_${candidateUid}`,
        candidateUid,
        organizationId: 'heal_bharat_internal',
        organizationName: 'Heal Bharat Services',
        role: 'Fullstack Software Engineer',
        joiningDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
        reportingTime: '09:30 AM IST',
        reportingLocation: 'Virtual Onboarding / Bangalore Campus',
        assignedMentorName: 'Priya Sharma (Engineering Lead)',
        assignedMentorEmail: 'priya.sharma@healbharat.org',
        inductionSchedule: [
            { time: '09:30 AM', topic: 'Welcome & Leadership Keynote', host: 'HR Team' },
            { time: '11:00 AM', topic: 'Security Compliance & Code of Conduct', host: 'InfoSec' },
            { time: '02:00 PM', topic: 'Tech Stack & Development Tooling Walkthrough', host: 'Engineering Mentor' }
        ],
        joiningInstructions: [
            "Ensure you have a stable broadband connection with minimum 50 Mbps.",
            "Bring original photo identification and academic transcripts for physical verification.",
            "Complete your IT access setup prior to the 09:30 AM induction kickoff."
        ],
        status: 'IN_PROGRESS',
        progressPercentage: 40,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tasks: [
            { id: 't1', title: 'Offer Letter Acceptance', description: 'Review and electronically sign official offer letter.', category: 'OFFER', isCompleted: true },
            { id: 't2', title: 'Submit Verification Documents', description: 'Upload government identification, marksheets, and passport photo.', category: 'DOCUMENT', isCompleted: true },
            { id: 't3', title: 'Code of Conduct & NDA Policy Acknowledgment', description: 'Read and accept organization information security agreements.', category: 'POLICY', isCompleted: false },
            { id: 't4', title: 'Confirm Reporting Logistics', description: 'Acknowledge induction schedule and laptop provisioning.', category: 'LOGISTICS', isCompleted: false },
            { id: 't5', title: 'HR Final Sign-off', description: 'Official verification and profile activation by HR Administrator.', category: 'HR_APPROVAL', isCompleted: false, isHRApproval: true }
        ]
    };

    const handleToggleTask = async (taskId: string) => {
        const updatedTasks = currentCase.tasks.map(t => {
            if (t.id === taskId && !t.isHRApproval) {
                return { ...t, isCompleted: !t.isCompleted, completedAt: !t.isCompleted ? new Date().toISOString() : undefined };
            }
            return t;
        });

        const completedCount = updatedTasks.filter(t => t.isCompleted).length;
        const progress = Math.round((completedCount / updatedTasks.length) * 100);

        const updatedCase: CandidateOnboardingCase = {
            ...currentCase,
            tasks: updatedTasks,
            progressPercentage: progress,
            status: progress === 100 ? 'COMPLETED' : 'IN_PROGRESS',
            updatedAt: new Date().toISOString()
        };

        await db.saveCandidateOnboarding(updatedCase);
        onRefresh();
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">My Onboarding Journey</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                    Induction schedule, joining details, and task checklist for your new role at {currentCase.organizationName}.
                </p>
            </div>

            {/* Progress Meter Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                    <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Overall Onboarding Readiness</span>
                        <h3 className="text-xl font-bold text-slate-900">{currentCase.progressPercentage}% Completed</h3>
                    </div>
                    {currentCase.progressPercentage === 100 && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Sparkles className="w-4 h-4 text-emerald-600" />
                            <span>Ready for Day 1!</span>
                        </span>
                    )}
                </div>

                <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                    <div 
                        className="bg-blue-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${currentCase.progressPercentage}%` }}
                    />
                </div>
            </div>

            {/* Joining Logistics & Mentor Card */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Logistics */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Joining Details</h3>

                    <div className="space-y-3 text-xs text-slate-700">
                        <div className="flex items-center gap-2.5">
                            <Calendar className="w-4 h-4 text-slate-400" />
                            <span>Joining Date: <span className="font-bold text-slate-900">{new Date(currentCase.joiningDate).toLocaleDateString()}</span></span>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <Clock className="w-4 h-4 text-slate-400" />
                            <span>Reporting Time: <span className="font-bold text-slate-900">{currentCase.reportingTime}</span></span>
                        </div>
                        <div className="flex items-center gap-2.5">
                            <MapPin className="w-4 h-4 text-slate-400" />
                            <span>Reporting Location: <span className="font-bold text-slate-900">{currentCase.reportingLocation}</span></span>
                        </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Important Instructions:</span>
                        <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
                            {currentCase.joiningInstructions.map((inst, i) => (
                                <li key={i}>{inst}</li>
                            ))}
                        </ul>
                    </div>
                </div>

                {/* Assigned Mentor & Induction Schedule */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                    <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Assigned Mentor & Contact</h3>

                    <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100 space-y-1 text-xs">
                        <span className="font-bold text-slate-900 text-sm block">{currentCase.assignedMentorName}</span>
                        <span className="text-slate-600 block flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400" />
                            {currentCase.assignedMentorEmail}
                        </span>
                    </div>

                    <div>
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Day 1 Induction Schedule:</span>
                        <div className="space-y-2">
                            {currentCase.inductionSchedule.map((item, idx) => (
                                <div key={idx} className="p-2.5 rounded-lg border border-slate-200 text-xs flex justify-between items-center">
                                    <div>
                                        <span className="font-bold text-slate-900 block">{item.topic}</span>
                                        <span className="text-[11px] text-slate-400">Host: {item.host}</span>
                                    </div>
                                    <span className="font-semibold text-blue-600 text-xs">{item.time}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Configurable Task Checklist */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-4">Onboarding Task Checklist</h3>

                <div className="space-y-3">
                    {currentCase.tasks.map((task) => (
                        <div 
                            key={task.id}
                            onClick={() => !task.isHRApproval && handleToggleTask(task.id)}
                            className={`p-4 rounded-xl border flex items-start gap-3 transition-colors ${
                                task.isHRApproval 
                                    ? 'bg-slate-50/80 border-slate-200 cursor-not-allowed opacity-80'
                                    : 'cursor-pointer hover:border-blue-300'
                            } ${task.isCompleted ? 'bg-emerald-50/30 border-emerald-200' : 'bg-white border-slate-200'}`}
                        >
                            <input
                                type="checkbox"
                                checked={task.isCompleted}
                                disabled={task.isHRApproval}
                                readOnly
                                className="mt-1 w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                            />
                            <div className="space-y-0.5 flex-1">
                                <div className="flex items-center gap-2">
                                    <h4 className={`text-xs font-bold ${task.isCompleted ? 'text-slate-700 line-through' : 'text-slate-900'}`}>
                                        {task.title}
                                    </h4>
                                    {task.isHRApproval && (
                                        <span className="text-[10px] font-bold uppercase text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                            HR Approval Only
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-500">{task.description}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};
