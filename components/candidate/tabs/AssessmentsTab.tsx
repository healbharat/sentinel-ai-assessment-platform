import React, { useState } from 'react';
import { CandidateAssignment } from '../../../types';
import { Button } from '../../ui/Button';
import { 
    BookOpen, 
    Clock, 
    Calendar, 
    ShieldCheck, 
    CheckCircle2, 
    AlertTriangle, 
    ArrowRight, 
    Building2,
    FileText,
    HelpCircle
} from 'lucide-react';
import { CandidatePortalTab } from '../CandidatePortalLayout';

interface AssessmentsTabProps {
    assignments: CandidateAssignment[];
    onStartAssessment: (assignment: CandidateAssignment) => void;
    onNavigateTab: (tab: CandidatePortalTab) => void;
}

export const AssessmentsTab: React.FC<AssessmentsTabProps> = ({
    assignments,
    onStartAssessment,
    onNavigateTab
}) => {
    const [selectedAssignment, setSelectedAssignment] = useState<CandidateAssignment | null>(null);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-slate-900">My Assessments</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Proctored examinations assigned to your personal account across organizations.
                    </p>
                </div>
            </div>

            {/* Assignments Grid */}
            {assignments.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                        <BookOpen className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">No Assessments Assigned</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                        You do not currently have any active assessments assigned. When a registered organization invites your email, it will appear here automatically.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {assignments.map((asgn) => {
                        const isExpired = new Date(asgn.deadlineAt).getTime() < Date.now();
                        const isCompleted = asgn.status === 'COMPLETED' || asgn.status === 'SUBMITTED';

                        return (
                            <div 
                                key={asgn.id} 
                                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between"
                            >
                                <div className="space-y-3">
                                    {/* Org Header & Badge */}
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider bg-blue-50 text-blue-700 border border-blue-200">
                                            <Building2 className="w-3 h-3" />
                                            <span>{asgn.organizationName}</span>
                                        </span>

                                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                                            isCompleted 
                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                : isExpired 
                                                ? 'bg-red-50 text-red-700 border-red-200'
                                                : asgn.status === 'IN_PROGRESS'
                                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                : 'bg-blue-50 text-blue-700 border-blue-200'
                                        }`}>
                                            {isCompleted ? 'Completed' : isExpired ? 'Expired' : asgn.status === 'IN_PROGRESS' ? 'In Progress' : 'Assigned'}
                                        </span>
                                    </div>

                                    {/* Assessment Title */}
                                    <div>
                                        <h3 className="text-base font-bold text-slate-900">{asgn.examTitle}</h3>
                                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                                            {asgn.instructions || 'Standard proctored technical evaluation.'}
                                        </p>
                                    </div>

                                    {/* Specs Pills */}
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
                                        <div className="flex items-center gap-1.5">
                                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                                            <span>{asgn.durationMinutes} mins</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <ShieldCheck className="w-3.5 h-3.5 text-slate-400" />
                                            <span>AI Proctored</span>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                            <span>Due: {new Date(asgn.deadlineAt).toLocaleDateString()}</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="pt-5 mt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        className="text-xs font-semibold"
                                        onClick={() => setSelectedAssignment(asgn)}
                                    >
                                        View Details
                                    </Button>

                                    {isCompleted ? (
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            className="text-xs text-emerald-700 font-semibold"
                                            onClick={() => onNavigateTab('results')}
                                        >
                                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                            <span>View Scorecard</span>
                                        </Button>
                                    ) : (
                                        <Button
                                            variant="primary"
                                            size="sm"
                                            disabled={isExpired}
                                            className="text-xs font-semibold"
                                            onClick={() => onStartAssessment(asgn)}
                                        >
                                            <span>{asgn.status === 'IN_PROGRESS' ? 'Resume Exam' : 'Start Exam'}</span>
                                            <ArrowRight className="w-3.5 h-3.5 ml-1" />
                                        </Button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Assessment Details Modal */}
            {selectedAssignment && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                    {selectedAssignment.organizationName}
                                </span>
                                <h3 className="text-base font-bold text-slate-900 mt-1">{selectedAssignment.examTitle}</h3>
                            </div>
                            <button 
                                onClick={() => setSelectedAssignment(null)}
                                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="space-y-3 text-xs text-slate-600">
                            <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 border border-slate-200">
                                <div className="flex justify-between">
                                    <span className="font-semibold text-slate-700">Duration:</span>
                                    <span>{selectedAssignment.durationMinutes} minutes</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-semibold text-slate-700">Attempts Remaining:</span>
                                    <span>{selectedAssignment.attemptLimit - selectedAssignment.attemptsUsed} / {selectedAssignment.attemptLimit}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-semibold text-slate-700">Deadline:</span>
                                    <span>{new Date(selectedAssignment.deadlineAt).toLocaleString()}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="font-semibold text-slate-700">Security Requirement:</span>
                                    <span>Webcam & Microphone Active</span>
                                </div>
                            </div>

                            <div>
                                <h4 className="font-bold text-slate-900 mb-1">Instructions for Candidate:</h4>
                                <p className="leading-relaxed bg-blue-50/50 p-3 rounded-xl border border-blue-100 text-slate-700">
                                    {selectedAssignment.instructions || 'Please ensure you are seated in a well-lit environment and avoid switching browser tabs during the examination.'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                            <Button variant="secondary" size="sm" onClick={() => setSelectedAssignment(null)}>
                                Close
                            </Button>
                            {selectedAssignment.status !== 'COMPLETED' && (
                                <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => {
                                        const asgn = selectedAssignment;
                                        setSelectedAssignment(null);
                                        onStartAssessment(asgn);
                                    }}
                                >
                                    Proceed to System Check
                                </Button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
