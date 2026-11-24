/**
 * Sentinel AI - Pilot Organization Provisioning & Management Service
 * 
 * Supports the 3 Pilot Environments:
 * A. Heal Bharat Services (INTERNAL, INTERNAL_UNLIMITED)
 * B. External Pilot Company A (COMPANY, CONTROLLED_PILOT)
 * C. External Pilot Company B (COMPANY, CONTROLLED_PILOT)
 * 
 * Guarantees zero hardcoded tenant leakages and enables dynamic provisioning
 * of future companies, colleges, and training centers through standard admin workflows.
 */

import { db } from './db';
import { Organization, User, UserRole, OrganizationQuota } from '../types';
import { HEAL_BHARAT_ORG_ID, HEAL_BHARAT_ORGANIZATION, HEAL_BHARAT_ADMIN_USER } from './migrationService';

export const PILOT_COMPANY_A_ID = 'org_pilot_company_a';
export const PILOT_COMPANY_B_ID = 'org_pilot_company_b';

export const PILOT_QUOTA: OrganizationQuota = {
    assessmentLimit: 250,
    candidateLimit: 1000,
    staffLimit: 10,
    liveProctoring: true,
    customBranding: true
};

export const PILOT_ORGANIZATION_A: Organization = {
    id: PILOT_COMPANY_A_ID,
    name: 'NexGen Cloud Technologies',
    type: 'COMPANY',
    email: 'talent@nexgencloud.io',
    phone: '+91-9811223344',
    address: 'Tech Park One, Outer Ring Road, Bengaluru, Karnataka, India',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    website: 'https://nexgencloud.io',
    authPersonName: 'Pooja Iyer',
    authPersonDesignation: 'VP of Talent Acquisition',
    registrationNumber: 'CIN-U72200KA2021PTC148001',
    status: 'APPROVED',
    plan: 'CONTROLLED_PILOT',
    createdAt: '2026-01-15T09:00:00.000Z',
    approvedAt: '2026-01-16T11:00:00.000Z',
    quota: PILOT_QUOTA
};

export const PILOT_ORGANIZATION_B: Organization = {
    id: PILOT_COMPANY_B_ID,
    name: 'Quantum Financial Systems',
    type: 'COMPANY',
    email: 'recruiting@quantumfin.com',
    phone: '+91-9822334455',
    address: 'Financial District, Nanakramguda, Hyderabad, Telangana, India',
    city: 'Hyderabad',
    state: 'Telangana',
    country: 'India',
    website: 'https://quantumfin.com',
    authPersonName: 'Vikramaditya Roy',
    authPersonDesignation: 'Chief Human Resources Officer',
    registrationNumber: 'CIN-U65100TG2020PTC142099',
    status: 'APPROVED',
    plan: 'CONTROLLED_PILOT',
    createdAt: '2026-02-01T10:00:00.000Z',
    approvedAt: '2026-02-02T14:30:00.000Z',
    quota: PILOT_QUOTA
};

export class PilotTenantService {

    /**
     * Idempotently provision the three pilot environments without touching existing production data.
     */
    async ensurePilotEnvironments(): Promise<{
        healBharat: Organization;
        companyA: Organization;
        companyB: Organization;
    }> {
        // 1. Heal Bharat Services
        let hbOrg = await db.getOrganizationById(HEAL_BHARAT_ORG_ID);
        if (!hbOrg) {
            await db.addOrganization(HEAL_BHARAT_ORGANIZATION);
            hbOrg = HEAL_BHARAT_ORGANIZATION;
        }

        // 2. Company A
        let compA = await db.getOrganizationById(PILOT_COMPANY_A_ID);
        if (!compA) {
            await db.addOrganization(PILOT_ORGANIZATION_A);
            compA = PILOT_ORGANIZATION_A;
        }

        // 3. Company B
        let compB = await db.getOrganizationById(PILOT_COMPANY_B_ID);
        if (!compB) {
            await db.addOrganization(PILOT_ORGANIZATION_B);
            compB = PILOT_ORGANIZATION_B;
        }

        return { healBharat: hbOrg, companyA: compA, companyB: compB };
    }

    /**
     * Verify strict cross-tenant isolation between Company A, Company B, and Heal Bharat.
     */
    async verifyTenantIsolation(orgIdA: string, orgIdB: string): Promise<{
        isolated: boolean;
        candsCrossLeaked: number;
        resultsCrossLeaked: number;
        invitesCrossLeaked: number;
    }> {
        const candsA = await db.getCandidates(orgIdA);
        const candsB = await db.getCandidates(orgIdB);

        const candIdsA = new Set(candsA.map(c => c.id));
        const leakedCands = candsB.filter(c => candIdsA.has(c.id));

        const resultsA = await db.getResults(orgIdA);
        const resultsB = await db.getResults(orgIdB);
        const resultIdsA = new Set(resultsA.map(r => r.id));
        const leakedResults = resultsB.filter(r => resultIdsA.has(r.id));

        const invitesA = await db.getInvitations(orgIdA);
        const invitesB = await db.getInvitations(orgIdB);
        const inviteTokensA = new Set(invitesA.map(i => i.token));
        const leakedInvites = invitesB.filter(i => inviteTokensA.has(i.token));

        return {
            isolated: leakedCands.length === 0 && leakedResults.length === 0 && leakedInvites.length === 0,
            candsCrossLeaked: leakedCands.length,
            resultsCrossLeaked: leakedResults.length,
            invitesCrossLeaked: leakedInvites.length
        };
    }
}

export const pilotTenantService = new PilotTenantService();
