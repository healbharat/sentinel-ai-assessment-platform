import React, { useState } from 'react';
import { CandidateDocumentItem } from '../../../types';
import { Button } from '../../ui/Button';
import { 
    FileCheck2, 
    UploadCloud, 
    CheckCircle2, 
    AlertCircle, 
    Clock, 
    FileText, 
    Building2,
    ShieldCheck
} from 'lucide-react';
import { db } from '../../../services/db';
import { companyCandidateIntegrationService } from '../../../services/companyCandidateIntegrationService';

interface DocumentsTabProps {
    documents: CandidateDocumentItem[];
    candidateUid: string;
    onRefresh: () => void;
}

export const DocumentsTab: React.FC<DocumentsTabProps> = ({
    documents,
    candidateUid,
    onRefresh
}) => {
    const [uploadingDocId, setUploadingDocId] = useState<string | null>(null);

    // Default required documents template if empty
    const checklist: CandidateDocumentItem[] = documents.length > 0 ? documents : [
        { id: 'doc_photo', candidateUid, organizationId: 'general', documentType: 'PASSPORT_PHOTO', title: 'Passport Photograph', description: 'Recent color passport photo with clear background (JPG/PNG).', isMandatory: true, status: 'NOT_UPLOADED' },
        { id: 'doc_id', candidateUid, organizationId: 'general', documentType: 'GOVT_ID', title: 'Government Identification', description: 'National Identity / Passport / Driving License.', isMandatory: true, status: 'NOT_UPLOADED' },
        { id: 'doc_degree', candidateUid, organizationId: 'general', documentType: 'DEGREE_CERTIFICATE', title: 'Degree / Passing Certificate', description: 'Undergraduate or postgraduate degree completion certificate (PDF).', isMandatory: true, status: 'NOT_UPLOADED' },
        { id: 'doc_marksheet', candidateUid, organizationId: 'general', documentType: 'MARKSHEET', title: 'Academic Marksheet / Transcript', description: 'Consolidated final marksheet or grade transcript (PDF).', isMandatory: true, status: 'NOT_UPLOADED' },
        { id: 'doc_resume', candidateUid, organizationId: 'general', documentType: 'RESUME', title: 'Updated Curriculum Vitae (CV)', description: 'Latest resume reflecting skills and projects (PDF).', isMandatory: false, status: 'NOT_UPLOADED' }
    ];

    const handleFileSelect = async (docItem: CandidateDocumentItem, e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || !e.target.files[0]) return;
        const file = e.target.files[0];

        // Validation: 5MB max
        if (file.size > 5 * 1024 * 1024) {
            alert("File size exceeds 5MB limit. Please upload a compressed document.");
            return;
        }

        const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
        if (!allowedTypes.includes(file.type)) {
            alert("Invalid file format. Allowed types: PDF, JPG, PNG.");
            return;
        }

        setUploadingDocId(docItem.id);

        try {
            // Read file as data URL / simulated protected storage reference
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = async () => {
                const dataUrl = reader.result as string;

                const updatedDoc: CandidateDocumentItem = {
                    ...docItem,
                    candidateUid,
                    fileName: file.name,
                    fileSizeBytes: file.size,
                    fileType: file.type,
                    uploadedAt: new Date().toISOString(),
                    status: 'UPLOADED',
                    fileUrl: dataUrl.length < 200000 ? dataUrl : 'storage_protected_ref'
                };

                await db.saveCandidateDocument(updatedDoc);

                // Authoritative Real-Time Sync: Update candidate profile document status in organization dashboard
                await companyCandidateIntegrationService.onDocumentUploaded({
                    documentId: updatedDoc.id,
                    candidateUid,
                    organizationId: docItem.organizationId || 'general',
                    documentType: docItem.documentType,
                    documentName: docItem.title,
                    fileUrl: updatedDoc.fileUrl || '',
                    fileSize: file.size
                }).catch(e => console.warn("Real-time document upload sync deferred:", e));

                setUploadingDocId(null);
                onRefresh();
            };
        } catch (e: any) {
            alert("Error processing file upload: " + e?.message);
            setUploadingDocId(null);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Document Verification</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                    Secure credential repository for background verification and employer compliance.
                </p>
            </div>

            {/* Checklist */}
            <div className="space-y-3">
                {checklist.map((docItem) => (
                    <div 
                        key={docItem.id} 
                        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <h4 className="text-sm font-bold text-slate-900">{docItem.title}</h4>
                                {docItem.isMandatory && (
                                    <span className="text-[10px] font-bold uppercase text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-200">
                                        Mandatory
                                    </span>
                                )}
                            </div>
                            <p className="text-xs text-slate-500">{docItem.description}</p>
                            {docItem.fileName && (
                                <span className="text-[11px] text-blue-600 font-medium block">
                                    Uploaded: {docItem.fileName} ({Math.round((docItem.fileSizeBytes || 0) / 1024)} KB)
                                </span>
                            )}
                            {docItem.reviewerRemarks && (
                                <p className="text-xs text-amber-700 bg-amber-50 p-2 rounded-lg border border-amber-200 mt-1">
                                    Reviewer Remarks: {docItem.reviewerRemarks}
                                </p>
                            )}
                        </div>

                        <div className="flex items-center gap-3">
                            <span className={`text-xs font-bold px-3 py-1 rounded-full border ${
                                docItem.status === 'VERIFIED'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : docItem.status === 'UPLOADED' || docItem.status === 'UNDER_REVIEW'
                                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                                    : docItem.status === 'REJECTED' || docItem.status === 'RESUBMISSION_REQUIRED'
                                    ? 'bg-red-50 text-red-700 border-red-200'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}>
                                {docItem.status === 'NOT_UPLOADED' ? 'Pending Upload' : docItem.status}
                            </span>

                            <label className="cursor-pointer">
                                <input
                                    type="file"
                                    className="hidden"
                                    onChange={(e) => handleFileSelect(docItem, e)}
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    disabled={uploadingDocId === docItem.id || docItem.status === 'VERIFIED'}
                                />
                                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                                    docItem.status === 'VERIFIED'
                                        ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                }`}>
                                    <UploadCloud className="w-3.5 h-3.5 text-slate-500" />
                                    <span>{uploadingDocId === docItem.id ? 'Uploading...' : docItem.status === 'NOT_UPLOADED' ? 'Upload' : 'Replace'}</span>
                                </span>
                            </label>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};
