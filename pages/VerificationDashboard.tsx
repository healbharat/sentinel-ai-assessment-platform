import React, { useState, useEffect } from 'react';
import { db } from '../services/db';
import { SelectedStudent, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { FileText, CheckCircle2, XCircle, Search, ExternalLink, Download, UserCheck, Eye } from 'lucide-react';
import { Button } from '../components/ui/Button';

export const VerificationDashboard: React.FC = () => {
    const { user } = useAuth();
    const [students, setStudents] = useState<SelectedStudent[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedStudent, setSelectedStudent] = useState<SelectedStudent | null>(null);

    useEffect(() => {
        const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
        const orgId = user?.organizationId;
        const unsub = db.subscribeToSelectedStudents((data) => {
            setStudents(data);
            setLoading(false);
        }, orgId, isSuperAdmin);
        return () => unsub();
    }, [user]);

    const filteredStudents = students.filter(s =>
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.email.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const handleVerify = async (id: string) => {
        if (confirm("Verify these documents for this candidate?")) {
            await db.updateSelectedStudent(id, { status: 'VERIFIED' });
        }
    };

    const handleRejectDocs = async (id: string) => {
        if (confirm("Reject these documents? Candidate will need to re-upload.")) {
            await db.updateSelectedStudent(id, { status: 'REJECTED_DOCS' });
        }
    };

    const copyLink = (id: string) => {
        const link = `${window.location.origin}/verify-docs/${id}`;
        navigator.clipboard.writeText(link);
        alert("Verification upload link copied!");
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-6 font-sans bg-slate-50 min-h-full text-slate-900">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                        <UserCheck className="w-5 h-5 text-blue-600" />
                        Candidate Onboarding & Document Verification
                    </h1>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Verify identity proofs, academic credentials, and onboarding documents
                    </p>
                </div>
                <Button 
                    onClick={() => {
                        const headers = ["Name", "Email", "Status", "Selected At"];
                        const csvContent = "data:text/csv;charset=utf-8,"
                            + headers.join(",") + "\n"
                            + students.map(s => `"${s.name}","${s.email}","${s.status}","${new Date(s.selectedAt).toLocaleDateString()}"`).join("\n");
                        const link = document.createElement("a");
                        link.setAttribute("href", encodeURI(csvContent));
                        link.setAttribute("download", "onboarding_candidates.csv");
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                    }} 
                    variant="secondary" 
                    size="sm"
                    className="text-xs"
                >
                    <Download className="w-3.5 h-3.5 mr-1 text-slate-500" /> Export CSV
                </Button>
            </header>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col md:flex-row min-h-[640px]">
                {/* Left Candidate List */}
                <div className="w-full md:w-80 border-r border-slate-200 flex flex-col">
                    <div className="p-3.5 border-b border-slate-100">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                            <input
                                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
                                placeholder="Search candidates..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                        {filteredStudents.length === 0 ? (
                            <div className="p-8 text-center text-slate-400 text-xs">No onboarding candidates.</div>
                        ) : (
                            filteredStudents.map(student => (
                                <div
                                    key={student.id}
                                    onClick={() => setSelectedStudent(student)}
                                    className={`p-3.5 cursor-pointer hover:bg-slate-50 transition-colors ${
                                        selectedStudent?.id === student.id ? 'bg-blue-50/70 border-l-3 border-blue-600' : ''
                                    }`}
                                >
                                    <div className="flex justify-between items-start">
                                        <div className="min-w-0 flex-1 pr-2">
                                            <p className="font-semibold text-slate-900 text-xs truncate">{student.name}</p>
                                            <p className="text-[11px] text-slate-400 truncate">{student.email}</p>
                                        </div>
                                        <StatusBadge status={student.status} />
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Right Detail View */}
                <div className="flex-1 bg-slate-50/50 p-6 md:p-8 overflow-y-auto">
                    {selectedStudent ? (
                        <div className="max-w-2xl mx-auto space-y-5 text-xs">
                            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs flex justify-between items-start">
                                <div>
                                    <h2 className="text-base font-bold text-slate-900">{selectedStudent.name}</h2>
                                    <p className="text-slate-500">{selectedStudent.email}</p>
                                    <p className="text-slate-400 text-[11px] mt-1">
                                        Selected: {new Date(selectedStudent.selectedAt).toLocaleDateString()}
                                    </p>
                                </div>
                                <button
                                    onClick={() => copyLink(selectedStudent.id)}
                                    className="px-3 py-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg font-semibold text-xs flex items-center gap-1"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>Copy Upload Link</span>
                                </button>
                            </div>

                            {selectedStudent.status === 'PENDING_DOCS' ? (
                                <div className="bg-white p-10 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
                                    <FileText className="w-8 h-8 text-slate-300 mx-auto" />
                                    <h3 className="text-sm font-semibold text-slate-800">Pending Candidate Upload</h3>
                                    <p className="text-slate-500 max-w-sm mx-auto">
                                        The candidate has not submitted their documents yet. Share the onboarding link directly:
                                    </p>
                                    <span className="font-mono text-[11px] select-all bg-slate-100 p-2 rounded block max-w-md mx-auto text-slate-700 border border-slate-200">
                                        {window.location.origin}/verify-docs/{selectedStudent.id}
                                    </span>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        Uploaded Verification Documents
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <DocCard title="Identity Proof (Aadhar)" url={selectedStudent.documents?.aadharUrl} />
                                        <DocCard title="Academic Marksheet" url={selectedStudent.documents?.marksheetUrl} />
                                        <DocCard title="Passport Photo" url={selectedStudent.documents?.passportPhotoUrl} />
                                    </div>

                                    {(selectedStudent.status === 'DOCS_UPLOADED' || selectedStudent.status === 'REJECTED_DOCS') && (
                                        <div className="flex gap-3 pt-4 border-t border-slate-200">
                                            <Button 
                                                onClick={() => handleVerify(selectedStudent.id)} 
                                                variant="primary" 
                                                size="sm"
                                                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-xs"
                                            >
                                                <CheckCircle2 className="w-4 h-4 mr-1.5" /> Approve & Verify Documents
                                            </Button>
                                            <Button 
                                                onClick={() => handleRejectDocs(selectedStudent.id)} 
                                                variant="danger" 
                                                size="sm"
                                                className="flex-1 text-xs"
                                            >
                                                <XCircle className="w-4 h-4 mr-1.5" /> Reject Documents
                                            </Button>
                                        </div>
                                    )}

                                    {selectedStudent.status === 'VERIFIED' && (
                                        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2 text-emerald-800 font-semibold">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                            <span>All onboarding documents verified and cleared.</span>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                            Select a candidate from the left list to inspect documents.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const StatusBadge = ({ status }: { status: string }) => {
    switch (status) {
        case 'PENDING_DOCS': 
            return <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] rounded font-semibold">Pending</span>;
        case 'DOCS_UPLOADED': 
            return <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 text-[10px] rounded font-semibold">Needs Review</span>;
        case 'VERIFIED': 
            return <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] rounded font-semibold">Verified</span>;
        case 'REJECTED_DOCS': 
            return <span className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 text-[10px] rounded font-semibold">Rejected</span>;
        default: 
            return null;
    }
};

const DocCard = ({ title, url }: { title: string, url?: string }) => {
    if (!url) return null;
    const isPdf = url.startsWith('data:application/pdf');

    return (
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-2">
            <span className="font-semibold text-slate-800 text-xs block truncate">{title}</span>
            <div className="h-20 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-center text-slate-400">
                {isPdf ? (
                    <FileText className="w-8 h-8 text-blue-500" />
                ) : (
                    <img src={url} alt={title} className="h-full w-full object-contain p-1" />
                )}
            </div>
            <a 
                href={url} 
                download={`${title}.${isPdf ? 'pdf' : 'png'}`} 
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1 justify-center pt-1"
            >
                <Download className="w-3 h-3" /> Download
            </a>
        </div>
    );
};
