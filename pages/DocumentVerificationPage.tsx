import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { db } from '../services/db';
import { Button } from '../components/ui/Button';
import { UploadCloud, CheckCircle2, AlertCircle, FileText, ShieldCheck, ArrowRight } from 'lucide-react';
import { SelectedStudent } from '../types';

export const DocumentVerificationPage: React.FC = () => {
    const { studentId } = useParams<{ studentId: string }>();
    const navigate = useNavigate();
    const [student, setStudent] = useState<SelectedStudent | null>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    const [files, setFiles] = useState<{
        aadhar: File | null;
        marksheet: File | null;
        passportPhoto: File | null;
    }>({ aadhar: null, marksheet: null, passportPhoto: null });

    useEffect(() => {
        const fetchStudent = async () => {
            if (!studentId) return;
            const data = await db.getSelectedStudent(studentId);
            if (data) {
                setStudent(data);
            } else {
                setError('Student record not found or link expired.');
            }
            setLoading(false);
        };
        fetchStudent();
    }, [studentId]);

    const handleFileChange = (type: 'aadhar' | 'marksheet' | 'passportPhoto', e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];

            if (file.size > 50 * 1024) {
                alert(`File ${file.name} is too large. Maximum allowed size is 50KB.`);
                return;
            }
            if (!['image/jpeg', 'image/png', 'image/jpg', 'application/pdf'].includes(file.type)) {
                alert(`Invalid file format for ${file.name}. Only JPG, PNG, and PDF files are accepted.`);
                return;
            }

            setFiles(prev => ({ ...prev, [type]: file }));
        }
    };

    const convertToBase64 = (file: File): Promise<string> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = error => reject(error);
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!student) return;
        if ((import.meta as any).env?.VITE_STORAGE_ENABLED !== 'true') {
            alert("Document upload is currently unavailable because secure Firebase Storage has not been initialized on this project.");
            return;
        }
        if (!files.aadhar || !files.marksheet || !files.passportPhoto) {
            alert("Please upload your Aadhar Card, Marksheet, and Passport Photo.");
            return;
        }

        setSubmitting(true);
        try {
            const aadharUrl = await convertToBase64(files.aadhar);
            const marksheetUrl = await convertToBase64(files.marksheet);
            const passportPhotoUrl = await convertToBase64(files.passportPhoto);

            const documents: any = { marksheetUrl, aadharUrl, passportPhotoUrl };

            await db.updateSelectedStudent(student.id, {
                status: 'DOCS_UPLOADED',
                documents: documents
            });

            setStudent(prev => prev ? { ...prev, status: 'DOCS_UPLOADED' } : null);
            alert("Documents submitted successfully.");
        } catch (err) {
            console.error(err);
            alert("Error submitting documents. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="flex items-center gap-3 text-slate-600 text-sm">
                    <div className="w-5 h-5 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                    <span>Loading verification portal...</span>
                </div>
            </div>
        );
    }

    if (error || !student) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-sm w-full text-center shadow-sm">
                    <div className="w-12 h-12 bg-red-50 border border-red-200 rounded-xl flex items-center justify-center mx-auto mb-4 text-red-600">
                        <AlertCircle className="w-6 h-6" />
                    </div>
                    <h1 className="text-base font-bold text-slate-900 mb-1">Access link expired</h1>
                    <p className="text-xs text-slate-500">{error || "Student record not found."}</p>
                </div>
            </div>
        );
    }

    if (student.status === 'DOCS_UPLOADED' || student.status === 'VERIFIED') {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 md:p-10 text-center max-w-lg w-full">
                    <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto mb-5 text-emerald-600">
                        <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-3">
                        {student.status === 'VERIFIED' ? 'Verified' : 'Under review'}
                    </span>
                    <h1 className="text-2xl font-bold text-slate-900 mb-2">Documents received</h1>
                    <p className="text-sm text-slate-600 mb-6 leading-relaxed">
                        Your identification and academic credentials have been securely stored and queued for organization verification.
                    </p>
                    {student.status === 'VERIFIED' && (
                        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-medium mb-6">
                            Verification complete. Your onboarding process has officially progressed.
                        </div>
                    )}
                    <Button variant="secondary" onClick={() => navigate('/')} className="w-full">
                        Return to home
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 py-10 px-4">
            <div className="max-w-2xl mx-auto">
                {/* Brand / Header */}
                <div className="text-center mb-8">
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200 mb-3">
                        <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                        <span>Secure credential verification</span>
                    </div>
                    <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Document verification</h1>
                    <p className="text-sm text-slate-600 mt-1">Please provide the required verification records to proceed with onboarding.</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden p-6 md:p-8">
                    {/* Candidate Details */}
                    <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
                        <h2 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3 flex items-center gap-2">
                            <FileText className="w-4 h-4 text-blue-600" />
                            <span>Candidate information</span>
                        </h2>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                                <span className="text-slate-500">Full name:</span>
                                <span className="font-semibold text-slate-900 ml-1.5">{student.name}</span>
                            </div>
                            <div>
                                <span className="text-slate-500">Email:</span>
                                <span className="font-semibold text-slate-900 ml-1.5">{student.email}</span>
                            </div>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Rejection Feedback if applicable */}
                        {student.status === 'REJECTED_DOCS' && (
                            <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex gap-3 text-red-900 text-xs">
                                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                                <div>
                                    <p className="font-bold text-red-800">Action Required: Document Resubmission Requested</p>
                                    <p className="text-red-700 mt-1 leading-relaxed">
                                        {student.rejectionReason || "Your previously submitted documents did not meet verification criteria. Please upload clear, updated copies."}
                                    </p>
                                </div>
                            </div>
                        )}

                        {(import.meta as any).env?.VITE_STORAGE_ENABLED !== 'true' && (
                            <div className="bg-red-50 border border-red-200 p-4 rounded-xl flex gap-3 text-red-900 text-xs">
                                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                                <div>
                                    <p className="font-semibold mb-1 text-red-800">Document Storage Unavailable</p>
                                    <p className="text-red-700">Secure Firebase Storage is not yet initialized on this project. Document uploads are disabled to protect candidate files.</p>
                                </div>
                            </div>
                        )}

                        {/* Requirements Banner */}
                        <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex gap-3 text-amber-900 text-xs">
                            <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="font-semibold mb-1 text-amber-800">Upload guidelines</p>
                                <ul className="list-disc ml-4 space-y-0.5 text-amber-700">
                                    <li>Maximum file size: 50 KB per document</li>
                                    <li>Supported formats: JPG, PNG, or PDF</li>
                                    <li>All 3 documents are required for review</li>
                                </ul>
                            </div>
                        </div>

                        {/* File Inputs */}
                        <div className="space-y-4">
                            {/* Aadhar */}
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                                    Aadhar card <span className="text-red-500">*</span>
                                </label>
                                <div className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
                                    files.aadhar 
                                        ? 'border-emerald-300 bg-emerald-50/40' 
                                        : 'border-slate-200 hover:border-blue-400 bg-slate-50/50'
                                }`}>
                                    <input
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.pdf"
                                        onChange={(e) => handleFileChange('aadhar', e)}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                    />
                                    {files.aadhar ? (
                                        <div className="flex items-center justify-center gap-2 text-emerald-700 text-xs font-semibold">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                            <span>{files.aadhar.name}</span>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-1.5 text-xs text-slate-500">
                                            <UploadCloud className="w-6 h-6 text-slate-400" />
                                            <span className="font-medium text-slate-700">Click or drag file here</span>
                                            <span className="text-[11px] text-slate-400">Government-issued identity document</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Marksheet */}
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                                    Academic marksheet <span className="text-red-500">*</span>
                                </label>
                                <div className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
                                    files.marksheet 
                                        ? 'border-emerald-300 bg-emerald-50/40' 
                                        : 'border-slate-200 hover:border-blue-400 bg-slate-50/50'
                                }`}>
                                    <input
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.pdf"
                                        onChange={(e) => handleFileChange('marksheet', e)}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                    />
                                    {files.marksheet ? (
                                        <div className="flex items-center justify-center gap-2 text-emerald-700 text-xs font-semibold">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                            <span>{files.marksheet.name}</span>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-1.5 text-xs text-slate-500">
                                            <UploadCloud className="w-6 h-6 text-slate-400" />
                                            <span className="font-medium text-slate-700">Click or drag file here</span>
                                            <span className="text-[11px] text-slate-400">Current or most recent semester marksheet</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Passport Photo */}
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                                    Passport size photograph <span className="text-red-500">*</span>
                                </label>
                                <div className={`relative border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer ${
                                    files.passportPhoto 
                                        ? 'border-emerald-300 bg-emerald-50/40' 
                                        : 'border-slate-200 hover:border-blue-400 bg-slate-50/50'
                                }`}>
                                    <input
                                        type="file"
                                        accept=".jpg,.jpeg,.png,.pdf"
                                        onChange={(e) => handleFileChange('passportPhoto', e)}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                    />
                                    {files.passportPhoto ? (
                                        <div className="flex items-center justify-center gap-2 text-emerald-700 text-xs font-semibold">
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                            <span>{files.passportPhoto.name}</span>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col items-center gap-1.5 text-xs text-slate-500">
                                            <UploadCloud className="w-6 h-6 text-slate-400" />
                                            <span className="font-medium text-slate-700">Click or drag file here</span>
                                            <span className="text-[11px] text-slate-400">Clear frontal face portrait</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <Button
                            type="submit"
                            variant="primary"
                            disabled={submitting || !files.aadhar || !files.marksheet || !files.passportPhoto}
                            className="w-full py-2.5 text-sm flex items-center justify-center gap-2 mt-6"
                        >
                            {submitting ? (
                                <>
                                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                    <span>Uploading documents...</span>
                                </>
                            ) : (
                                <>
                                    <span>Submit documents for verification</span>
                                    <ArrowRight className="w-4 h-4" />
                                </>
                            )}
                        </Button>
                    </form>
                </div>
            </div>
        </div>
    );
};
