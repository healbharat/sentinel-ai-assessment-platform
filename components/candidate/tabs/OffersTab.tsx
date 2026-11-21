import React, { useState } from 'react';
import { CandidateOffer } from '../../../types';
import { Button } from '../../ui/Button';
import { 
    Gift, 
    Download, 
    CheckCircle2, 
    XCircle, 
    Calendar, 
    MapPin, 
    DollarSign, 
    Building2,
    FileText,
    ShieldCheck
} from 'lucide-react';
import { candidatePortalService } from '../../../services/candidatePortalService';

interface OffersTabProps {
    offers: CandidateOffer[];
    candidateUid: string;
    candidateName: string;
    onRefresh: () => void;
}

export const OffersTab: React.FC<OffersTabProps> = ({
    offers,
    candidateUid,
    candidateName,
    onRefresh
}) => {
    const [selectedOffer, setSelectedOffer] = useState<CandidateOffer | null>(null);
    const [responseAction, setResponseAction] = useState<'ACCEPT' | 'DECLINE' | null>(null);
    const [comments, setComments] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleConfirmResponse = async () => {
        if (!selectedOffer || !responseAction) return;
        setSubmitting(true);
        try {
            await candidatePortalService.respondToOffer({
                offerId: selectedOffer.id,
                candidateUid,
                candidateName,
                response: responseAction === 'ACCEPT' ? 'ACCEPTED' : 'DECLINED',
                comments
            });
            setResponseAction(null);
            setSelectedOffer(null);
            setComments('');
            onRefresh();
        } catch (e: any) {
            alert(e?.message || 'Error recording offer decision.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Official Offers</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                    Official employment and internship offers released by authorized recruiters.
                </p>
            </div>

            {offers.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400 space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                        <Gift className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">No Active Offers</h3>
                    <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                        When an organization completes your interviews and releases an approved official offer letter, it will appear here for your review and digital sign-off.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    {offers.map((offer) => (
                        <div key={offer.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                        {offer.organizationName}
                                    </span>
                                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                                        offer.status === 'ACCEPTED'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : offer.status === 'DECLINED'
                                            ? 'bg-red-50 text-red-700 border-red-200'
                                            : 'bg-amber-50 text-amber-700 border-amber-200'
                                    }`}>
                                        {offer.status === 'RELEASED' ? 'Awaiting Your Decision' : offer.status}
                                    </span>
                                </div>

                                <h3 className="text-lg font-bold text-slate-900">{offer.position}</h3>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-600 pt-1">
                                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                                        <DollarSign className="w-3.5 h-3.5 text-slate-400" />
                                        <span>{offer.compensation}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                                        <span>Start: {new Date(offer.startDate).toLocaleDateString()}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                        <span>{offer.workLocation} ({offer.workMode})</span>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    className="text-xs font-semibold"
                                    onClick={() => candidatePortalService.downloadOfferPdf(offer)}
                                >
                                    <Download className="w-3.5 h-3.5 mr-1" />
                                    <span>Download PDF</span>
                                </Button>

                                <Button
                                    variant="primary"
                                    size="sm"
                                    className="text-xs font-semibold"
                                    onClick={() => setSelectedOffer(offer)}
                                >
                                    Review & Decide
                                </Button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Offer Letter Review Modal */}
            {selectedOffer && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                    {selectedOffer.organizationName}
                                </span>
                                <h3 className="text-lg font-bold text-slate-900 mt-1">{selectedOffer.position}</h3>
                            </div>
                            <button onClick={() => { setSelectedOffer(null); setResponseAction(null); }} className="text-slate-400 font-bold hover:text-slate-600">✕</button>
                        </div>

                        <div className="space-y-4 text-xs text-slate-700">
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-2 gap-3">
                                <div>
                                    <span className="text-slate-400 block text-[11px]">Compensation / Stipend</span>
                                    <span className="font-bold text-slate-900 text-sm">{selectedOffer.compensation}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-[11px]">Start Date</span>
                                    <span className="font-bold text-slate-900">{new Date(selectedOffer.startDate).toLocaleDateString()}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-[11px]">Work Location</span>
                                    <span className="font-bold text-slate-900">{selectedOffer.workLocation}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400 block text-[11px]">Acceptance Deadline</span>
                                    <span className="font-bold text-slate-900 text-amber-700">{new Date(selectedOffer.acceptanceDeadline).toLocaleDateString()}</span>
                                </div>
                            </div>

                            <div>
                                <h4 className="font-bold text-slate-900 mb-1.5 uppercase tracking-wider text-[11px]">Key Terms & Conditions</h4>
                                <ul className="space-y-1.5 list-disc pl-4 text-slate-600 leading-relaxed">
                                    {(selectedOffer.termsAndConditions || [
                                        "Contingent upon verification of educational certificates.",
                                        "Compliance with organization IP and confidentiality agreements."
                                    ]).map((t, idx) => (
                                        <li key={idx}>{t}</li>
                                    ))}
                                </ul>
                            </div>

                            <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 flex items-center justify-between text-slate-600">
                                <div>
                                    <span className="text-[11px] block font-semibold text-slate-500">Authorized Signatory</span>
                                    <span className="font-bold text-slate-900">{selectedOffer.signatoryName}</span>
                                    <span className="text-[11px] block text-slate-500">{selectedOffer.signatoryTitle}</span>
                                </div>
                                <ShieldCheck className="w-6 h-6 text-blue-600" />
                            </div>

                            {selectedOffer.status === 'RELEASED' && (
                                <div className="pt-2 border-t border-slate-100 space-y-3">
                                    <h4 className="font-bold text-slate-900 text-xs">Your Decision:</h4>

                                    {responseAction ? (
                                        <div className="space-y-3 p-3 rounded-xl border border-slate-200 bg-slate-50">
                                            <p className="font-semibold text-xs text-slate-800">
                                                Confirm decision: <span className={responseAction === 'ACCEPT' ? 'text-emerald-700' : 'text-red-700'}>{responseAction}</span>
                                            </p>
                                            <textarea
                                                value={comments}
                                                onChange={(e) => setComments(e.target.value)}
                                                placeholder={responseAction === 'ACCEPT' ? "Optional acceptance note or joining query..." : "Reason for declining (optional)..."}
                                                className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs"
                                                rows={2}
                                            />
                                            <div className="flex gap-2">
                                                <Button variant="secondary" size="sm" onClick={() => setResponseAction(null)}>
                                                    Back
                                                </Button>
                                                <Button 
                                                    variant="primary" 
                                                    size="sm" 
                                                    disabled={submitting}
                                                    onClick={handleConfirmResponse}
                                                    className={responseAction === 'ACCEPT' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'}
                                                >
                                                    {submitting ? 'Recording...' : `Confirm ${responseAction === 'ACCEPT' ? 'Acceptance' : 'Decline'}`}
                                                </Button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex gap-3">
                                            <Button 
                                                variant="primary" 
                                                size="sm" 
                                                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-xs font-bold"
                                                onClick={() => setResponseAction('ACCEPT')}
                                            >
                                                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                                                <span>Accept Offer</span>
                                            </Button>

                                            <Button 
                                                variant="secondary" 
                                                size="sm" 
                                                className="flex-1 text-red-700 hover:bg-red-50 text-xs font-bold border-red-200"
                                                onClick={() => setResponseAction('DECLINE')}
                                            >
                                                <XCircle className="w-4 h-4 mr-1.5" />
                                                <span>Decline Offer</span>
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                            <Button 
                                variant="secondary" 
                                size="sm" 
                                onClick={() => candidatePortalService.downloadOfferPdf(selectedOffer)}
                            >
                                <Download className="w-3.5 h-3.5 mr-1" />
                                <span>Download PDF</span>
                            </Button>

                            <Button variant="secondary" size="sm" onClick={() => { setSelectedOffer(null); setResponseAction(null); }}>
                                Close
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
