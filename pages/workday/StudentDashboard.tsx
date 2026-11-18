import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useWorkdayAuth } from '../../contexts/WorkdayAuthContext';
import { 
    saveUserProfile, 
    subscribeToApplicationsForStudent, 
    subscribeToAnnouncements, 
    subscribeToTickets, 
    createTicket, 
    respondToOffer, 
    Application, 
    Announcement, 
    Ticket 
} from '../../services/workdayService';
import { 
    X, Download, ExternalLink, CheckCircle2, MessageCircle, 
    Bell, Send, Calendar, User, Briefcase, ShieldCheck, 
    Code2, HelpCircle, ArrowRight, Clock, AlertCircle
} from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const StudentDashboard: React.FC = () => {
    const { user, profile, refreshProfile } = useWorkdayAuth();
    const [phone, setPhone] = useState(profile?.phone || '');
    const [skills, setSkills] = useState(profile?.skills?.join(', ') || '');
    const [education, setEducation] = useState(profile?.education || '');
    const [resumeLink, setResumeLink] = useState(profile?.resumeURL || '');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [applications, setApplications] = useState<Application[]>([]);
    const [announcements, setAnnouncements] = useState<Announcement[]>([]);
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [ticketMsg, setTicketMsg] = useState('');
    const [selectedOffer, setSelectedOffer] = useState<Application | null>(null);
    const [activeSupportTab, setActiveSupportTab] = useState<'tickets' | 'chatbot'>('tickets');
    const [chatbotMessages, setChatbotMessages] = useState<{sender: 'user' | 'ai', text: string}[]>([
        {sender: 'ai', text: 'Hello! I am Sentinel AI. How can I help you today? You can ask me about assessments, interviews, or profile updates.'}
    ]);
    const [chatbotInput, setChatbotInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);

    useEffect(() => {
        if (profile) {
            setPhone(profile.phone || '');
            setSkills(profile.skills?.join(', ') || '');
            setEducation(profile.education || '');
            setResumeLink(profile.resumeURL || '');
        }
        if (user) {
            const unsubApps = subscribeToApplicationsForStudent(user.uid, setApplications);
            const unsubTickets = subscribeToTickets(user.uid, setTickets);
            const unsubAnns = subscribeToAnnouncements(setAnnouncements);
            return () => { unsubApps(); unsubTickets(); unsubAnns(); };
        }
    }, [profile, user]);

    const handleCreateTicket = async (e: React.FormEvent) => {
        e.preventDefault();
        if(!ticketMsg.trim() || !user) return;
        await createTicket(user.uid, ticketMsg);
        setTicketMsg('');
    };

    const handleChatbotSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if(!chatbotInput.trim()) return;

        const userMsg = chatbotInput.trim();
        setChatbotMessages(prev => [...prev, {sender: 'user', text: userMsg}]);
        setChatbotInput('');
        setIsTyping(true);

        setTimeout(() => {
            let aiResponse = "I'm not sure about that. Would you like to create a support ticket for our human team?";
            const msg = userMsg.toLowerCase();

            if (msg.includes('assessment') || msg.includes('test')) {
                aiResponse = "Assessments are assigned by companies. Once assigned, you'll see a 'Start Assessment' button in your Application History.";
            } else if (msg.includes('interview')) {
                aiResponse = "Interviews can be scheduled once you are shortlisted. Look for the 'Select Interview Slot' button in your dashboard.";
            } else if (msg.includes('profile') || msg.includes('resume')) {
                aiResponse = "You can update your phone, skills, and resume link in the 'My Profile' section at the top of this dashboard.";
            } else if (msg.includes('offer')) {
                aiResponse = "If a company sends you an offer, a 'Review Offer' button will appear in your applications table. You can then accept or decline it.";
            } else if (msg.includes('hello') || msg.includes('hi')) {
                aiResponse = "Hello! I'm Sentinel AI. I can guide you through the assessment and hiring process. What's on your mind?";
            }

            setChatbotMessages(prev => [...prev, {sender: 'ai', text: aiResponse}]);
            setIsTyping(false);
        }, 800);
    };

    const handleOfferResponse = async (response: 'Accepted' | 'Rejected') => {
        if (!selectedOffer) return;
        setLoading(true);
        try {
            await respondToOffer(selectedOffer.applicationId!, response);
            setSelectedOffer(null);
            setMessage(`Offer ${response.toLowerCase()} successfully.`);
        } catch (err) {
            console.error(err);
            setMessage('Error processing offer response.');
        } finally {
            setLoading(false);
        }
    };

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setMessage('');

        try {
            await saveUserProfile(user.uid, {
                phone,
                skills: skills.split(',').map(s => s.trim()),
                education,
                resumeURL: resumeLink
            });
            await refreshProfile();
            setMessage('Profile updated successfully.');
        } catch (err: any) {
            setMessage('Error: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Header info */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">Student dashboard</h1>
                    <p className="text-xs text-slate-500 mt-0.5">Manage your profile, monitor active applications, and complete onboarding tasks.</p>
                </div>
                <Link to="/workday/jobs">
                    <Button variant="primary" className="text-xs flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5" />
                        <span>Explore job openings</span>
                    </Button>
                </Link>
            </div>

            {/* Quick Actions / Onboarding Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Link to={user ? `/verify-docs/${user.uid}` : '#'} className="block group">
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:border-teal-400 hover:shadow-sm transition-all h-full flex flex-col justify-between">
                        <div>
                            <div className="w-10 h-10 bg-teal-50 border border-teal-200 text-teal-700 rounded-xl flex items-center justify-center mb-4">
                                <ShieldCheck className="w-5 h-5" />
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 mb-1">Verify documents</h3>
                            <p className="text-xs text-slate-500 leading-relaxed">Securely upload identity and academic credentials for employer verification.</p>
                        </div>
                        <div className="pt-4 flex items-center gap-1 text-xs font-semibold text-teal-700 group-hover:translate-x-0.5 transition-transform">
                            <span>Open verification</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                    </div>
                </Link>

                <Link to="/submit-task" className="block group">
                    <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:border-purple-400 hover:shadow-sm transition-all h-full flex flex-col justify-between">
                        <div>
                            <div className="w-10 h-10 bg-purple-50 border border-purple-200 text-purple-700 rounded-xl flex items-center justify-center mb-4">
                                <Code2 className="w-5 h-5" />
                            </div>
                            <h3 className="text-sm font-bold text-slate-900 mb-1">Submit interview tasks</h3>
                            <p className="text-xs text-slate-500 leading-relaxed">Submit live project links and code repositories for evaluation.</p>
                        </div>
                        <div className="pt-4 flex items-center gap-1 text-xs font-semibold text-purple-700 group-hover:translate-x-0.5 transition-transform">
                            <span>Submit project</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </div>
                    </div>
                </Link>

                <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                    <div>
                        <div className="w-10 h-10 bg-amber-50 border border-amber-200 text-amber-700 rounded-xl flex items-center justify-center mb-4">
                            <Calendar className="w-5 h-5" />
                        </div>
                        <h3 className="text-sm font-bold text-slate-900 mb-1">Assessments & interviews</h3>
                        <p className="text-xs text-slate-500 leading-relaxed">Stay updated with assigned test links and reserved interview appointment slots.</p>
                    </div>
                    <div className="pt-4 text-xs font-medium text-slate-400">
                        See active stages below
                    </div>
                </div>
            </div>

            {/* Profile Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
                            <User className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Personal profile & resume</h2>
                            <p className="text-xs text-slate-500">Keep your candidate profile updated for hiring teams.</p>
                        </div>
                    </div>
                </div>
                
                {message && (
                    <div className={`mb-4 p-3 rounded-xl text-xs font-medium border flex items-center gap-2 ${
                        message.startsWith('Error') ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}>
                        <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                        <span>{message}</span>
                    </div>
                )}
                
                <form onSubmit={handleUpdateProfile} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Full name</label>
                            <input 
                                type="text" 
                                disabled 
                                value={profile?.name || ''} 
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-500 cursor-not-allowed" 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Email address</label>
                            <input 
                                type="text" 
                                disabled 
                                value={profile?.email || ''} 
                                className="w-full bg-slate-50 border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-500 cursor-not-allowed" 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Phone number</label>
                            <input 
                                type="tel" 
                                value={phone} 
                                onChange={(e) => setPhone(e.target.value)} 
                                placeholder="+91 98765 43210" 
                                className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600" 
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Highest education</label>
                            <input 
                                type="text" 
                                value={education} 
                                onChange={(e) => setEducation(e.target.value)} 
                                placeholder="B.Tech Computer Science" 
                                className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600" 
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Skills (comma-separated)</label>
                            <input 
                                type="text" 
                                value={skills} 
                                onChange={(e) => setSkills(e.target.value)} 
                                placeholder="React, TypeScript, Python, SQL" 
                                className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600" 
                            />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Resume URL (Google Drive / public link)</label>
                            <input 
                                type="url" 
                                value={resumeLink} 
                                onChange={(e) => setResumeLink(e.target.value)}
                                placeholder="https://drive.google.com/..." 
                                className="w-full bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                            />
                            {profile?.resumeURL && (
                                <div className="mt-2 flex items-center gap-1.5 text-xs text-blue-600">
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <a href={profile.resumeURL} target="_blank" rel="noreferrer" className="hover:underline truncate max-w-sm">
                                        {profile.resumeURL}
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>
                    <div className="pt-2">
                        <Button type="submit" variant="primary" disabled={loading} className="text-xs">
                            {loading ? 'Saving...' : 'Save profile changes'}
                        </Button>
                    </div>
                </form>
            </div>

            {/* Applications History Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="p-6 border-b border-slate-200 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
                            <Briefcase className="w-4 h-4" />
                        </div>
                        <div>
                            <h2 className="text-base font-bold text-slate-900">Application history</h2>
                            <p className="text-xs text-slate-500">Track current status and direct action items for submitted job applications.</p>
                        </div>
                    </div>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full border border-slate-200">
                        {applications.length} applications
                    </span>
                </div>
                
                {applications.length === 0 ? (
                    <div className="text-center py-12 px-4 text-slate-400">
                        <Briefcase className="w-10 h-10 mx-auto mb-2 opacity-30 text-slate-400" />
                        <p className="text-xs font-medium">No job applications submitted yet.</p>
                        <p className="text-[11px] text-slate-400 mt-1">Browse open roles and submit your application to get started.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                                <tr>
                                    <th className="px-6 py-3.5">Job role</th>
                                    <th className="px-6 py-3.5">Company</th>
                                    <th className="px-6 py-3.5">Application status</th>
                                    <th className="px-6 py-3.5">Applied date</th>
                                    <th className="px-6 py-3.5 text-right">Required action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {applications.map(app => (
                                    <tr key={app.applicationId} className="hover:bg-slate-50/60 transition-colors">
                                        <td className="px-6 py-4 font-bold text-slate-900">{app.jobTitle || 'Role'}</td>
                                        <td className="px-6 py-4 text-slate-600">{app.companyName || 'Company'}</td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                                app.finalStatus === 'Offer Accepted' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                app.finalStatus === 'Offer Rejected' ? 'bg-red-50 text-red-700 border-red-200' :
                                                app.status === 'Applied' ? 'bg-amber-50 text-amber-700 border-amber-200' : 
                                                app.status === 'Shortlisted' ? 'bg-sky-50 text-sky-700 border-sky-200' : 
                                                app.status === 'Test Assigned' ? 'bg-purple-50 text-purple-700 border-purple-200' :
                                                app.status === 'Test Completed' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                                                app.status === 'Interview' ? 'bg-indigo-50 text-indigo-700 border-indigo-200' :
                                                app.status === 'Document Verification' ? 'bg-teal-50 text-teal-700 border-teal-200' :
                                                app.status === 'Selected' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                app.status === 'Onboarding Complete' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                                'bg-red-50 text-red-700 border-red-200'}`}>
                                                {app.finalStatus === 'Offer Sent' ? 'Offer extended' : 
                                                 app.finalStatus === 'Offer Accepted' ? 'Offer accepted' :
                                                 app.finalStatus === 'Offer Rejected' ? 'Offer declined' :
                                                 app.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-slate-500">
                                            {app.appliedAt?.toDate ? app.appliedAt.toDate().toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : 'Recent'}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            {app.finalStatus === 'Offer Sent' ? (
                                                <Button 
                                                    variant="primary"
                                                    onClick={() => setSelectedOffer(app)}
                                                    className="text-xs py-1.5 px-3"
                                                >
                                                    Review offer
                                                </Button>
                                            ) : app.finalStatus === 'Offer Accepted' ? (
                                                <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Accepted
                                                </span>
                                            ) : app.finalStatus === 'Offer Rejected' ? (
                                                <span className="text-slate-400">Declined</span>
                                            ) : app.status === 'Test Assigned' && app.assessment?.assigned && app.assessment?.status === 'Pending' ? (
                                                <a 
                                                    href={app.assessment.testLink} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer" 
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors"
                                                >
                                                    <span>Start test</span>
                                                    <ArrowRight className="w-3 h-3" />
                                                </a>
                                            ) : app.status === 'Test Completed' ? (
                                                <span className="text-slate-500 font-medium">Evaluation pending</span>
                                            ) : app.status === 'Interview' && app.interview?.assigned && app.interview?.status === 'Scheduled' ? (
                                                <a 
                                                    href={app.interview.slotLink} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer" 
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors"
                                                >
                                                    <span>Select slot</span>
                                                    <ArrowRight className="w-3 h-3" />
                                                </a>
                                            ) : (app.status === 'Document Verification' || app.status === 'Selected') && app.onboarding?.assigned && app.onboarding?.status === 'Pending' ? (
                                                <a 
                                                    href={app.onboarding.documentLink} 
                                                    target="_blank" 
                                                    rel="noopener noreferrer" 
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold transition-colors"
                                                >
                                                    <span>Upload docs</span>
                                                    <ArrowRight className="w-3 h-3" />
                                                </a>
                                            ) : (
                                                <span className="text-slate-400">-</span>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Support and Announcements Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Announcements Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col">
                    <div className="flex items-center gap-3 mb-4 pb-3 border-b border-slate-100">
                        <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
                            <Bell className="w-4 h-4" />
                        </div>
                        <div>
                            <h3 className="text-sm font-bold text-slate-900">Platform announcements</h3>
                            <p className="text-[11px] text-slate-500">Notice board from administrators and recruiters.</p>
                        </div>
                    </div>
                    <div className="flex-1 space-y-3 max-h-[320px] overflow-y-auto pr-1">
                        {announcements.length === 0 ? (
                            <div className="text-center py-8 text-slate-400">
                                <p className="text-xs italic">No current announcements posted.</p>
                            </div>
                        ) : (
                            announcements.map(ann => (
                                <div key={ann.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200/80">
                                    <div className="flex justify-between items-start mb-1.5">
                                        <h4 className="font-semibold text-slate-900 text-xs">{ann.title}</h4>
                                        <span className="text-[10px] text-slate-400">
                                            {ann.postedAt?.toDate ? ann.postedAt.toDate().toLocaleDateString() : 'Recent'}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-600 leading-relaxed">{ann.content}</p>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Support Tickets / AI Chatbot */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col">
                    <div className="flex items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center">
                                <MessageCircle className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold text-slate-900">Helpdesk & support</h3>
                                <p className="text-[11px] text-slate-500">Submit inquiry tickets or ask the AI assistant.</p>
                            </div>
                        </div>
                        <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 text-xs">
                            <button 
                                onClick={() => setActiveSupportTab('tickets')}
                                className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                                    activeSupportTab === 'tickets' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                Tickets
                            </button>
                            <button 
                                onClick={() => setActiveSupportTab('chatbot')}
                                className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                                    activeSupportTab === 'chatbot' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                                }`}
                            >
                                AI Assistant
                            </button>
                        </div>
                    </div>

                    {activeSupportTab === 'tickets' ? (
                        <>
                            <div className="flex-1 space-y-3 max-h-[260px] overflow-y-auto pr-1 mb-4">
                                {tickets.length === 0 ? (
                                    <div className="text-center py-8 text-slate-400">
                                        <p className="text-xs italic">No support tickets created yet.</p>
                                    </div>
                                ) : (
                                    tickets.map(ticket => (
                                        <div key={ticket.ticketId} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                                            <div className="flex justify-between items-center">
                                                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                                    ticket.status === 'Open' ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-slate-100 text-slate-600 border-slate-200'
                                                }`}>
                                                    {ticket.status}
                                                </span>
                                                <span className="text-[10px] text-slate-400">
                                                    {ticket.createdAt?.toDate ? ticket.createdAt.toDate().toLocaleDateString() : ''}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-800">{ticket.message}</p>
                                            {ticket.reply && (
                                                <div className="p-2.5 bg-blue-50/70 border border-blue-100 rounded-lg text-xs text-blue-900">
                                                    <span className="font-semibold block text-[10px] text-blue-700 uppercase mb-0.5">Response:</span>
                                                    {ticket.reply}
                                                </div>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>

                            <form onSubmit={handleCreateTicket} className="mt-auto">
                                <div className="flex gap-2">
                                    <input 
                                        type="text" 
                                        value={ticketMsg} 
                                        onChange={(e) => setTicketMsg(e.target.value)} 
                                        placeholder="Type issue description..." 
                                        className="flex-1 bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                                    />
                                    <Button 
                                        type="submit" 
                                        variant="primary"
                                        disabled={!ticketMsg.trim()}
                                        className="text-xs py-2 px-3 flex items-center gap-1"
                                    >
                                        <span>Send</span>
                                        <Send className="w-3 h-3" />
                                    </Button>
                                </div>
                            </form>
                        </>
                    ) : (
                        <>
                            <div className="flex-1 space-y-2.5 max-h-[260px] overflow-y-auto pr-1 mb-4">
                                {chatbotMessages.map((msg, i) => (
                                    <div key={i} className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[85%] p-3 rounded-xl text-xs leading-relaxed ${
                                            msg.sender === 'user' 
                                                ? 'bg-blue-600 text-white' 
                                                : 'bg-slate-100 text-slate-800 border border-slate-200'
                                        }`}>
                                            {msg.text}
                                        </div>
                                    </div>
                                ))}
                                {isTyping && (
                                    <div className="flex justify-start">
                                        <div className="bg-slate-100 text-slate-500 p-2 rounded-xl text-[11px] italic">
                                            Sentinel AI is thinking...
                                        </div>
                                    </div>
                                )}
                            </div>

                            <form onSubmit={handleChatbotSubmit} className="mt-auto">
                                <div className="flex gap-2">
                                    <input 
                                        type="text" 
                                        value={chatbotInput} 
                                        onChange={(e) => setChatbotInput(e.target.value)} 
                                        placeholder="Ask a question about the process..." 
                                        className="flex-1 bg-white border border-slate-200 rounded-xl py-2 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                                    />
                                    <Button 
                                        type="submit" 
                                        variant="purple"
                                        disabled={!chatbotInput.trim() || isTyping}
                                        className="text-xs py-2 px-3"
                                    >
                                        Ask AI
                                    </Button>
                                </div>
                            </form>
                        </>
                    )}
                </div>
            </div>

            {/* Offer Letter Review Modal */}
            {selectedOffer && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="bg-white rounded-2xl w-full max-w-lg overflow-hidden border border-slate-200 shadow-xl">
                        <div className="p-5 border-b border-slate-200 flex justify-between items-center">
                            <div>
                                <h3 className="text-base font-bold text-slate-900">Offer letter review</h3>
                                <p className="text-xs text-slate-500">{selectedOffer.jobTitle} • {selectedOffer.companyName}</p>
                            </div>
                            <button onClick={() => setSelectedOffer(null)} className="text-slate-400 hover:text-slate-700 p-1">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        
                        <div className="p-6 space-y-4">
                            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                    <Download className="w-4 h-4 text-blue-600" /> 1. Download official offer letter
                                </h4>
                                <p className="text-xs text-slate-600 mb-3">Please download and review terms and compensation before submitting your acceptance decision.</p>
                                <a 
                                    href={selectedOffer.offerLetterURL} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold hover:bg-slate-50 transition-colors"
                                >
                                    <Download className="w-4 h-4" />
                                    <span>Download offer document</span>
                                </a>
                            </div>

                            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                                    <ExternalLink className="w-4 h-4 text-blue-600" /> 2. Review organization policies
                                </h4>
                                <p className="text-xs text-slate-600 mb-3">By accepting this appointment, you agree to adhere to standard company policies.</p>
                                <a 
                                    href="https://www.healbharatservices.com/#/policies-guidelines" 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-blue-600 text-xs font-semibold hover:underline"
                                >
                                    <span>Read policies & code of conduct</span>
                                    <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                            </div>

                            <div className="flex gap-3 pt-3">
                                <Button 
                                    variant="primary"
                                    onClick={() => handleOfferResponse('Accepted')}
                                    disabled={loading}
                                    className="flex-1 text-xs"
                                >
                                    {loading ? 'Processing...' : 'Accept offer'}
                                </Button>
                                <Button 
                                    variant="danger"
                                    onClick={() => {
                                        if(confirm('Are you sure you want to reject this offer? This action cannot be reversed.')) {
                                            handleOfferResponse('Rejected');
                                        }
                                    }}
                                    disabled={loading}
                                    className="text-xs"
                                >
                                    Decline
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
