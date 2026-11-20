import React from 'react';
import { FileText, Users, CheckCircle2, Clock, Code, ShieldCheck } from 'lucide-react';

interface AssessmentOperationsTabProps {
  totalAssessments: number;
  totalCandidates: number;
}

export const AssessmentOperationsTab: React.FC<AssessmentOperationsTabProps> = ({
  totalAssessments,
  totalCandidates
}) => {
  return (
    <div className="space-y-6 text-xs">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Assessments</span>
          <span className="text-2xl font-bold text-slate-900 mt-1 block">{totalAssessments}</span>
          <span className="text-[10px] text-emerald-600 font-semibold">Active across all tenants</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Candidate Submissions</span>
          <span className="text-2xl font-bold text-purple-700 mt-1 block">{totalCandidates}</span>
          <span className="text-[10px] text-slate-400">Deterministic scoring active</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Average Completion Time</span>
          <span className="text-2xl font-bold text-slate-900 mt-1 block">44 mins</span>
          <span className="text-[10px] text-slate-400">Standard 60m allocation</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Sandbox Availability</span>
          <span className="text-2xl font-bold text-teal-700 mt-1 block">100%</span>
          <span className="text-[10px] text-teal-600 font-semibold">Python, JS, Java, SQL Runtimes</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center gap-2">
          <Code className="w-4 h-4 text-blue-600" />
          <span>Execution Runtimes Health & Integrity</span>
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-800 text-xs block">JavaScript / TypeScript Sandbox</span>
              <span className="text-[11px] text-slate-400">Node.js isolated worker</span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              OPERATIONAL
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-800 text-xs block">Python 3 Data/Algorithmic Engine</span>
              <span className="text-[11px] text-slate-400">Safe isolated subprocess runtime</span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              OPERATIONAL
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-800 text-xs block">SQL Relational Test Engine</span>
              <span className="text-[11px] text-slate-400">In-memory SQLite schema validator</span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              OPERATIONAL
            </span>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
            <div>
              <span className="font-bold text-slate-800 text-xs block">VisionGuard Proctoring Mesh</span>
              <span className="text-[11px] text-slate-400">TensorFlow.js face & gaze detector</span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              OPERATIONAL
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AssessmentOperationsTab;
