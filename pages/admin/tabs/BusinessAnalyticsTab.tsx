import React from 'react';
import { BarChart3, Download, TrendingUp, DollarSign, Users, Award, FileText } from 'lucide-react';
import { Organization } from '../../../types';

interface BusinessAnalyticsTabProps {
  organizations: Organization[];
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const BusinessAnalyticsTab: React.FC<BusinessAnalyticsTabProps> = ({
  organizations,
  showToast
}) => {
  const handleExportPDF = () => {
    showToast('Executive Business Analytics PDF Report downloaded!', 'success');
  };

  return (
    <div className="space-y-6 text-xs">
      {/* Header with Export Action */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
        <div>
          <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-blue-600" />
            <span>Platform Growth & Revenue Analytics</span>
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Aggregated business performance, candidate throughput, and subscription adoption metrics.
          </p>
        </div>

        <button
          onClick={handleExportPDF}
          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-xs flex items-center gap-1.5 shadow-xs"
        >
          <FileText className="w-3.5 h-3.5" /> Export Executive PDF
        </button>
      </div>

      {/* Sector Performance Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 text-xs">Corporate Companies</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">62% Volume</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Active Pipelines:</span>
              <span className="font-bold text-slate-800">48</span>
            </div>
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Avg Test Score:</span>
              <span className="font-bold text-slate-800">76%</span>
            </div>
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Shortlist Velocity:</span>
              <span className="font-bold text-emerald-600">Same-Day</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 text-xs">Colleges & Universities</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-50 text-teal-700">26% Volume</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Active Pipelines:</span>
              <span className="font-bold text-slate-800">24</span>
            </div>
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Integrity Pass Rate:</span>
              <span className="font-bold text-slate-800">92.4%</span>
            </div>
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Batch Vivas Scheduled:</span>
              <span className="font-bold text-teal-600">32 Sessions</span>
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-900 text-xs">Training Bootcamps</span>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700">12% Volume</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Active Pipelines:</span>
              <span className="font-bold text-slate-800">12</span>
            </div>
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Coding Exercises Completed:</span>
              <span className="font-bold text-slate-800">1,410</span>
            </div>
            <div className="flex justify-between text-slate-500 text-[11px]">
              <span>Certified Graduates:</span>
              <span className="font-bold text-purple-600">184 Interns</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BusinessAnalyticsTab;
