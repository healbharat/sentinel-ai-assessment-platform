import { db } from './db';
import { CandidateResult, CandidateProfile, AutoScreenConfig, AutoScreenResult } from '../types';
import { HEAL_BHARAT_ORG_ID } from './migrationService';

/**
 * Run AI-assisted Candidate Screening against real completed assessment results
 */
export const runAutoHiringPipeline = async (
    minTechnicalScore: number = 70, 
    maxCheatScore: number = 20,
    orgId?: string
) => {
    return await runAutoScreenPipeline({
        assessmentId: 'all',
        minTechnicalScore,
        minAptitudeScore: 60,
        maxProctoringRisk: maxCheatScore,
        includeProctoringIncidents: true
    }, orgId);
};

export const runAutoScreenPipeline = async (
    config: AutoScreenConfig,
    orgId?: string,
    actor: string = 'System (AI Screening)'
): Promise<{ 
    total: number; 
    shortlistedCount: number;
    needsReviewCount: number;
    rejectedCount: number;
    recommended: AutoScreenResult[]; 
    needsReview: AutoScreenResult[]; 
    belowThreshold: AutoScreenResult[]; 
    all: AutoScreenResult[];
    Processed: number;
    Shortlisted: number;
    Rejected: number;
}> => {
    const tenantOrgId = orgId || HEAL_BHARAT_ORG_ID;

    // Fetch real candidates and real results from database
    const candidates = await db.getCandidates(tenantOrgId);
    const results = await db.getResults(tenantOrgId);

    // Filter by assessment if specified
    const filteredCandidates = config.assessmentId && config.assessmentId !== 'all'
        ? candidates.filter(c => c.assignedExamId === config.assessmentId)
        : candidates;

    const screenedResults: AutoScreenResult[] = filteredCandidates.map(cand => {
        const candResult = results.find(r => r.candidateId === cand.id || (r as any).candidateEmail === cand.email);
        const score = candResult?.score ?? (cand.score ?? 0);
        const cheatScore = candResult?.cheatScore ?? 0;
        const reasons: string[] = [];

        let classification: AutoScreenResult['classification'] = 'BELOW_DEFINED_SCORE_THRESHOLD';

        if (!candResult && cand.status !== 'Completed') {
            classification = 'NEEDS_HUMAN_REVIEW';
            reasons.push("Assessment pending candidate submission.");
        } else {
            const meetsTechnical = score >= config.minTechnicalScore;
            const meetsProctoring = !config.includeProctoringIncidents || cheatScore <= config.maxProctoringRisk;

            if (meetsTechnical && meetsProctoring) {
                classification = 'RECOMMENDED_FOR_REVIEW';
                reasons.push(`Score of ${score}% meets or exceeds required cutoff (${config.minTechnicalScore}%).`);
                reasons.push(`Proctoring risk is low (${cheatScore}%, cutoff: ${config.maxProctoringRisk}%).`);
            } else if (meetsTechnical && !meetsProctoring) {
                classification = 'NEEDS_HUMAN_REVIEW';
                reasons.push(`Score of ${score}% meets cutoff, but proctoring risk of ${cheatScore}% was flagged.`);
                reasons.push("Requires human review of webcam proctoring session playback.");
            } else if (score >= config.minTechnicalScore - 10) {
                classification = 'NEEDS_HUMAN_REVIEW';
                reasons.push(`Score of ${score}% is within 10% threshold of requirement (${config.minTechnicalScore}%).`);
                reasons.push("Borderline technical candidate recommended for recruiter inspection.");
            } else {
                classification = 'BELOW_DEFINED_SCORE_THRESHOLD';
                reasons.push(`Score of ${score}% is below the required cutoff of ${config.minTechnicalScore}%.`);
                if (cheatScore > config.maxProctoringRisk) {
                    reasons.push(`High proctoring risk score of ${cheatScore}% recorded.`);
                }
            }
        }

        return {
            candidateId: cand.id,
            candidateName: cand.name,
            email: cand.email,
            score,
            cheatScore,
            classification,
            reasons,
            reviewed: false
        };
    });

    const recommended = screenedResults.filter(r => r.classification === 'RECOMMENDED_FOR_REVIEW');
    const needsReview = screenedResults.filter(r => r.classification === 'NEEDS_HUMAN_REVIEW');
    const belowThreshold = screenedResults.filter(r => r.classification === 'BELOW_DEFINED_SCORE_THRESHOLD');

    // Update candidate profiles with screening recommendation
    for (const res of screenedResults) {
        await db.updateCandidate(res.candidateId, {
            screeningStatus: res.classification,
            lastActivityAt: new Date().toISOString()
        });
    }

    await db.addLog({
        actor,
        action: 'AI Screening Executed',
        details: `Screened ${screenedResults.length} candidates. Recommended: ${recommended.length}, Needs Review: ${needsReview.length}, Below Threshold: ${belowThreshold.length}.`,
        severity: 'Info',
        organizationId: tenantOrgId
    });

    return {
        total: screenedResults.length,
        shortlistedCount: recommended.length,
        needsReviewCount: needsReview.length,
        rejectedCount: belowThreshold.length,
        recommended,
        needsReview,
        belowThreshold,
        all: screenedResults,
        // Backward compatibility properties
        Processed: screenedResults.length,
        Shortlisted: recommended.length,
        Rejected: belowThreshold.length
    };
};

/**
 * Human Review Decision for Candidate Screening
 */
export const recordScreeningDecision = async (
    candidateId: string,
    decision: 'SHORTLIST' | 'REJECT' | 'RETEST',
    notes: string,
    reviewerName: string = 'Administrator',
    orgId?: string
): Promise<void> => {
    const tenantOrgId = orgId || HEAL_BHARAT_ORG_ID;
    const timestamp = new Date().toISOString();

    const candidateUpdates: Partial<CandidateProfile> = {
        screeningStatus: decision === 'SHORTLIST' ? 'SHORTLISTED' : decision === 'REJECT' ? 'REJECTED' : 'RETEST_REQUESTED',
        status: decision === 'SHORTLIST' ? 'SHORTLISTED' : decision === 'REJECT' ? 'REJECTED' : 'INVITED',
        notes: notes ? `${notes} (by ${reviewerName})` : undefined,
        lastActivityAt: timestamp
    };

    await db.updateCandidate(candidateId, candidateUpdates);

    // Update matching results
    const results = await db.getResults(tenantOrgId);
    const result = results.find(r => r.candidateId === candidateId);
    if (result && result.id) {
        await db.updateResult(result.id, {
            status: decision === 'SHORTLIST' ? 'Selected' : decision === 'REJECT' ? 'Rejected' : 'Pending',
            reviewerNotes: notes,
            reviewedBy: reviewerName,
            reviewedAt: timestamp
        });
    }

    await db.addLog({
        actor: reviewerName,
        action: `Candidate ${decision}`,
        details: `Human reviewer ${reviewerName} decided ${decision} for candidate ${candidateId}. Notes: ${notes || 'None'}`,
        severity: decision === 'SHORTLIST' ? 'Info' : 'Warning',
        organizationId: tenantOrgId
    });
};
