import React, { useMemo } from 'react';
import { 
  Building2, Users, Award, DollarSign, ShieldAlert, 
  CheckCircle2, Clock, XCircle, ArrowUpRight, TrendingUp,
  Activity, Sparkles, AlertTriangle, ArrowRight
} from 'lucide-react';
import { Organization, AuditLog, OrganizationSubscription, PlatformInvoice } from '../../../types';
import { AdminModuleTab } from '../../../components/admin/AdminSidebar';

interface OverviewTabProps {
  organizations: Organization[];
  auditLogs: AuditLog[];
  subscriptions: OrganizationSubscription[];
  invoices: PlatformInvoice[];
  totalAssessments: number;
  totalCandidates: number;
  onNavigateTab: (tab: AdminModuleTab) => void;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  organizations,
  auditLogs,
  subscriptions,
  invoices,
  totalAssessments,
  totalCandidates,
  onNavigateTab
}) => {
  // Aggregate Metrics
  const stats = useMemo(() => {
    const totalOrgs = organizations.length;
    const approved = organizations.filter(o => o.status === 'APPROVED' || o.status === 'ACTIVE').length;
    const pending = organizations.filter(o => o.status === 'PENDING_APPROVAL' || o.status === 'PENDING_VERIFICATION').length;
    const suspended = organizations.filter(o => o.status === 'SUSPENDED').length;

    const companies = organizations.filter(o => o.type === 'COMPANY').length;
    const colleges = organizations.filter(o => o.type === 'COLLEGE').length;
    const trainingCenters = organizations.filter(o => o.type === 'TRAINING_CENTER').length;

    const activeSubs = subscriptions.filter(s => s.status === 'ACTIVE').length;
    const paidInvoices = invoices.filter(i => i.status === 'PAID');
    const totalRevenue = paidInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
    const overdueCount = invoices.filter(i => i.status === 'OVERDUE').length;

    return {
      totalOrgs,
      approved,
      pending,
      suspended,
      companies,
      colleges,
      trainingCenters,
      activeSubs,
      totalRevenue,
      overdueCount
    };
  }, [organizations, subscriptions, invoices]);

  return (
    <div className="space-y-6">
      {/* Top Banner Alert if Pending Orgs exist */}
      {stats.pending > 0 && (
        <div className="p-4 bg-amber-50/80 border border-amber-200 rounded-2xl flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-amber-900 block">
                {stats.pending} Organization{stats.pending > 1 ? 's' : ''} Awaiting Administrative Review
              </span>
              <span className="text-amber-700">
                Action required: Inspect uploaded legal proof and grant platform access.
              </span>
            </div>
          </div>

          <button
            onClick={() => onNavigateTab('organizations')}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg shadow-xs transition-colors shrink-0 flex items-center gap-1.5"
          >
            <span>Review Queue</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 4 Primary Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Organizations</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">{stats.totalOrgs}</span>
            <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-semibold mt-0.5">
              <span>{stats.approved} Approved</span>
              <span className="text-slate-300">•</span>
              <span className="text-amber-600">{stats.pending} Pending</span>
            </div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Candidate Evaluations</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">{totalCandidates}</span>
            <span className="text-[11px] text-slate-400 block mt-0.5">{totalAssessments} Active Pipelines</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Active Subscriptions</span>
            <span className="text-2xl font-bold text-teal-700 mt-1 block">{stats.activeSubs}</span>
            <span className="text-[11px] text-teal-600 block mt-0.5 font-medium">Enterprise & Pro Tiers</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Platform Revenue</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">₹{stats.totalRevenue.toLocaleString()}</span>
            <span className="text-[11px] text-emerald-600 block mt-0.5 font-medium">Idempotent Settlement</span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Sector Distribution Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div 
          onClick={() => onNavigateTab('organizations')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-blue-400 cursor-pointer transition-all flex items-center justify-between"
        >
          <div>
            <span className="text-xs font-bold text-slate-900 block">Corporate Companies</span>
            <span className="text-lg font-bold text-blue-600 mt-0.5 block">{stats.companies} Registered</span>
            <span className="text-[10px] text-slate-400">Technical hiring & campus drives</span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400" />
        </div>

        <div 
          onClick={() => onNavigateTab('organizations')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-blue-400 cursor-pointer transition-all flex items-center justify-between"
        >
          <div>
            <span className="text-xs font-bold text-slate-900 block">Colleges & Universities</span>
            <span className="text-lg font-bold text-teal-600 mt-0.5 block">{stats.colleges} Registered</span>
            <span className="text-[10px] text-slate-400">Academic exams & semester vivas</span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400" />
        </div>

        <div 
          onClick={() => onNavigateTab('organizations')}
          className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs hover:border-blue-400 cursor-pointer transition-all flex items-center justify-between"
        >
          <div>
            <span className="text-xs font-bold text-slate-900 block">Training Institutes</span>
            <span className="text-lg font-bold text-purple-600 mt-0.5 block">{stats.trainingCenters} Registered</span>
            <span className="text-[10px] text-slate-400">Batch certifications & skill tests</span>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-400" />
        </div>
      </div>

      {/* Two Column Layout: Recent Registrations & Live Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Recent Organizations (7 Cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                Recent Organization Registrations
              </h3>
            </div>
            <button
              onClick={() => onNavigateTab('organizations')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              View All ({organizations.length}) →
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {organizations.slice(0, 5).map((org) => (
              <div key={org.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold shrink-0">
                    {(org.name || 'O').charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <span className="font-bold text-slate-900 block truncate">{org.name}</span>
                    <span className="text-[11px] text-slate-400 block truncate">{org.email} • {org.type}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    org.status === 'APPROVED' || org.status === 'ACTIVE'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : org.status === 'PENDING_APPROVAL' || org.status === 'PENDING_VERIFICATION'
                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                      : 'bg-red-50 text-red-700 border border-red-200'
                  }`}>
                    {org.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Live Audit Operations (5 Cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
                Live Audit Stream
              </h3>
            </div>
            <button
              onClick={() => onNavigateTab('audit')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              Audit Log →
            </button>
          </div>

          <div className="space-y-3">
            {auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200/60 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-[11px] truncate">{log.action}</span>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight line-clamp-2">{log.details}</p>
                <div className="text-[10px] text-slate-400 font-medium pt-0.5">Actor: {log.actor}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default OverviewTab;
