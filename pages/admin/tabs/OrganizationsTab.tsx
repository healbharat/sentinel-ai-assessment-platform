import React, { useState } from 'react';
import { 
  Building2, Search, Filter, CheckCircle2, XCircle, AlertTriangle, 
  Eye, FileText, ExternalLink, Award, ShieldAlert, RotateCcw, 
  Lock, Users, DollarSign, Download, ArrowRight, X, Clock, HelpCircle
} from 'lucide-react';
import { Organization, OrganizationType, OrganizationStatus, OrganizationPlan, AuditLog } from '../../../types';
import { db } from '../../../services/db';

interface OrganizationsTabProps {
  organizations: Organization[];
  onRefresh: () => void;
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const OrganizationsTab: React.FC<OrganizationsTabProps> = ({
  organizations,
  onRefresh,
  showToast
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | OrganizationType>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | OrganizationStatus>('ALL');

  // Selected Org for Complete 10-section Dossier Modal
  const [dossierOrg, setDossierOrg] = useState<Organization | null>(null);
  const [dossierTab, setDossierTab] = useState<'overview' | 'verification' | 'subscription' | 'audit'>('overview');

  // Action Modals
  const [actionModal, setActionModal] = useState<{
    type: 'APPROVE' | 'REJECT' | 'REQUEST_INFO' | 'SUSPEND' | 'PLAN' | null;
    org: Organization | null;
  }>({ type: null, org: null });

  const [actionReason, setActionReason] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<OrganizationPlan>('STARTER');
  const [actionLoading, setActionLoading] = useState(false);

  // Filtered List
  const filteredOrgs = organizations.filter(o => {
    const q = searchQuery.toLowerCase();
    const matchSearch = searchQuery === '' || 
      o.name.toLowerCase().includes(q) ||
      o.email.toLowerCase().includes(q) ||
      o.authPersonName.toLowerCase().includes(q) ||
      (o.city && o.city.toLowerCase().includes(q));

    const matchType = typeFilter === 'ALL' || o.type === typeFilter;
    const matchStatus = statusFilter === 'ALL' || o.status === statusFilter;

    return matchSearch && matchType && matchStatus;
  });

  // Execute Status Action
  const handleExecuteAction = async () => {
    if (!actionModal.org || !actionModal.type) return;
    setActionLoading(true);

    const orgId = actionModal.org.id;
    const orgName = actionModal.org.name;

    try {
      if (actionModal.type === 'APPROVE') {
        await db.updateOrganizationStatus(orgId, 'APPROVED', { plan: selectedPlan });
        showToast(`Organization "${orgName}" approved on ${selectedPlan} plan.`, 'success');
      } else if (actionModal.type === 'REJECT') {
        if (!actionReason.trim()) {
          showToast('Please provide an explicit reason for rejection.', 'error');
          setActionLoading(false);
          return;
        }
        await db.updateOrganizationStatus(orgId, 'REJECTED', { rejectionReason: actionReason });
        showToast(`Organization "${orgName}" rejected.`, 'info');
      } else if (actionModal.type === 'REQUEST_INFO') {
        if (!actionReason.trim()) {
          showToast('Please specify the information requested.', 'error');
          setActionLoading(false);
          return;
        }
        await db.updateOrganizationStatus(orgId, 'MORE_INFORMATION_REQUIRED', { infoNotes: actionReason });
        showToast(`Additional information requested from "${orgName}".`, 'info');
      } else if (actionModal.type === 'SUSPEND') {
        await db.updateOrganizationStatus(orgId, 'SUSPENDED', { rejectionReason: actionReason || 'Administrative security suspension' });
        showToast(`Organization "${orgName}" suspended.`, 'error');
      } else if (actionModal.type === 'PLAN') {
        await db.updateOrganization(orgId, { plan: selectedPlan });
        showToast(`Plan updated to ${selectedPlan} for "${orgName}".`, 'success');
      }

      setActionModal({ type: null, org: null });
      setActionReason('');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivate = async (org: Organization) => {
    try {
      await db.updateOrganizationStatus(org.id, 'APPROVED');
      showToast(`Organization "${org.name}" reactivated successfully.`, 'success');
      onRefresh();
    } catch (err: any) {
      showToast(err.message || 'Reactivation failed', 'error');
    }
  };

  // Export CSV Summary
  const handleExportCSV = () => {
    const headers = ["Organization ID", "Name", "Type", "Email", "Phone", "Status", "Plan", "City", "Country", "Created At"];
    const rows = organizations.map(o => [
      `"${o.id}"`,
      `"${o.name}"`,
      `"${o.type}"`,
      `"${o.email}"`,
      `"${o.phone}"`,
      `"${o.status}"`,
      `"${o.plan}"`,
      `"${o.city || ''}"`,
      `"${o.country || ''}"`,
      `"${o.createdAt || ''}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `sentinel_organizations_directory_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Organization directory exported to CSV!", 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, email, representative, city..."
            className="w-full pl-9 pr-7 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Categories</option>
            <option value="COMPANY">Companies</option>
            <option value="COLLEGE">Colleges & Universities</option>
            <option value="TRAINING_CENTER">Training Centers</option>
            <option value="INTERNAL">Internal HQ</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">All Statuses</option>
            <option value="APPROVED">Approved / Active</option>
            <option value="PENDING_APPROVAL">Pending Review</option>
            <option value="MORE_INFORMATION_REQUIRED">Info Requested</option>
            <option value="SUSPENDED">Suspended</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <button
            onClick={handleExportCSV}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Directory</span>
          </button>
        </div>
      </div>

      {/* Organizations Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Registered Organizations ({filteredOrgs.length})
          </span>
          <span className="text-xs text-slate-400">Total: {organizations.length}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Organization & Contact</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Plan & Quotas</th>
                <th className="py-3 px-4">Verification Status</th>
                <th className="py-3 px-4">Location</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrgs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    No organizations match your query.
                  </td>
                </tr>
              ) : (
                filteredOrgs.map(org => {
                  const isApproved = org.status === 'APPROVED' || org.status === 'ACTIVE';
                  const isPending = org.status === 'PENDING_APPROVAL' || org.status === 'PENDING_VERIFICATION';
                  const isSuspended = org.status === 'SUSPENDED';

                  return (
                    <tr key={org.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0 border border-blue-100">
                            {(org.name || 'O').charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 block truncate">{org.name}</span>
                            <span className="text-[11px] text-slate-400 block truncate">{org.email} • {org.authPersonName}</span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                          {org.type}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                          {org.plan}
                        </span>
                      </td>

                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isApproved ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          isPending ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                          isSuspended ? 'bg-red-50 text-red-700 border border-red-200' :
                          'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}>
                          {org.status}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-slate-500">
                        {org.city ? `${org.city}, ${org.country || 'India'}` : (org.country || 'India')}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Inspect Dossier */}
                          <button
                            onClick={() => {
                              setDossierOrg(org);
                              setDossierTab('overview');
                            }}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Inspect Complete Organization Dossier"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Approve / Plan Button */}
                          {isPending && (
                            <button
                              onClick={() => setActionModal({ type: 'APPROVE', org })}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg text-[11px] transition-colors"
                            >
                              Approve
                            </button>
                          )}

                          {isPending && (
                            <button
                              onClick={() => setActionModal({ type: 'REJECT', org })}
                              className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 font-semibold rounded-lg text-[11px] transition-colors"
                            >
                              Reject
                            </button>
                          )}

                          {isApproved && (
                            <button
                              onClick={() => setActionModal({ type: 'PLAN', org })}
                              className="p-1.5 text-slate-500 hover:text-teal-600 hover:bg-teal-50 rounded-lg transition-colors"
                              title="Modify Assigned Subscription Plan"
                            >
                              <Award className="w-4 h-4" />
                            </button>
                          )}

                          {isApproved && (
                            <button
                              onClick={() => setActionModal({ type: 'SUSPEND', org })}
                              className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                              title="Suspend Access"
                            >
                              <Lock className="w-4 h-4" />
                            </button>
                          )}

                          {isSuspended && (
                            <button
                              onClick={() => handleReactivate(org)}
                              className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-[11px] transition-colors flex items-center gap-1"
                            >
                              <RotateCcw className="w-3 h-3" /> Reactivate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 10-SECTION ORGANIZATION DOSSIER MODAL */}
      {dossierOrg && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-base">
                  {(dossierOrg.name || 'O').charAt(0)}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-900">{dossierOrg.name}</h3>
                  <span className="text-[11px] text-slate-400">ID: {dossierOrg.id} • {dossierOrg.type}</span>
                </div>
              </div>

              <button 
                onClick={() => setDossierOrg(null)} 
                className="p-2 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dossier Tabs */}
            <div className="flex border-b border-slate-200 bg-slate-50 px-4 text-xs font-semibold">
              <button 
                onClick={() => setDossierTab('overview')} 
                className={`py-3 px-3 border-b-2 transition-colors ${dossierTab === 'overview' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'}`}
              >
                Overview & Profile
              </button>
              <button 
                onClick={() => setDossierTab('verification')} 
                className={`py-3 px-3 border-b-2 transition-colors ${dossierTab === 'verification' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'}`}
              >
                Legal Verification Proof
              </button>
              <button 
                onClick={() => setDossierTab('subscription')} 
                className={`py-3 px-3 border-b-2 transition-colors ${dossierTab === 'subscription' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500'}`}
              >
                Subscription & Quotas
              </button>
            </div>

            {/* Dossier Body */}
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {dossierTab === 'overview' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-slate-400 text-[10px] uppercase font-bold block mb-1">Official Work Email</span>
                      <span className="font-bold text-slate-800">{dossierOrg.email}</span>
                    </div>
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-slate-400 text-[10px] uppercase font-bold block mb-1">Phone Number</span>
                      <span className="font-bold text-slate-800">{dossierOrg.phone}</span>
                    </div>
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-slate-400 text-[10px] uppercase font-bold block mb-1">Authorized Representative</span>
                      <span className="font-bold text-slate-800">{dossierOrg.authPersonName} ({dossierOrg.authPersonDesignation || 'Admin'})</span>
                    </div>
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-slate-400 text-[10px] uppercase font-bold block mb-1">Corporate Website</span>
                      <span className="font-bold text-blue-600">{dossierOrg.website || 'Not specified'}</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Headquarters Address</span>
                    <span className="font-medium text-slate-800">{dossierOrg.address}, {dossierOrg.city}, {dossierOrg.state}, {dossierOrg.country || 'India'}</span>
                  </div>
                </div>
              )}

              {dossierTab === 'verification' && (
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                    <span className="text-slate-400 text-[10px] uppercase font-bold block">Registration Proof Document</span>
                    {dossierOrg.registrationProofUrl ? (
                      <div className="flex items-center justify-between p-3 bg-white rounded-lg border border-slate-200">
                        <div className="flex items-center gap-2">
                          <FileText className="w-5 h-5 text-blue-600" />
                          <span className="font-semibold text-slate-800">Registration Certificate / GST Document</span>
                        </div>
                        <a 
                          href={dossierOrg.registrationProofUrl} 
                          target="_blank" 
                          rel="noreferrer"
                          className="px-3 py-1 bg-blue-600 text-white rounded font-bold text-[11px] flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" /> View Document
                        </a>
                      </div>
                    ) : (
                      <p className="text-slate-500 italic">No external proof URL attached during registration.</p>
                    )}
                  </div>

                  {dossierOrg.registrationNumber && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-slate-400 text-[10px] uppercase font-bold block">Registration / Tax Identifier</span>
                      <span className="font-mono font-bold text-slate-900">{dossierOrg.registrationNumber}</span>
                    </div>
                  )}
                </div>
              )}

              {dossierTab === 'subscription' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-slate-400 block text-[10px] uppercase font-bold mb-1">Active Plan</span>
                      <span className="text-sm font-bold text-blue-700">{dossierOrg.plan}</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-slate-400 block text-[10px] uppercase font-bold mb-1">Assessment Quota</span>
                      <span className="text-sm font-bold text-slate-800">{dossierOrg.quota?.assessmentLimit || 100} / mo</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-slate-400 block text-[10px] uppercase font-bold mb-1">Candidate Limit</span>
                      <span className="text-sm font-bold text-slate-800">{dossierOrg.quota?.candidateLimit || 250} Candidates</span>
                    </div>
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                      <span className="text-slate-400 block text-[10px] uppercase font-bold mb-1">Live AI Proctoring</span>
                      <span className={`text-sm font-bold ${dossierOrg.quota?.liveProctoring ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {dossierOrg.quota?.liveProctoring ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ACTION CONFIRMATION MODAL */}
      {actionModal.type && actionModal.org && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 text-xs animate-in fade-in">
            <h3 className="font-bold text-sm text-slate-900">
              {actionModal.type === 'APPROVE' && `Approve Organization: ${actionModal.org.name}`}
              {actionModal.type === 'REJECT' && `Reject Registration: ${actionModal.org.name}`}
              {actionModal.type === 'REQUEST_INFO' && `Request Additional Info: ${actionModal.org.name}`}
              {actionModal.type === 'SUSPEND' && `Suspend Access: ${actionModal.org.name}`}
              {actionModal.type === 'PLAN' && `Change Plan: ${actionModal.org.name}`}
            </h3>

            {/* Plan Selector for APPROVE or PLAN */}
            {(actionModal.type === 'APPROVE' || actionModal.type === 'PLAN') && (
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">Select Assigned Plan</label>
                <select
                  value={selectedPlan}
                  onChange={(e) => setSelectedPlan(e.target.value as OrganizationPlan)}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="STARTER">Starter Tier (100 Tests / 250 Candidates)</option>
                  <option value="PROFESSIONAL">Professional Tier (1,000 Tests / 2,500 Candidates)</option>
                  <option value="ENTERPRISE">Enterprise Scale (10,000 Tests / 25,000 Candidates)</option>
                </select>
              </div>
            )}

            {/* Justification input */}
            {(actionModal.type === 'REJECT' || actionModal.type === 'REQUEST_INFO' || actionModal.type === 'SUSPEND') && (
              <div className="space-y-1.5">
                <label className="font-semibold text-slate-700 block">
                  Mandatory Justification / Notes <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  placeholder="Enter explicit reason (e.g. Unverifiable incorporation documents)..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal({ type: null, org: null })}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleExecuteAction}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs"
              >
                {actionLoading ? 'Processing...' : 'Confirm Action'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrganizationsTab;
