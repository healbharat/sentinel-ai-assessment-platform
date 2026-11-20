import React, { useState, useEffect } from 'react';
import { 
    getCompanies, updateCompanyVerification, getAllApplications, 
    getJobs, assignAssessment, updateTestResult, assignInterview, 
    markInterviewResult, assignOnboarding, approveOnboarding, 
    sendOfferLetter, createAnnouncement, getAllTickets, replyToTicket, 
    forceUpdateApplicationStatus, Company, Application, Job, Ticket 
} from '../../services/workdayService';
import { Button } from '../../components/ui/Button';
import { 
    Building2, Briefcase, FileText, Bell, 
    MessageSquare, CheckCircle2, XCircle, Send, 
    ShieldCheck, AlertCircle 
} from 'lucide-react';

export const AdminPanel: React.FC = () => {
    const [companies, setCompanies] = useState<Company[]>([]);
    const [applications, setApplications] = useState<Application[]>([]);
    const [activeTab, setActiveTab] = useState<'companies' | 'applications' | 'jobs' | 'announcements' | 'tickets'>('companies');
    const [jobs, setJobs] = useState<Job[]>([]);
    
    const [activeActionId, setActiveActionId] = useState<string | null>(null);
    const [actionType, setActionType] = useState<string>('');
    const [inputValue, setInputValue] = useState('');

    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [annTitle, setAnnTitle] = useState('');
    const [annContent, setAnnContent] = useState('');
    const [replyTicketId, setReplyTicketId] = useState<string | null>(null);
    const [replyMsg, setReplyMsg] = useState('');

    const loadData = async () => {
        const comps = await getCompanies();
        setCompanies(comps);
        const apps = await getAllApplications();
        setApplications(apps);
        const allJobs = await getJobs();
        setJobs(allJobs);
        const allTickets = await getAllTickets();
        setTickets(allTickets);
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleVerify = async (companyId: string, currentStatus: boolean) => {
        await updateCompanyVerification(companyId, !currentStatus);
        await loadData();
    };

    const handleAction = async (appId: string, currentActionType?: string) => {
        const typeToUse = currentActionType || actionType;
        if (!inputValue && typeToUse !== 'approve_docs' && !typeToUse.startsWith('mark_interview')) return;
        
        switch (typeToUse) {
            case 'assign_test': await assignAssessment(appId, inputValue); break;
            case 'update_score': await updateTestResult(appId, Number(inputValue)); break;
            case 'assign_interview': await assignInterview(appId, inputValue); break;
            case 'mark_interview_selected': await markInterviewResult(appId, 'Selected'); break;
            case 'mark_interview_rejected': await markInterviewResult(appId, 'Rejected'); break;
            case 'assign_onboarding': await assignOnboarding(appId, inputValue); break;
            case 'approve_docs': await approveOnboarding(appId); break;
            case 'send_offer': await sendOfferLetter(appId, inputValue); break;
            case 'force_status': await forceUpdateApplicationStatus(appId, inputValue); break;
        }
        
        setActiveActionId(null);
        setActionType('');
        setInputValue('');
        await loadData();
    };

    const handleCreateAnnouncement = async (e: React.FormEvent) => {
        e.preventDefault();
        if(!annTitle || !annContent) return;
        await createAnnouncement({ title: annTitle, content: annContent });
        setAnnTitle('');
        setAnnContent('');
        alert('Announcement created successfully.');
    };

    const handleReplyTicket = async (ticketId: string) => {
        if(!replyMsg) return;
        await replyToTicket(ticketId, replyMsg);
        setReplyTicketId(null);
        setReplyMsg('');
        await loadData();
    };

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Workday administration</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Global oversight of employers, active listings, cross-tenant applications, and support tickets.</p>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="bg-white p-1 rounded-xl border border-slate-200 shadow-xs flex overflow-x-auto gap-1">
                <button
                    onClick={() => setActiveTab('companies')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                        activeTab === 'companies' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Companies ({companies.length})</span>
                </button>
                <button
                    onClick={() => setActiveTab('jobs')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                        activeTab === 'jobs' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                >
                    <Briefcase className="w-3.5 h-3.5" />
                    <span>Active jobs ({jobs.length})</span>
                </button>
                <button
                    onClick={() => setActiveTab('applications')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                        activeTab === 'applications' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Global applications ({applications.length})</span>
                </button>
                <button
                    onClick={() => setActiveTab('announcements')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                        activeTab === 'announcements' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Announcements</span>
                </button>
                <button
                    onClick={() => setActiveTab('tickets')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                        activeTab === 'tickets' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Support tickets ({tickets.filter(t => t.status === 'Open').length} open)</span>
                </button>
            </div>

            {/* Tab Panels */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                {activeTab === 'companies' && (
                    <div className="p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-base font-bold text-slate-900">Registered employer accounts</h2>
                            <span className="text-xs text-slate-500">{companies.length} employers</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                                    <tr>
                                        <th className="px-6 py-3.5">Company name</th>
                                        <th className="px-6 py-3.5">Email address</th>
                                        <th className="px-6 py-3.5">Verification status</th>
                                        <th className="px-6 py-3.5 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {companies.map(c => (
                                        <tr key={c.companyId} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="px-6 py-4 font-semibold text-slate-900 flex items-center gap-2">
                                                <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center font-bold text-xs">
                                                    {(c.name || 'C').charAt(0)}
                                                </div>
                                                <span>{c.name || 'Candidate'}</span>
                                            </td>
                                            <td className="px-6 py-4 text-slate-600">{c.email}</td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                                    c.verified ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-amber-50 text-amber-700 border-amber-200'
                                                }`}>
                                                    {c.verified ? 'Verified' : 'Pending review'}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                <Button
                                                    variant={c.verified ? 'danger' : 'primary'}
                                                    onClick={() => handleVerify(c.companyId, c.verified)}
                                                    className="text-xs py-1.5 px-3"
                                                >
                                                    {c.verified ? 'Revoke verification' : 'Verify company'}
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                    {companies.length === 0 && (
                                        <tr><td colSpan={4} className="px-6 py-8 text-center text-xs text-slate-400">No companies registered yet.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === 'applications' && (
                    <div className="p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-base font-bold text-slate-900">Global applicant pipeline</h2>
                            <span className="text-xs text-slate-500">{applications.length} applications recorded</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                                    <tr>
                                        <th className="px-6 py-3.5">Candidate name</th>
                                        <th className="px-6 py-3.5">Role & organization</th>
                                        <th className="px-6 py-3.5">Stage status</th>
                                        <th className="px-6 py-3.5">Submission date</th>
                                        <th className="px-6 py-3.5 text-right">Administrative override</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {applications.map(app => (
                                        <tr key={app.applicationId} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="px-6 py-4 font-semibold text-slate-900">{app.name}</td>
                                            <td className="px-6 py-4">
                                                <div className="font-semibold text-slate-900">{app.jobTitle}</div>
                                                <div className="text-[11px] text-slate-500">{app.companyName}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                                    app.status === 'Applied' ? 'bg-amber-50 text-amber-700 border-amber-200' : 
                                                    app.status === 'Shortlisted' ? 'bg-sky-50 text-sky-700 border-sky-200' : 
                                                    app.status === 'Test Assigned' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                                                    app.status === 'Test Completed' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                    app.status === 'Interview' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                                                    app.status === 'Selected' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                    app.status === 'Onboarding Complete' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                    'bg-red-50 text-red-700 border-red-200'}`}>
                                                    {app.finalStatus === 'Offer Sent' ? 'Offer extended' : app.status}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 text-slate-500">
                                                {app.appliedAt?.toDate ? app.appliedAt.toDate().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A'}
                                            </td>
                                            <td className="px-6 py-4 text-right">
                                                {activeActionId === app.applicationId ? (
                                                    <div className="flex flex-col space-y-2 max-w-[200px] ml-auto">
                                                        {(actionType === 'assign_test' || actionType === 'assign_interview' || actionType === 'assign_onboarding' || actionType === 'send_offer') && (
                                                            <input type="text" placeholder={actionType === 'send_offer' ? "Offer Letter URL" : "Paste Link"} value={inputValue} onChange={e => setInputValue(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-600" />
                                                        )}
                                                        {actionType === 'update_score' && (
                                                            <input type="number" placeholder="Enter score" value={inputValue} onChange={e => setInputValue(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-600" />
                                                        )}
                                                        {actionType === 'force_status' && (
                                                            <select value={inputValue} onChange={e => setInputValue(e.target.value)} className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-600">
                                                                <option value="">Select status...</option>
                                                                <option value="Applied">Applied</option>
                                                                <option value="Shortlisted">Shortlisted</option>
                                                                <option value="Test Assigned">Test Assigned</option>
                                                                <option value="Test Completed">Test Completed</option>
                                                                <option value="Interview">Interview</option>
                                                                <option value="Selected">Selected</option>
                                                                <option value="Rejected">Rejected</option>
                                                                <option value="Onboarding Complete">Onboarding Complete</option>
                                                            </select>
                                                        )}
                                                        <div className="flex space-x-2">
                                                            <Button variant="primary" onClick={() => handleAction(app.applicationId!)} className="text-xs py-1 px-2.5">Submit</Button>
                                                            <Button variant="secondary" onClick={() => { setActiveActionId(null); setActionType(''); setInputValue(''); }} className="text-xs py-1 px-2.5">Cancel</Button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5 justify-end">
                                                        {app.status === 'Applied' && (
                                                            <Button variant="secondary" onClick={() => {setActiveActionId(app.applicationId!); setActionType('assign_test');}} className="text-xs py-1 px-2">Assign test</Button>
                                                        )}
                                                        {app.status === 'Test Assigned' && (
                                                            <Button variant="secondary" onClick={() => {setActiveActionId(app.applicationId!); setActionType('update_score');}} className="text-xs py-1 px-2">Update score</Button>
                                                        )}
                                                        {app.status === 'Test Completed' && (
                                                            <Button variant="secondary" onClick={() => {setActiveActionId(app.applicationId!); setActionType('assign_interview');}} className="text-xs py-1 px-2">Interview</Button>
                                                        )}
                                                        {app.status === 'Interview' && (
                                                            <>
                                                                <Button variant="teal" onClick={() => {handleAction(app.applicationId!, 'mark_interview_selected');}} className="text-xs py-1 px-2">Pass</Button>
                                                                <Button variant="danger" onClick={() => {handleAction(app.applicationId!, 'mark_interview_rejected');}} className="text-xs py-1 px-2">Reject</Button>
                                                            </>
                                                        )}
                                                        {app.status === 'Selected' && !app.onboarding?.assigned && (
                                                            <Button variant="secondary" onClick={() => {setActiveActionId(app.applicationId!); setActionType('assign_onboarding');}} className="text-xs py-1 px-2">Assign docs</Button>
                                                        )}
                                                        {app.status === 'Selected' && app.onboarding?.assigned && app.onboarding?.status === 'Pending' && (
                                                            <Button variant="teal" onClick={() => {handleAction(app.applicationId!, 'approve_docs');}} className="text-xs py-1 px-2">Approve docs</Button>
                                                        )}
                                                        {(app.status === 'Onboarding Complete' || app.status === 'Selected') && app.finalStatus !== 'Offer Sent' && (
                                                            <Button variant="primary" onClick={() => {setActiveActionId(app.applicationId!); setActionType('send_offer');}} className="text-xs py-1 px-2">Send offer</Button>
                                                        )}
                                                        <Button variant="outline" onClick={() => {setActiveActionId(app.applicationId!); setActionType('force_status');}} className="text-xs py-1 px-2">Override</Button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                    {applications.length === 0 && (
                                        <tr><td colSpan={5} className="px-6 py-8 text-center text-xs text-slate-400">No applications recorded yet.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === 'jobs' && (
                    <div className="p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-base font-bold text-slate-900">Active platform job listings</h2>
                            <span className="text-xs text-slate-500">{jobs.length} total openings</span>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                                    <tr>
                                        <th className="px-6 py-3.5">Job title & salary</th>
                                        <th className="px-6 py-3.5">Posted by</th>
                                        <th className="px-6 py-3.5">Location & type</th>
                                        <th className="px-6 py-3.5 text-right">Listing date</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {jobs.map(job => (
                                        <tr key={job.jobId} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="font-semibold text-slate-900">{job.title}</div>
                                                <div className="text-[11px] text-blue-600 font-medium">{job.salary}</div>
                                            </td>
                                            <td className="px-6 py-4 text-slate-600">{job.companyName}</td>
                                            <td className="px-6 py-4">
                                                <div className="text-slate-800">{job.location}</div>
                                                <div className="text-[10px] text-slate-400 uppercase">{job.type}</div>
                                            </td>
                                            <td className="px-6 py-4 text-slate-500 text-right">
                                                {job.postedAt?.toDate ? job.postedAt.toDate().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'N/A'}
                                            </td>
                                        </tr>
                                    ))}
                                    {jobs.length === 0 && (
                                        <tr><td colSpan={4} className="px-6 py-8 text-center text-xs text-slate-400">No jobs posted globally yet.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {activeTab === 'announcements' && (
                    <div className="p-6">
                        <div className="max-w-xl">
                            <h2 className="text-base font-bold text-slate-900 mb-1">Create platform announcement</h2>
                            <p className="text-xs text-slate-500 mb-6">Dispatches a notification to all candidate and employer dashboards.</p>
                            <form onSubmit={handleCreateAnnouncement} className="space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Announcement title <span className="text-red-500">*</span></label>
                                    <input 
                                        type="text" 
                                        value={annTitle} 
                                        onChange={e => setAnnTitle(e.target.value)} 
                                        required 
                                        className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600" 
                                        placeholder="e.g. Scheduled Platform Maintenance Window"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Announcement content <span className="text-red-500">*</span></label>
                                    <textarea 
                                        value={annContent} 
                                        onChange={e => setAnnContent(e.target.value)} 
                                        required 
                                        rows={4} 
                                        className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-none"
                                        placeholder="Enter the full text of the announcement..."
                                    />
                                </div>
                                <Button type="submit" variant="primary" className="text-xs">
                                    Publish announcement
                                </Button>
                            </form>
                        </div>
                    </div>
                )}

                {activeTab === 'tickets' && (
                    <div className="p-6">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-base font-bold text-slate-900">User support tickets</h2>
                            <span className="text-xs text-slate-500">{tickets.length} total tickets</span>
                        </div>
                        <div className="space-y-3">
                            {tickets.map(ticket => (
                                <div key={ticket.ticketId} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                                    <div className="flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            <span className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded-full border ${
                                                ticket.status === 'Open' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-100 text-slate-600 border-slate-200'
                                            }`}>
                                                {ticket.status}
                                            </span>
                                            <span className="text-[11px] text-slate-500">User: {ticket.userId}</span>
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-800 leading-relaxed font-medium">{ticket.message}</p>
                                    
                                    {ticket.status === 'Open' && replyTicketId !== ticket.ticketId && (
                                        <button 
                                            onClick={() => setReplyTicketId(ticket.ticketId!)} 
                                            className="text-xs font-semibold text-blue-600 hover:underline"
                                        >
                                            Reply to ticket
                                        </button>
                                    )}
                                    
                                    {replyTicketId === ticket.ticketId && (
                                        <div className="flex gap-2 pt-2">
                                            <input 
                                                type="text" 
                                                value={replyMsg} 
                                                onChange={e => setReplyMsg(e.target.value)} 
                                                placeholder="Type your response..." 
                                                className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600" 
                                            />
                                            <Button variant="primary" onClick={() => handleReplyTicket(ticket.ticketId!)} className="text-xs py-1 px-3">
                                                Send
                                            </Button>
                                            <Button variant="secondary" onClick={() => setReplyTicketId(null)} className="text-xs py-1 px-3">
                                                Cancel
                                            </Button>
                                        </div>
                                    )}

                                    {ticket.reply && (
                                        <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-lg text-xs text-blue-900">
                                            <span className="font-semibold block text-[10px] text-blue-700 uppercase mb-0.5">Admin response:</span>
                                            {ticket.reply}
                                        </div>
                                    )}
                                </div>
                            ))}
                            {tickets.length === 0 && <p className="text-xs text-slate-400 py-6 text-center italic">No support tickets found.</p>}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
