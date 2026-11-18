import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../services/db';
import { 
    Organization, 
    OrganizationStatus, 
    OrganizationType, 
    OrganizationPlan, 
    AuditLog,
    UserRole 
} from '../types';
import { 
    ShieldCheck, 
    Building2, 
    GraduationCap, 
    BookOpen, 
    CheckCircle2, 
    XCircle, 
    AlertTriangle, 
    Clock, 
    Search, 
    Filter, 
    FileText, 
    ExternalLink, 
    Settings, 
    Users, 
    BarChart3, 
    Eye, 
    ShieldAlert, 
    ChevronRight,
    ArrowLeft,
    Check,
    X,
    Lock,
    HelpCircle,
    RotateCcw,
    Layers,
    Award
} from 'lucide-react';
import { HEAL_BHARAT_ORG_ID } from '../services/migrationService';

export const PlatformAdminDashboard: React.FC = () => {
    const { user, isSuperAdmin } = useAuth();
    const navigate = useNavigate();

    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
    const [totalAssessments, setTotalAssessments] = useState(0);
    const [totalCandidates, setTotalCandidates] = useState(0);

    // Filters and Search
    const [searchQuery, setSearchQuery] = useState('');
    const [typeFilter, setTypeFilter] = useState<'ALL' | OrganizationType>('ALL');
    const [statusFilter, setStatusFilter] = useState<'ALL' | OrganizationStatus>('ALL');

    // Selected Org for Review Modal
    const [selectedOrg, setSelectedOrg] = useState<Organization | null>(null);
    const [actionModal, setActionModal] = useState<{
        type: 'APPROVE' | 'REJECT' | 'REQUEST_INFO' | 'SUSPEND' | 'PLAN' | null;
        org: Organization | null;
    }>({ type: null, org: null });

    const [actionReason, setActionReason] = useState('');
    const [selectedPlan, setSelectedPlan] = useState<OrganizationPlan>('STARTER');
    const [actionLoading, setActionLoading] = useState(false);
    const [statusMessage, setStatusMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

    // Security Gate: Only Super Admin can access
    useEffect(() => {
        if (!isSuperAdmin) {
            navigate('/dashboard', { replace: true });
        }
    }, [isSuperAdmin, navigate]);

    // Load Data & Subscribe
    useEffect(() => {
        const unsubscribeOrgs = db.subscribeToOrganizations((orgs) => {
            setOrganizations(orgs);
        });

        const unsubscribeLogs = db.subscribeToLogs((logs) => {
            setAuditLogs(logs.slice(0, 50));
        });

        const loadStats = async () => {
            try {
                const exams = await db.getExams(undefined, true);
                setTotalAssessments(exams.length);
                const candidates = await db.getCandidates(undefined, true);
                setTotalCandidates(candidates.length);
            } catch (e) {
                console.error(e);
            }
        };

        loadStats();

        return () => {
            unsubscribeOrgs();
            unsubscribeLogs();
        };
    }, []);

    // Statistics Calculation
    const totalOrgs = organizations.length;
    const companyCount = organizations.filter(o => o.type === 'COMPANY').length;
    const collegeCount = organizations.filter(o => o.type === 'COLLEGE').length;
    const trainingCount = organizations.filter(o => o.type === 'TRAINING_CENTER').length;
    const pendingCount = organizations.filter(o => o.status === 'PENDING_APPROVAL' || o.status === 'PENDING_VERIFICATION').length;
    const approvedCount = organizations.filter(o => o.status === 'APPROVED' || o.status === 'ACTIVE').length;
    const suspendedCount = organizations.filter(o => o.status === 'SUSPENDED').length;

    // Filtered list
    const filteredOrgs = organizations.filter(o => {
        const matchesSearch = searchQuery === '' || 
            o.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            o.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
            o.authPersonName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (o.city && o.city.toLowerCase().includes(searchQuery.toLowerCase()));

        const matchesType = typeFilter === 'ALL' || o.type === typeFilter;
        const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;

        return matchesSearch && matchesType && matchesStatus;
    });

    // Execute Status Action
    const handleExecuteAction = async () => {
        if (!actionModal.org || !actionModal.type) return;
        setActionLoading(true);
        setStatusMessage(null);

        const orgId = actionModal.org.id;

        try {
            if (actionModal.type === 'APPROVE') {
                await db.updateOrganizationStatus(orgId, 'APPROVED', { plan: selectedPlan });
                setStatusMessage({ text: `Organization "${actionModal.org.name}" successfully approved on ${selectedPlan} plan.`, type: 'success' });
            } else if (actionModal.type === 'REJECT') {
                if (!actionReason.trim()) {
                    setStatusMessage({ text: 'Please provide an explicit reason for rejection.', type: 'error' });
                    setActionLoading(false);
                    return;
                }
                await db.updateOrganizationStatus(orgId, 'REJECTED', { rejectionReason: actionReason });
                setStatusMessage({ text: `Organization "${actionModal.org.name}" rejected.`, type: 'success' });
            } else if (actionModal.type === 'REQUEST_INFO') {
                if (!actionReason.trim()) {
                    setStatusMessage({ text: 'Please specify the information requested.', type: 'error' });
                    setActionLoading(false);
                    return;
                }
                await db.updateOrganizationStatus(orgId, 'MORE_INFORMATION_REQUIRED', { infoNotes: actionReason });
                setStatusMessage({ text: `Additional info requested from "${actionModal.org.name}".`, type: 'success' });
            } else if (actionModal.type === 'SUSPEND') {
                await db.updateOrganizationStatus(orgId, 'SUSPENDED', { rejectionReason: actionReason || 'Administrative suspension' });
                setStatusMessage({ text: `Organization "${actionModal.org.name}" suspended.`, type: 'success' });
            } else if (actionModal.type === 'PLAN') {
                await db.updateOrganization(orgId, { plan: selectedPlan });
                setStatusMessage({ text: `Plan updated to ${selectedPlan} for "${actionModal.org.name}".`, type: 'success' });
            }

            // Close modal & refresh selectedOrg
            const updated = await db.getOrganizationById(orgId);
            if (selectedOrg && selectedOrg.id === orgId) {
                setSelectedOrg(updated);
            }
            setActionModal({ type: null, org: null });
            setActionReason('');
        } catch (err: any) {
            setStatusMessage({ text: err.message || 'Operation failed', type: 'error' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleReactivate = async (org: Organization) => {
        try {
            await db.updateOrganizationStatus(org.id, 'APPROVED');
            setStatusMessage({ text: `Organization "${org.name}" reactivated successfully.`, type: 'success' });
            const updated = await db.getOrganizationById(org.id);
            if (selectedOrg && selectedOrg.id === org.id) setSelectedOrg(updated);
        } catch (err: any) {
            setStatusMessage({ text: err.message || 'Reactivation failed', type: 'error' });
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-blue-100 selection:text-blue-900 p-6 md:p-10">
            <div className="max-w-7xl mx-auto space-y-8">
                {/* Top Header */}
                <header className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => navigate('/dashboard')}
                            className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
                            title="Return to Dashboard"
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </button>
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200/80 px-2 py-0.5 rounded">
                                    Platform Super Admin
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded">
                                    Heal Bharat HQ
                                </span>
                            </div>
                            <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
                                Organization Verification & Management
                            </h1>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => navigate('/dashboard')}
                            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
                        >
                            <BarChart3 className="w-4 h-4 text-slate-600" />
                            <span>Internal Operations Dashboard</span>
                        </button>
                    </div>
                </header>

                {/* Status Notice if any */}
                {statusMessage && (
                    <div className={`p-4 rounded-xl text-xs font-semibold flex items-center justify-between border ${
                        statusMessage.type === 'success' 
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200' 
                            : 'bg-red-50 text-red-800 border-red-200'
                    }`}>
                        <div className="flex items-center gap-2">
                            {statusMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-red-600" />}
                            <span>{statusMessage.text}</span>
                        </div>
                        <button onClick={() => setStatusMessage(null)} className="text-slate-400 hover:text-slate-600">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                )}

                {/* Metric Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                        <span className="text-xs font-medium text-slate-500 block">Total registered</span>
                        <p className="text-2xl font-bold text-slate-900 mt-1">{totalOrgs}</p>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-amber-200/80 bg-amber-50/20 shadow-xs">
                        <span className="text-xs font-medium text-amber-700 block">Pending review</span>
                        <p className="text-2xl font-bold text-amber-600 mt-1">{pendingCount}</p>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                        <span className="text-xs font-medium text-slate-500 block">Companies</span>
                        <p className="text-2xl font-bold text-blue-600 mt-1">{companyCount}</p>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                        <span className="text-xs font-medium text-slate-500 block">Colleges / Univ</span>
                        <p className="text-2xl font-bold text-indigo-600 mt-1">{collegeCount}</p>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                        <span className="text-xs font-medium text-slate-500 block">Training centers</span>
                        <p className="text-2xl font-bold text-teal-600 mt-1">{trainingCount}</p>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
                        <span className="text-xs font-medium text-slate-500 block">Active workspaces</span>
                        <p className="text-2xl font-bold text-emerald-600 mt-1">{approvedCount}</p>
                    </div>
                </div>

                {/* Search & Filter Controls */}
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="relative w-full md:w-96">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search by organization, email, person..."
                            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>

                    <div className="flex items-center gap-3 w-full md:w-auto">
                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value as any)}
                            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="ALL">All Categories</option>
                            <option value="COMPANY">Companies</option>
                            <option value="COLLEGE">Colleges / Universities</option>
                            <option value="TRAINING_CENTER">Training Centers</option>
                        </select>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value as any)}
                            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="PENDING_APPROVAL">Pending Approval</option>
                            <option value="MORE_INFORMATION_REQUIRED">Clarification Needed</option>
                            <option value="APPROVED">Approved / Active</option>
                            <option value="REJECTED">Rejected</option>
                            <option value="SUSPENDED">Suspended</option>
                        </select>
                    </div>
                </div>

                {/* Organizations Table */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                        <h2 className="text-base font-bold text-slate-900">
                            Registered Organizations ({filteredOrgs.length})
                        </h2>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                                <tr>
                                    <th className="px-5 py-3.5">Organization</th>
                                    <th className="px-5 py-3.5">Category</th>
                                    <th className="px-5 py-3.5">Contact Person</th>
                                    <th className="px-5 py-3.5">Status</th>
                                    <th className="px-5 py-3.5">Plan</th>
                                    <th className="px-5 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {filteredOrgs.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="text-center py-12 text-slate-400">
                                            No organizations match the selected criteria.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredOrgs.map((org) => {
                                        const isInternal = org.id === HEAL_BHARAT_ORG_ID || org.isInternal;
                                        return (
                                            <tr key={org.id} className="hover:bg-slate-50/70 transition-colors">
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs flex-shrink-0">
                                                            {org.name.charAt(0)}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="font-bold text-slate-900">{org.name}</span>
                                                                {isInternal && (
                                                                    <span className="text-[9px] font-bold text-blue-700 bg-blue-100 px-1.5 py-0.2 rounded">
                                                                        HQ
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <span className="text-slate-400 text-[11px] block">{org.email}</span>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span className="font-medium text-slate-700">
                                                        {org.type === 'COMPANY' && 'Corporate'}
                                                        {org.type === 'COLLEGE' && 'Academic'}
                                                        {org.type === 'TRAINING_CENTER' && 'Training'}
                                                        {!org.type && 'Internal'}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <p className="font-medium text-slate-800">{org.authPersonName || '--'}</p>
                                                    <span className="text-slate-400 text-[11px]">{org.phone || ''}</span>
                                                </td>

                                                <td className="px-5 py-4">
                                                    {org.status === 'APPROVED' || org.status === 'ACTIVE' ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Approved
                                                        </span>
                                                    ) : org.status === 'PENDING_APPROVAL' || org.status === 'PENDING_VERIFICATION' ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                                            <Clock className="w-3 h-3 text-amber-600" /> Pending Review
                                                        </span>
                                                    ) : org.status === 'MORE_INFORMATION_REQUIRED' ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                                                            <AlertTriangle className="w-3 h-3 text-blue-600" /> Info Requested
                                                        </span>
                                                    ) : org.status === 'SUSPENDED' ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-300">
                                                            <Lock className="w-3 h-3 text-slate-500" /> Suspended
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
                                                            <XCircle className="w-3 h-3 text-red-600" /> Rejected
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span className="font-semibold text-slate-700">
                                                        {org.plan || 'STARTER'}
                                                    </span>
                                                </td>

                                                <td className="px-5 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            onClick={() => setSelectedOrg(org)}
                                                            className="px-2.5 py-1 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded font-semibold text-xs transition-colors"
                                                        >
                                                            Dossier
                                                        </button>

                                                        {!isInternal && (
                                                            <>
                                                                {org.status !== 'APPROVED' && org.status !== 'ACTIVE' && (
                                                                    <button
                                                                        onClick={() => setActionModal({ type: 'APPROVE', org })}
                                                                        className="px-2.5 py-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded font-semibold text-xs transition-colors"
                                                                    >
                                                                        Approve
                                                                    </button>
                                                                )}

                                                                {org.status === 'PENDING_APPROVAL' && (
                                                                    <button
                                                                        onClick={() => setActionModal({ type: 'REQUEST_INFO', org })}
                                                                        className="px-2.5 py-1 text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded font-semibold text-xs transition-colors"
                                                                    >
                                                                        Request Info
                                                                    </button>
                                                                )}

                                                                {org.status === 'APPROVED' && (
                                                                    <button
                                                                        onClick={() => setActionModal({ type: 'SUSPEND', org })}
                                                                        className="px-2.5 py-1 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded font-semibold text-xs transition-colors"
                                                                    >
                                                                        Suspend
                                                                    </button>
                                                                )}

                                                                {org.status === 'SUSPENDED' && (
                                                                    <button
                                                                        onClick={() => handleReactivate(org)}
                                                                        className="px-2.5 py-1 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded font-semibold text-xs transition-colors"
                                                                    >
                                                                        Reactivate
                                                                    </button>
                                                                )}

                                                                {org.status !== 'REJECTED' && org.status !== 'APPROVED' && (
                                                                    <button
                                                                        onClick={() => setActionModal({ type: 'REJECT', org })}
                                                                        className="px-2.5 py-1 text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded font-semibold text-xs transition-colors"
                                                                    >
                                                                        Reject
                                                                    </button>
                                                                )}
                                                            </>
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

                {/* Audit Logs Section */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6">
                    <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
                        <ShieldAlert className="w-5 h-5 text-blue-600" />
                        Platform Security & Operational Audit Log
                    </h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 font-semibold border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-2.5">Timestamp</th>
                                    <th className="px-4 py-2.5">Actor</th>
                                    <th className="px-4 py-2.5">Action</th>
                                    <th className="px-4 py-2.5">Details</th>
                                    <th className="px-4 py-2.5">Severity</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {auditLogs.slice(0, 10).map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50/70">
                                        <td className="px-4 py-3 font-mono text-slate-400 text-[11px]">{log.timestamp}</td>
                                        <td className="px-4 py-3 font-semibold text-slate-800">{log.actor}</td>
                                        <td className="px-4 py-3 text-slate-700">{log.action}</td>
                                        <td className="px-4 py-3 text-slate-500 max-w-md truncate">{log.details}</td>
                                        <td className="px-4 py-3">
                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                                log.severity === 'Critical' ? 'bg-red-100 text-red-700' :
                                                log.severity === 'Warning' ? 'bg-amber-100 text-amber-800' :
                                                'bg-blue-50 text-blue-700'
                                            }`}>
                                                {log.severity}
                                            </span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Organization Dossier Review Modal */}
            {selectedOrg && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-2xl w-full border border-slate-200 overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <div>
                                <h3 className="text-lg font-bold text-slate-900">{selectedOrg.name}</h3>
                                <p className="text-xs text-slate-500">{selectedOrg.email} • ID: {selectedOrg.id}</p>
                            </div>
                            <button
                                onClick={() => setSelectedOrg(null)}
                                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-6 space-y-5 text-xs max-h-[70vh] overflow-y-auto">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                                    <span className="text-slate-400 block mb-0.5">Category</span>
                                    <span className="font-bold text-slate-800">{selectedOrg.type}</span>
                                </div>
                                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                                    <span className="text-slate-400 block mb-0.5">Status</span>
                                    <span className="font-bold text-slate-800">{selectedOrg.status}</span>
                                </div>
                                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                                    <span className="text-slate-400 block mb-0.5">Authorized Contact</span>
                                    <span className="font-bold text-slate-800">{selectedOrg.authPersonName} ({selectedOrg.authPersonDesignation})</span>
                                </div>
                                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                                    <span className="text-slate-400 block mb-0.5">Phone</span>
                                    <span className="font-bold text-slate-800">{selectedOrg.phone || '--'}</span>
                                </div>
                            </div>

                            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                                <span className="text-slate-400 block">Registered Address</span>
                                <p className="font-medium text-slate-800">{selectedOrg.address}, {selectedOrg.city}, {selectedOrg.state}, {selectedOrg.country}</p>
                            </div>

                            {selectedOrg.registrationNumber && (
                                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                                    <span className="text-slate-400 block mb-0.5">Accreditation / Reg Number</span>
                                    <span className="font-bold text-slate-800">{selectedOrg.registrationNumber}</span>
                                </div>
                            )}

                            {selectedOrg.registrationProofUrl && (
                                <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-between">
                                    <div>
                                        <span className="text-blue-900 font-bold block">Accreditation Certificate</span>
                                        <span className="text-blue-700 text-[11px] truncate block max-w-sm">{selectedOrg.registrationProofUrl}</span>
                                    </div>
                                    <a 
                                        href={selectedOrg.registrationProofUrl} 
                                        target="_blank" 
                                        rel="noopener noreferrer"
                                        className="px-3 py-1.5 bg-blue-600 text-white rounded font-bold flex items-center gap-1 hover:bg-blue-700 transition-colors"
                                    >
                                        <span>View Document</span>
                                        <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2">
                            <button
                                onClick={() => setSelectedOrg(null)}
                                className="px-4 py-2 text-slate-700 hover:bg-slate-200 rounded-lg font-medium text-xs transition-colors"
                            >
                                Close Dossier
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Action Confirmation Modal (Approve, Reject, Request Info, Suspend) */}
            {actionModal.type && actionModal.org && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 p-6 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="font-bold text-slate-900 text-base">
                                {actionModal.type === 'APPROVE' && 'Approve Organization'}
                                {actionModal.type === 'REJECT' && 'Reject Application'}
                                {actionModal.type === 'REQUEST_INFO' && 'Request Additional Information'}
                                {actionModal.type === 'SUSPEND' && 'Suspend Workspace'}
                            </h3>
                            <button onClick={() => setActionModal({ type: null, org: null })} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <p className="text-xs text-slate-600 leading-relaxed">
                            {actionModal.type === 'APPROVE' && `Confirm approval for "${actionModal.org.name}". Choose the subscription tier for this tenant:`}
                            {actionModal.type === 'REJECT' && `Provide the rationale for rejecting "${actionModal.org.name}". This will be communicated to the organization.`}
                            {actionModal.type === 'REQUEST_INFO' && `Specify the documents or details required from "${actionModal.org.name}".`}
                            {actionModal.type === 'SUSPEND' && `Confirm suspension of workspace for "${actionModal.org.name}".`}
                        </p>

                        {actionModal.type === 'APPROVE' && (
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Subscription Tier
                                </label>
                                <select
                                    value={selectedPlan}
                                    onChange={(e) => setSelectedPlan(e.target.value as any)}
                                    className="w-full p-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-800"
                                >
                                    <option value="STARTER">STARTER Tier (100 candidates/mo)</option>
                                    <option value="PROFESSIONAL">PROFESSIONAL Tier (500 candidates/mo)</option>
                                    <option value="ENTERPRISE">ENTERPRISE Tier (2,500 candidates/mo)</option>
                                </select>
                            </div>
                        )}

                        {(actionModal.type === 'REJECT' || actionModal.type === 'REQUEST_INFO' || actionModal.type === 'SUSPEND') && (
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    Reason / Notes <span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    rows={3}
                                    value={actionReason}
                                    onChange={(e) => setActionReason(e.target.value)}
                                    placeholder="Enter detailed message..."
                                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        )}

                        <div className="pt-2 flex items-center justify-end gap-2">
                            <button
                                onClick={() => setActionModal({ type: null, org: null })}
                                className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleExecuteAction}
                                disabled={actionLoading}
                                className={`px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors ${
                                    actionModal.type === 'APPROVE' ? 'bg-emerald-600 hover:bg-emerald-700' :
                                    actionModal.type === 'REJECT' ? 'bg-red-600 hover:bg-red-700' :
                                    actionModal.type === 'REQUEST_INFO' ? 'bg-blue-600 hover:bg-blue-700' :
                                    'bg-slate-700 hover:bg-slate-800'
                                }`}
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
