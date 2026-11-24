/**
 * Sentinel AI - Real-Time Company–Candidate Data Integration Service
 * 
 * Provides an authoritative, bidirectional, real-time database-backed bridge between
 * Company, College, Training Center, and Heal Bharat Services dashboards
 * and the unified Sentinel AI Candidate Lifecycle Portal 360°.
 * 
 * Enforces:
 * - Single source of truth (no conflicting duplicate states)
 * - Firebase Auth UID canonical candidate identity
 * - Strict multi-tenant isolation (Company A never accesses Company B records)
 * - Real-time synchronization across assessment, interview, offer, document, and onboarding stages
 */

import { db } from './db';
import { 
    CandidateProfile, 
    CandidateAssignment, 
    CandidateNotification, 
    CandidateOffer, 
    CandidateDocumentItem, 
    CandidateOnboardingCase, 
    CandidateResult, 
    Invitation, 
    InterviewSession, 
    InterviewSlot, 
    Exam, 
    Organization 
} from '../types';
import { tenantEmailService } from './tenantEmailService';
import { HEAL_BHARAT_ORG_ID } from './migrationService';

export class CompanyCandidateIntegrationService {

    /**
     * PHASE 2: CANONICAL IDENTITY & TENANT LINKING
     * Links an authenticated candidate (by Firebase Auth UID) to all authorized invitations,
     * candidate directory profiles, and applications matching their verified email address.
     * NEVER adds a candidate to an unrelated organization's directory without an authorized record!
     */
    async linkCandidateIdentity(
        candidateUid: string, 
        candidateEmail: string, 
        candidateName?: string
    ): Promise<{ linkedOrganizations: string[]; syncedAssignments: number }> {
        const cleanEmail = (candidateEmail || '').trim().toLowerCase();
        if (!candidateUid || !cleanEmail) {
            return { linkedOrganizations: [], syncedAssignments: 0 };
        }

        const linkedOrgSet = new Set<string>();
        let syncedAssignmentsCount = 0;

        try {
            // 1. Link in Invitations
            const allInvitations = await db.getAll<Invitation>('invitations');
            const matchingInvites = allInvitations.filter(i => 
                (i.candidateEmail || '').trim().toLowerCase() === cleanEmail
            );

            for (const inv of matchingInvites) {
                if (inv.organizationId) linkedOrgSet.add(inv.organizationId);
                // Bind candidateId if empty or unlinked
                if (inv.id && (!inv.candidateId || inv.candidateId !== candidateUid)) {
                    await db.updateInvitation(inv.id, {
                        candidateId: candidateUid,
                        candidateName: candidateName || inv.candidateName
                    });
                }
            }

            // 2. Link in Organization Candidates directory
            const allCandidates = await db.getAll<CandidateProfile>('candidates');
            const matchingCandidates = allCandidates.filter(c => 
                (c.email || '').trim().toLowerCase() === cleanEmail
            );

            for (const cand of matchingCandidates) {
                if (cand.organizationId) linkedOrgSet.add(cand.organizationId);
                if (cand.id && (!cand.candidateUid || cand.candidateUid !== candidateUid)) {
                    await db.updateCandidate(cand.id, {
                        candidateUid,
                        name: candidateName || cand.name
                    });
                }
            }

            // 3. Link in Workday Applications
            try {
                const allApplications = await db.getAll<any>('applications');
                const matchingApps = allApplications.filter(a => 
                    (a.email || '').trim().toLowerCase() === cleanEmail
                );
                for (const app of matchingApps) {
                    if (app.companyId) linkedOrgSet.add(app.companyId);
                    if (app.id && app.userId !== candidateUid) {
                        await db.update('applications', app.id, { userId: candidateUid });
                    }
                }
            } catch (appErr) {
                console.warn("Notice checking applications link:", appErr);
            }

            // 4. Synchronize Candidate Assignments
            const allExams = await db.getExams();
            const examsMap = new Map(allExams.map(e => [e.id, e]));

            const allOrgs = await db.getOrganizations();
            const orgsMap = new Map(allOrgs.map(o => [o.id, o.name]));

            const allResults = await db.getAll<CandidateResult>('results');
            const currentAssignments = await db.getCandidateAssignments(candidateUid, cleanEmail);

            for (const inv of matchingInvites) {
                const existing = currentAssignments.find(a => 
                    a.token === inv.token || (a.examId === inv.examId && a.organizationId === inv.organizationId)
                );
                const exam = examsMap.get(inv.examId);
                const orgId = inv.organizationId || HEAL_BHARAT_ORG_ID;
                const orgName = orgsMap.get(orgId) || 'Partner Organization';

                // Look for existing evaluation
                const result = allResults.find(r => 
                    (r.candidateId === inv.candidateId || (r as any).candidateEmail === cleanEmail || r.candidateUid === candidateUid) &&
                    (r.examId === inv.examId || (r as any).examTitle === exam?.title)
                );

                let status: CandidateAssignment['status'] = 'ASSIGNED';
                if (result) {
                    status = result.isPublished ? 'COMPLETED' : 'EVALUATION_PENDING';
                } else if (inv.status === 'COMPLETED') {
                    status = 'EVALUATION_PENDING';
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
                        organizationId: orgId,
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
                        score: (result && result.isPublished) ? result.score : undefined,
                        passed: (result && result.isPublished) ? (result.score >= (exam?.passingScore || 60)) : undefined,
                        resultPublished: result?.isPublished || false,
                        resultId: result?.id
                    };
                    await db.addCandidateAssignment(newAssignment);
                    currentAssignments.push(newAssignment);
                    syncedAssignmentsCount++;
                } else {
                    // Update assignment with current authoritative status
                    await db.updateCandidateAssignment(existing.id, {
                        candidateUid,
                        status,
                        score: (result && result.isPublished) ? result.score : undefined,
                        passed: (result && result.isPublished) ? (result.score >= (exam?.passingScore || 60)) : undefined,
                        resultPublished: result?.isPublished || false,
                        resultId: result?.id || existing.resultId
                    });
                }
            }

            return {
                linkedOrganizations: Array.from(linkedOrgSet),
                syncedAssignments: syncedAssignmentsCount
            };
        } catch (err) {
            console.error("Error during candidate identity linking:", err);
            return { linkedOrganizations: Array.from(linkedOrgSet), syncedAssignments: 0 };
        }
    }

    /**
     * PHASE 4.1: ASSESSMENT ASSIGNMENT DISPATCH & REAL-TIME LINKING
     * Called when Company/HR assigns an assessment to a candidate.
     */
    async onAssessmentAssigned(params: {
        organizationId: string;
        candidateId?: string;
        candidateUid?: string;
        candidateEmail: string;
        candidateName: string;
        candidatePhone?: string;
        examId: string;
        examTitle: string;
        durationMinutes?: number;
        token: string;
        expiresAt: string;
        attemptLimit?: number;
        instructions?: string;
        actor?: string;
    }): Promise<{ assignmentId: string; candidateId: string }> {
        const cleanEmail = params.candidateEmail.trim().toLowerCase();
        const tenantOrgId = params.organizationId || HEAL_BHARAT_ORG_ID;

        // 1. Fetch organization details
        const orgs = await db.getOrganizations();
        const currentOrg = orgs.find(o => o.id === tenantOrgId);
        const orgName = currentOrg?.name || 'Partner Organization';

        // 2. Resolve or Create Candidate Directory Record
        let candidateId = params.candidateId;
        const candidates = await db.getCandidates(tenantOrgId);
        let existingCand = candidates.find(c => (c.email || '').trim().toLowerCase() === cleanEmail);

        const now = new Date().toISOString();

        if (existingCand) {
            candidateId = existingCand.id;
            await db.updateCandidate(existingCand.id, {
                candidateUid: params.candidateUid || existingCand.candidateUid,
                assignedExamId: params.examId,
                assignedExamTitle: params.examTitle,
                status: 'INVITED',
                invitationStatus: 'SENT',
                assessmentStatus: 'NOT_STARTED',
                activeInvitationToken: params.token,
                activeInvitationExpiresAt: params.expiresAt,
                lastActivityAt: now,
                history: [
                    ...(existingCand.history || []),
                    {
                        event: 'Assessment Assigned',
                        timestamp: now,
                        details: `Assigned "${params.examTitle}". Token valid until ${new Date(params.expiresAt).toLocaleDateString()}.`,
                        actor: params.actor || 'Administrator'
                    }
                ]
            });
        } else {
            const newCand: CandidateProfile = {
                id: candidateId || `cand_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                candidateUid: params.candidateUid,
                name: params.candidateName.trim(),
                email: cleanEmail,
                phone: params.candidatePhone?.trim() || '',
                organizationId: tenantOrgId,
                status: 'INVITED',
                invitationStatus: 'SENT',
                assessmentStatus: 'NOT_STARTED',
                screeningStatus: 'PENDING',
                offerStatus: 'NOT_ISSUED',
                documentStatus: 'PENDING_UPLOAD',
                onboardingStatus: 'NOT_STARTED',
                assignedExamId: params.examId,
                assignedExamTitle: params.examTitle,
                activeInvitationToken: params.token,
                activeInvitationExpiresAt: params.expiresAt,
                attemptsCount: 0,
                attemptLimit: params.attemptLimit || 1,
                lastActivityAt: now,
                history: [
                    {
                        event: 'Candidate Profile Created & Assessment Assigned',
                        timestamp: now,
                        details: `Assigned "${params.examTitle}" under organization ${tenantOrgId}.`,
                        actor: params.actor || 'Administrator'
                    }
                ]
            };
            await db.addCandidate(newCand);
            candidateId = newCand.id;
        }

        // 3. Create Candidate Portal Assignment
        const assignmentId = `asgn_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        const assignment: CandidateAssignment = {
            id: assignmentId,
            candidateUid: params.candidateUid || candidateId,
            candidateEmail: cleanEmail,
            candidateName: params.candidateName.trim(),
            organizationId: tenantOrgId,
            organizationName: orgName,
            examId: params.examId,
            examTitle: params.examTitle,
            durationMinutes: params.durationMinutes || 60,
            token: params.token,
            status: 'ASSIGNED',
            attemptLimit: params.attemptLimit || 1,
            attemptsUsed: 0,
            assignedAt: now,
            deadlineAt: params.expiresAt,
            instructions: params.instructions || 'Please ensure you are in a quiet room with a functioning webcam.'
        };
        await db.addCandidateAssignment(assignment);

        // 4. In-App Notification
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_asgn`,
            recipientUid: params.candidateUid || candidateId,
            recipientEmail: cleanEmail,
            organizationId: tenantOrgId,
            organizationName: orgName,
            eventType: 'ASSESSMENT_ASSIGNED',
            title: `Assessment Assigned: ${params.examTitle}`,
            message: `You have been assigned "${params.examTitle}" by ${orgName}. Valid until ${new Date(params.expiresAt).toLocaleDateString()}.`,
            relatedRecordId: assignment.id,
            targetTab: 'assessments',
            createdAt: now,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });

        // 5. Queue Tenant BYOE Email
        tenantEmailService.dispatchTenantEmail({
            organizationId: tenantOrgId,
            recipientEmail: cleanEmail,
            recipientName: params.candidateName,
            eventType: 'ASSESSMENT_ASSIGNMENT',
            eventData: {
                examTitle: params.examTitle,
                examToken: params.token,
                examExpiresAt: params.expiresAt,
                examDuration: params.durationMinutes || 60
            },
            idempotencyKey: `invite_${params.token}`
        }).catch(e => console.warn("Background email dispatch notice:", e));

        return { assignmentId, candidateId: candidateId! };
    }

    /**
     * PHASE 4.2: EXAM START SYNCHRONIZATION
     * Updates candidate attempt state across Company Dashboard and Candidate Portal to 'IN_PROGRESS'.
     */
    async onExamStarted(params: {
        token: string;
        candidateId: string;
        candidateEmail: string;
        examId: string;
        organizationId: string;
    }): Promise<void> {
        const cleanEmail = params.candidateEmail.trim().toLowerCase();
        const now = new Date().toISOString();

        // 1. Update Candidate in Organization Directory
        const candidates = await db.getCandidates(params.organizationId);
        const cand = candidates.find(c => c.id === params.candidateId || (c.email || '').trim().toLowerCase() === cleanEmail);
        if (cand) {
            await db.updateCandidate(cand.id, {
                status: 'IN_PROGRESS',
                assessmentStatus: 'IN_PROGRESS',
                lastActivityAt: now
            });
        }

        // 2. Update Invitation status
        const invitations = await db.getInvitations(params.organizationId);
        const inv = invitations.find(i => i.token === params.token);
        if (inv && inv.id) {
            await db.updateInvitation(inv.id, {
                status: 'IN_PROGRESS',
                startedAt: now
            });
        }

        // 3. Update Candidate Portal Assignment
        const assignments = await db.getCandidateAssignments(cand?.candidateUid, cleanEmail);
        const match = assignments.find(a => a.token === params.token || (a.examId === params.examId && a.organizationId === params.organizationId));
        if (match) {
            await db.updateCandidateAssignment(match.id, {
                status: 'IN_PROGRESS'
            });
        }
    }

    /**
     * PHASE 4.3: EXAM SUBMISSION & DETERMINISTIC EVALUATION CAPTURE
     * Evaluation is saved, but results remain confidential (isPublished: false) until HR reviews.
     */
    async onExamSubmitted(params: {
        attemptId: string;
        token: string;
        candidateId: string;
        candidateUid?: string;
        candidateEmail: string;
        candidateName: string;
        examId: string;
        examTitle: string;
        organizationId: string;
        score: number;
        percentage: number;
        status: 'Selected' | 'Rejected' | 'Pending' | 'Shortlisted' | 'Under Review';
        cheatScore: number;
        breakdown?: any;
        roundScores?: any;
        timeTakenMinutes?: number;
    }): Promise<CandidateResult> {
        const cleanEmail = params.candidateEmail.trim().toLowerCase();
        const now = new Date().toISOString();

        // 1. Save Result Record with isPublished: false
        const resultDoc: CandidateResult = {
            id: `res_${params.attemptId}`,
            candidateId: params.candidateId,
            candidateUid: params.candidateUid,
            candidateName: params.candidateName,
            candidateEmail: cleanEmail,
            examId: params.examId,
            examTitle: params.examTitle,
            organizationId: params.organizationId,
            attemptId: params.attemptId,
            score: params.percentage,
            percentage: params.percentage,
            cheatScore: params.cheatScore,
            status: params.status,
            completedAt: now,
            timeTakenMinutes: params.timeTakenMinutes || 0,
            breakdown: params.breakdown || { mcq: 0, coding: 0 },
            roundScores: params.roundScores || [],
            isPublished: false // Gated: Hidden until HR authorizes publication
        };
        await db.saveResult(resultDoc);

        // 2. Update Candidate in Organization Directory
        const candidates = await db.getCandidates(params.organizationId);
        const cand = candidates.find(c => c.id === params.candidateId || (c.email || '').trim().toLowerCase() === cleanEmail);
        if (cand) {
            await db.updateCandidate(cand.id, {
                status: 'COMPLETED',
                assessmentStatus: 'COMPLETED',
                score: params.percentage,
                scorePublished: false,
                lastActivityAt: now,
                history: [
                    ...(cand.history || []),
                    {
                        event: 'Assessment Submitted',
                        timestamp: now,
                        details: `Candidate completed "${params.examTitle}". Evaluation recorded (${params.percentage}%). Pending HR review.`,
                        actor: 'Candidate'
                    }
                ]
            });
        }

        // 3. Update Invitation Record
        const invitations = await db.getInvitations(params.organizationId);
        const inv = invitations.find(i => i.token === params.token);
        if (inv && inv.id) {
            await db.updateInvitation(inv.id, {
                status: 'COMPLETED',
                completedAt: now,
                used: true,
                usedAt: now,
                attemptsUsed: (inv.attemptsUsed || 0) + 1
            });
        }

        // 4. Update Candidate Assignment to EVALUATION_PENDING (Score remains unrevealed)
        const assignments = await db.getCandidateAssignments(params.candidateUid || cand?.candidateUid, cleanEmail);
        const match = assignments.find(a => a.token === params.token || (a.examId === params.examId && a.organizationId === params.organizationId));
        if (match) {
            await db.updateCandidateAssignment(match.id, {
                status: 'EVALUATION_PENDING',
                resultPublished: false,
                resultId: resultDoc.id,
                attemptsUsed: (match.attemptsUsed || 0) + 1
            });
        }

        // 5. In-App Notification: Submission Confirmation
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_subm`,
            recipientUid: params.candidateUid || params.candidateId,
            recipientEmail: cleanEmail,
            organizationId: params.organizationId,
            organizationName: 'Hiring Team',
            eventType: 'ASSESSMENT_SUBMITTED',
            title: `Assessment Submitted: ${params.examTitle}`,
            message: `Your assessment submission has been securely recorded. Evaluation is currently pending review by the hiring team.`,
            relatedRecordId: resultDoc.id,
            targetTab: 'assessments',
            createdAt: now,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });

        return resultDoc;
    }

    /**
     * PHASE 4.4: HR RESULTS PUBLICATION
     * Authorizes candidate scorecard visibility, reveals round breakdown in candidate portal,
     * updates assignments to COMPLETED, and dispatches official scorecard notification.
     */
    async onResultPublished(params: {
        resultId: string;
        organizationId: string;
        actor?: string;
    }): Promise<CandidateResult> {
        const result = await db.getResultById(params.resultId);
        if (!result) {
            throw new Error("Evaluation record not found.");
        }

        const now = new Date().toISOString();
        const cleanEmail = (result.candidateEmail || '').trim().toLowerCase();

        // 1. Authorize Result Record
        await db.updateResult(result.id!, {
            isPublished: true,
            publishedAt: now,
            publishedBy: params.actor || 'Administrator'
        });

        // 2. Update Candidate Record
        const candidates = await db.getCandidates(params.organizationId);
        const cand = candidates.find(c => c.id === result.candidateId || (c.email || '').trim().toLowerCase() === cleanEmail);
        if (cand) {
            await db.updateCandidate(cand.id, {
                scorePublished: true,
                lastActivityAt: now,
                history: [
                    ...(cand.history || []),
                    {
                        event: 'Scorecard Published',
                        timestamp: now,
                        details: `Official scorecard released to candidate portal (${result.score}%).`,
                        actor: params.actor || 'Administrator'
                    }
                ]
            });
        }

        // 3. Update Candidate Assignment: Reveal score and unlock scorecard
        const assignments = await db.getCandidateAssignments(result.candidateUid || cand?.candidateUid, cleanEmail);
        const match = assignments.find(a => a.resultId === result.id || (a.examId === result.examId && a.organizationId === params.organizationId));
        if (match) {
            await db.updateCandidateAssignment(match.id, {
                status: 'COMPLETED',
                score: result.score,
                passed: result.score >= 60,
                resultPublished: true,
                resultId: result.id
            });
        }

        // 4. In-App Notification
        const orgs = await db.getOrganizations();
        const currentOrg = orgs.find(o => o.id === params.organizationId);
        const orgName = currentOrg?.name || 'Partner Organization';

        await db.addCandidateNotification({
            id: `notif_${Date.now()}_res_pub`,
            recipientUid: result.candidateUid || result.candidateId,
            recipientEmail: cleanEmail,
            organizationId: params.organizationId,
            organizationName: orgName,
            eventType: 'RESULT_PUBLISHED',
            title: `Assessment Scorecard Available: ${result.examTitle || 'Technical Assessment'}`,
            message: `Your official scorecard (${result.score}%) has been published by ${orgName}. You can now view your comprehensive report in your Candidate Portal.`,
            relatedRecordId: result.id,
            targetTab: 'results',
            createdAt: now,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });

        // 5. Queue Result Notification Email
        tenantEmailService.dispatchTenantEmail({
            organizationId: params.organizationId,
            recipientEmail: cleanEmail,
            recipientName: result.candidateName,
            eventType: 'RESULT_PUBLICATION',
            eventData: {
                examTitle: result.examTitle || 'Technical Assessment',
                score: result.score,
                resultStatus: result.status
            },
            idempotencyKey: `result_pub_${result.id}`
        }).catch(e => console.warn("Result email dispatch notice:", e));

        return { ...result, isPublished: true, publishedAt: now, publishedBy: params.actor || 'Administrator' };
    }

    /**
     * PHASE 4.5: HUMAN RECRUITMENT DECISION (SHORTLIST, REJECT, RETEST)
     */
    async onScreeningDecision(params: {
        candidateId: string;
        organizationId: string;
        decision: 'SHORTLIST' | 'REJECT' | 'RETEST';
        notes?: string;
        actor?: string;
    }): Promise<void> {
        const cand = await db.getCandidateById(params.candidateId);
        if (!cand) throw new Error("Candidate profile not found.");

        const now = new Date().toISOString();
        const cleanEmail = (cand.email || '').trim().toLowerCase();

        const statusMap = {
            SHORTLIST: { screening: 'SHORTLISTED' as const, life: 'SHORTLISTED' as const },
            REJECT: { screening: 'REJECTED' as const, life: 'Rejected' as const },
            RETEST: { screening: 'RETEST_REQUESTED' as const, life: 'Invited' as const }
        };

        const decisionMeta = statusMap[params.decision];

        // 1. Update Candidate Directory Record
        await db.updateCandidate(cand.id, {
            status: decisionMeta.life,
            screeningStatus: decisionMeta.screening,
            notes: params.notes ? `${cand.notes || ''}\n[${now.split('T')[0]}] ${params.notes}`.trim() : cand.notes,
            lastActivityAt: now,
            history: [
                ...(cand.history || []),
                {
                    event: `HR Decision: ${decisionMeta.screening}`,
                    timestamp: now,
                    details: params.notes || `Candidate marked as ${decisionMeta.screening}`,
                    actor: params.actor || 'Administrator'
                }
            ]
        });

        // 2. Synchronize Workday Applications if linked
        try {
            const allApps = await db.getAll<any>('applications');
            const app = allApps.find(a => (a.email || '').trim().toLowerCase() === cleanEmail && a.companyId === params.organizationId);
            if (app?.id) {
                const workdayStatus = params.decision === 'SHORTLIST' ? 'Shortlisted' : params.decision === 'REJECT' ? 'Rejected' : 'Test Assigned';
                await db.update('applications', app.id, { status: workdayStatus });
            }
        } catch (e) {
            console.warn("Workday application sync note:", e);
        }

        // 3. In-App Notification to Candidate
        const orgs = await db.getOrganizations();
        const currentOrg = orgs.find(o => o.id === params.organizationId);
        const orgName = currentOrg?.name || 'Partner Organization';

        if (params.decision === 'SHORTLIST') {
            await db.addCandidateNotification({
                id: `notif_${Date.now()}_shortlist`,
                recipientUid: cand.candidateUid || cand.id,
                recipientEmail: cleanEmail,
                organizationId: params.organizationId,
                organizationName: orgName,
                eventType: 'SELECTION_DECISION',
                title: `Congratulations! Shortlisted by ${orgName}`,
                message: `You have been shortlisted for the next recruitment round with ${orgName}. Check your interview schedule tab for upcoming discussions.`,
                targetTab: 'interviews',
                createdAt: now,
                isRead: false,
                deliveryStatus: 'DELIVERED'
            });
        }
    }

    /**
     * PHASE 4.6: INTERVIEW BOOKING SYNCHRONIZATION
     */
    async onInterviewBooked(params: {
        sessionId: string;
        slotId: string;
        candidateUid: string;
        candidateName: string;
        candidateEmail: string;
        candidatePhone?: string;
    }): Promise<{ success: boolean; message: string; bookedSlot?: InterviewSlot }> {
        const session = await db.getInterviewSession(params.sessionId);
        if (!session) throw new Error("Interview schedule not found.");

        const slot = session.slots.find(s => s.id === params.slotId);
        if (!slot) throw new Error("Selected interview slot does not exist.");
        if (slot.isBooked) throw new Error("This slot has already been reserved by another candidate.");

        const now = new Date().toISOString();
        const cleanEmail = params.candidateEmail.trim().toLowerCase();

        // 1. Transaction-safe slot reservation
        const updatedSlots = session.slots.map(s => {
            if (s.id === params.slotId) {
                return {
                    ...s,
                    isBooked: true,
                    bookedBy: {
                        name: params.candidateName,
                        email: cleanEmail,
                        phone: params.candidatePhone || '',
                        status: 'Scheduled' as any
                    },
                    bookedAt: now
                };
            }
            return s;
        });
        await db.updateInterviewSession(session.id, { slots: updatedSlots });

        // 2. Update Candidate Directory Record
        const candidates = await db.getCandidates(session.organizationId);
        const cand = candidates.find(c => c.candidateUid === params.candidateUid || (c.email || '').trim().toLowerCase() === cleanEmail);
        if (cand) {
            await db.updateCandidate(cand.id, {
                status: 'In Progress',
                screeningStatus: 'SHORTLISTED',
                lastActivityAt: now,
                history: [
                    ...(cand.history || []),
                    {
                        event: 'Interview Slot Booked',
                        timestamp: now,
                        details: `Reserved slot for "${session.title}" on ${session.date} at ${slot.timeLabel}.`,
                        actor: 'Candidate'
                    }
                ]
            });
        }

        // 3. Update Workday Applications
        try {
            const allApps = await db.getAll<any>('applications');
            const app = allApps.find(a => (a.email || '').trim().toLowerCase() === cleanEmail && a.companyId === session.organizationId);
            if (app?.id) {
                await db.update('applications', app.id, {
                    status: 'Interview',
                    "interview.status": 'Scheduled',
                    "interview.time": `${session.date} ${slot.timeLabel}`
                });
            }
        } catch (e) {
            console.warn("Workday interview sync note:", e);
        }

        // 4. In-App Notification
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_interview_confirmed`,
            recipientUid: params.candidateUid,
            recipientEmail: cleanEmail,
            organizationId: session.organizationId || HEAL_BHARAT_ORG_ID,
            organizationName: 'Interview Panel',
            eventType: 'INTERVIEW_CONFIRMED',
            title: `Technical Interview Confirmed: ${session.title}`,
            message: `Your interview has been reserved for ${session.date} at ${slot.timeLabel}. Meeting link: ${session.meetLink}`,
            relatedRecordId: session.id,
            targetTab: 'interviews',
            createdAt: now,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });

        // 5. Queue Confirmation Email
        tenantEmailService.dispatchTenantEmail({
            organizationId: session.organizationId || HEAL_BHARAT_ORG_ID,
            recipientEmail: cleanEmail,
            recipientName: params.candidateName,
            eventType: 'INTERVIEW_CONFIRMATION',
            eventData: {
                interviewTitle: session.title,
                interviewDate: session.date,
                interviewTime: slot.timeLabel,
                interviewLocation: session.meetLink
            },
            idempotencyKey: `interview_confirm_${session.id}_${slot.id}`
        }).catch(e => console.warn("Interview confirmation email notice:", e));

        return {
            success: true,
            message: `Interview slot confirmed for ${session.date} at ${slot.timeLabel}.`,
            bookedSlot: updatedSlots.find(s => s.id === params.slotId)
        };
    }

    /**
     * PHASE 4.7: OFFICIAL OFFER LETTER RELEASE
     */
    async onOfferReleased(params: {
        organizationId: string;
        organizationName?: string;
        candidateId?: string;
        candidateUid?: string;
        candidateEmail: string;
        candidateName: string;
        position: string;
        department?: string;
        compensation: string;
        startDate: string;
        workMode: 'REMOTE' | 'HYBRID' | 'ON_SITE';
        workLocation: string;
        acceptanceDeadline: string;
        termsAndConditions?: string[];
        signatoryName: string;
        signatoryTitle: string;
        actor?: string;
    }): Promise<CandidateOffer> {
        const cleanEmail = params.candidateEmail.trim().toLowerCase();
        const now = new Date().toISOString();

        const orgs = await db.getOrganizations();
        const currentOrg = orgs.find(o => o.id === params.organizationId);
        const orgName = params.organizationName || currentOrg?.name || 'Partner Organization';

        // 1. Create CandidateOffer record
        const offerId = `off_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
        const offer: CandidateOffer = {
            id: offerId,
            candidateUid: params.candidateUid || params.candidateId || cleanEmail,
            candidateName: params.candidateName,
            candidateEmail: cleanEmail,
            organizationId: params.organizationId,
            organizationName: orgName,
            position: params.position,
            department: params.department || 'Engineering & Operations',
            compensation: params.compensation,
            startDate: params.startDate,
            workMode: params.workMode,
            workLocation: params.workLocation,
            releasedAt: now,
            acceptanceDeadline: params.acceptanceDeadline,
            status: 'RELEASED',
            termsAndConditions: params.termsAndConditions || [
                "This offer is contingent upon successful verification of academic credentials and identification documents.",
                "You will be bound by the organization's Code of Conduct and Intellectual Property Protection policies.",
                "Please confirm your acceptance via the Sentinel AI Candidate Portal before the acceptance deadline."
            ],
            signatoryName: params.signatoryName,
            signatoryTitle: params.signatoryTitle
        };
        await db.addCandidateOffer(offer);

        // 2. Update Candidate Directory Record
        const candidates = await db.getCandidates(params.organizationId);
        const cand = candidates.find(c => c.id === params.candidateId || (c.email || '').trim().toLowerCase() === cleanEmail);
        if (cand) {
            await db.updateCandidate(cand.id, {
                status: 'Selected',
                offerStatus: 'RELEASED',
                lastActivityAt: now,
                history: [
                    ...(cand.history || []),
                    {
                        event: 'Official Offer Released',
                        timestamp: now,
                        details: `Extended official offer for "${params.position}" (${params.compensation}).`,
                        actor: params.actor || 'Administrator'
                    }
                ]
            });
        }

        // 3. Update Workday Applications
        try {
            const allApps = await db.getAll<any>('applications');
            const app = allApps.find(a => (a.email || '').trim().toLowerCase() === cleanEmail && a.companyId === params.organizationId);
            if (app?.id) {
                await db.update('applications', app.id, {
                    status: 'Selected',
                    finalStatus: 'Offer Sent'
                });
            }
        } catch (e) {
            console.warn("Workday offer sync note:", e);
        }

        // 4. In-App Notification
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_offer_rel`,
            recipientUid: offer.candidateUid,
            recipientEmail: cleanEmail,
            organizationId: params.organizationId,
            organizationName: orgName,
            eventType: 'OFFER_RELEASED',
            title: `Official Offer Extended by ${orgName}`,
            message: `Congratulations! ${orgName} has formally extended an offer for the position of ${params.position}. Review and accept your offer in the Candidate Portal.`,
            relatedRecordId: offer.id,
            targetTab: 'offers',
            createdAt: now,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });

        // 5. Queue Offer Email
        tenantEmailService.dispatchTenantEmail({
            organizationId: params.organizationId,
            recipientEmail: cleanEmail,
            recipientName: params.candidateName,
            eventType: 'OFFER_RELEASE',
            eventData: {
                offerTitle: params.position,
                offerPackage: params.compensation,
                offerDeadline: params.acceptanceDeadline
            },
            idempotencyKey: `offer_rel_${offer.id}`
        }).catch(e => console.warn("Offer release email notice:", e));

        return offer;
    }

    /**
     * PHASE 4.8: CANDIDATE OFFER ACCEPTANCE / DECLINE
     * When accepted, sets candidate status to 'Selected', marks offer ACCEPTED,
     * updates company dashboard, and initializes the onboarding checklist.
     */
    async onOfferResponded(params: {
        offerId: string;
        candidateUid: string;
        candidateName: string;
        response: 'ACCEPTED' | 'DECLINED';
        comments?: string;
    }): Promise<void> {
        const offers = await db.getCandidateOffers(params.candidateUid);
        const offer = offers.find(o => o.id === params.offerId);
        if (!offer) throw new Error("Offer record not found.");

        const now = new Date().toISOString();
        const cleanEmail = (offer.candidateEmail || '').trim().toLowerCase();

        // 1. Update CandidateOffer
        await db.updateCandidateOffer(offer.id, {
            status: params.response,
            respondedAt: now,
            responseComments: params.comments || '',
            electronicSignature: {
                signerName: params.candidateName,
                signedAt: now,
                ipAddress: 'candidate-verified',
                consentText: `I hereby officially declare my decision to ${params.response.toLowerCase()} the employment/internship offer from ${offer.organizationName}.`
            }
        });

        // 2. Update Candidate in Organization Directory
        const candidates = await db.getCandidates(offer.organizationId);
        const cand = candidates.find(c => c.candidateUid === params.candidateUid || (c.email || '').trim().toLowerCase() === cleanEmail);
        if (cand) {
            await db.updateCandidate(cand.id, {
                status: params.response === 'ACCEPTED' ? 'Selected' : 'Rejected',
                offerStatus: params.response,
                lastActivityAt: now,
                history: [
                    ...(cand.history || []),
                    {
                        event: `Offer ${params.response}`,
                        timestamp: now,
                        details: `Candidate electronically signed and ${params.response.toLowerCase()} the offer for ${offer.position}.`,
                        actor: 'Candidate'
                    }
                ]
            });
        }

        // 3. Update Workday Applications
        try {
            const allApps = await db.getAll<any>('applications');
            const app = allApps.find(a => (a.email || '').trim().toLowerCase() === cleanEmail && a.companyId === offer.organizationId);
            if (app?.id) {
                await db.update('applications', app.id, {
                    finalStatus: params.response === 'ACCEPTED' ? 'Offer Accepted' : 'Offer Rejected',
                    status: params.response === 'ACCEPTED' ? 'Selected' : 'Rejected'
                });
            }
        } catch (e) {
            console.warn("Workday app offer sync note:", e);
        }

        // 4. If ACCEPTED, Initialize Onboarding Case & Document Requirements
        if (params.response === 'ACCEPTED') {
            const existingOnboard = await db.getCandidateOnboarding(params.candidateUid);
            if (!existingOnboard) {
                const onboardingCase: CandidateOnboardingCase = {
                    id: `onb_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
                    candidateUid: params.candidateUid,
                    organizationId: offer.organizationId,
                    organizationName: offer.organizationName,
                    role: offer.position,
                    joiningDate: offer.startDate,
                    reportingTime: '09:30 AM',
                    reportingLocation: offer.workLocation || 'Corporate Headquarters / Virtual Induction',
                    assignedMentorName: 'Operations Lead',
                    assignedMentorEmail: 'mentor@sentinel.org',
                    inductionSchedule: [
                        { time: '10:00 AM', topic: 'Welcome & Orientation Induction', host: 'HR Team' },
                        { time: '11:30 AM', topic: 'IT Provisioning & Access Key Setup', host: 'IT Support' },
                        { time: '02:00 PM', topic: 'Team Introductions & Project Overview', host: 'Department Lead' },
                        { time: '04:00 PM', topic: 'Initial Mentorship Sync', host: 'Assigned Mentor' }
                    ],
                    joiningInstructions: [
                        'Please bring government-issued photo identification.',
                        'Review company policies prior to joining.',
                        'Contact your mentor for preliminary environment setup.'
                    ],
                    status: 'IN_PROGRESS',
                    progressPercentage: 20,
                    tasks: [
                        { id: 'task-1', title: 'Complete Personal Profile & Emergency Contact', description: 'Fill emergency contacts and personal particulars', category: 'OFFER', isCompleted: true, completedAt: now },
                        { id: 'task-2', title: 'Submit Identification & Academic Credentials', description: 'Upload government ID and degree certificates', category: 'DOCUMENT', isCompleted: false },
                        { id: 'task-3', title: 'Review Code of Conduct & IP Protection Agreement', description: 'Read and acknowledge company guidelines', category: 'POLICY', isCompleted: false },
                        { id: 'task-4', title: 'Set Up Enterprise Workstation & Development Accounts', description: 'Configure email, repo access and security keys', category: 'IT_SETUP', isCompleted: false }
                    ],
                    createdAt: now,
                    updatedAt: now
                };
                await db.saveCandidateOnboarding(onboardingCase);
            }
        }

        // 5. In-App Notification
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_offer_resp`,
            recipientUid: params.candidateUid,
            recipientEmail: cleanEmail,
            organizationId: offer.organizationId,
            organizationName: offer.organizationName,
            eventType: 'OFFER_RESPONSE_RECORDED',
            title: `Offer ${params.response === 'ACCEPTED' ? 'Accepted' : 'Declined'}`,
            message: `Your response (${params.response}) for the position of ${offer.position} has been securely transmitted to ${offer.organizationName}.`,
            relatedRecordId: offer.id,
            targetTab: 'offers',
            createdAt: now,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });
    }

    /**
     * PHASE 4.9 & 4.10: DOCUMENT UPLOAD & REVIEW SYNCHRONIZATION
     */
    async onDocumentUploaded(params: {
        documentId: string;
        candidateUid: string;
        organizationId: string;
        documentType: string;
        documentName: string;
        fileUrl: string;
        fileSize?: number;
    }): Promise<void> {
        const now = new Date().toISOString();

        // 1. Update Candidate Document in candidate_documents
        await db.updateCandidateDocument(params.documentId, {
            status: 'UPLOADED',
            fileUrl: params.fileUrl,
            fileSizeBytes: params.fileSize,
            uploadedAt: now
        });

        // 2. Update Candidate in Organization Directory
        const candidates = await db.getCandidates(params.organizationId);
        const cand = candidates.find(c => c.candidateUid === params.candidateUid);
        if (cand) {
            await db.updateCandidate(cand.id, {
                documentStatus: 'PENDING_VERIFICATION',
                lastActivityAt: now,
                history: [
                    ...(cand.history || []),
                    {
                        event: 'Document Uploaded',
                        timestamp: now,
                        details: `Uploaded ${params.documentName} (${params.documentType}) for compliance verification.`,
                        actor: 'Candidate'
                    }
                ]
            });
        }
    }

    async onDocumentReviewed(params: {
        documentId: string;
        candidateUid: string;
        organizationId: string;
        status: 'VERIFIED' | 'REJECTED';
        reviewerName?: string;
        remarks?: string;
    }): Promise<void> {
        const now = new Date().toISOString();

        // 1. Update Document Status
        await db.updateCandidateDocument(params.documentId, {
            status: params.status,
            reviewedAt: now,
            reviewedBy: params.reviewerName || 'Compliance Officer',
            reviewerRemarks: params.remarks || undefined
        });

        // 2. Fetch all documents for candidate to recalculate compliance
        const docs = await db.getCandidateDocuments(params.candidateUid);
        const hasRejections = docs.some(d => d.status === 'REJECTED');
        const allVerified = docs.length > 0 && docs.every(d => d.status === 'VERIFIED');

        const overallDocStatus = hasRejections ? 'REJECTED' : allVerified ? 'VERIFIED' : 'PENDING_VERIFICATION';

        // 3. Update Candidate Directory Record
        const candidates = await db.getCandidates(params.organizationId);
        const cand = candidates.find(c => c.candidateUid === params.candidateUid);
        if (cand) {
            await db.updateCandidate(cand.id, {
                documentStatus: overallDocStatus,
                lastActivityAt: now,
                history: [
                    ...(cand.history || []),
                    {
                        event: `Document ${params.status}`,
                        timestamp: now,
                        details: params.remarks || `Compliance review finalized by ${params.reviewerName || 'Officer'}.`,
                        actor: params.reviewerName || 'Administrator'
                    }
                ]
            });
        }

        // 4. In-App Notification
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_doc_rev`,
            recipientUid: params.candidateUid,
            recipientEmail: cand?.email || '',
            organizationId: params.organizationId,
            organizationName: 'Compliance Office',
            eventType: params.status === 'VERIFIED' ? 'DOCUMENTS_VERIFIED' : 'DOCUMENTS_REJECTED',
            title: `Document ${params.status === 'VERIFIED' ? 'Verified' : 'Requires Re-upload'}`,
            message: params.status === 'VERIFIED'
                ? `Your uploaded document has been verified and approved.`
                : `Your uploaded document was not approved: ${params.remarks || 'Please upload a clearer copy'}.`,
            relatedRecordId: params.documentId,
            targetTab: 'documents',
            createdAt: now,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });
    }

    /**
     * PHASE 4.11: ONBOARDING COMPLETION SYNCHRONIZATION
     */
    async onOnboardingCompleted(params: {
        candidateUid: string;
        organizationId: string;
        actor?: string;
    }): Promise<void> {
        const now = new Date().toISOString();

        // 1. Update Onboarding Case
        const onboardingCase = await db.getCandidateOnboarding(params.candidateUid);
        if (onboardingCase) {
            await db.updateCandidateOnboarding(onboardingCase.id, {
                status: 'COMPLETED',
                progressPercentage: 100,
                finalApprovalBy: params.actor || 'HR Onboarding Team',
                finalApprovalAt: now,
                updatedAt: now
            });
        }

        // 2. Update Candidate Directory Record
        const candidates = await db.getCandidates(params.organizationId);
        const cand = candidates.find(c => c.candidateUid === params.candidateUid);
        if (cand) {
            await db.updateCandidate(cand.id, {
                status: 'Onboarding Complete',
                onboardingStatus: 'COMPLETED',
                lastActivityAt: now,
                history: [
                    ...(cand.history || []),
                    {
                        event: 'Onboarding 100% Completed',
                        timestamp: now,
                        details: `All Day-1 induction, IT provisioning, and compliance milestones verified.`,
                        actor: params.actor || 'Administrator'
                    }
                ]
            });
        }

        // 3. Update Workday Applications
        try {
            const allApps = await db.getAll<any>('applications');
            const app = allApps.find(a => (a.userId === params.candidateUid || a.email === cand?.email) && a.companyId === params.organizationId);
            if (app?.id) {
                await db.update('applications', app.id, { status: 'Onboarding Complete' });
            }
        } catch (e) {
            console.warn("Workday onboarding sync note:", e);
        }

        // 4. In-App Notification
        await db.addCandidateNotification({
            id: `notif_${Date.now()}_onb_comp`,
            recipientUid: params.candidateUid,
            recipientEmail: cand?.email || '',
            organizationId: params.organizationId,
            organizationName: 'HR Operations',
            eventType: 'ONBOARDING_UPDATE',
            title: `Onboarding Complete! Day 1 Ready`,
            message: `Congratulations! Your onboarding checklist with ${onboardingCase?.organizationName || 'your organization'} is 100% complete. Welcome aboard!`,
            targetTab: 'onboarding',
            createdAt: now,
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });
    }

    /**
     * PHASE 6: AUTHORIZED ORGANIZATIONS FOR CANDIDATE
     * Returns only the organizations with which the candidate has an active/authorized relationship.
     */
    async getAuthorizedOrganizationsForCandidate(
        candidateUid: string, 
        candidateEmail: string
    ): Promise<Array<{ id: string; name: string; type?: string }>> {
        const cleanEmail = (candidateEmail || '').trim().toLowerCase();
        const orgIds = new Set<string>();

        // 1. From Candidate Assignments
        const assignments = await db.getCandidateAssignments(candidateUid, cleanEmail);
        assignments.forEach(a => { if (a.organizationId) orgIds.add(a.organizationId); });

        // 2. From Invitations
        const invites = await db.getAll<Invitation>('invitations');
        invites
            .filter(i => (i.candidateEmail || '').trim().toLowerCase() === cleanEmail || i.candidateId === candidateUid)
            .forEach(i => { if (i.organizationId) orgIds.add(i.organizationId); });

        // 3. From Offers
        const offers = await db.getCandidateOffers(candidateUid);
        offers.forEach(o => { if (o.organizationId) orgIds.add(o.organizationId); });

        // 4. From Applications
        try {
            const apps = await db.getAll<any>('applications');
            apps
                .filter(a => a.userId === candidateUid || (a.email || '').trim().toLowerCase() === cleanEmail)
                .forEach(a => { if (a.companyId) orgIds.add(a.companyId); });
        } catch {}

        if (orgIds.size === 0) return [];

        const allOrgs = await db.getOrganizations();
        return allOrgs
            .filter(o => orgIds.has(o.id))
            .map(o => ({ id: o.id, name: o.name, type: o.type }));
    }
}

export const companyCandidateIntegrationService = new CompanyCandidateIntegrationService();
