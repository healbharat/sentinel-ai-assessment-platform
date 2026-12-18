import { 
  AdminRole, 
  OrganizationPlan, 
  SubscriptionPlanDef, 
  OrganizationSubscription, 
  PlatformInvoice, 
  SecurityIncident, 
  EmergencyActionLog, 
  EmergencyActionType, 
  SystemHealthStatus, 
  PlatformSupportTicket, 
  PlatformUpdateRelease, 
  GlobalSystemConfig,
  Organization
} from '../types';
import { db } from './db';
import { HEAL_BHARAT_ORG_ID, HEAL_BHARAT_ORG_NAME } from './migrationService';

// Default Subscription Plan Catalogue
export const DEFAULT_PLANS: SubscriptionPlanDef[] = [
  {
    id: 'plan_starter',
    name: 'Starter Quota',
    code: 'STARTER',
    description: 'Essential assessment pipeline for early-stage recruitment and department trials.',
    monthlyPrice: 0,
    annualPrice: 0,
    currency: 'INR',
    candidateLimit: 250,
    assessmentLimit: 100,
    staffSeats: 3,
    aiQuestionQuota: 50,
    proctoringHours: 25,
    liveProctoring: false,
    customBranding: false,
    apiAccess: false,
    supportTier: 'COMMUNITY',
    isArchived: false,
    customEntitlements: ['Standard Question Types', 'CSV Candidate Import', 'Automated Scoring']
  },
  {
    id: 'plan_pro',
    name: 'Professional Tier',
    code: 'PROFESSIONAL',
    description: 'Comprehensive testing and integrity framework for scaling colleges and hiring teams.',
    monthlyPrice: 9999,
    annualPrice: 99990,
    currency: 'INR',
    candidateLimit: 2500,
    assessmentLimit: 1000,
    staffSeats: 15,
    aiQuestionQuota: 1000,
    proctoringHours: 500,
    liveProctoring: true,
    customBranding: true,
    apiAccess: true,
    supportTier: 'PRIORITY',
    isArchived: false,
    customEntitlements: ['VisionGuard AI Proctoring', 'Real AI Question Generator', 'Custom Subdomain & Logo', 'Priority Support SLA']
  },
  {
    id: 'plan_enterprise',
    name: 'Enterprise Scale',
    code: 'ENTERPRISE',
    description: 'High-concurrency testing with dedicated infrastructure, custom SLAs, and full compliance.',
    monthlyPrice: 39999,
    annualPrice: 399990,
    currency: 'INR',
    candidateLimit: 25000,
    assessmentLimit: 10000,
    staffSeats: 50,
    aiQuestionQuota: 10000,
    proctoringHours: 5000,
    liveProctoring: true,
    customBranding: true,
    apiAccess: true,
    supportTier: 'DEDICATED_24_7',
    isArchived: false,
    customEntitlements: ['Unlimited Custom Rounds', 'Full White-labeling', 'Dedicated Account Manager', 'Custom Coding Sandbox Runtimes', 'Audit Data Retention']
  },
  {
    id: 'plan_internal',
    name: 'Heal Bharat Dedicated HQ',
    code: 'INTERNAL_UNLIMITED',
    description: 'Internal platform owner tier with permanent unmetered access across all Sentinel capabilities.',
    monthlyPrice: 0,
    annualPrice: 0,
    currency: 'INR',
    candidateLimit: 999999,
    assessmentLimit: 999999,
    staffSeats: 999999,
    aiQuestionQuota: 999999,
    proctoringHours: 999999,
    liveProctoring: true,
    customBranding: true,
    apiAccess: true,
    supportTier: 'DEDICATED_24_7',
    isArchived: false,
    customEntitlements: ['Platform Super Admin Control', 'Global Multi-Tenant Visibility', 'Permanent Exemption from Expiry', 'Unmetered Quotas']
  }
];

// Initial Global Configuration
export const DEFAULT_GLOBAL_CONFIG: GlobalSystemConfig = {
  maintenanceMode: false,
  maintenanceMessage: 'Sentinel AI Platform is currently undergoing scheduled platform maintenance. Active candidate exams will not be terminated.',
  publicRegistrationAllowed: true,
  candidateInvitationsAllowed: true,
  aiGenerationAllowed: true,
  dualApprovalRequiredForCritical: true,
  defaultTrialDays: 14,
  defaultGracePeriodDays: 7,
  proctoringStrictnessDefault: 'high',
  dataRetentionDays: 180,
  gdprConsentRequired: true,
  gstRatePercentage: 18,
  supportContactEmail: 'support.sentinelai@gmail.com',
  activeAnnouncementBanner: {
    enabled: false,
    text: 'Platform maintenance scheduled for Saturday 02:00 AM IST.',
    type: 'info'
  }
};

class AdminPlatformService {
  private PLANS_KEY = 'sentinel_platform_plans';
  private SUBSCRIPTIONS_KEY = 'sentinel_platform_subscriptions';
  private INVOICES_KEY = 'sentinel_platform_invoices';
  private INCIDENTS_KEY = 'sentinel_platform_incidents';
  private EMERGENCY_KEY = 'sentinel_platform_emergency_logs';
  private TICKETS_KEY = 'sentinel_platform_tickets';
  private CONFIG_KEY = 'sentinel_platform_global_config';

  // --- PLANS ---
  getPlans(): SubscriptionPlanDef[] {
    try {
      const raw = localStorage.getItem(this.PLANS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    localStorage.setItem(this.PLANS_KEY, JSON.stringify(DEFAULT_PLANS));
    return DEFAULT_PLANS;
  }

  savePlan(plan: SubscriptionPlanDef): void {
    const plans = this.getPlans();
    const idx = plans.findIndex(p => p.id === plan.id);
    if (idx >= 0) plans[idx] = plan;
    else plans.push(plan);
    localStorage.setItem(this.PLANS_KEY, JSON.stringify(plans));
  }

  // --- GLOBAL CONFIGURATION ---
  getGlobalConfig(): GlobalSystemConfig {
    try {
      const raw = localStorage.getItem(this.CONFIG_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    localStorage.setItem(this.CONFIG_KEY, JSON.stringify(DEFAULT_GLOBAL_CONFIG));
    return DEFAULT_GLOBAL_CONFIG;
  }

  updateGlobalConfig(updates: Partial<GlobalSystemConfig>, actor: string = 'Super Admin'): void {
    const current = this.getGlobalConfig();
    const updated = { ...current, ...updates };
    localStorage.setItem(this.CONFIG_KEY, JSON.stringify(updated));
    db.saveSystemConfig(updated).catch(() => {});

    db.addLog({
      actor,
      action: 'Global Platform Configuration Updated',
      details: `Updated parameters: ${Object.keys(updates).join(', ')}`,
      severity: 'Info'
    }).catch(() => {});
  }

  // --- SUBSCRIPTIONS ---
  getSubscriptions(): OrganizationSubscription[] {
    try {
      const raw = localStorage.getItem(this.SUBSCRIPTIONS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}

    // Initial Seed with Heal Bharat Services
    const initial: OrganizationSubscription[] = [
      {
        id: 'sub_heal_bharat',
        organizationId: HEAL_BHARAT_ORG_ID,
        organizationName: HEAL_BHARAT_ORG_NAME,
        planCode: 'INTERNAL_UNLIMITED',
        billingCycle: 'ANNUAL',
        status: 'ACTIVE',
        startDate: '2023-01-01T00:00:00Z',
        renewalDate: '2030-01-01T00:00:00Z',
        cancelAtPeriodEnd: false,
        gracePeriodDays: 30,
        totalPaid: 0
      }
    ];
    localStorage.setItem(this.SUBSCRIPTIONS_KEY, JSON.stringify(initial));
    return initial;
  }

  saveSubscription(sub: OrganizationSubscription): void {
    const list = this.getSubscriptions();
    const idx = list.findIndex(s => s.id === sub.id || s.organizationId === sub.organizationId);
    if (idx >= 0) list[idx] = sub;
    else list.push(sub);
    localStorage.setItem(this.SUBSCRIPTIONS_KEY, JSON.stringify(list));
    db.saveSubscription(sub).catch(() => {});
  }

  // --- INVOICES & BILLING ---
  getInvoices(): PlatformInvoice[] {
    try {
      const raw = localStorage.getItem(this.INVOICES_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}

    // Seed realistic invoices
    const initial: PlatformInvoice[] = [
      {
        id: 'inv_1001',
        invoiceNumber: 'INV-2026-001',
        organizationId: 'org_acme_corp',
        organizationName: 'Acme Software Technologies',
        planCode: 'PROFESSIONAL',
        amount: 9999,
        taxAmount: 1799.82,
        totalAmount: 11798.82,
        currency: 'INR',
        status: 'PAID',
        billingDate: '2026-05-01T00:00:00Z',
        dueDate: '2026-05-15T00:00:00Z',
        paidAt: '2026-05-02T10:30:00Z',
        paymentMethod: 'Corporate UPI / NetBanking',
        paymentReference: 'razorpay_pay_823481239',
        gstNumber: '07AAAAA0000A1Z5'
      },
      {
        id: 'inv_1002',
        invoiceNumber: 'INV-2026-002',
        organizationId: 'org_metro_univ',
        organizationName: 'Metropolitan Engineering University',
        planCode: 'ENTERPRISE',
        amount: 39999,
        taxAmount: 7199.82,
        totalAmount: 47198.82,
        currency: 'INR',
        status: 'PAID',
        billingDate: '2026-05-05T00:00:00Z',
        dueDate: '2026-05-20T00:00:00Z',
        paidAt: '2026-05-06T14:15:00Z',
        paymentMethod: 'Bank Wire Transfer',
        paymentReference: 'NEFT-AXIS-91823101'
      },
      {
        id: 'inv_1003',
        invoiceNumber: 'INV-2026-003',
        organizationId: 'org_codemasters',
        organizationName: 'CodeMasters Career Institute',
        planCode: 'PROFESSIONAL',
        amount: 9999,
        taxAmount: 1799.82,
        totalAmount: 11798.82,
        currency: 'INR',
        status: 'PENDING',
        billingDate: '2026-05-18T00:00:00Z',
        dueDate: '2026-06-01T00:00:00Z',
        paymentMethod: 'Credit Card (Auto-Debit)'
      }
    ];
    localStorage.setItem(this.INVOICES_KEY, JSON.stringify(initial));
    return initial;
  }

  saveInvoice(inv: PlatformInvoice): void {
    const list = this.getInvoices();
    const idx = list.findIndex(i => i.id === inv.id);
    if (idx >= 0) list[idx] = inv;
    else list.unshift(inv);
    localStorage.setItem(this.INVOICES_KEY, JSON.stringify(list));
    db.saveInvoice(inv).catch(() => {});
  }

  // --- SECURITY INCIDENTS ---
  getSecurityIncidents(): SecurityIncident[] {
    try {
      const raw = localStorage.getItem(this.INCIDENTS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}

    const initial: SecurityIncident[] = [
      {
        id: 'sec_inc_001',
        timestamp: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
        severity: 'MEDIUM',
        category: 'RATE_LIMIT_EXCEEDED',
        title: 'Excessive Failed Login Attempts Detected',
        description: '5 failed login attempts observed within 3 minutes targeting user account admin@testcorp.in.',
        ipAddress: '103.21.144.12',
        status: 'RESOLVED',
        assignedReviewer: 'Security Officer',
        resolutionNotes: 'IP temporarily locked for 15 minutes. No credential compromise detected.'
      },
      {
        id: 'sec_inc_002',
        timestamp: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
        severity: 'LOW',
        category: 'PROCTORING_BREACH',
        title: 'VisionGuard Multi-Face Anomaly Cluster',
        description: 'Candidate attempt cand_902 triggered 4 consecutive multiple-face alerts during Coding Stage.',
        affectedOrgId: 'org_acme_corp',
        affectedOrgName: 'Acme Software Technologies',
        status: 'OPEN',
        assignedReviewer: 'Security Officer',
        evidenceRef: 'snapshot_audit_cand_902_f1.jpg'
      }
    ];
    localStorage.setItem(this.INCIDENTS_KEY, JSON.stringify(initial));
    return initial;
  }

  logSecurityIncident(incident: Omit<SecurityIncident, 'id' | 'timestamp'>): SecurityIncident {
    const list = this.getSecurityIncidents();
    const newInc: SecurityIncident = {
      ...incident,
      id: 'sec_inc_' + Date.now().toString(36),
      timestamp: new Date().toISOString()
    };
    list.unshift(newInc);
    localStorage.setItem(this.INCIDENTS_KEY, JSON.stringify(list));
    db.saveSecurityIncident(newInc).catch(() => {});

    db.addLog({
      actor: 'Security Operations Center',
      action: `Security Incident Logged: ${newInc.severity}`,
      details: `${newInc.title} - ${newInc.description}`,
      severity: newInc.severity === 'CRITICAL' || newInc.severity === 'HIGH' ? 'Critical' : 'Warning'
    }).catch(() => {});

    return newInc;
  }

  // --- EMERGENCY INCIDENT ACTIONS ---
  getEmergencyLogs(): EmergencyActionLog[] {
    try {
      const raw = localStorage.getItem(this.EMERGENCY_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return [];
  }

  async executeEmergencyAction(params: {
    actionType: EmergencyActionType;
    reason: string;
    incidentId: string;
    affectedServices: string[];
    initiatedBy: string;
    initiatorRole: AdminRole;
    newState: any;
    previousState?: any;
  }): Promise<EmergencyActionLog> {
    const list = this.getEmergencyLogs();
    const log: EmergencyActionLog = {
      id: 'emg_' + Date.now().toString(36),
      actionType: params.actionType,
      timestamp: new Date().toISOString(),
      initiatedBy: params.initiatedBy,
      initiatorRole: params.initiatorRole,
      reason: params.reason,
      incidentId: params.incidentId,
      affectedServices: params.affectedServices,
      previousState: params.previousState || null,
      newState: params.newState,
      status: 'ACTIVE'
    };

    // Apply emergency state to global config
    if (params.actionType === 'MAINTENANCE_MODE') {
      this.updateGlobalConfig({ maintenanceMode: Boolean(params.newState) }, params.initiatedBy);
    } else if (params.actionType === 'DISABLE_PUBLIC_REGISTRATION') {
      this.updateGlobalConfig({ publicRegistrationAllowed: false }, params.initiatedBy);
    } else if (params.actionType === 'PAUSE_CANDIDATE_INVITATIONS') {
      this.updateGlobalConfig({ candidateInvitationsAllowed: false }, params.initiatedBy);
    } else if (params.actionType === 'PAUSE_AI_GENERATION') {
      this.updateGlobalConfig({ aiGenerationAllowed: false }, params.initiatedBy);
    }

    list.unshift(log);
    localStorage.setItem(this.EMERGENCY_KEY, JSON.stringify(list));
    await db.saveEmergencyAction(log).catch(() => {});

    await db.addLog({
      actor: `${params.initiatedBy} (${params.initiatorRole})`,
      action: `EMERGENCY ACTION EXECUTED: ${params.actionType}`,
      details: `Incident ID: ${params.incidentId}. Reason: ${params.reason}. Services: ${params.affectedServices.join(', ')}`,
      severity: 'Critical'
    });

    return log;
  }

  // --- SUPPORT TICKETS ---
  getSupportTickets(): PlatformSupportTicket[] {
    try {
      const raw = localStorage.getItem(this.TICKETS_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}

    const initial: PlatformSupportTicket[] = [
      {
        id: 'tkt_001',
        ticketNumber: 'TKT-8241',
        organizationId: 'org_metro_univ',
        organizationName: 'Metropolitan Engineering University',
        requesterName: 'Dr. Ramesh Kumar',
        requesterEmail: 'dean@metrouniv.ac.in',
        category: 'VERIFICATION',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        subject: 'Expedited Review for Final Semester Placement Batch',
        description: 'We have uploaded university affiliation certificates. Please review and approve our organization status so students can take tomorrow\'s assessment.',
        assignedStaff: 'Support Officer',
        createdAt: new Date(Date.now() - 12 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        slaTargetHours: 24,
        messages: [
          {
            id: 'm1',
            sender: 'Dr. Ramesh Kumar',
            isStaff: false,
            text: 'Documents uploaded. Awaiting verification review.',
            timestamp: new Date(Date.now() - 12 * 3600 * 1000).toISOString()
          },
          {
            id: 'm2',
            sender: 'Sentinel Support Admin',
            isStaff: true,
            text: 'We are reviewing the accreditation documents. Expected completion within 30 minutes.',
            timestamp: new Date(Date.now() - 2 * 3600 * 1000).toISOString()
          }
        ]
      },
      {
        id: 'tkt_002',
        ticketNumber: 'TKT-8242',
        organizationId: 'org_acme_corp',
        organizationName: 'Acme Software Technologies',
        requesterName: 'Priya Sundaram',
        requesterEmail: 'hr@acmetech.com',
        category: 'ASSESSMENT',
        priority: 'MEDIUM',
        status: 'OPEN',
        subject: 'C++ Compiler Runtime Clarification for Coding Round',
        description: 'Inquiry regarding supported standard library headers in C++20 coding challenge test runner.',
        assignedStaff: 'Technical Operations',
        createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
        slaTargetHours: 48,
        messages: [
          {
            id: 'm1',
            sender: 'Priya Sundaram',
            isStaff: false,
            text: 'Does the isolated sandbox support `<ranges>` and `<concepts>`?',
            timestamp: new Date(Date.now() - 3 * 3600 * 1000).toISOString()
          }
        ]
      }
    ];
    localStorage.setItem(this.TICKETS_KEY, JSON.stringify(initial));
    return initial;
  }

  saveSupportTicket(ticket: PlatformSupportTicket): void {
    const list = this.getSupportTickets();
    const idx = list.findIndex(t => t.id === ticket.id);
    if (idx >= 0) list[idx] = ticket;
    else list.unshift(ticket);
    localStorage.setItem(this.TICKETS_KEY, JSON.stringify(list));
    db.saveSupportTicket(ticket).catch(() => {});
  }

  // --- PLATFORM HEALTH TELEMETRY ---
  getHealthTelemetry(): SystemHealthStatus[] {
    const now = new Date().toISOString();
    return [
      {
        serviceId: 'srv_frontend',
        serviceName: 'Frontend Web Hosting (Firebase)',
        category: 'CORE',
        status: 'HEALTHY',
        latencyMs: 38,
        uptimePercentage: 99.98,
        errorRatePercentage: 0.02,
        lastChecked: now,
        details: 'assessment-platform-2bfc2.web.app live and serving assets.'
      },
      {
        serviceId: 'srv_auth',
        serviceName: 'Identity & Authentication (Firebase Auth)',
        category: 'CORE',
        status: 'HEALTHY',
        latencyMs: 85,
        uptimePercentage: 99.99,
        errorRatePercentage: 0.00,
        lastChecked: now,
        details: 'Admin and organization JWT verification active.'
      },
      {
        serviceId: 'srv_firestore',
        serviceName: 'Primary Cloud Database (Firestore)',
        category: 'DATABASE',
        status: 'HEALTHY',
        latencyMs: 42,
        uptimePercentage: 99.99,
        errorRatePercentage: 0.01,
        lastChecked: now,
        details: 'Multi-tenant isolated document collections online.'
      },
      {
        serviceId: 'srv_storage',
        serviceName: 'Document & Vault Storage (Cloud Storage)',
        category: 'STORAGE',
        status: 'HEALTHY',
        latencyMs: 110,
        uptimePercentage: 99.95,
        errorRatePercentage: 0.05,
        lastChecked: now,
        details: 'Candidate documents and proctoring snapshots reachable.'
      },
      {
        serviceId: 'srv_ai_gemini',
        serviceName: 'Generative AI Engine (Google Gemini 2.5)',
        category: 'AI_ENGINE',
        status: 'HEALTHY',
        latencyMs: 640,
        uptimePercentage: 99.85,
        errorRatePercentage: 0.12,
        lastChecked: now,
        details: 'Question generation pipeline and auto-evaluator responsive.'
      },
      {
        serviceId: 'srv_coding_sandbox',
        serviceName: 'Isolated Code Execution Engine',
        category: 'CORE',
        status: 'HEALTHY',
        latencyMs: 180,
        uptimePercentage: 99.92,
        errorRatePercentage: 0.04,
        lastChecked: now,
        details: 'Python, JavaScript, Java, and SQL runtime containers active.'
      },
      {
        serviceId: 'srv_email',
        serviceName: 'Transactional Email Relay (SMTP / Resend)',
        category: 'COMMUNICATION',
        status: 'HEALTHY',
        latencyMs: 220,
        uptimePercentage: 99.70,
        errorRatePercentage: 0.25,
        lastChecked: now,
        details: 'Candidate assessment invitation emails delivering.'
      },
      {
        serviceId: 'srv_proctoring_ws',
        serviceName: 'VisionGuard WebRTC Proctoring Mesh',
        category: 'SECURITY',
        status: 'HEALTHY',
        latencyMs: 65,
        uptimePercentage: 99.94,
        errorRatePercentage: 0.08,
        lastChecked: now,
        details: 'Real-time eye gaze, face presence, and tab blur detection running.'
      },
      {
        serviceId: 'srv_payment_webhook',
        serviceName: 'Payment Gateway Webhook Listener',
        category: 'CORE',
        status: 'HEALTHY',
        latencyMs: 95,
        uptimePercentage: 99.99,
        errorRatePercentage: 0.00,
        lastChecked: now,
        details: 'Webhook listener ready for subscription renewals.'
      }
    ];
  }

  // --- RELEASES & UPDATES ---
  getPlatformReleases(): PlatformUpdateRelease[] {
    return [
      {
        version: 'v2.4.0-enterprise',
        buildNumber: 'build-20261120-1',
        commitHash: '8ebbe20',
        environment: 'PRODUCTION',
        releaseDate: '2026-11-20T06:20:00Z',
        status: 'DEPLOYED',
        approvedBy: 'Platform Owner',
        releaseNotes: [
          'Sentinel AI Enterprise Super Admin 360° suite',
          'Dedicated administrative MFA and rate-limiting security',
          'Real-time organization dossier and subscription lifecycle',
          'VisionGuard SOC and emergency incident controls'
        ],
        testResults: {
          unitTestsPassed: 22,
          securityTestsPassed: 15,
          e2eTestsPassed: 20,
          totalTests: 57
        },
        featureFlags: {
          enableAiBulkGenerator: true,
          enableVisionGuardProctoring: true,
          enableMultiTenantSelfRegister: true,
          enableCandidateTokenInvites: true
        }
      },
      {
        version: 'v2.3.4-stable',
        buildNumber: 'build-20261118-4',
        commitHash: 'dfa5a4c',
        environment: 'PRODUCTION',
        releaseDate: '2026-11-18T19:40:00Z',
        status: 'DEPLOYED',
        approvedBy: 'Super Admin',
        releaseNotes: [
          'Candidate onboarding document verification suite',
          'Interactive proof inspection lightbox and rejection reasons'
        ],
        testResults: {
          unitTestsPassed: 22,
          securityTestsPassed: 15,
          e2eTestsPassed: 20,
          totalTests: 57
        },
        featureFlags: {
          enableAiBulkGenerator: true,
          enableVisionGuardProctoring: true,
          enableMultiTenantSelfRegister: true,
          enableCandidateTokenInvites: true
        }
      }
    ];
  }
}

export const adminPlatformService = new AdminPlatformService();
