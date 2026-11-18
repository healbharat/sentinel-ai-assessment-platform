import React, { useState, useEffect } from 'react';
import { db } from '../services/db';
import { getAssessments } from '../services/assessmentService';
import { sendInvitationEmail } from '../services/emailService';
import { CandidateProfile, Exam } from '../types';
import { runAutoHiringPipeline } from '../services/hiringService';
import { Button } from '../components/ui/Button';
import { 
    UserPlus, 
    Mail, 
    Upload, 
    Search, 
    CheckCircle2, 
    Zap, 
    Link as LinkIcon, 
    Trash2, 
    X,
    Filter,
    Users
} from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { useAuth } from '../contexts/AuthContext';
import { UserRole } from '../types';
import { HEAL_BHARAT_ORG_ID } from '../services/migrationService';
import { MOCK_CANDIDATE_PROFILES } from '../constants';

export const CandidatesPage: React.FC = () => {
    const { settings } = useSettings();
    const { user } = useAuth();
    const [candidates, setCandidates] = useState<CandidateProfile[]>([]);
    const [exams, setExams] = useState<Exam[]>([]);
    const [showInviteModal, setShowInviteModal] = useState(false);
    const [selectedExam, setSelectedExam] = useState('');

    const [newParams, setNewParams] = useState({ name: '', email: '' });
    const [isProcesssing, setIsProcessing] = useState(false);

    // Search and Filters
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [examFilter, setExamFilter] = useState('all');

    const handleResetFilters = () => {
        setSearchQuery('');
        setStatusFilter('all');
        setExamFilter('all');
    };

    const filteredCandidates = candidates.filter(c => {
        const matchesSearch = searchQuery.trim() === '' || 
            c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
            c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
            c.status.toLowerCase().includes(searchQuery.toLowerCase());
            
        const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
        const matchesExam = examFilter === 'all' || c.assignedExamId === examFilter;
        
        return matchesSearch && matchesStatus && matchesExam;
    });

    useEffect(() => {
        const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
        const tenantOrgId = user?.organizationId || (isSuperAdmin ? undefined : HEAL_BHARAT_ORG_ID);

        const loadExams = async () => {
            const examList = await getAssessments();
            setExams(examList);
            if (examList.length > 0 && !selectedExam) {
                setSelectedExam(examList[0].id);
            }
        };
        loadExams();

        const unsubscribe = db.subscribeToCandidates((data) => {
            const fallback = isSuperAdmin ? MOCK_CANDIDATE_PROFILES : [];
            setCandidates(data.length > 0 ? data : fallback as any);
        }, tenantOrgId, isSuperAdmin);
        return () => unsubscribe();
    }, [user]);

    const handleAddCandidate = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsProcessing(true);
        const tenantOrgId = user?.organizationId || HEAL_BHARAT_ORG_ID;

        try {
            const newCandidate: CandidateProfile = {
                id: `cand-${Date.now()}`,
                name: newParams.name,
                email: newParams.email,
                status: 'Invited',
                invitedAt: new Date().toISOString(),
                assignedExamId: selectedExam,
                organizationId: tenantOrgId
            };
            await db.addCandidate(newCandidate);

            if (selectedExam) {
                const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
                const invite = {
                    id: `inv-${Date.now()}`,
                    candidateEmail: newCandidate.email,
                    candidateName: newCandidate.name,
                    examId: selectedExam,
                    token: token,
                    organizationId: tenantOrgId,
                    status: 'PENDING' as const,
                    createdAt: new Date().toISOString(),
                    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
                    used: false
                };

                await db.addInvitation(invite);

                if (settings.emailEnabled !== false) {
                    await sendInvitationEmail(invite);
                    alert("Candidate invited successfully via email!");
                } else {
                    alert("Candidate added! Email notifications are turned off in settings.");
                }
            }
        } catch (error) {
            console.error(error);
            alert("Error adding candidate.");
        } finally {
            setNewParams({ name: '', email: '' });
            setIsProcessing(false);
            setShowInviteModal(false);
        }
    };

    const handleCopyLink = async (candidate: CandidateProfile) => {
        const examId = candidate.assignedExamId || (exams.length > 0 ? exams[0].id : '');
        if (!examId) {
            alert("No assessment assigned to this candidate.");
            return;
        }

        const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        const invite = {
            id: `inv-manual-${Date.now()}`,
            candidateEmail: candidate.email,
            candidateName: candidate.name,
            examId: examId,
            token: token,
            status: 'PENDING' as const,
            createdAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            used: false
        };

        await db.addInvitation(invite);

        const link = `${window.location.origin}/start/${token}`;
        navigator.clipboard.writeText(link);
        alert(`Assessment link copied to clipboard:\n\n${link}`);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            handleBulkUpload(e.target.files[0]);
        }
    };

    const handleBulkUpload = (file: File) => {
        setIsProcessing(true);
        const reader = new FileReader();

        reader.onload = (e) => {
            const text = e.target?.result as string;
            if (!text) return;

            const lines = text.split('\n');
            let addedCount = 0;
            const startIndex = lines[0].toLowerCase().includes('email') ? 1 : 0;
            const tenantOrgId = user?.organizationId || HEAL_BHARAT_ORG_ID;

            const promises = [];
            for (let i = startIndex; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line) continue;

                const parts = line.split(',');
                if (parts.length >= 2) {
                    const name = parts[0].trim();
                    const email = parts[1].trim();
                    if (name && email && email.includes('@')) {
                        const newCand: CandidateProfile = {
                            id: `cand-${Date.now()}-${Math.random()}`,
                            name: name,
                            email: email,
                            status: 'Invited',
                            invitedAt: new Date().toISOString(),
                            organizationId: tenantOrgId
                        };
                        promises.push(db.addCandidate(newCand));
                        addedCount++;
                    }
                }
            }

            Promise.all(promises).then(async (candList) => {
                let sentCount = 0;
                const emailPromises = candList.map(async (candResult: any) => {
                    if (!candResult || !candResult.id) return;

                    const token = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
                    const invite = {
                        id: `inv-${Date.now()}-${Math.random()}`,
                        candidateEmail: candResult.email,
                        candidateName: candResult.name,
                        examId: selectedExam || (exams[0] ? exams[0].id : 'EXAM-001'),
                        token: token,
                        status: 'PENDING' as const,
                        createdAt: new Date().toISOString(),
                        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
                        used: false,
                        organizationId: tenantOrgId
                    };

                    await db.addInvitation(invite);

                    if (settings.emailEnabled !== false) {
                        await sendInvitationEmail(invite);
                        sentCount++;
                    }
                });

                await Promise.all(emailPromises);
                setIsProcessing(false);
                alert(`Successfully imported ${addedCount} candidates and sent ${sentCount} invitations.`);
            });
        };

        reader.readAsText(file);
    };

    const handleAutoHire = async () => {
        if (!confirm("Start Automated Pipeline?\nThis will process pending results, shortlist high performers (Score > 70, Cheat < 20), and trigger notification workflows.")) return;

        setIsProcessing(true);
        const result = await runAutoHiringPipeline();
        setIsProcessing(false);
        alert(`Pipeline Completed!\nShortlisted: ${result.Shortlisted}\nRejected: ${result.Rejected}`);
    };

    const handleDeleteCandidate = async (id: string, name: string) => {
        if (!confirm(`Are you sure you want to delete ${name}?`)) return;
        setIsProcessing(true);
        await db.deleteCandidate(id);
        setIsProcessing(false);
    };

    const handleClearAllCandidates = async () => {
        if (!confirm("Warning: This will permanently delete candidates in your current view.\nAre you sure you want to proceed?")) return;
        const confirmText = prompt("Type 'DELETE' to confirm clearing candidate list:");
        if (confirmText !== 'DELETE') return;

        setIsProcessing(true);
        try {
            await db.clearAllCandidates();
            alert("Candidate records have been cleared.");
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-8 py-6 sticky top-0 z-10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-7xl mx-auto w-full">
                    <div>
                        <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                            <Users className="w-5 h-5 text-blue-600" />
                            Candidate Directory & Invites
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Manage candidate invitations, tokens, and assessment progression
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                        <Button 
                            onClick={handleAutoHire} 
                            disabled={isProcesssing} 
                            variant="secondary" 
                            size="sm"
                            className="text-xs font-semibold text-teal-700 border-teal-200 hover:bg-teal-50"
                        >
                            <Zap className="w-3.5 h-3.5 mr-1 text-teal-600" /> Auto-Screen
                        </Button>

                        <div className="relative">
                            <input
                                type="file"
                                accept=".csv"
                                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                onChange={handleFileChange}
                            />
                            <Button variant="secondary" size="sm" disabled={isProcesssing} className="text-xs">
                                <Upload className="w-3.5 h-3.5 mr-1 text-slate-500" />
                                {isProcesssing ? 'Importing...' : 'Upload CSV'}
                            </Button>
                        </div>

                        <Button 
                            onClick={() => setShowInviteModal(true)} 
                            variant="primary" 
                            size="sm"
                            className="text-xs"
                        >
                            <UserPlus className="w-3.5 h-3.5 mr-1" /> Invite Candidate
                        </Button>
                    </div>
                </div>

                {/* Filters Row */}
                <div className="flex flex-col sm:flex-row gap-3 max-w-7xl mx-auto w-full mt-4">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                        <input
                            type="text"
                            placeholder="Search by candidate name, email, or status..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    
                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                        <option value="all">All Statuses</option>
                        <option value="Invited">Invited</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                        <option value="Idle">Idle</option>
                    </select>

                    <select
                        value={examFilter}
                        onChange={(e) => setExamFilter(e.target.value)}
                        className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-[200px]"
                    >
                        <option value="all">All Assessments</option>
                        {exams.map(e => (
                            <option key={e.id} value={e.id}>{e.title}</option>
                        ))}
                    </select>

                    {(searchQuery || statusFilter !== 'all' || examFilter !== 'all') && (
                        <button
                            onClick={handleResetFilters}
                            className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-2 border border-slate-200 rounded-lg bg-white flex items-center gap-1"
                        >
                            <X className="w-3.5 h-3.5" /> Reset
                        </button>
                    )}
                </div>
            </div>

            {/* Candidates Table */}
            <main className="flex-1 p-8 max-w-7xl mx-auto w-full">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                    <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                            <tr>
                                <th className="px-6 py-3.5">Candidate Name</th>
                                <th className="px-6 py-3.5">Email Address</th>
                                <th className="px-6 py-3.5">Assigned Assessment</th>
                                <th className="px-6 py-3.5">Status</th>
                                <th className="px-6 py-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredCandidates.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-16 text-center text-slate-400">
                                        <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                                        <p className="font-semibold text-slate-700 text-sm">No candidates found</p>
                                        <p className="text-xs text-slate-400 mt-0.5">Invite a candidate or upload a CSV file to get started.</p>
                                    </td>
                                </tr>
                            ) : (
                                filteredCandidates.map((c) => (
                                    <tr key={c.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="px-6 py-3.5 font-semibold text-slate-900">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs">
                                                    {c.name.charAt(0).toUpperCase()}
                                                </div>
                                                <span>{c.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-3.5 text-slate-600">{c.email}</td>
                                        <td className="px-6 py-3.5 text-slate-600">
                                            {exams.find(e => e.id === c.assignedExamId)?.title || <span className="text-slate-400 italic">None assigned</span>}
                                        </td>
                                        <td className="px-6 py-3.5">
                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${
                                                c.status === 'Completed' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                                c.status === 'In Progress' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                                                'bg-slate-100 text-slate-700'
                                            }`}>
                                                {c.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3.5 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => handleCopyLink(c)}
                                                    className="px-2.5 py-1 text-slate-700 bg-slate-100 hover:bg-slate-200 rounded text-xs font-semibold transition-colors flex items-center gap-1"
                                                    title="Copy Assessment Link"
                                                >
                                                    <LinkIcon className="w-3 h-3 text-slate-500" />
                                                    <span>Link</span>
                                                </button>
                                                <button
                                                    onClick={() => handleDeleteCandidate(c.id, c.name)}
                                                    className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                                                    title="Delete Candidate"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </main>

            {/* Invite Modal */}
            {showInviteModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 p-6 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <h3 className="font-bold text-slate-900 text-base">Invite Candidate</h3>
                            <button onClick={() => setShowInviteModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleAddCandidate} className="space-y-4 text-xs">
                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Candidate Full Name</label>
                                <input
                                    required
                                    type="text"
                                    value={newParams.name}
                                    onChange={e => setNewParams({ ...newParams, name: e.target.value })}
                                    placeholder="e.g. Jane Doe"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Candidate Email Address</label>
                                <input
                                    required
                                    type="email"
                                    value={newParams.email}
                                    onChange={e => setNewParams({ ...newParams, email: e.target.value })}
                                    placeholder="jane.doe@candidate.com"
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-700 mb-1">Assign Assessment</label>
                                <select
                                    value={selectedExam}
                                    onChange={e => setSelectedExam(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="">Choose an assessment...</option>
                                    {exams.map(e => (
                                        <option key={e.id} value={e.id}>{e.title}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setShowInviteModal(false)}
                                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg text-xs font-medium"
                                >
                                    Cancel
                                </button>
                                <Button type="submit" variant="primary" size="sm" disabled={isProcesssing} className="text-xs">
                                    {isProcesssing ? 'Sending Invite...' : 'Send Invitation'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};
