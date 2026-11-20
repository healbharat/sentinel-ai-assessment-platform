import React, { useState, useEffect } from 'react';
import { useWorkdayAuth } from '../../contexts/WorkdayAuthContext';
import { 
    createJob, updateApplicationStatus, 
    assignAssessment, assignInterview, assignVerification, sendOfferLetter, Job, Application 
} from '../../services/workdayService';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../../services/firebase';
import { 
    Briefcase, Users, CheckCircle2, XCircle, Send, 
    Calendar, ArrowRight, LayoutDashboard,
    Search, ChevronDown, ChevronRight, Plus, Download, X, AlertCircle
} from 'lucide-react';
import { Button } from '../../components/ui/Button';

type Stage = 'All' | 'Applied' | 'Shortlisted' | 'Test Assigned' | 'Interview' | 'Document Verification' | 'Selected' | 'Rejected';

export const CompanyDashboard: React.FC = () => {
    const { profile, user } = useWorkdayAuth();
    const [jobs, setJobs] = useState<Job[]>([]);
    const [appsByJob, setAppsByJob] = useState<Record<string, Application[]>>({});
    const [activeStage, setActiveStage] = useState<Stage>('All');
    const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    
    // Create Job Modal State
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [title, setTitle] = useState('');
    const [location, setLocation] = useState('');
    const [salary, setSalary] = useState('');
    const [type, setType] = useState('Full-time');
    const [description, setDescription] = useState('');
    const [requirements, setRequirements] = useState('');

    // Action State
    const [actioningAppId, setActioningAppId] = useState<string | null>(null);
    const [actionType, setActionType] = useState<'Test' | 'Interview' | 'Verification' | 'Offer' | null>(null);
    const [actionLink, setActionLink] = useState('');
    const [selectedApps, setSelectedApps] = useState<string[]>([]);

    useEffect(() => {
        if (!user) return;
        
        const jobsRef = collection(db, 'jobs');
        const qJobs = query(jobsRef, where("companyId", "==", user.uid));
        const unsubJobs = onSnapshot(qJobs, (snap) => {
            const fetched = snap.docs.map(doc => doc.data() as Job);
            setJobs(fetched);
        });

        const appsRef = collection(db, 'applications');
        const unsubApps = onSnapshot(appsRef, (snap) => {
            const allApps = snap.docs.map(doc => doc.data() as Application);
            const grouped: Record<string, Application[]> = {};
            allApps.forEach(app => {
                if (!grouped[app.jobId]) grouped[app.jobId] = [];
                grouped[app.jobId].push(app);
            });
            setAppsByJob(grouped);
        });

        return () => {
            unsubJobs();
            unsubApps();
        };
    }, [user]);

    const handleCreateJob = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            await createJob({
                companyId: user.uid,
                companyName: profile?.name || 'Unknown',
                title,
                location,
                salary,
                type,
                description,
                requirements: requirements.split(',').map(r => r.trim())
            });
            setShowCreateModal(false);
            setTitle(''); setLocation(''); setSalary(''); setType('Full-time'); setDescription(''); setRequirements('');
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleBulkAction = async (jobId: string, fromStatus: string, toStatus: string) => {
        const targets = (appsByJob[jobId] || []).filter(a => a.status === fromStatus);
        if (targets.length === 0) return;
        
        if (!confirm(`Move all ${targets.length} candidates from ${fromStatus} to ${toStatus}?`)) return;

        for (const app of targets) {
            await updateApplicationStatus(app.applicationId!, toStatus);
        }
    };

    const processNextStep = async (app: Application) => {
        if (app.status === 'Applied') {
            await updateApplicationStatus(app.applicationId!, 'Shortlisted');
        } else if (app.status === 'Shortlisted') {
            setActioningAppId(app.applicationId!);
            setActionType('Test');
        } else if (app.status === 'Test Completed' || app.status === 'Test Assigned') {
            setActioningAppId(app.applicationId!);
            setActionType('Interview');
        } else if (app.status === 'Interview') {
            setActioningAppId(app.applicationId!);
            setActionType('Verification');
        } else if (app.status === 'Document Verification' || app.status === 'Onboarding Complete' || (app.status === 'Selected' && !app.finalStatus)) {
            setActioningAppId(app.applicationId!);
            setActionType('Offer');
        }
    };

    const submitAction = async () => {
        if (!actioningAppId || !actionLink) return;
        setLoading(true);
        try {
            if (actionType === 'Test') {
                await assignAssessment(actioningAppId, actionLink, user?.uid);
            } else if (actionType === 'Interview') {
                await assignInterview(actioningAppId, actionLink, user?.uid);
            } else if (actionType === 'Verification') {
                await assignVerification(actioningAppId, actionLink, user?.uid);
            } else if (actionType === 'Offer') {
                await sendOfferLetter(actioningAppId, actionLink, user?.uid);
            }
            setActioningAppId(null);
            setActionType(null);
            setActionLink('');
        } catch (err) {
            console.error("Action failed:", err);
            alert("Failed to submit action. Please check your connection and permissions.");
        } finally {
            setLoading(false);
        }
    };

    const handleSelectApp = (appId: string) => {
        setSelectedApps(prev => 
            prev.includes(appId) ? prev.filter(id => id !== appId) : [...prev, appId]
        );
    };

    const handleSelectAll = (jobId: string) => {
        const apps = filteredApps(jobId).map(a => a.applicationId!);
        const allSelected = apps.every(id => selectedApps.includes(id));
        if (allSelected) {
            setSelectedApps(prev => prev.filter(id => !apps.includes(id)));
        } else {
            setSelectedApps(prev => Array.from(new Set([...prev, ...apps])));
        }
    };

    const handleBulkStatusChange = async (newStatus: string) => {
        if (selectedApps.length === 0) return;
        if (!confirm(`Move ${selectedApps.length} candidates to ${newStatus}?`)) return;
        
        setLoading(true);
        for (const id of selectedApps) {
            await updateApplicationStatus(id, newStatus);
        }
        setSelectedApps([]);
        setLoading(false);
    };

    const handleBulkAssign = async () => {
        if (selectedApps.length === 0 || !actionLink || !actionType) return;
        
        setLoading(true);
        try {
            for (const id of selectedApps) {
                if (actionType === 'Test') {
                    await assignAssessment(id, actionLink, user?.uid);
                } else if (actionType === 'Interview') {
                    await assignInterview(id, actionLink, user?.uid);
                } else if (actionType === 'Verification') {
                    await assignVerification(id, actionLink, user?.uid);
                } else if (actionType === 'Offer') {
                    await sendOfferLetter(id, actionLink, user?.uid);
                }
            }
            alert(`Successfully processed ${selectedApps.length} candidates.`);
            setSelectedApps([]);
            setActionType(null);
            setActionLink('');
            setActioningAppId(null);
        } catch (err) {
            console.error("Bulk action failed:", err);
            alert("Failed to process bulk action.");
        } finally {
            setLoading(false);
        }
    };

    const filteredApps = (jobId: string) => {
        let apps = appsByJob[jobId] || [];
        if (activeStage !== 'All') {
            apps = apps.filter(a => a.status === activeStage);
        }
        if (searchTerm) {
            apps = apps.filter(a => a.name.toLowerCase().includes(searchTerm.toLowerCase()) || a.email.toLowerCase().includes(searchTerm.toLowerCase()));
        }
        return apps;
    };

    const handleDownloadCSV = (jobId: string) => {
        const apps = filteredApps(jobId);
        if (apps.length === 0) {
            alert('No candidates found to download.');
            return;
        }

        const headers = ['Name', 'Email', 'Mobile No', 'Status'];
        const rows = apps.map(app => [
            `"${app.name || 'N/A'}"`, 
            `"${app.email || 'N/A'}"`, 
            `"${app.phone || 'N/A'}"`,
            `"${app.status}"`
        ]);

        const csvContent = "data:text/csv;charset=utf-8," 
            + headers.join(',') + '\n' 
            + rows.map(e => e.join(',')).join('\n');
            
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `candidates_${jobId}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-2 border-b border-slate-200">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Employer dashboard</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Manage job openings, applicant stages, test assignments, and offer letters.</p>
                </div>
                <Button 
                    variant="primary"
                    onClick={() => setShowCreateModal(true)}
                    className="text-xs flex items-center gap-1.5"
                >
                    <Plus className="w-4 h-4" />
                    <span>Post new job</span>
                </Button>
            </div>

            {/* Stages Bar */}
            <div className="bg-white p-1.5 rounded-xl border border-slate-200 shadow-xs flex overflow-x-auto gap-1">
                {(['All', 'Applied', 'Shortlisted', 'Test Assigned', 'Interview', 'Document Verification', 'Selected', 'Rejected'] as Stage[]).map(stage => (
                    <button
                        key={stage}
                        onClick={() => setActiveStage(stage)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                            activeStage === stage 
                                ? 'bg-blue-50 text-blue-700' 
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                        }`}
                    >
                        {stage}
                    </button>
                ))}
            </div>

            {/* Main Content */}
            <div className="space-y-4">
                {jobs.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
                        <Briefcase className="w-10 h-10 mx-auto mb-2 opacity-30 text-slate-400" />
                        <p className="text-xs font-medium">No job openings created yet.</p>
                        <p className="text-[11px] text-slate-400 mt-1">Click "Post new job" to create your first opening.</p>
                    </div>
                ) : (
                    jobs.map(job => (
                        <div key={job.jobId} className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                            {/* Job Row */}
                            <div className="p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1.5">
                                        <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold rounded-full uppercase">
                                            {job.type}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap gap-4 text-xs text-slate-500">
                                        <span>Location: {job.location}</span>
                                        <span>Compensation: {job.salary}</span>
                                        <span className="font-semibold text-slate-700">
                                            {(appsByJob[job.jobId!] || []).length} applicants
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 w-full md:w-auto">
                                    <Button 
                                        variant="secondary"
                                        onClick={() => handleBulkAction(job.jobId!, 'Applied', 'Shortlisted')}
                                        className="text-xs py-1.5 px-3"
                                    >
                                        Shortlist all applied
                                    </Button>
                                    <Button 
                                        variant="outline"
                                        onClick={() => setExpandedJobId(expandedJobId === job.jobId ? null : job.jobId!)}
                                        className="text-xs py-1.5 px-3 flex items-center gap-1"
                                    >
                                        <span>{expandedJobId === job.jobId ? 'Close pipeline' : 'View candidates'}</span>
                                        {expandedJobId === job.jobId ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                    </Button>
                                </div>
                            </div>

                            {/* Expanded Pipeline */}
                            {expandedJobId === job.jobId && (
                                <div className="p-6 border-t border-slate-200 bg-slate-50/50 space-y-4">
                                    <div className="flex flex-col sm:flex-row justify-between gap-3 items-center">
                                        <div className="relative flex-1 w-full">
                                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                            <input 
                                                type="text" 
                                                placeholder="Filter candidates by name or email..."
                                                value={searchTerm}
                                                onChange={e => setSearchTerm(e.target.value)}
                                                className="w-full pl-10 pr-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                                            />
                                        </div>
                                        <div className="flex items-center gap-2 self-end sm:self-auto">
                                            <Button 
                                                variant="secondary"
                                                onClick={() => handleDownloadCSV(job.jobId!)}
                                                className="text-xs py-1.5 px-3 flex items-center gap-1.5"
                                            >
                                                <Download className="w-3.5 h-3.5" />
                                                <span>Export CSV</span>
                                            </Button>
                                            <Button 
                                                variant="outline"
                                                onClick={() => handleSelectAll(job.jobId!)}
                                                className="text-xs py-1.5 px-3"
                                            >
                                                {filteredApps(job.jobId!).every(id => selectedApps.includes(id.applicationId!)) ? 'Deselect all' : 'Select all'}
                                            </Button>
                                        </div>
                                    </div>

                                    {/* Bulk action toolbar */}
                                    {selectedApps.length > 0 && (
                                        <div className="bg-slate-900 text-white p-3 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
                                            <div className="flex items-center gap-2">
                                                <span className="bg-blue-600 px-2.5 py-0.5 rounded-full font-bold">{selectedApps.length}</span>
                                                <span className="font-semibold text-slate-300">Selected candidates:</span>
                                            </div>
                                            <div className="flex flex-wrap gap-1.5">
                                                <button onClick={() => handleBulkStatusChange('Shortlisted')} className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 rounded-lg font-medium">Shortlist</button>
                                                <button onClick={() => { setActionType('Test'); setActioningAppId('BULK'); }} className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium">Assign test</button>
                                                <button onClick={() => { setActionType('Interview'); setActioningAppId('BULK'); }} className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium">Interview</button>
                                                <button onClick={() => { setActionType('Verification'); setActioningAppId('BULK'); }} className="px-2.5 py-1 bg-teal-600 hover:bg-teal-700 rounded-lg font-medium">Verify docs</button>
                                                <button onClick={() => { setActionType('Offer'); setActioningAppId('BULK'); }} className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 rounded-lg font-medium">Send offer</button>
                                                <button onClick={() => handleBulkStatusChange('Rejected')} className="px-2.5 py-1 bg-red-600 hover:bg-red-700 rounded-lg font-medium">Reject</button>
                                                <button onClick={() => setSelectedApps([])} className="px-2 py-1 text-slate-400 hover:text-white">Cancel</button>
                                            </div>
                                        </div>
                                    )}

                                    {actioningAppId === 'BULK' && (
                                        <div className="bg-blue-50/70 border border-blue-200 p-4 rounded-xl space-y-3">
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="font-bold text-blue-900">Bulk assign {actionType} to {selectedApps.length} candidates</span>
                                                <button onClick={() => setActioningAppId(null)} className="text-slate-400 hover:text-slate-600">
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                            <div className="flex gap-2">
                                                <input 
                                                    type="text" 
                                                    placeholder={`Paste ${actionType} URL for all selected...`}
                                                    value={actionLink}
                                                    onChange={e => setActionLink(e.target.value)}
                                                    className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-blue-600"
                                                />
                                                <Button variant="primary" onClick={handleBulkAssign} className="text-xs">
                                                    Confirm assignment
                                                </Button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Candidates list */}
                                    <div className="space-y-2">
                                        {filteredApps(job.jobId!).length === 0 ? (
                                            <div className="text-center py-10 bg-white rounded-xl border border-slate-200 text-slate-400">
                                                <p className="text-xs italic">No candidates found matching the selected stage.</p>
                                            </div>
                                        ) : (
                                            filteredApps(job.jobId!).map(app => (
                                                <div 
                                                    key={app.applicationId} 
                                                    className={`bg-white p-4 rounded-xl border flex flex-col md:flex-row justify-between items-start md:items-center gap-4 transition-all ${
                                                        selectedApps.includes(app.applicationId!) ? 'border-blue-500 bg-blue-50/20' : 'border-slate-200'
                                                    }`}
                                                >
                                                    <div className="flex items-start gap-3">
                                                        <div className="flex items-center h-8">
                                                            <input 
                                                                type="checkbox" 
                                                                checked={selectedApps.includes(app.applicationId!)}
                                                                onChange={() => handleSelectApp(app.applicationId!)}
                                                                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                                                            />
                                                        </div>
                                                        <div className="w-9 h-9 bg-slate-100 rounded-lg flex items-center justify-center font-bold text-slate-700 text-xs">
                                                            {(app.name || (app as any).candidateName || 'A').charAt(0)}
                                                        </div>
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-bold text-slate-900 text-xs">{app.name}</span>
                                                                <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border ${
                                                                    app.status === 'Selected' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                                    app.status === 'Rejected' ? 'bg-red-50 text-red-700 border-red-200' :
                                                                    'bg-blue-50 text-blue-700 border-blue-200'
                                                                }`}>
                                                                    {app.status}
                                                                </span>
                                                            </div>
                                                            <p className="text-[11px] text-slate-500 mt-0.5">{app.email}</p>
                                                            {app.resumeURL && (
                                                                <a href={app.resumeURL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 mt-1 text-[11px] font-medium text-blue-600 hover:underline">
                                                                    <span>View candidate resume</span>
                                                                    <ArrowRight className="w-3 h-3" />
                                                                </a>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col md:items-end gap-2 w-full md:w-auto">
                                                        {actioningAppId === app.applicationId ? (
                                                            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 w-full md:w-72">
                                                                <p className="text-[11px] font-semibold text-slate-700">Assign {actionType} link</p>
                                                                <input 
                                                                    type="text" 
                                                                    placeholder={`Paste ${actionType} URL...`}
                                                                    value={actionLink}
                                                                    onChange={e => setActionLink(e.target.value)}
                                                                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-600"
                                                                />
                                                                <div className="flex gap-2">
                                                                    <Button 
                                                                        variant="primary"
                                                                        onClick={submitAction} 
                                                                        disabled={loading || !actionLink}
                                                                        className="flex-1 text-xs py-1"
                                                                    >
                                                                        {loading ? 'Submitting...' : 'Confirm'}
                                                                    </Button>
                                                                    <Button 
                                                                        variant="secondary"
                                                                        onClick={() => { setActioningAppId(null); setActionLink(''); }} 
                                                                        className="text-xs py-1"
                                                                    >
                                                                        Cancel
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="flex items-center gap-2">
                                                                {app.finalStatus !== 'Offer Accepted' && app.finalStatus !== 'Offer Rejected' && (
                                                                    <Button 
                                                                        variant="primary"
                                                                        onClick={() => processNextStep(app)}
                                                                        className="text-xs py-1.5 px-3 flex items-center gap-1"
                                                                    >
                                                                        <span>
                                                                            {app.status === 'Applied' ? 'Shortlist' : 
                                                                             app.status === 'Shortlisted' ? 'Assign test' :
                                                                             app.status === 'Test Assigned' || app.status === 'Test Completed' ? 'Interview' :
                                                                             app.status === 'Interview' ? 'Verify docs' :
                                                                             app.status === 'Document Verification' || app.status === 'Onboarding Complete' ? 'Send offer' :
                                                                             app.finalStatus === 'Offer Sent' ? 'Update offer' :
                                                                             app.status === 'Selected' && !app.finalStatus ? 'Send offer' :
                                                                             app.status === 'Selected' ? 'Complete' :
                                                                             'Next stage'}
                                                                        </span>
                                                                        <ArrowRight className="w-3 h-3" />
                                                                    </Button>
                                                                )}
                                                                {app.status !== 'Selected' && app.status !== 'Rejected' && (
                                                                    <button 
                                                                        onClick={() => updateApplicationStatus(app.applicationId!, 'Rejected')}
                                                                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg border border-slate-200 transition-colors"
                                                                        title="Reject candidate"
                                                                    >
                                                                        <XCircle className="w-4 h-4" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))
                )}
            </div>

            {/* Create Job Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-xl w-full p-6 md:p-8">
                        <div className="flex justify-between items-center mb-6 pb-3 border-b border-slate-100">
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">Post new job opening</h2>
                                <p className="text-xs text-slate-500">Publish a job opportunity to the Sentinel Workday board.</p>
                            </div>
                            <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-700">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleCreateJob} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Job title <span className="text-red-500">*</span></label>
                                    <input required value={title} onChange={e => setTitle(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600" placeholder="e.g. Senior Frontend Engineer" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Location <span className="text-red-500">*</span></label>
                                    <input required value={location} onChange={e => setLocation(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600" placeholder="Remote / Bengaluru / Hybrid" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Compensation package <span className="text-red-500">*</span></label>
                                    <input required value={salary} onChange={e => setSalary(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600" placeholder="₹12,00,000 - ₹18,00,000" />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Employment type</label>
                                    <select value={type} onChange={e => setType(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600">
                                        <option>Full-time</option><option>Part-time</option><option>Contract</option><option>Internship</option>
                                    </select>
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Key requirements (comma-separated)</label>
                                    <input required value={requirements} onChange={e => setRequirements(e.target.value)} className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600" placeholder="React, TypeScript, Next.js, Node.js" />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Job description <span className="text-red-500">*</span></label>
                                    <textarea required value={description} onChange={e => setDescription(e.target.value)} rows={4} className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none" placeholder="Provide overview of duties, qualifications, and role specifics..." />
                                </div>
                            </div>
                            <div className="pt-2 flex justify-end gap-2">
                                <Button variant="secondary" type="button" onClick={() => setShowCreateModal(false)} className="text-xs">
                                    Cancel
                                </Button>
                                <Button variant="primary" type="submit" disabled={loading} className="text-xs">
                                    {loading ? 'Publishing...' : 'Publish job opening'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
