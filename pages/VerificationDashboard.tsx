import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../services/db';
import { SelectedStudent, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { 
    FileText, 
    CheckCircle2, 
    XCircle, 
    Search, 
    ExternalLink, 
    Download, 
    UserCheck, 
    Eye,
    ShieldCheck,
    Clock,
    AlertCircle,
    Users,
    Check,
    Copy,
    UploadCloud,
    X,
    ZoomIn,
    ZoomOut,
    RotateCcw,
    Layers,
    FileCheck,
    AlertTriangle,
    Trash2,
    Sparkles
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const COMMON_REJECTION_REASONS = [
    "Blurry or unreadable document copy",
    "Name mismatch between document and assessment records",
    "Expired or invalid government identity proof",
    "Incomplete marksheet (all semester records required)",
    "Incorrect document uploaded in this section"
];

export const VerificationDashboard: React.FC = () => {
    const { user } = useAuth();
    const [students, setStudents] = useState<SelectedStudent[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<'ALL' | 'DOCS_UPLOADED' | 'PENDING_DOCS' | 'VERIFIED' | 'REJECTED_DOCS'>('ALL');
    const [selectedStudent, setSelectedStudent] = useState<SelectedStudent | null>(null);
    const [copiedToken, setCopiedToken] = useState<string | null>(null);
    const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);

    // Document Preview Lightbox Modal
    const [previewDoc, setPreviewDoc] = useState<{ title: string; url: string; isPdf: boolean } | null>(null);
    const [zoomLevel, setZoomLevel] = useState(1);

    // Rejection Modal State
    const [showRejectionModal, setShowRejectionModal] = useState(false);
    const [selectedReason, setSelectedReason] = useState(COMMON_REJECTION_REASONS[0]);
    const [customReason, setCustomReason] = useState('');
    const [isSubmittingRejection, setIsSubmittingRejection] = useState(false);

    // Direct Upload on Behalf of Candidate
    const [uploadingDocKey, setUploadingDocKey] = useState<'aadharUrl' | 'marksheetUrl' | 'passportPhotoUrl' | null>(null);

    const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
        setToastMessage({ text, type });
        setTimeout(() => setToastMessage(null), 3500);
    };

    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        setCopiedToken(text);
        showToast(`${label} copied to clipboard!`, 'success');
        setTimeout(() => setCopiedToken(null), 2000);
    };

    // Subscribe to Selected Students
    useEffect(() => {
        const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
        const orgId = user?.organizationId;
        const unsub = db.subscribeToSelectedStudents((data) => {
            setStudents(data);
            setLoading(false);

            // Auto-select first student needing review or first student if none selected
            setSelectedStudent(prev => {
                if (!prev && data.length > 0) {
                    const needsReview = data.find(s => s.status === 'DOCS_UPLOADED');
                    return needsReview || data[0];
                }
                if (prev) {
                    // Keep fresh reference of selected student
                    const fresh = data.find(s => s.id === prev.id);
                    return fresh || prev;
                }
                return null;
            });
        }, orgId, isSuperAdmin);
        return () => unsub();
    }, [user]);

    // Aggregate Metrics
    const metrics = useMemo(() => {
        const total = students.length;
        const needsReview = students.filter(s => s.status === 'DOCS_UPLOADED').length;
        const verified = students.filter(s => s.status === 'VERIFIED').length;
        const pending = students.filter(s => s.status === 'PENDING_DOCS').length;
        const rejected = students.filter(s => s.status === 'REJECTED_DOCS').length;
        return { total, needsReview, verified, pending, rejected };
    }, [students]);

    // Filtered Students
    const filteredStudents = useMemo(() => {
        return students.filter(s => {
            const matchesSearch = 
                s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                s.email.toLowerCase().includes(searchTerm.toLowerCase());

            if (!matchesSearch) return false;
            if (statusFilter === 'ALL') return true;
            return s.status === statusFilter;
        });
    }, [students, searchTerm, statusFilter]);

    // Approve & Verify All Docs
    const handleVerify = async (id: string) => {
        const verifierName = user?.name || 'Administrator';
        const timestamp = new Date().toISOString();
        try {
            await db.updateSelectedStudent(id, { 
                status: 'VERIFIED',
                verifiedAt: timestamp,
                verifiedBy: verifierName,
                rejectionReason: undefined
            });
            showToast("Candidate documents approved and marked Verified!", 'success');
        } catch (error) {
            console.error(error);
            showToast("Failed to verify documents.", 'error');
        }
    };

    // Open Rejection Modal
    const openRejectionDialog = () => {
        setSelectedReason(COMMON_REJECTION_REASONS[0]);
        setCustomReason('');
        setShowRejectionModal(true);
    };

    // Submit Document Rejection with Specific Reason
    const handleSubmitRejection = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedStudent) return;

        const reason = customReason.trim() ? customReason.trim() : selectedReason;
        setIsSubmittingRejection(true);

        try {
            await db.updateSelectedStudent(selectedStudent.id, { 
                status: 'REJECTED_DOCS',
                rejectionReason: reason
            });
            setShowRejectionModal(false);
            showToast("Documents rejected. Candidate prompted to re-upload.", 'info');
        } catch (error) {
            console.error(error);
            showToast("Failed to update rejection status.", 'error');
        } finally {
            setIsSubmittingRejection(false);
        }
    };

    // Upload on Behalf of Candidate (file input handler)
    const handleDirectFileUpload = async (key: 'aadharUrl' | 'marksheetUrl' | 'passportPhotoUrl', file: File) => {
        if (!selectedStudent) return;

        if (file.size > 2 * 1024 * 1024) {
            alert(`File ${file.name} is too large. Maximum allowed size is 2MB.`);
            return;
        }

        const reader = new FileReader();
        reader.onload = async () => {
            const base64Url = reader.result as string;
            const updatedDocs = {
                ...(selectedStudent.documents || {}),
                [key]: base64Url
            };

            // Check if all 3 uploaded
            const hasAll = !!updatedDocs.aadharUrl && !!updatedDocs.marksheetUrl && !!updatedDocs.passportPhotoUrl;
            const newStatus = hasAll ? 'DOCS_UPLOADED' : selectedStudent.status;

            await db.updateSelectedStudent(selectedStudent.id, {
                documents: updatedDocs,
                status: newStatus
            });
            showToast(`Document uploaded successfully for ${selectedStudent.name}.`, 'success');
        };
        reader.readAsDataURL(file);
    };

    // Delete Student from Onboarding
    const handleDeleteStudent = async (id: string, name: string) => {
        if (!window.confirm(`Are you sure you want to remove ${name} from Onboarding?`)) return;
        try {
            await db.deleteSelectedStudent(id);
            if (selectedStudent?.id === id) {
                setSelectedStudent(null);
            }
            showToast(`Removed ${name} from onboarding.`, 'info');
        } catch (error) {
            console.error(error);
            showToast("Failed to remove candidate.", 'error');
        }
    };

    // Export Onboarding Dossier PDF
    const exportCandidatePDF = (student: SelectedStudent) => {
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text("Candidate Onboarding & Document Verification Dossier", 14, 20);

        doc.setFontSize(10);
        doc.text(`Candidate Name: ${student.name}`, 14, 30);
        doc.text(`Official Email: ${student.email}`, 14, 36);
        doc.text(`Selection Date: ${new Date(student.selectedAt).toLocaleDateString()}`, 14, 42);
        doc.text(`Verification Status: ${student.status}`, 14, 48);
        if (student.verifiedAt) {
            doc.text(`Verified On: ${new Date(student.verifiedAt).toLocaleDateString()} by ${student.verifiedBy || 'HR'}`, 14, 54);
        }

        const tableColumn = ["Document Type", "Status", "Inspection Result"];
        const tableRows = [
            ["Government Identity Proof (Aadhaar)", student.documents?.aadharUrl ? "Uploaded" : "Missing", student.status === 'VERIFIED' ? "Verified & Cleared" : "Pending Approval"],
            ["Academic Degree / Marksheet", student.documents?.marksheetUrl ? "Uploaded" : "Missing", student.status === 'VERIFIED' ? "Verified & Cleared" : "Pending Approval"],
            ["Passport Size Photograph", student.documents?.passportPhotoUrl ? "Uploaded" : "Missing", student.status === 'VERIFIED' ? "Verified & Cleared" : "Pending Approval"]
        ];

        autoTable(doc, {
            head: [tableColumn],
            body: tableRows,
            startY: 62,
            theme: 'grid',
            headStyles: { fillColor: student.status === 'VERIFIED' ? [22, 163, 74] : [37, 99, 235] }
        });

        doc.save(`onboarding_dossier_${student.name.toLowerCase().replace(/[^a-z0-9]/g, '_')}.pdf`);
    };

    // Export Full CSV Roster
    const handleExportCSV = () => {
        const headers = ["Name", "Email", "Verification Status", "Selected Date", "Verified Date", "Verified By", "Rejection Reason"];
        const rows = students.map(s => [
            `"${s.name}"`,
            `"${s.email}"`,
            `"${s.status}"`,
            `"${new Date(s.selectedAt).toLocaleDateString()}"`,
            `"${s.verifiedAt ? new Date(s.verifiedAt).toLocaleDateString() : ''}"`,
            `"${s.verifiedBy || ''}"`,
            `"${s.rejectionReason || ''}"`
        ]);

        const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
        const link = document.createElement("a");
        link.setAttribute("href", encodeURI(csvContent));
        link.setAttribute("download", `onboarding_roster_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-6 font-sans bg-slate-50 min-h-screen text-slate-900">
            {/* Toast Notification */}
            {toastMessage && (
                <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 ${
                    toastMessage.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
                    toastMessage.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
                    'bg-blue-50 border-blue-200 text-blue-800'
                }`}>
                    {toastMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-blue-600" />}
                    <span>{toastMessage.text}</span>
                </div>
            )}

            {/* Header */}
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
                <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
                        <UserCheck className="w-5 h-5" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                            Candidate Onboarding & Document Verification
                        </h1>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Verify identity proofs, academic credentials, and onboarding documents for selected candidates.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2.5">
                    <Button 
                        onClick={handleExportCSV} 
                        variant="secondary" 
                        size="sm"
                        className="text-xs border-slate-200 hover:bg-slate-100"
                    >
                        <Download className="w-3.5 h-3.5 mr-1.5 text-slate-500" /> Export CSV Roster
                    </Button>
                </div>
            </header>

            {/* Metrics KPI Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total In Onboarding</span>
                        <span className="text-2xl font-bold text-slate-900 mt-1 block">{metrics.total}</span>
                        <span className="text-[11px] text-slate-400">Selected candidates</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                        <Users className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Awaiting Verification</span>
                        <div className="flex items-baseline gap-2 mt-1">
                            <span className="text-2xl font-bold text-amber-600">{metrics.needsReview}</span>
                            <span className="text-xs font-semibold text-amber-600">Needs review</span>
                        </div>
                        <span className="text-[11px] text-slate-400">Docs uploaded</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                        <AlertCircle className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Verified & Cleared</span>
                        <div className="flex items-baseline gap-2 mt-1">
                            <span className="text-2xl font-bold text-emerald-600">{metrics.verified}</span>
                            <span className="text-xs font-semibold text-emerald-600">Ready</span>
                        </div>
                        <span className="text-[11px] text-slate-400">All credentials verified</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                        <CheckCircle2 className="w-5 h-5" />
                    </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Pending Candidate Upload</span>
                        <div className="flex items-baseline gap-2 mt-1">
                            <span className="text-2xl font-bold text-slate-700">{metrics.pending}</span>
                            {metrics.rejected > 0 && <span className="text-xs text-red-500 font-semibold">({metrics.rejected} rejected)</span>}
                        </div>
                        <span className="text-[11px] text-slate-400">Awaiting upload links</span>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                        <Clock className="w-5 h-5" />
                    </div>
                </div>
            </div>

            {/* Split Screen Master-Detail Workspace */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col md:flex-row min-h-[660px]">
                {/* Left Candidate Navigation Roster */}
                <div className="w-full md:w-80 lg:w-[320px] md:shrink-0 border-r border-slate-200 flex flex-col bg-slate-50/40">
                    {/* Search and Filters Header */}
                    <div className="p-3.5 border-b border-slate-200 space-y-2.5 bg-white">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                            <input
                                className="w-full pl-8 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 placeholder:text-slate-400"
                                placeholder="Search candidate by name or email..."
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                            />
                            {searchTerm && (
                                <button onClick={() => setSearchTerm('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>

                        {/* Status Filter Chips */}
                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                            {[
                                { key: 'ALL', label: 'All', count: metrics.total },
                                { key: 'DOCS_UPLOADED', label: 'Needs Review', count: metrics.needsReview, highlight: 'amber' },
                                { key: 'PENDING_DOCS', label: 'Pending', count: metrics.pending },
                                { key: 'VERIFIED', label: 'Verified', count: metrics.verified, highlight: 'emerald' },
                                { key: 'REJECTED_DOCS', label: 'Rejected', count: metrics.rejected, highlight: 'red' }
                            ].map(filter => (
                                <button
                                    key={filter.key}
                                    onClick={() => setStatusFilter(filter.key as any)}
                                    className={`px-2.5 py-1 rounded-lg font-semibold transition-all flex items-center gap-1 ${
                                        statusFilter === filter.key
                                            ? 'bg-blue-600 text-white shadow-xs'
                                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                                >
                                    <span>{filter.label}</span>
                                    <span className={`px-1 py-0.2 rounded-full text-[10px] ${
                                        statusFilter === filter.key
                                            ? 'bg-blue-700 text-white'
                                            : 'bg-slate-200 text-slate-700'
                                    }`}>
                                        {filter.count}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Candidate List Scrollable */}
                    <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                        {filteredStudents.length === 0 ? (
                            <div className="p-10 text-center text-slate-400 text-xs space-y-2">
                                <Users className="w-8 h-8 text-slate-300 mx-auto" />
                                <p className="font-semibold text-slate-700">No candidates found</p>
                                <p className="text-[11px]">Try adjusting your search query or filter chip.</p>
                            </div>
                        ) : (
                            filteredStudents.map(student => {
                                const isSelected = selectedStudent?.id === student.id;
                                const initials = student.name
                                    .split(' ')
                                    .map(n => n[0])
                                    .slice(0, 2)
                                    .join('')
                                    .toUpperCase();

                                const uploadedCount = [
                                    student.documents?.aadharUrl,
                                    student.documents?.marksheetUrl,
                                    student.documents?.passportPhotoUrl
                                ].filter(Boolean).length;

                                return (
                                    <div
                                        key={student.id}
                                        onClick={() => setSelectedStudent(student)}
                                        className={`p-3.5 cursor-pointer transition-all border-l-4 ${
                                            isSelected 
                                                ? 'bg-blue-50/80 border-blue-600 shadow-xs' 
                                                : 'border-transparent hover:bg-slate-100/70'
                                        }`}
                                    >
                                        <div className="flex items-start gap-2.5">
                                            {/* Avatar Initials */}
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                                                isSelected 
                                                    ? 'bg-blue-600 text-white' 
                                                    : 'bg-slate-200 text-slate-700'
                                            }`}>
                                                {initials || 'C'}
                                            </div>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center justify-between gap-1.5">
                                                    <p className="font-bold text-slate-900 text-xs truncate">
                                                        {student.name}
                                                    </p>
                                                    <StatusBadge status={student.status} />
                                                </div>

                                                <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                                    {student.email}
                                                </p>

                                                <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1.5">
                                                    <span>{uploadedCount}/3 Docs</span>
                                                    <span>Selected {new Date(student.selectedAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

                {/* Right Interactive Detail Panel */}
                <div className="flex-1 min-w-0 bg-slate-50/50 p-6 md:p-8 overflow-y-auto">
                    {selectedStudent ? (
                        <div className="max-w-3xl mx-auto space-y-6 text-xs">
                            {/* Candidate Header Profile Banner */}
                            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center font-bold text-base shadow-xs shrink-0">
                                        {selectedStudent.name.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h2 className="text-base font-bold text-slate-900 truncate">{selectedStudent.name}</h2>
                                            <StatusBadge status={selectedStudent.status} />
                                        </div>
                                        <p className="text-slate-500 text-xs mt-0.5 truncate">{selectedStudent.email}</p>
                                        <p className="text-slate-400 text-[11px] mt-1 flex items-center gap-1.5">
                                            <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                            <span className="truncate">Selected on: {new Date(selectedStudent.selectedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span>
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        onClick={() => copyToClipboard(`${window.location.origin}/verify-docs/${selectedStudent.id}`, "Candidate Upload Portal Link")}
                                        className="px-3 py-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg font-semibold text-xs flex items-center gap-1.5 transition-colors border border-blue-200 whitespace-nowrap"
                                        title="Copy public upload link for this candidate"
                                    >
                                        {copiedToken?.includes(selectedStudent.id) ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <ExternalLink className="w-3.5 h-3.5 text-blue-600" />}
                                        <span>Copy Upload Link</span>
                                    </button>

                                    <Button
                                        onClick={() => exportCandidatePDF(selectedStudent)}
                                        variant="secondary"
                                        size="sm"
                                        className="text-xs border-slate-200 whitespace-nowrap"
                                        title="Export Candidate Verification Dossier"
                                    >
                                        <FileText className="w-3.5 h-3.5 mr-1 text-slate-500" /> Dossier PDF
                                    </Button>

                                    <button
                                        onClick={() => handleDeleteStudent(selectedStudent.id, selectedStudent.name)}
                                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                                        title="Remove candidate from onboarding"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {/* Status Callout Banner */}
                            {selectedStudent.status === 'VERIFIED' && (
                                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-900">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                                            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                                        </div>
                                        <div>
                                            <p className="font-bold text-xs">Credentials Approved & Cleared</p>
                                            <p className="text-[11px] text-emerald-700 mt-0.5">
                                                Verified by {selectedStudent.verifiedBy || 'HR Administrator'} on {selectedStudent.verifiedAt ? new Date(selectedStudent.verifiedAt).toLocaleDateString() : 'today'}. Candidate is fully cleared for employment contract issuance.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {selectedStudent.status === 'REJECTED_DOCS' && (
                                <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-900">
                                    <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                                    <div className="space-y-1">
                                        <p className="font-bold text-xs">Document Resubmission Requested</p>
                                        <p className="text-[11px] text-red-700 leading-relaxed">
                                            Reason provided: "{selectedStudent.rejectionReason || 'Please upload updated, clear copies of your documents.'}"
                                        </p>
                                        <p className="text-[10px] text-red-600">The candidate has been notified to re-upload clear records.</p>
                                    </div>
                                </div>
                            )}

                            {selectedStudent.status === 'PENDING_DOCS' && (
                                <div className="bg-white p-6 rounded-2xl border border-dashed border-slate-300 text-center space-y-3">
                                    <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto">
                                        <UploadCloud className="w-6 h-6" />
                                    </div>
                                    <h3 className="text-sm font-bold text-slate-800">Pending Candidate Upload</h3>
                                    <p className="text-slate-500 text-xs max-w-md mx-auto leading-relaxed">
                                        This candidate has not yet submitted their identification and academic documents through their portal.
                                    </p>
                                    <div className="flex items-center justify-center gap-2 pt-1">
                                        <button
                                            onClick={() => copyToClipboard(`${window.location.origin}/verify-docs/${selectedStudent.id}`, "Upload Portal Link")}
                                            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold text-xs flex items-center gap-1.5 shadow-xs transition-colors"
                                        >
                                            <Copy className="w-3.5 h-3.5" />
                                            <span>Copy Candidate Onboarding Link</span>
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Document Cards Deck */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                                        <FileCheck className="w-4 h-4 text-blue-600" />
                                        <span>Required Verification Documents (3)</span>
                                    </h3>
                                    <span className="text-[11px] text-slate-400">
                                        Click any document card to inspect in full resolution
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                                    <InteractiveDocCard
                                        title="Identity Proof (Aadhaar)"
                                        description="Government National ID Proof"
                                        url={selectedStudent.documents?.aadharUrl}
                                        onInspect={(url, isPdf) => setPreviewDoc({ title: "Identity Proof (Aadhaar Card)", url, isPdf })}
                                        onUploadFile={(file) => handleDirectFileUpload('aadharUrl', file)}
                                    />
                                    <InteractiveDocCard
                                        title="Academic Marksheet"
                                        description="Degree or Final Transcript"
                                        url={selectedStudent.documents?.marksheetUrl}
                                        onInspect={(url, isPdf) => setPreviewDoc({ title: "Academic Marksheet / Degree", url, isPdf })}
                                        onUploadFile={(file) => handleDirectFileUpload('marksheetUrl', file)}
                                    />
                                    <InteractiveDocCard
                                        title="Passport Photograph"
                                        description="Recent Color Photograph"
                                        url={selectedStudent.documents?.passportPhotoUrl}
                                        onInspect={(url, isPdf) => setPreviewDoc({ title: "Passport Size Photograph", url, isPdf })}
                                        onUploadFile={(file) => handleDirectFileUpload('passportPhotoUrl', file)}
                                    />
                                </div>
                            </div>

                            {/* Recruiter Verification Decision Bar */}
                            {(selectedStudent.status === 'DOCS_UPLOADED' || selectedStudent.status === 'REJECTED_DOCS') && (
                                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
                                    <div>
                                        <p className="font-bold text-slate-900 text-xs">Review & Verification Decision</p>
                                        <p className="text-[11px] text-slate-500">
                                            Inspect documents above before granting employment compliance approval.
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 w-full sm:w-auto">
                                        <Button 
                                            onClick={() => handleVerify(selectedStudent.id)} 
                                            variant="primary" 
                                            size="sm"
                                            className="flex-1 sm:flex-initial bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold shadow-xs"
                                        >
                                            <CheckCircle2 className="w-4 h-4 mr-1.5" /> Approve & Verify All
                                        </Button>
                                        <Button 
                                            onClick={openRejectionDialog} 
                                            variant="danger" 
                                            size="sm"
                                            className="flex-1 sm:flex-initial text-xs font-semibold"
                                        >
                                            <XCircle className="w-4 h-4 mr-1.5" /> Request Re-upload
                                        </Button>
                                    </div>
                                </div>
                            )}

                            {/* Onboarding Checklist Summary */}
                            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                                    Onboarding Readiness Checklist
                                </h4>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                        {selectedStudent.documents?.aadharUrl ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Clock className="w-4 h-4 text-slate-400" />}
                                        <span className={selectedStudent.documents?.aadharUrl ? 'text-slate-800 font-medium' : 'text-slate-400'}>
                                            Aadhaar / National ID Card
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                        {selectedStudent.documents?.marksheetUrl ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Clock className="w-4 h-4 text-slate-400" />}
                                        <span className={selectedStudent.documents?.marksheetUrl ? 'text-slate-800 font-medium' : 'text-slate-400'}>
                                            Educational Degree Marksheet
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                        {selectedStudent.documents?.passportPhotoUrl ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Clock className="w-4 h-4 text-slate-400" />}
                                        <span className={selectedStudent.documents?.passportPhotoUrl ? 'text-slate-800 font-medium' : 'text-slate-400'}>
                                            Passport Size ID Photo
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                                        {selectedStudent.status === 'VERIFIED' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Clock className="w-4 h-4 text-slate-400" />}
                                        <span className={selectedStudent.status === 'VERIFIED' ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                                            HR Verification Clearance
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs py-20 space-y-3">
                            <Users className="w-10 h-10 text-slate-300" />
                            <p className="font-semibold text-slate-700 text-sm">Select a candidate to view onboarding dossier</p>
                            <p className="text-slate-400 max-w-xs text-center">
                                Choose an onboarding candidate from the roster on the left to inspect submitted documents and verify credentials.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* FULLSCREEN DOCUMENT PREVIEW LIGHTBOX MODAL */}
            {previewDoc && (
                <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-xs flex flex-col p-4 sm:p-6 overflow-hidden animate-in fade-in duration-150">
                    {/* Modal Top Bar */}
                    <div className="bg-slate-900 text-white px-5 py-3 rounded-t-2xl flex items-center justify-between border-b border-slate-800">
                        <div className="flex items-center gap-2.5">
                            <FileText className="w-4 h-4 text-blue-400" />
                            <span className="font-bold text-sm">{previewDoc.title}</span>
                            <span className="text-xs text-slate-400">({selectedStudent?.name})</span>
                        </div>

                        <div className="flex items-center gap-2">
                            {!previewDoc.isPdf && (
                                <div className="flex items-center gap-1 bg-slate-800 rounded-lg p-1 mr-2 text-xs">
                                    <button 
                                        onClick={() => setZoomLevel(prev => Math.max(0.5, prev - 0.25))}
                                        className="p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-white"
                                        title="Zoom Out"
                                    >
                                        <ZoomOut className="w-4 h-4" />
                                    </button>
                                    <span className="px-2 font-mono text-slate-300 text-[11px]">{Math.round(zoomLevel * 100)}%</span>
                                    <button 
                                        onClick={() => setZoomLevel(prev => Math.min(3, prev + 0.25))}
                                        className="p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-white"
                                        title="Zoom In"
                                    >
                                        <ZoomIn className="w-4 h-4" />
                                    </button>
                                    <button 
                                        onClick={() => setZoomLevel(1)}
                                        className="p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-white"
                                        title="Reset Zoom"
                                    >
                                        <RotateCcw className="w-4 h-4" />
                                    </button>
                                </div>
                            )}

                            <a
                                href={previewDoc.url}
                                download={`${previewDoc.title}.${previewDoc.isPdf ? 'pdf' : 'png'}`}
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors"
                            >
                                <Download className="w-3.5 h-3.5" /> Download
                            </a>

                            <button 
                                onClick={() => { setPreviewDoc(null); setZoomLevel(1); }}
                                className="p-1.5 text-slate-400 hover:text-white rounded-lg transition-colors ml-1"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>

                    {/* Modal Content / Document Canvas */}
                    <div className="flex-1 bg-slate-950 flex items-center justify-center p-4 overflow-auto rounded-b-2xl">
                        {previewDoc.isPdf ? (
                            <embed 
                                src={previewDoc.url} 
                                type="application/pdf" 
                                className="w-full h-full max-h-[85vh] rounded-lg"
                            />
                        ) : (
                            <div className="overflow-auto max-h-[85vh] max-w-full flex items-center justify-center">
                                <img
                                    src={previewDoc.url}
                                    alt={previewDoc.title}
                                    style={{ transform: `scale(${zoomLevel})`, transition: 'transform 0.15s ease' }}
                                    className="max-h-[80vh] max-w-full object-contain rounded-lg shadow-2xl border border-slate-800"
                                />
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* REQUEST DOCUMENT RESUBMISSION / REJECTION MODAL */}
            {showRejectionModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl shadow-xl max-w-md w-full border border-slate-200 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                <XCircle className="w-5 h-5 text-red-600" />
                                <h3 className="font-bold text-slate-900 text-base">Request Document Re-upload</h3>
                            </div>
                            <button onClick={() => setShowRejectionModal(false)} className="text-slate-400 hover:text-slate-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={handleSubmitRejection} className="space-y-4 text-xs">
                            <p className="text-slate-600 leading-relaxed">
                                Please specify the issue with {selectedStudent?.name}'s uploaded documents. This reason will be prominently displayed to the candidate on their onboarding portal.
                            </p>

                            <div className="space-y-2">
                                <label className="block font-semibold text-slate-800 mb-1">Select Primary Issue</label>
                                {COMMON_REJECTION_REASONS.map((reason, idx) => (
                                    <label
                                        key={idx}
                                        className={`flex items-center p-2.5 rounded-lg border cursor-pointer transition-all ${
                                            selectedReason === reason
                                                ? 'bg-red-50/70 border-red-300 text-red-950 font-semibold'
                                                : 'bg-white border-slate-200 hover:bg-slate-50 text-slate-700'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="rejectionReason"
                                            checked={selectedReason === reason}
                                            onChange={() => setSelectedReason(reason)}
                                            className="text-red-600 border-slate-300 focus:ring-red-500 mr-2.5"
                                        />
                                        <span>{reason}</span>
                                    </label>
                                ))}
                            </div>

                            <div>
                                <label className="block font-semibold text-slate-800 mb-1">
                                    Additional Feedback or Custom Instructions (Optional)
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder="e.g. Please provide a clear color scan of the front and back of your Aadhaar card..."
                                    value={customReason}
                                    onChange={e => setCustomReason(e.target.value)}
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500"
                                />
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100">
                                <button
                                    type="button"
                                    onClick={() => setShowRejectionModal(false)}
                                    className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg font-semibold text-xs"
                                >
                                    Cancel
                                </button>
                                <Button 
                                    type="submit" 
                                    variant="danger" 
                                    size="sm" 
                                    disabled={isSubmittingRejection}
                                    className="text-xs font-semibold"
                                >
                                    {isSubmittingRejection ? 'Updating...' : 'Confirm Rejection'}
                                </Button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

// Interactive Document Card Component
interface DocCardProps {
    title: string;
    description: string;
    url?: string;
    onInspect: (url: string, isPdf: boolean) => void;
    onUploadFile: (file: File) => void;
}

const InteractiveDocCard: React.FC<DocCardProps> = ({ title, description, url, onInspect, onUploadFile }) => {
    const isPdf = url?.startsWith('data:application/pdf') || false;
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    return (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-1">
                <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs truncate">{title}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        url ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'
                    }`}>
                        {url ? 'Uploaded' : 'Missing'}
                    </span>
                </div>
                <span className="text-[11px] text-slate-400 block">{description}</span>
            </div>

            {/* Document Thumbnail / Placeholder */}
            {url ? (
                <div 
                    onClick={() => onInspect(url, isPdf)}
                    className="h-28 bg-slate-50 rounded-lg border border-slate-200 flex flex-col items-center justify-center cursor-pointer hover:bg-blue-50/40 hover:border-blue-300 transition-all group overflow-hidden relative"
                >
                    {isPdf ? (
                        <div className="text-center p-2">
                            <FileText className="w-10 h-10 text-red-500 mx-auto mb-1 group-hover:scale-110 transition-transform" />
                            <span className="text-[10px] font-semibold text-slate-600 block">PDF Document</span>
                        </div>
                    ) : (
                        <img 
                            src={url} 
                            alt={title} 
                            className="h-full w-full object-contain p-1 group-hover:scale-105 transition-transform" 
                        />
                    )}
                    <div className="absolute inset-0 bg-slate-900/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-xs font-semibold gap-1">
                        <Eye className="w-4 h-4" /> Inspect
                    </div>
                </div>
            ) : (
                <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="h-28 bg-slate-50 rounded-lg border border-dashed border-slate-300 flex flex-col items-center justify-center text-center p-2 cursor-pointer hover:bg-slate-100/70 hover:border-blue-400 transition-colors"
                >
                    <UploadCloud className="w-6 h-6 text-slate-400 mb-1" />
                    <span className="text-[11px] font-semibold text-slate-600">Upload on behalf</span>
                    <span className="text-[10px] text-slate-400">JPG, PNG, or PDF</span>
                </div>
            )}

            {/* Hidden File Input for Recruiter Upload */}
            <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.pdf"
                className="hidden"
                onChange={e => {
                    if (e.target.files && e.target.files[0]) {
                        onUploadFile(e.target.files[0]);
                    }
                }}
            />

            {/* Action Bar */}
            <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-xs">
                {url ? (
                    <>
                        <button
                            type="button"
                            onClick={() => onInspect(url, isPdf)}
                            className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 text-[11px]"
                        >
                            <Eye className="w-3.5 h-3.5" /> Fullscreen
                        </button>
                        <a
                            href={url}
                            download={`${title}.${isPdf ? 'pdf' : 'png'}`}
                            className="text-slate-600 hover:text-slate-900 font-medium flex items-center gap-1 text-[11px]"
                        >
                            <Download className="w-3.5 h-3.5 text-slate-500" /> Download
                        </a>
                    </>
                ) : (
                    <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1 text-[11px] mx-auto"
                    >
                        <UploadCloud className="w-3.5 h-3.5" /> Select File
                    </button>
                )}
            </div>
        </div>
    );
};

// Status Badge Component
const StatusBadge = ({ status }: { status: string }) => {
    switch (status) {
        case 'PENDING_DOCS': 
            return (
                <span className="px-2 py-0.5 bg-slate-100 text-slate-600 text-[10px] rounded-full font-bold border border-slate-200">
                    Pending
                </span>
            );
        case 'DOCS_UPLOADED': 
            return (
                <span className="px-2 py-0.5 bg-amber-50 text-amber-800 border border-amber-200 text-[10px] rounded-full font-bold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                    Needs Review
                </span>
            );
        case 'VERIFIED': 
            return (
                <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] rounded-full font-bold flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600" />
                    Verified
                </span>
            );
        case 'REJECTED_DOCS': 
            return (
                <span className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 text-[10px] rounded-full font-bold flex items-center gap-1">
                    <X className="w-3 h-3 text-red-600" />
                    Rejected
                </span>
            );
        default: 
            return null;
    }
};

const CalendarIcon = ({ className }: { className?: string }) => (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" strokeWidth="2" />
        <line x1="16" y1="2" x2="16" y2="6" strokeWidth="2" />
        <line x1="8" y1="2" x2="8" y2="6" strokeWidth="2" />
        <line x1="3" y1="10" x2="21" y2="10" strokeWidth="2" />
    </svg>
);
