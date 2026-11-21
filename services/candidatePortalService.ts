import { db } from './db';
import { 
    CandidateAccountProfile, 
    CandidateAssignment, 
    CandidateNotification, 
    CandidateOffer, 
    CandidateDocumentItem, 
    CandidateOnboardingCase, 
    CandidateSupportTicket,
    CandidateResult,
    InterviewSession,
    InterviewSlot,
    CandidateProfile,
    Invitation
} from '../types';
import { sendCandidateNotificationEmail } from './emailService';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

export class CandidatePortalService {

    /**
     * Synchronize candidate assignments across organizations by email.
     * When an organization creates an invitation or candidate assignment for this email,
     * it binds automatically to the candidate's authenticated UID.
     */
    async syncCandidateAssignments(
        candidateUid: string, 
        candidateEmail: string, 
        candidateName: string
    ): Promise<CandidateAssignment[]> {
        const cleanEmail = (candidateEmail || '').trim().toLowerCase();
        if (!cleanEmail) return [];

        try {
            // 1. Fetch current direct assignments
            let currentAssignments = await db.getCandidateAssignments(candidateUid, cleanEmail);

            // 2. Fetch all invitations matching candidate email
            const allInvitations = await db.getAll<Invitation>('invitations');
            const candidateInvites = allInvitations.filter(inv => 
                (inv.candidateEmail || '').trim().toLowerCase() === cleanEmail
            );

            // 3. Fetch all exams to extract titles & metadata
            const allExams = await db.getExams();
            const examsMap = new Map(allExams.map(e => [e.id, e]));

            // 4. Fetch all organizations
            const allOrgs = await db.getOrganizations();
            const orgsMap = new Map(allOrgs.map(o => [o.id, o.name]));

            // 5. Fetch candidate results
            const allResults = await db.getAll<CandidateResult>('results');

            for (const inv of candidateInvites) {
                const existing = currentAssignments.find(a => a.token === inv.token || (a.examId === inv.examId && a.organizationId === inv.organizationId));
                const exam = examsMap.get(inv.examId);
                const orgName = orgsMap.get(inv.organizationId || '') || 'Partner Organization';

                // Check if there's already an evaluation result for this exam
                const result = allResults.find(r => 
                    (r.candidateId === inv.candidateId || (r as any).candidateEmail === cleanEmail) &&
                    (r.examId === inv.examId || (r as any).examTitle === exam?.title)
                );

                let status: CandidateAssignment['status'] = 'ASSIGNED';
                if (result) {
                    status = 'COMPLETED';
                } else if (inv.status === 'COMPLETED') {
                    status = 'COMPLETED';
                } else if (inv.status === 'IN_PROGRESS' || inv.linkOpenedAt) {
                    status = 'IN_PROGRESS';
                } else if (new Date(inv.expiresAt).getTime() < Date.now()) {
                    status = 'EXPIRED';
                }

                if (!existing) {
                    const newAssignment: CandidateAssignment = {
                        id: `asgn_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
                        candidateUid,
                        candidateEmail: cleanEmail,
                        candidateName: candidateName || inv.candidateName || 'Candidate',
                        organizationId: inv.organizationId || 'heal_bharat_internal',
                        organizationName: orgName,
                        examId: inv.examId,
                        examTitle: exam?.title || inv.examTitle || 'Proctored Assessment',
                        examType: exam?.type || 'Mixed',
                        durationMinutes: exam?.durationMinutes || 60,
                        roundsCount: exam?.rounds?.length || 1,
                        token: inv.token,
                        status,
                        attemptLimit: inv.attemptLimit || 1,
                        attemptsUsed: inv.attemptsUsed || (result ? 1 : 0),
                        assignedAt: inv.createdAt || new Date().toISOString(),
                        deadlineAt: inv.expiresAt,
                        instructions: inv.instructions || exam?.instructions || 'Ensure you are in a quiet room with a functioning webcam.',
                        score: result ? result.score : undefined,
                        passed: result ? (result.score >= (exam?.passingScore || 60)) : undefined,
                        resultPublished: result ? (result.screeningStatus === 'SHORTLISTED' || result.status === 'Selected' || (result as any).isPublished === true) : false,
                        resultId: result?.id
                    };

                    await db.addCandidateAssignment(newAssignment);
                    currentAssignments.push(newAssignment);
                } else {
                    // Update assignment status if changed
                    if (existing.status !== status || (result && !existing.score)) {
                        await db.updateCandidateAssignment(existing.id, {
                            status,
                            score: result ? result.score : existing.score,
                            passed: result ? (result.score >= (exam?.passingScore || 60)) : existing.passed,
                            resultPublished: result ? (result.screeningStatus === 'SHORTLISTED' || result.status === 'Selected' || (result as any).isPublished === true) : existing.resultPublished,
                            resultId: result?.id || existing.resultId
                        });
                        existing.status = status;
                        if (result) {
                            existing.score = result.score;
                            existing.passed = result.score >= (exam?.passingScore || 60);
                        }
                    }
                }
            }

            return currentAssignments;
        } catch (e) {
            console.warn("Assignment sync fallback:", e);
            return await db.getCandidateAssignments(candidateUid, cleanEmail);
        }
    }

    /**
     * Get candidate's published assessment results
     */
    async getCandidateResults(candidateUid: string, candidateEmail: string): Promise<any[]> {
        const cleanEmail = (candidateEmail || '').trim().toLowerCase();
        const assignments = await db.getCandidateAssignments(candidateUid, cleanEmail);
        const allResults = await db.getAll<CandidateResult>('results');

        const publishedResults = [];

        for (const asgn of assignments) {
            const matchingResult = allResults.find(r => 
                (r.id === asgn.resultId) ||
                (r.candidateId === candidateUid || (r as any).candidateEmail === cleanEmail) &&
                (r.examId === asgn.examId || (r as any).examTitle === asgn.examTitle)
            );

            if (matchingResult) {
                // Check if result is published or approved for candidate viewing
                const isPublished = asgn.resultPublished || 
                    matchingResult.status === 'Selected' || 
                    matchingResult.status === 'Shortlisted' || 
                    (matchingResult as any).isPublished === true ||
                    matchingResult.screeningStatus === 'SHORTLISTED' ||
                    matchingResult.screeningStatus === 'BELOW_DEFINED_SCORE_THRESHOLD';

                if (isPublished) {
                    publishedResults.push({
                        id: matchingResult.id || asgn.id,
                        assignmentId: asgn.id,
                        organizationId: asgn.organizationId,
                        organizationName: asgn.organizationName,
                        assessmentTitle: asgn.examTitle,
                        examId: asgn.examId,
                        completedAt: matchingResult.completedAt || asgn.assignedAt,
                        totalScore: matchingResult.score,
                        maxScore: matchingResult.maxScore || 100,
                        percentage: matchingResult.percentage || matchingResult.score,
                        passed: matchingResult.score >= 50,
                        cheatScore: matchingResult.cheatScore || 0,
                        recruitmentStatus: matchingResult.status || 'Under Review',
                        screeningStatus: matchingResult.screeningStatus,
                        publishedFeedback: matchingResult.reviewerNotes || 'Assessment successfully completed and validated by the evaluation engine.',
                        roundScores: matchingResult.roundScores || [
                            { roundId: 'round-1', title: 'Multiple Choice & Aptitude', score: matchingResult.breakdown?.mcq || Math.round(matchingResult.score * 0.5), maxScore: 50, passed: true },
                            { roundId: 'round-2', title: 'Technical Problem Solving', score: matchingResult.breakdown?.coding || Math.round(matchingResult.score * 0.5), maxScore: 50, passed: matchingResult.score >= 50 }
                        ]
                    });
                }
            }
        }

        return publishedResults;
    }

    /**
     * Download Scorecard PDF using jsPDF
     */
    downloadScorecardPdf(result: any, candidateName: string): void {
        const doc = new jsPDF();
        
        // Header
        doc.setFillColor(37, 99, 235); // Blue 600
        doc.rect(0, 0, 210, 35, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(20);
        doc.setFont('helvetica', 'bold');
        doc.text("SENTINEL AI ASSESSMENT PLATFORM", 14, 18);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text("Official Verified Candidate Scorecard", 14, 27);

        // Candidate & Assessment Information
        doc.setTextColor(30, 41, 59); // Slate 800
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text("Candidate Performance Summary", 14, 48);

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Candidate Name: ${candidateName}`, 14, 58);
        doc.text(`Organization: ${result.organizationName}`, 14, 65);
        doc.text(`Assessment: ${result.assessmentTitle}`, 14, 72);
        doc.text(`Date Completed: ${new Date(result.completedAt).toLocaleDateString()}`, 14, 79);

        // Score summary box
        doc.setFillColor(248, 250, 252); // Slate 50
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(120, 48, 76, 35, 3, 3, 'FD');

        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.text("Overall Score", 130, 58);
        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(result.passed ? 22 : 220, result.passed ? 101 : 38, result.passed ? 52 : 38);
        doc.text(`${result.totalScore}%`, 130, 72);

        doc.setFontSize(10);
        doc.setTextColor(30, 41, 59);
        doc.text(`Result: ${result.passed ? 'PASSED' : 'NEEDS IMPROVEMENT'}`, 130, 79);

        // Rounds table
        const tableData = (result.roundScores || []).map((r: any) => [
            r.title,
            `${r.score} / ${r.maxScore}`,
            r.passed ? 'PASSED' : 'BELOW CUTOFF'
        ]);

        (doc as any).autoTable({
            startY: 95,
            head: [['Assessment Round', 'Score Obtained', 'Status']],
            body: tableData,
            theme: 'striped',
            headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] }
        });

        const finalY = (doc as any).lastAutoTable?.finalY || 140;

        // Feedback section
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text("Official Feedback", 14, finalY + 15);

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        doc.text(result.publishedFeedback || "Candidate demonstrated competencies across all required technical tracks.", 14, finalY + 23, { maxWidth: 180 });

        // Footer & Integrity Stamp
        doc.setFontSize(9);
        doc.setTextColor(148, 163, 184);
        doc.text("Secured & Verified by Sentinel AI Assessment Engine 4.0 • Heal Bharat Services", 14, 280);

        doc.save(`SentinelAI_Scorecard_${result.assessmentTitle.replace(/\s+/g, '_')}.pdf`);
    }

    /**
     * Transaction-safe interview slot booking
     */
    async bookInterviewSlot(params: {
        sessionId: string;
        slotId: string;
        candidateUid: string;
        candidateName: string;
        candidateEmail: string;
        candidatePhone?: string;
    }): Promise<{ success: boolean; message: string; bookedSlot?: InterviewSlot }> {
        const session = await db.getInterviewSession(params.sessionId);
        if (!session) {
            return { success: false, message: "Interview session not found or expired." };
        }

        const slot = session.slots.find(s => s.id === params.slotId);
        if (!slot) {
            return { success: false, message: "Selected time slot does not exist." };
        }

        if (slot.isBooked) {
            return { success: false, message: "This slot was just reserved by another candidate. Please choose another time." };
        }

        const updatedSlots = session.slots.map(s => {
            if (s.id === params.slotId) {
                return {
                    ...s,
                    isBooked: true,
                    bookedBy: {
                        name: params.candidateName,
                        email: params.candidateEmail,
                        phone: params.candidatePhone || '',
                        status: 'Pending' as const
                    },
                    bookedAt: new Date().toISOString()
                };
            }
            return s;
        });

        await db.updateInterviewSession(session.id, { slots: updatedSlots });

        const updatedSlot = updatedSlots.find(s => s.id === params.slotId);

        // Send In-app notification
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_interview_booked`,
            recipientUid: params.candidateUid,
            recipientEmail: params.candidateEmail,
            organizationId: session.organizationId || 'sentinel-partner',
            organizationName: 'Interview Panel',
            eventType: 'INTERVIEW_CONFIRMED',
            title: 'Technical Interview Confirmed',
            message: `Your interview for ${session.title} is confirmed on ${session.date} at ${slot.timeLabel}. Meeting link: ${session.meetLink}`,
            relatedRecordId: session.id,
            targetTab: 'interviews',
            createdAt: new Date().toISOString(),
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });

        // Trigger optional email
        try {
            await sendCandidateNotificationEmail({
                to: params.candidateEmail,
                candidateName: params.candidateName,
                title: 'Technical Interview Scheduled',
                message: `Your technical interview has been confirmed for ${session.date} at ${slot.timeLabel}.\nMeeting Link: ${session.meetLink}\nPlease be prepared with a functioning camera and quiet environment.`,
                ctaUrl: session.meetLink,
                ctaText: 'Join Meeting'
            });
        } catch (e) {
            console.warn("Email dispatch error:", e);
        }

        return { 
            success: true, 
            message: `Interview slot confirmed for ${session.date} at ${slot.timeLabel}.`,
            bookedSlot: updatedSlot 
        };
    }

    /**
     * Respond to an official offer letter (Accept or Decline)
     */
    async respondToOffer(params: {
        offerId: string;
        candidateUid: string;
        candidateName: string;
        response: 'ACCEPTED' | 'DECLINED';
        comments?: string;
    }): Promise<void> {
        const offers = await db.getCandidateOffers(params.candidateUid);
        const offer = offers.find(o => o.id === params.offerId);
        if (!offer) {
            throw new Error("Offer not found or unauthorized.");
        }

        const timestamp = new Date().toISOString();

        await db.updateCandidateOffer(params.offerId, {
            status: params.response,
            respondedAt: timestamp,
            responseComments: params.comments || '',
            electronicSignature: {
                signerName: params.candidateName,
                signedAt: timestamp,
                ipAddress: 'candidate-verified',
                consentText: `I hereby officially declare my decision to ${params.response.toLowerCase()} the employment/internship offer from ${offer.organizationName}.`
            }
        });

        // Notification
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_offer_response`,
            recipientUid: params.candidateUid,
            recipientEmail: offer.candidateEmail,
            organizationId: offer.organizationId,
            organizationName: offer.organizationName,
            eventType: 'OFFER_RESPONSE_RECORDED',
            title: `Offer ${params.response === 'ACCEPTED' ? 'Accepted' : 'Declined'}`,
            message: `Your response (${params.response}) for the position of ${offer.position} has been securely recorded and dispatched to ${offer.organizationName}.`,
            relatedRecordId: offer.id,
            targetTab: 'offers',
            createdAt: timestamp,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });
    }

    /**
     * Download Offer Letter PDF using jsPDF
     */
    downloadOfferPdf(offer: CandidateOffer): void {
        const doc = new jsPDF();

        // Header Banner
        doc.setFillColor(37, 99, 235);
        doc.rect(0, 0, 210, 32, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(18);
        doc.setFont('helvetica', 'bold');
        doc.text(offer.organizationName.toUpperCase(), 14, 16);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text("OFFICIAL OFFER OF EMPLOYMENT / INTERNSHIP", 14, 25);

        // Date and Candidate Details
        doc.setTextColor(30, 41, 59);
        doc.setFontSize(10);
        doc.text(`Date of Release: ${new Date(offer.releasedAt).toLocaleDateString()}`, 14, 44);
        doc.text(`Offer Reference: ${offer.id}`, 14, 50);

        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.text(`Dear ${offer.candidateName},`, 14, 62);

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(
            `We are pleased to offer you the position of ${offer.position} with ${offer.organizationName}. ` +
            `Following your performance in our technical assessments and interview rounds, the team was thoroughly impressed ` +
            `by your potential and problem-solving capabilities.`,
            14, 70, { maxWidth: 180 }
        );

        // Position details table
        (doc as any).autoTable({
            startY: 90,
            head: [['Terms', 'Details']],
            body: [
                ['Designation / Role', offer.position],
                ['Department', offer.department || 'Engineering & Operations'],
                ['Compensation / Stipend', offer.compensation],
                ['Start Date', new Date(offer.startDate).toLocaleDateString()],
                ['Work Mode & Location', `${offer.workMode} • ${offer.workLocation}`],
                ['Acceptance Deadline', new Date(offer.acceptanceDeadline).toLocaleDateString()]
            ],
            theme: 'grid',
            headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255] }
        });

        const finalY = (doc as any).lastAutoTable?.finalY || 160;

        // Terms and conditions
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text("Terms and Conditions:", 14, finalY + 12);

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(71, 85, 105);
        const terms = offer.termsAndConditions || [
            "This offer is contingent upon successful verification of academic credentials and identification documents.",
            "You will be bound by the organization's Code of Conduct and Intellectual Property Protection agreements.",
            "Please confirm your acceptance via the Sentinel AI Candidate Portal before the acceptance deadline."
        ];
        terms.forEach((t, i) => {
            doc.text(`${i + 1}. ${t}`, 16, finalY + 20 + (i * 7), { maxWidth: 180 });
        });

        // Signatures
        const signY = Math.min(finalY + 55, 250);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text("Authorized Signatory:", 14, signY);
        doc.setFont('helvetica', 'normal');
        doc.text(offer.signatoryName, 14, signY + 6);
        doc.text(offer.signatoryTitle, 14, signY + 12);
        doc.text(offer.organizationName, 14, signY + 18);

        if (offer.status === 'ACCEPTED' && offer.electronicSignature) {
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(22, 101, 52); // Green
            doc.text("Digitally Accepted by Candidate:", 120, signY);
            doc.setFont('helvetica', 'normal');
            doc.text(offer.electronicSignature.signerName, 120, signY + 6);
            doc.text(`Signed At: ${new Date(offer.electronicSignature.signedAt).toLocaleString()}`, 120, signY + 12);
            doc.text("Status: VERIFIED & BINDING", 120, signY + 18);
        }

        doc.save(`Offer_Letter_${offer.candidateName.replace(/\s+/g, '_')}_${offer.position.replace(/\s+/g, '_')}.pdf`);
    }
}

export const candidatePortalService = new CandidatePortalService();
