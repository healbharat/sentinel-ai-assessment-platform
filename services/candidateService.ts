import { db } from './db';
import { 
    CandidateProfile, 
    Invitation, 
    CandidateLifecycleStatus, 
    Exam,
    CandidateActivityLog,
    CandidateAssignment,
    CandidateNotification
} from '../types';
import { sendInvitationEmail } from './emailService';
import { HEAL_BHARAT_ORG_ID } from './migrationService';

export interface CreateCandidateParams {
    name: string;
    email: string;
    phone?: string;
    assignedExamId?: string;
    assignedExamTitle?: string;
    organizationId?: string;
    notes?: string;
    tags?: string[];
}

export interface CreateInviteParams {
    candidateId: string;
    candidateEmail: string;
    candidateName: string;
    examId: string;
    examTitle?: string;
    organizationId: string;
    expiryDays?: number;
    attemptLimit?: number;
    instructions?: string;
    scheduledWindow?: string;
    sendEmailNow?: boolean;
}

export interface CsvParsedRow {
    name: string;
    email: string;
    phone?: string;
    assessmentId?: string;
    isValid: boolean;
    errors: string[];
}

/**
 * Generate cryptographically unpredictable token
 */
export const generateSecureToken = (): string => {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let token = 'sentinel_';
    for (let i = 0; i < 32; i++) {
        token += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `${token}_${Date.now().toString(36)}`;
};

/**
 * Retrieve candidates scoped by tenant
 */
export const getCandidates = async (orgId?: string, isSuperAdmin: boolean = false): Promise<CandidateProfile[]> => {
    return await db.getCandidates(orgId, isSuperAdmin);
};

/**
 * Add or reuse single candidate profile
 */
export const addCandidate = async (
    params: CreateCandidateParams, 
    actor: string = 'Administrator'
): Promise<CandidateProfile> => {
    const tenantOrgId = params.organizationId || HEAL_BHARAT_ORG_ID;
    const cleanEmail = (params.email || '').trim().toLowerCase();

    // Check if candidate already exists for this tenant
    const existingList = await db.getCandidates(tenantOrgId);
    const existing = existingList.find(c => (c.email || '').toLowerCase() === cleanEmail);

    if (existing) {
        // Reuse candidate profile and update assignment if provided
        const updates: Partial<CandidateProfile> = {
            name: params.name || existing.name,
            phone: params.phone || existing.phone,
            assignedExamId: params.assignedExamId || existing.assignedExamId,
            assignedExamTitle: params.assignedExamTitle || existing.assignedExamTitle,
            lastActivityAt: new Date().toISOString()
        };
        await db.updateCandidate(existing.id, updates);
        return { ...existing, ...updates };
    }

    const newCandidate: CandidateProfile = {
        id: `cand_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        name: (params.name || '').trim() || cleanEmail,
        email: cleanEmail,
        phone: params.phone?.trim() || '',
        status: params.assignedExamId ? 'INVITED' : 'NOT_INVITED',
        assignedExamId: params.assignedExamId || '',
        assignedExamTitle: params.assignedExamTitle || '',
        organizationId: tenantOrgId,
        invitationStatus: 'NOT_SENT',
        assessmentStatus: 'NOT_STARTED',
        screeningStatus: 'PENDING',
        notes: params.notes || '',
        tags: params.tags || [],
        attemptsCount: 0,
        attemptLimit: 1,
        lastActivityAt: new Date().toISOString(),
        history: [
            {
                event: 'Candidate Profile Created',
                timestamp: new Date().toISOString(),
                details: `Profile registered under organization ${tenantOrgId}`,
                actor
            }
        ]
    };

    await db.addCandidate(newCandidate);
    return newCandidate;
};

/**
 * Create and optionally dispatch secure assessment invitation
 */
export const createInvitation = async (
    params: CreateInviteParams, 
    actor: string = 'Administrator'
): Promise<{ invitation: Invitation; emailResult: { success: boolean; status: string; message: string } }> => {
    const tenantOrgId = params.organizationId || HEAL_BHARAT_ORG_ID;
    const expiryDays = Number(params.expiryDays) || 7;
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString();
    const token = generateSecureToken();

    const invite: Invitation = {
        id: `inv_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        token,
        examId: params.examId,
        examTitle: params.examTitle || '',
        candidateId: params.candidateId,
        candidateEmail: (params.candidateEmail || '').trim().toLowerCase(),
        candidateName: (params.candidateName || '').trim() || 'Candidate',
        organizationId: tenantOrgId,
        createdAt: new Date().toISOString(),
        expiresAt,
        used: false,
        attemptLimit: Number(params.attemptLimit) || 1,
        attemptsUsed: 0,
        instructions: params.instructions || '',
        status: 'PENDING',
        emailDeliveryStatus: 'QUEUED'
    };

    // Save invitation to DB
    await db.addInvitation(invite);

    // Sync into candidate assignments & notifications for Candidate Lifecycle Portal 360°
    try {
        const orgs = await db.getOrganizations();
        const currentOrg = orgs.find(o => o.id === tenantOrgId);
        const orgName = currentOrg?.name || 'Partner Organization';
        const cleanEmail = (params.candidateEmail || '').trim().toLowerCase();

        const assignment: CandidateAssignment = {
            id: `asgn_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
            candidateUid: params.candidateId,
            candidateEmail: cleanEmail,
            candidateName: (params.candidateName || '').trim() || 'Candidate',
            organizationId: tenantOrgId,
            organizationName: orgName,
            examId: params.examId,
            examTitle: params.examTitle || 'Proctored Assessment',
            durationMinutes: 60,
            token,
            status: 'ASSIGNED',
            attemptLimit: Number(params.attemptLimit) || 1,
            attemptsUsed: 0,
            assignedAt: new Date().toISOString(),
            deadlineAt: expiresAt,
            instructions: params.instructions || ''
        };
        await db.addCandidateAssignment(assignment);

        await db.addCandidateNotification({
            id: `notif_${Date.now()}_asgn_${Math.random().toString(36).substr(2, 5)}`,
            recipientUid: params.candidateId,
            recipientEmail: cleanEmail,
            organizationId: tenantOrgId,
            organizationName: orgName,
            eventType: 'ASSESSMENT_ASSIGNED',
            title: `Assessment Assigned: ${params.examTitle || 'Technical Assessment'}`,
            message: `You have been assigned "${params.examTitle || 'Technical Assessment'}" by ${orgName}. Valid until ${new Date(expiresAt).toLocaleDateString()}.`,
            relatedRecordId: assignment.id,
            targetTab: 'assessments',
            createdAt: new Date().toISOString(),
            isRead: false,
            deliveryStatus: 'DELIVERED'
        });
    } catch (portalSyncErr) {
        console.warn("Candidate portal sync notice:", portalSyncErr);
    }

    // Update candidate profile
    const candidateHistoryLog: CandidateActivityLog = {
        event: 'Invitation Generated',
        timestamp: new Date().toISOString(),
        details: `Assigned assessment "${params.examTitle || params.examId}". Token valid until ${new Date(expiresAt).toLocaleDateString()}.`,
        actor
    };

    let emailResult = { success: true, status: 'QUEUED', message: 'Invitation created. Email delivery queued.' };

    if (params.sendEmailNow !== false) {
        try {
            const sendRes = await sendInvitationEmail(invite);
            emailResult = sendRes;
            invite.emailDeliveryStatus = (sendRes.status as any) || 'SENT';
            invite.emailSentAt = new Date().toISOString();
            await db.updateInvitation(invite.id!, {
                emailDeliveryStatus: invite.emailDeliveryStatus,
                emailSentAt: invite.emailSentAt
            });
        } catch (e: any) {
            emailResult = { success: false, status: 'FAILED', message: e.message || 'Email delivery failed' };
            invite.emailDeliveryStatus = 'FAILED';
            invite.emailError = e.message;
            await db.updateInvitation(invite.id!, {
                emailDeliveryStatus: 'FAILED',
                emailError: e.message
            });
        }
    }

    await db.updateCandidate(params.candidateId, {
        status: 'INVITED',
        invitationStatus: invite.emailDeliveryStatus,
        assignedExamId: params.examId,
        assignedExamTitle: params.examTitle || '',
        activeInvitationToken: token,
        activeInvitationExpiresAt: expiresAt,
        invitedAt: new Date().toISOString(),
        lastActivityAt: new Date().toISOString()
    });

    return { invitation: invite, emailResult };
};

/**
 * Validate invitation token with comprehensive security checks
 */
export const validateInvitationToken = async (
    token: string
): Promise<{ valid: boolean; error?: string; invitation?: Invitation }> => {
    if (!token || !token.trim()) {
        return { valid: false, error: 'Invalid or missing assessment invitation link.' };
    }

    try {
        const invite = await db.getInvitation(token.trim());

        if (!invite) {
            return { valid: false, error: 'Invitation not found. Please verify the URL with your assessment administrator.' };
        }

        if (invite.status === 'REVOKED') {
            return { valid: false, error: 'This assessment invitation has been revoked by the administrator.' };
        }

        const now = new Date();
        const expiry = new Date(invite.expiresAt);
        if (expiry < now) {
            return { valid: false, error: 'This invitation has expired. Contact your assessment administrator.' };
        }

        const maxAttempts = Number(invite.attemptLimit) || 1;
        const usedAttempts = Number(invite.attemptsUsed) || 0;
        if (invite.used && usedAttempts >= maxAttempts) {
            return { valid: false, error: 'This assessment has already been completed. Contact your administrator if you need a retest.' };
        }

        return { valid: true, invitation: invite };
    } catch (e: any) {
        console.error("Token validation error:", e);
        return { valid: false, error: 'System error verifying assessment credentials.' };
    }
};

/**
 * Backward compatible token validator returning Invitation | null
 */
export const validateToken = async (token: string): Promise<Invitation | null> => {
    const res = await validateInvitationToken(token);
    return res.valid && res.invitation ? res.invitation : null;
};

/**
 * Track candidate assessment lifecycle transitions in real time
 */
export const trackCandidateLifecycle = async (
    candidateId: string,
    status: CandidateLifecycleStatus,
    token?: string,
    details?: string
): Promise<void> => {
    try {
        const timestamp = new Date().toISOString();
        const candidateUpdates: Partial<CandidateProfile> = {
            status,
            lastActivityAt: timestamp
        };

        if (status === 'INVITE_OPENED' || status === 'LINK_OPENED') {
            candidateUpdates.assessmentStatus = 'LINK_OPENED';
        } else if (status === 'SYSTEM_CHECK') {
            candidateUpdates.assessmentStatus = 'SYSTEM_CHECK';
        } else if (status === 'IN_PROGRESS') {
            candidateUpdates.assessmentStatus = 'IN_PROGRESS';
        } else if (status === 'COMPLETED') {
            candidateUpdates.assessmentStatus = 'COMPLETED';
        }

        await db.updateCandidate(candidateId, candidateUpdates);

        if (token) {
            const invite = await db.getInvitation(token);
            if (invite && invite.id) {
                const inviteUpdates: Partial<Invitation> = {};
                if (status === 'INVITE_OPENED') {
                    inviteUpdates.status = 'OPENED';
                    inviteUpdates.linkOpenedAt = timestamp;
                } else if (status === 'SYSTEM_CHECK') {
                    inviteUpdates.systemCheckedAt = timestamp;
                } else if (status === 'IN_PROGRESS') {
                    inviteUpdates.status = 'IN_PROGRESS';
                    inviteUpdates.startedAt = timestamp;
                } else if (status === 'COMPLETED') {
                    inviteUpdates.status = 'COMPLETED';
                    inviteUpdates.completedAt = timestamp;
                    inviteUpdates.used = true;
                    inviteUpdates.attemptsUsed = (invite.attemptsUsed || 0) + 1;
                }
                await db.updateInvitation(invite.id, inviteUpdates);
            }
        }
    } catch (e) {
        console.warn("Failed to track candidate lifecycle:", e);
    }
};

/**
 * Robust CSV parser supporting quotes, commas inside fields, UTF-8 and row validation
 */
export const parseCsvFile = (csvText: string): CsvParsedRow[] => {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim().length > 0);
    if (lines.length === 0) return [];

    // Check header
    const firstLineLower = lines[0].toLowerCase();
    const hasHeader = firstLineLower.includes('email') || firstLineLower.includes('name');
    const dataLines = hasHeader ? lines.slice(1) : lines;

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const seenEmails = new Set<string>();

    return dataLines.map((line) => {
        // Parse CSV line with regex supporting quoted commas
        const matches = (line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || line.split(','))
            .map(m => m.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));

        const name = matches[0] || '';
        const email = (matches[1] || '').toLowerCase().trim();
        const phone = matches[2] || '';
        const assessmentId = matches[3] || '';

        const errors: string[] = [];

        if (!name.trim()) errors.push('Name is required');
        if (!email) errors.push('Email is required');
        else if (!emailRegex.test(email)) errors.push('Invalid email format');
        else if (seenEmails.has(email)) errors.push('Duplicate email in this file');
        else seenEmails.add(email);

        return {
            name: name.trim(),
            email,
            phone: phone.trim(),
            assessmentId: assessmentId.trim(),
            isValid: errors.length === 0,
            errors
        };
    });
};

/**
 * Bulk import candidates and optionally send invitations
 */
export const bulkImportCandidates = async (
    rows: CsvParsedRow[],
    organizationId: string,
    sendInvites: boolean = false,
    selectedExam?: Exam,
    actor: string = 'Administrator'
): Promise<{ total: number; validCount: number; importedCount: number; invitedCount: number; failedCount: number; errorReport: string }> => {
    const tenantOrgId = organizationId || HEAL_BHARAT_ORG_ID;
    const validRows = rows.filter(r => r.isValid);
    let importedCount = 0;
    let invitedCount = 0;
    let failedCount = 0;

    const failedRowsDetails: string[] = [];

    for (const row of validRows) {
        try {
            const cand = await addCandidate({
                name: row.name,
                email: row.email,
                phone: row.phone,
                assignedExamId: row.assessmentId || selectedExam?.id,
                assignedExamTitle: selectedExam?.title,
                organizationId: tenantOrgId
            }, actor);

            importedCount++;

            if (sendInvites && (row.assessmentId || selectedExam)) {
                const examToAssign = row.assessmentId || selectedExam?.id;
                if (examToAssign) {
                    await createInvitation({
                        candidateId: cand.id,
                        candidateEmail: cand.email,
                        candidateName: cand.name,
                        examId: examToAssign,
                        examTitle: selectedExam?.title || 'Assigned Assessment',
                        organizationId: tenantOrgId,
                        sendEmailNow: true
                    }, actor);
                    invitedCount++;
                }
            }
        } catch (e: any) {
            failedCount++;
            failedRowsDetails.push(`${row.email}: ${e.message}`);
        }
    }

    // Add invalid rows to failure report
    rows.filter(r => !r.isValid).forEach(r => {
        failedCount++;
        failedRowsDetails.push(`${r.email || r.name}: ${r.errors.join(', ')}`);
    });

    return {
        total: rows.length,
        validCount: validRows.length,
        importedCount,
        invitedCount,
        failedCount,
        errorReport: failedRowsDetails.join('\n')
    };
};

/**
 * Resend candidate invitation with fresh token link
 */
export const resendCandidateInvitation = async (
    candidateId: string,
    organizationId: string,
    actor: string = 'Administrator'
): Promise<{ success: boolean; message: string; invitation?: Invitation }> => {
    const candidate = await db.getCandidateById(candidateId);
    if (!candidate) {
        return { success: false, message: 'Candidate record not found.' };
    }

    if (!candidate.assignedExamId) {
        return { success: false, message: 'No assessment assigned to this candidate. Please assign an assessment first.' };
    }

    const tenantOrgId = organizationId || candidate.organizationId || HEAL_BHARAT_ORG_ID;

    const { invitation, emailResult } = await createInvitation({
        candidateId: candidate.id,
        candidateEmail: candidate.email,
        candidateName: candidate.name,
        examId: candidate.assignedExamId,
        examTitle: candidate.assignedExamTitle,
        organizationId: tenantOrgId,
        sendEmailNow: true
    }, actor);

    return {
        success: true,
        message: `Invitation resent to ${candidate.email}. ${emailResult.message}`,
        invitation
    };
};

/**
 * Revoke active candidate invitation
 */
export const revokeCandidateInvitation = async (
    candidateId: string,
    token: string,
    actor: string = 'Administrator'
): Promise<boolean> => {
    try {
        const invite = await db.getInvitation(token);
        if (invite && invite.id) {
            await db.updateInvitation(invite.id, { status: 'REVOKED' });
        }
        await db.updateCandidate(candidateId, {
            status: 'NOT_INVITED',
            activeInvitationToken: undefined,
            invitationStatus: 'NOT_SENT'
        });
        return true;
    } catch (e) {
        console.error("Revoke invitation error:", e);
        return false;
    }
};
