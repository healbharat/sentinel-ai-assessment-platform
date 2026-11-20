import React from 'react';
import { Sparkles, BrainCircuit, Activity, DollarSign, CheckCircle2, Sliders } from 'lucide-react';

interface AiManagementTabProps {
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const AiManagementTab: React.FC<AiManagementTabProps> = ({ showToast }) => {
  return (
    <div className="space-y-6 text-xs">
      {/* 4 AI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Questions Generated</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">1,842</span>
            <span className="text-[10px] text-emerald-600 font-semibold">100% Schema Valid</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Active Model</span>
            <span className="text-xl font-bold text-purple-700 mt-1 block">Gemini 2.5 Flash</span>
            <span className="text-[10px] text-slate-400">Fallback: Gemini 1.5 Pro</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <BrainCircuit className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Estimated API Cost</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">$14.28</span>
            <span className="text-[10px] text-slate-400">Current billing month</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Success Rate</span>
            <span className="text-2xl font-bold text-teal-700 mt-1 block">99.88%</span>
            <span className="text-[10px] text-teal-600 font-semibold">Deterministic Fallbacks</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Model & Quota Configurations */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-2 pb-2 border-b border-slate-100">
          <Sliders className="w-4 h-4 text-blue-600" />
          <span>Tenant AI Allocation & Quota Limits</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
            <span className="font-bold text-slate-800 text-xs block">Starter Tier Quota</span>
            <span className="text-xl font-bold text-slate-900 block">50 Questions / mo</span>
            <p className="text-[11px] text-slate-400">Limited to Aptitude, Verbal, and Basic MCQs.</p>
          </div>

          <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-200 space-y-2">
            <span className="font-bold text-blue-900 text-xs block">Professional Tier Quota</span>
            <span className="text-xl font-bold text-blue-700 block">1,000 Questions / mo</span>
            <p className="text-[11px] text-slate-500">Unlocks Coding, SQL, and System Design problems.</p>
          </div>

          <div className="p-4 bg-purple-50/50 rounded-xl border border-purple-200 space-y-2">
            <span className="font-bold text-purple-900 text-xs block">Enterprise Tier Quota</span>
            <span className="text-xl font-bold text-purple-700 block">10,000 Questions / mo</span>
            <p className="text-[11px] text-slate-500">High-concurrency bulk generation up to 20 questions per prompt.</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AiManagementTab;
