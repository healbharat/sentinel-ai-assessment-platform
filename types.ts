export type OrganizationStatus = 
  | 'PENDING_EMAIL_VERIFICATION' 
  | 'PENDING_APPROVAL' 
  | 'MORE_INFORMATION_REQUIRED' 
  | 'APPROVED' 
  | 'REJECTED' 
  | 'SUSPENDED'
  // Preserved for backward compatibility
  | 'PENDING_VERIFICATION' 
  | 'PENDING_PAYMENT' 
  | 'PAID_PENDING_APPROVAL' 
  | 'ACTIVE' 
  | 'ON_HOLD';

export type OrganizationType = 'COMPANY' | 'COLLEGE' | 'TRAINING_CENTER' | 'INTERNAL';
export type OrganizationPlan = 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE' | 'INTERNAL_UNLIMITED' | 'CONTROLLED_PILOT' | 'ENTERPRISE_YEARLY';

export interface PaymentDetails {
  referenceId: string;
  amount: number;
  date: string;
  status: 'SUCCESS' | 'FAILED';
}

export interface OrganizationQuota {
  assessmentLimit: number;
  candidateLimit: number;
  staffLimit: number;
  liveProctoring: boolean;
  customBranding: boolean;
}

export interface Organization {
  id: string;
  name: string;
  type: OrganizationType;
  email: string;
  phone: string;
  address: string;
  city?: string;
  state?: string;
  country?: string;
  website?: string;
  authPersonName: string;
  authPersonDesignation?: string;
  registrationNumber?: string;
  registrationProofUrl?: string;
  logoUrl?: string;
  status: OrganizationStatus;
  plan: OrganizationPlan;
  isInternal?: boolean;
  payment?: PaymentDetails;
  createdAt: string;
  approvedAt?: string;
  rejectionReason?: string;
  infoRequestNotes?: string;
  quota?: OrganizationQuota;
  // Basic settings snapshotted here, or referenced via SettingsContext
}

export enum UserRole {
  PLATFORM_OWNER = 'PLATFORM_OWNER',
  SUPER_ADMIN = 'SUPER_ADMIN',
  SECURITY_ADMIN = 'SECURITY_ADMIN',
  FINANCE_ADMIN = 'FINANCE_ADMIN',
  SUPPORT_ADMIN = 'SUPPORT_ADMIN',
  OPERATIONS_ADMIN = 'OPERATIONS_ADMIN',
  AUDITOR = 'AUDITOR',
  ORG_ADMIN = 'ORG_ADMIN',
  COLLEGE_ADMIN = 'COLLEGE_ADMIN',
  COMPANY_HR = 'COMPANY_HR',
  HR_MANAGER = 'HR_MANAGER',
  RECRUITER = 'RECRUITER',
  FACULTY = 'FACULTY',
  TRAINER = 'TRAINER',
  EVALUATOR = 'EVALUATOR',
  CANDIDATE = 'CANDIDATE',
  STUDENT = 'STUDENT',
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  organizationId?: string;
}

export enum QuestionType {
  MCQ = 'MCQ',
  CODING = 'CODING',
  SUBJECTIVE = 'SUBJECTIVE',
  SCENARIO = 'SCENARIO',
}

export enum QuestionCategory {
  APTITUDE = 'Aptitude',
  LOGICAL = 'Logical Reasoning',
  VERBAL = 'Verbal',
  TECHNICAL = 'Technical',
  CODING = 'Coding',
  SYSTEM_DESIGN = 'System Design',
  DATABASE = 'Database & SQL',
  BEHAVIORAL = 'Behavioral'
}

export enum QuestionDifficulty {
  EASY = 'Easy',
  MEDIUM = 'Medium',
  HARD = 'Hard',
  EXPERT = 'Expert'
}

export interface TestCase {
  id?: string;
  input: string;
  output: string;
  hidden?: boolean;
  isHidden?: boolean;
  explanation?: string;
  weight?: number;
  group?: string;
}

export interface CodingExample {
  input: string;
  output: string;
  explanation?: string;
}

export type CodingEvaluationMode = 'EXACT' | 'WHITESPACE_INSENSITIVE' | 'FLOAT_TOLERANCE' | 'CUSTOM_CHECKER';
export type CodingIoMode = 'STDIN_STDOUT' | 'FUNCTION';
export type CodingExecutionVerdict =
  | 'ACCEPTED'
  | 'WRONG_ANSWER'
  | 'COMPILATION_ERROR'
  | 'RUNTIME_ERROR'
  | 'TIME_LIMIT_EXCEEDED'
  | 'MEMORY_LIMIT_EXCEEDED'
  | 'OUTPUT_LIMIT_EXCEEDED'
  | 'PENDING_EVALUATION'
  | 'INFRASTRUCTURE_UNAVAILABLE';

export interface CodingTestCaseResult {
  testCaseIndex: number;
  passed: boolean;
  isHidden: boolean;
  verdict: CodingExecutionVerdict;
  runtimeMs?: number;
  memoryKb?: number;
  weight?: number;
  earnedMarks?: number;
  actual?: any;
  expected?: any;
  error?: string;
}

export interface CodingSubmissionRecord {
  id: string;
  attemptId?: string;
  examId?: string;
  questionId: string;
  candidateUid: string;
  organizationId: string;
  language: string;
  code: string;
  verdict: CodingExecutionVerdict;
  passedCount: number;
  totalCount: number;
  earnedMarks: number;
  maxMarks: number;
  runtimeMs: number;
  memoryKb: number;
  exitCode?: number | null;
  compileOutput?: string;
  stdout?: string;
  stderr?: string;
  testCaseResults?: CodingTestCaseResult[];
  submittedAt: string;
}

export interface Question {
  id: string;
  text: string;
  type: QuestionType;
  category?: QuestionCategory; // New
  difficulty?: QuestionDifficulty; // New
  topic?: string; // e.g. "Arrays", "Time & Work", "React Hooks"
  tags?: string[];
  usageCount?: number;
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;

  // MCQ specific
  options?: string[];
  correctOptionIndex?: number;
  isMultiSelect?: boolean;
  correctOptionIndices?: number[];
  explanation?: string;

  // Coding specific
  title?: string;
  subtopic?: string;
  codeTemplate?: string;
  starterCode?: string;
  starterCodeMap?: Record<string, string>;
  supportedLanguages?: string[];
  language?: string; // javascript, python, java, cpp, sql
  inputFormat?: string;
  outputFormat?: string;
  constraints?: string;
  examples?: CodingExample[];
  sampleInput?: string;
  sampleOutput?: string;
  testCases?: TestCase[];
  timeLimitSeconds?: number;
  memoryLimitMB?: number;
  maxSubmissions?: number;
  evaluationMode?: CodingEvaluationMode;
  floatTolerance?: number;
  ioMode?: CodingIoMode;
  referenceSolution?: Record<string, string>;
  editorial?: string;
  version?: number;

  // Subjective / Scenario specific
  rubric?: string;
  expectedDeliverables?: string;
  wordLimit?: number;
  sampleAnswer?: string;
  problemScenario?: string;
  scoringCriteria?: string;

  // Scoring
  points: number;
  negativeMarks?: number;
  codeSnippet?: string;
}

export type CodingAssessmentMode = 'STANDARD' | 'ENTERPRISE';

export interface Exam {
  id: string;
  title: string;
  description: string;
  type?: 'Aptitude' | 'Coding' | 'Technical' | 'Mixed';
  codingMode?: CodingAssessmentMode;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  durationMinutes: number;
  questions?: Question[]; // Optional now, as we might use rounds
  rounds?: RoundConfig[]; // For multi-stage assessments
  status: 'active' | 'upcoming' | 'completed' | 'PUBLISHED' | 'DRAFT';
  securityLevel?: 'high' | 'medium' | 'low';
  passingScore?: number;
  questionCount: number;
  createdAt?: string;
  updatedAt?: string;
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
  targetRole?: string;
  instructions?: string;
  isDraft?: boolean;
}

export interface ProctorEvent {
  id: string;
  timestamp: Date;
  type: 'TAB_SWITCH' | 'FACE_MISSING' | 'MULTIPLE_FACES' | 'NOISE_DETECTED' | 'RESIZE' | 'COPY_PASTE' | 'PHONE_DETECTED';
  severity: 'low' | 'medium' | 'high';
  screenshotUrl?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  details: string;
  severity: 'Info' | 'Warning' | 'Critical';
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
}

export interface CandidateResult {
  id?: string;
  candidateId: string;
  candidateName: string;
  candidateEmail?: string;
  examId?: string;
  examTitle?: string;
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
  attemptId?: string;
  score: number;
  totalMarks?: number;
  maxScore?: number;
  percentage?: number;
  cheatScore: number;
  status: 'Selected' | 'Rejected' | 'Pending' | 'Shortlisted' | 'Under Review';
  completedAt: string;
  startedAt?: string;
  timeTakenMinutes?: number;
  breakdown: {
    mcq: number;
    coding: number;
    [key: string]: number;
  };
  roundScores?: Array<{
    roundId: string;
    title: string;
    score: number;
    maxScore: number;
    passed: boolean;
  }>;
  recordingUrl?: string; // For playback
  department?: string; // For College/Admin view
  progressId?: string;
  screeningStatus?: 'RECOMMENDED_FOR_REVIEW' | 'NEEDS_HUMAN_REVIEW' | 'BELOW_DEFINED_SCORE_THRESHOLD' | 'SHORTLISTED' | 'REJECTED' | 'RETEST_REQUESTED';
  screeningNotes?: string;
  reviewerNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  candidateUid?: string; // Canonical Firebase Auth UID link
  isPublished?: boolean; // Controls candidate portal visibility
  publishedAt?: string;
  publishedBy?: string;
}

export type CandidateLifecycleStatus = 
  | 'NOT_INVITED'
  | 'INVITED'
  | 'EMAIL_DELIVERED'
  | 'INVITE_OPENED'
  | 'LINK_OPENED'
  | 'SYSTEM_CHECK'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'UNDER_REVIEW'
  | 'SHORTLISTED'
  | 'REJECTED'
  | 'EXPIRED';

export interface CandidateActivityLog {
  event: string;
  timestamp: string;
  details?: string;
  actor?: string;
}

export interface CandidateProfile {
  id: string;
  name: string;
  email: string;
  phone?: string;
  candidateUid?: string; // Canonical Firebase Auth UID link
  status: CandidateLifecycleStatus | 'Idle' | 'Invited' | 'In Progress' | 'Completed' | 'Selected' | 'Rejected' | 'Onboarding Complete'; // Backward compatible
  assignedExamId?: string;
  assignedExamTitle?: string;
  invitedAt?: string;
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
  invitationStatus?: 'NOT_SENT' | 'QUEUED' | 'SENDING' | 'SENT' | 'DELIVERED' | 'BOUNCED' | 'FAILED';
  assessmentStatus?: 'NOT_STARTED' | 'LINK_OPENED' | 'SYSTEM_CHECK' | 'IN_PROGRESS' | 'EVALUATION_PENDING' | 'COMPLETED' | 'EXPIRED' | 'ABANDONED';
  screeningStatus?: 'PENDING' | 'RECOMMENDED_FOR_REVIEW' | 'NEEDS_HUMAN_REVIEW' | 'BELOW_DEFINED_SCORE_THRESHOLD' | 'SHORTLISTED' | 'REJECTED' | 'RETEST_REQUESTED';
  offerStatus?: 'NOT_ISSUED' | 'RELEASED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';
  documentStatus?: 'PENDING_UPLOAD' | 'PENDING_VERIFICATION' | 'VERIFIED' | 'REJECTED';
  onboardingStatus?: 'NOT_STARTED' | 'IN_PROGRESS' | 'DOCUMENTS_PENDING' | 'VERIFIED' | 'COMPLETED';
  score?: number;
  scorePublished?: boolean;
  lastActivityAt?: string;
  notes?: string;
  tags?: string[];
  attemptsCount?: number;
  attemptLimit?: number;
  activeInvitationToken?: string;
  activeInvitationExpiresAt?: string;
  history?: CandidateActivityLog[];
}

export interface Invitation {
  id?: string;
  token: string;
  examId: string;
  examTitle?: string;
  candidateEmail: string;
  candidateName: string;
  candidateId?: string;
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
  createdAt?: string;
  expiresAt: string;
  used: boolean;
  usedAt?: string;
  attemptLimit?: number;
  attemptsUsed?: number;
  instructions?: string;
  status?: 'PENDING' | 'OPENED' | 'IN_PROGRESS' | 'COMPLETED' | 'EXPIRED' | 'REVOKED';
  emailDeliveryStatus?: 'QUEUED' | 'SENDING' | 'SENT' | 'DELIVERED' | 'BOUNCED' | 'FAILED';
  emailSentAt?: string;
  emailError?: string;
  linkOpenedAt?: string;
  systemCheckedAt?: string;
  startedAt?: string;
  completedAt?: string;
}

export interface AutoScreenConfig {
  assessmentId: string;
  minTechnicalScore: number;
  minAptitudeScore: number;
  maxProctoringRisk: number;
  requiredSkills?: string[];
  screeningWeightages?: {
    technical: number;
    aptitude: number;
    proctoring: number;
  };
  includeProctoringIncidents: boolean;
}

export interface AutoScreenResult {
  candidateId: string;
  candidateName: string;
  email: string;
  score: number;
  cheatScore: number;
  classification: 'RECOMMENDED_FOR_REVIEW' | 'NEEDS_HUMAN_REVIEW' | 'BELOW_DEFINED_SCORE_THRESHOLD';
  reasons: string[];
  reviewed: boolean;
  decision?: 'SHORTLIST' | 'REJECT' | 'RETEST';
}

// --- ROUND ARCHITECTURE ---

export enum RoundType {
  APTITUDE = 'APTITUDE',
  LOGICAL = 'LOGICAL',
  VERBAL = 'VERBAL',
  TECHNICAL_MCQ = 'TECHNICAL_MCQ',
  TECHNICAL = 'TECHNICAL', // backwards compatibility
  PROGRAMMING = 'PROGRAMMING',
  LIVE_CODING = 'LIVE_CODING',
  CODING = 'CODING', // backwards compatibility
  DATABASE_SQL = 'DATABASE_SQL',
  SYSTEM_DESIGN = 'SYSTEM_DESIGN',
  BEHAVIORAL = 'BEHAVIORAL',
  HR_INTERVIEW = 'HR_INTERVIEW',
  DESCRIPTIVE = 'DESCRIPTIVE',
  CUSTOM = 'CUSTOM'
}

export interface RoundConfig {
  id: string;
  order: number;
  title: string;
  type: RoundType;
  description?: string;
  instructions?: string;
  isMandatory?: boolean;

  // Configuration
  isEnabled: boolean;
  durationMinutes: number;
  passingScore: number; // Percentage (e.g. 60)
  totalMarks: number;
  weightage: number; // For final score calculation (e.g. 25%)

  // Content (depending on type)
  questionCount?: number;
  questions?: Question[]; // Array of real question objects

  // Specific for Coding
  codingProblems?: {
    title: string;
    problemStatement: string;
    constraints: string;
    starterCode?: string;
    solution?: string;
    language?: string;
    testCases: { input: string; output: string; hidden: boolean }[];
  }[];
}

export type ExamRound = RoundConfig;

export interface AssessmentPipeline {
  id: string;
  name: string;
  description: string;
  rounds: RoundConfig[];
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  createdAt: string;
  createdByOrgId: string;
}

export interface CandidateRoundStatus {
  roundId: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'SKIPPED';
  score: number;
  feedback?: string;
  completedAt?: string;
}

export interface CandidateAssessmentProgress {
  candidateId: string;
  assessmentId: string;
  currentRoundOrder: number; // 1, 2, 3...
  overallStatus: 'IN_PROGRESS' | 'QUALIFIED' | 'REJECTED';
  roundHistory: CandidateRoundStatus[];
}


export interface OrganizationSettings {
  orgName: string;
  orgLogoUrl: string;
  theme: 'light' | 'dark';
  securityLevel: 'high' | 'medium' | 'low';
  emailBranding: boolean;
  plan: string;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  emailEnabled?: boolean;
  officialEmail?: string;
  phone?: string;
  website?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  authPersonName?: string;
  authPersonDesignation?: string;
  notifyOnCompletion?: boolean;
  notifyOnIntegrityFlag?: boolean;
  proctoringSensitivity?: 'standard' | 'high' | 'strict';
  tabSwitchLimit?: number;
  fullscreenRequired?: boolean;
  audioMonitoring?: boolean;
}

export interface Review {
  id: string;
  studentName?: string;
  assessmentDate: string;
  rating: number; // 1-5
  comment: string;
  createdAt: string;
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
  sentiment?: 'Positive' | 'Neutral' | 'Critical';
  category?: string;
  assessmentTitle?: string;
}

export interface InterviewSlot {
  id: string;
  timeLabel: string; // e.g., "14:00 - 14:30"
  isBooked: boolean;
  bookedBy?: {
    name: string;
    email: string;
    phone?: string;
    status?: 'Selected' | 'Rejected' | 'Pending';
    notes?: string;
  };
  bookedAt?: string;
}

export interface InterviewSession {
  id: string;
  title: string;
  category?: 'Technical' | 'HR' | 'Coding' | 'System Design' | 'General';
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  slotDuration: number;
  bufferMinutes?: number;
  meetLink: string;
  meetingPlatform?: 'google_meet' | 'zoom' | 'teams' | 'in_person' | 'other';
  instructions?: string;
  slots: InterviewSlot[]; // Array of slots
  totalSlots: number;
  createdAt: string;
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
  evaluatorName?: string;
  evaluatorEmail?: string;
  evaluatorPin?: string;
}

export interface InterviewAccess {
  id: string; // Serves as the unique token in URL
  sessionId: string;
  hrName: string;
  hrEmail: string;
  accessPin: string; // 4-digit pin
  createdAt: string;
  organizationId?: string;
}

export interface SelectedStudent {
  id: string; // Unique ID (could be email or composite)
  name: string;
  email: string;
  phone?: string;
  department?: string;
  roleApplied?: string;
  interviewSessionId?: string; // Reference, but not dependent for existence
  selectedAt: string;
  status: 'PENDING_DOCS' | 'DOCS_UPLOADED' | 'VERIFIED' | 'REJECTED_DOCS';
  rejectionReason?: string;
  verifiedAt?: string;
  verifiedBy?: string;
  reviewerNotes?: string;
  documents: {
    aadharUrl?: string;
    marksheetUrl?: string;
    passportPhotoUrl?: string;
    resumeUrl?: string;
    panUrl?: string;
  };
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
}

export interface TaskSubmission {
  id?: string;
  name: string;
  email: string;
  phone: string;
  liveLink: string;
  githubLink: string;
  submittedAt: string;
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
}

export interface InternshipSubmission {
  id?: string;
  userId: string;
  fullName: string;
  email: string;
  internshipDomain: string;
  duration: string;
  experienceRating: number;
  skillsLearned: string;
  projectWorkedOn: string;
  mentorshipRating: number;
  challengesFaced: string;
  challengeSolutions: string;
  mostLiked: string;
  improvements: string;
  recommendAnswer: boolean;
  recommendReason: string;
  improvementRating: number;
  careerGoals: string;
  isAgreed: boolean;
  submittedAt: string;
  aiSummary?: string;
  aiSentiment?: string;
  organizationId?: string; // Multi-tenant isolation
  roundId?: string;
  assessmentId?: string;
}

// ============================================================================
// SENTINEL AI ENTERPRISE SUPER ADMIN 360° MASTER TYPES
// ============================================================================

export type AdminRole = 
  | 'PLATFORM_OWNER'
  | 'SUPER_ADMIN'
  | 'SECURITY_ADMIN'
  | 'FINANCE_ADMIN'
  | 'SUPPORT_ADMIN'
  | 'OPERATIONS_ADMIN'
  | 'AUDITOR';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  avatarUrl?: string;
  mfaEnabled: boolean;
  mfaSecretMasked?: string;
  lastLogin?: string;
  lastLoginIp?: string;
  status: 'ACTIVE' | 'SUSPENDED';
  sessionToken?: string;
  sessionExpiresAt?: string;
  createdAt: string;
}

export type SubscriptionLifecycle = 
  | 'TRIALING'
  | 'ACTIVE'
  | 'PAYMENT_PENDING'
  | 'PAST_DUE'
  | 'GRACE_PERIOD'
  | 'SUSPENDED'
  | 'CANCELED'
  | 'EXPIRED';

export interface SubscriptionPlanDef {
  id: string;
  name: string;
  code: OrganizationPlan;
  description: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  candidateLimit: number;
  assessmentLimit: number;
  staffSeats: number;
  aiQuestionQuota: number;
  proctoringHours: number;
  liveProctoring: boolean;
  customBranding: boolean;
  apiAccess: boolean;
  supportTier: 'COMMUNITY' | 'STANDARD' | 'PRIORITY' | 'DEDICATED_24_7';
  isArchived: boolean;
  customEntitlements?: string[];
}

export interface OrganizationSubscription {
  id: string;
  organizationId: string;
  organizationName: string;
  planCode: OrganizationPlan;
  billingCycle: 'MONTHLY' | 'ANNUAL';
  status: SubscriptionLifecycle;
  startDate: string;
  renewalDate: string;
  cancelAtPeriodEnd: boolean;
  discountPct?: number;
  gracePeriodDays: number;
  lastInvoiceId?: string;
  totalPaid: number;
}

export interface PlatformInvoice {
  id: string;
  invoiceNumber: string;
  organizationId: string;
  organizationName: string;
  planCode: OrganizationPlan;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  status: 'PAID' | 'PENDING' | 'OVERDUE' | 'REFUNDED' | 'FAILED';
  billingDate: string;
  dueDate: string;
  paidAt?: string;
  paymentMethod?: string;
  paymentReference?: string;
  gstNumber?: string;
  pdfUrl?: string;
}

export type SecuritySeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface SecurityIncident {
  id: string;
  timestamp: string;
  severity: SecuritySeverity;
  category: 
    | 'AUTH_FAILURE' 
    | 'RATE_LIMIT_EXCEEDED' 
    | 'PRIVILEGE_ESCALATION' 
    | 'CROSS_TENANT_VIOLATION' 
    | 'PROCTORING_BREACH' 
    | 'SUSPICIOUS_IP' 
    | 'INTEGRATION_ERROR';
  title: string;
  description: string;
  affectedOrgId?: string;
  affectedOrgName?: string;
  affectedUserEmail?: string;
  ipAddress?: string;
  status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'FALSE_POSITIVE';
  assignedReviewer?: string;
  resolutionNotes?: string;
  evidenceRef?: string;
}

export type EmergencyActionType = 
  | 'MAINTENANCE_MODE'
  | 'DISABLE_PUBLIC_REGISTRATION'
  | 'PAUSE_CANDIDATE_INVITATIONS'
  | 'PAUSE_AI_GENERATION'
  | 'SUSPEND_COMPROMISED_ORGANIZATION'
  | 'REVOKE_ADMINISTRATOR_SESSIONS'
  | 'DISABLE_INTEGRATION'
  | 'INCIDENT_BANNER_OVERRIDE'
  | 'TRIGGER_DATABASE_BACKUP'
  | 'SAFE_ROLLBACK_INITIATED'
  | 'FEATURE_FLAG_EMERGENCY_OVERRIDE';

export interface EmergencyActionLog {
  id: string;
  actionType: EmergencyActionType;
  timestamp: string;
  initiatedBy: string;
  initiatorRole: AdminRole;
  reason: string;
  incidentId: string;
  affectedServices: string[];
  previousState: any;
  newState: any;
  status: 'ACTIVE' | 'REVERTED';
  revertedAt?: string;
  revertedBy?: string;
}

export type HealthStatusLevel = 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'NOT_CONFIGURED' | 'MAINTENANCE';

export interface SystemHealthStatus {
  serviceId: string;
  serviceName: string;
  category: 'CORE' | 'DATABASE' | 'STORAGE' | 'AI_ENGINE' | 'COMMUNICATION' | 'SECURITY';
  status: HealthStatusLevel;
  latencyMs: number;
  uptimePercentage: number;
  errorRatePercentage: number;
  lastChecked: string;
  details?: string;
}

export interface PlatformSupportTicket {
  id: string;
  ticketNumber: string;
  organizationId: string;
  organizationName: string;
  requesterName: string;
  requesterEmail: string;
  category: 
    | 'REGISTRATION' 
    | 'VERIFICATION' 
    | 'SUBSCRIPTION' 
    | 'PAYMENT' 
    | 'ASSESSMENT' 
    | 'INVITATION' 
    | 'TECHNICAL' 
    | 'SECURITY' 
    | 'OTHER';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CLIENT' | 'RESOLVED' | 'CLOSED';
  subject: string;
  description: string;
  assignedStaff?: string;
  createdAt: string;
  updatedAt: string;
  slaTargetHours: number;
  messages: Array<{
    id: string;
    sender: string;
    isStaff: boolean;
    text: string;
    timestamp: string;
  }>;
}

export interface PlatformUpdateRelease {
  version: string;
  buildNumber: string;
  commitHash: string;
  environment: 'PRODUCTION' | 'STAGING' | 'DEVELOPMENT';
  releaseDate: string;
  status: 'DEPLOYED' | 'PENDING_APPROVAL' | 'ROLLED_BACK' | 'FAILED';
  approvedBy?: string;
  releaseNotes: string[];
  testResults: {
    unitTestsPassed: number;
    securityTestsPassed: number;
    e2eTestsPassed: number;
    totalTests: number;
  };
  featureFlags: Record<string, boolean>;
}

export interface GlobalSystemConfig {
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  publicRegistrationAllowed: boolean;
  candidateInvitationsAllowed: boolean;
  aiGenerationAllowed: boolean;
  dualApprovalRequiredForCritical: boolean;
  defaultTrialDays: number;
  defaultGracePeriodDays: number;
  proctoringStrictnessDefault: 'standard' | 'high' | 'strict';
  dataRetentionDays: number;
  gdprConsentRequired: boolean;
  gstRatePercentage: number;
  supportContactEmail: string;
  activeAnnouncementBanner?: {
    enabled: boolean;
    text: string;
    type: 'info' | 'warning' | 'critical';
  };
}

// =========================================================================
// SENTINEL SECURE EXAM ENGINE 4.0 DATA MODELS
// =========================================================================

export interface ExamSessionLease {
  id: string;
  candidateId: string;
  candidateEmail: string;
  candidateName?: string;
  examId: string;
  attemptId: string;
  organizationId: string;
  sessionToken: string;
  deviceId: string;
  deviceInfo: {
    browser: string;
    os: string;
    isMobile: boolean;
    screenResolution: string;
    cameraLabel?: string;
    isBuiltInCamera?: boolean;
  };
  active: boolean;
  leaseExpiresAt: string;
  lastHeartbeat: string;
  createdAt: string;
}

export interface ExamSecurityIncident {
  incidentId: string;
  attemptId: string;
  candidateId: string;
  candidateName?: string;
  organizationId: string;
  examId?: string;
  type: 
    | 'PHONE_DETECTED' 
    | 'MULTIPLE_FACES' 
    | 'FACE_MISSING' 
    | 'TAB_SWITCH' 
    | 'FULLSCREEN_EXIT' 
    | 'COPY_PASTE' 
    | 'CAMERA_DISCONNECTED' 
    | 'CAMERA_SWITCHED' 
    | 'AUDIO_SPIKE' 
    | 'SESSION_CONCURRENT_BLOCKED' 
    | 'WINDOW_BLUR'
    | 'CAMERA_COVERED';
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  category?: 'DETERMINISTIC_POLICY' | 'AI_INFERRED_SUSPICION' | 'TECHNICAL_DISRUPTION';
  message?: string;
  confidence?: number;
  timestamp: string;
  warningAcknowledged?: boolean;
  screenshotUrl?: string;
  reviewed?: boolean;
  reviewNotes?: string;
  isFalsePositive?: boolean;
  metadata?: Record<string, any>;
}

export interface CodingDraft {
  code: string;
  language: string;
  lastSaved: string;
  questionId?: string;
  lastSavedAt?: string;
  testResults?: {
    passed: number;
    total: number;
    logs: string[];
  };
}

export interface ExamAttemptState {
  attemptId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  examId: string;
  examTitle: string;
  organizationId: string;
  token: string;
  status: 'NOT_STARTED' | 'SYSTEM_CHECK' | 'IN_PROGRESS' | 'PAUSED' | 'SUBMITTED' | 'TERMINATED';
  currentRoundIndex: number;
  currentQuestionIndex: number;
  answers: Record<string, any>; // questionId -> answer (option index, boolean, or text)
  codingDrafts: Record<string, CodingDraft>; // questionId -> CodingDraft
  flaggedQuestions: string[];
  visitedQuestions: string[];
  startedAt: string;
  deadlineAt: string;
  roundDeadlines?: Record<string, string>;
  timeRemainingSeconds: number;
  pausePeriods?: Array<{ pausedAt: string; resumedAt?: string; reason: string }>;
  cheatScore: number;
  incidents: ExamSecurityIncident[];
  version: number; // Monotonically increasing mutation counter to prevent race conditions
  lastSaveAt: string;
  submissionReferenceId?: string;
  submittedAt?: string;
}

export type ReadinessCheckStatus = 'PASS' | 'WARNING' | 'FAILED' | 'NOT_SUPPORTED' | 'PENDING';
export type AutoSaveStatus = 'SAVED' | 'SAVING' | 'OFFLINE_SAVED' | 'SYNCING' | 'ERROR';

export interface ExamReadinessResult {
  supportedBrowser: ReadinessCheckStatus;
  camera: ReadinessCheckStatus;
  mic: ReadinessCheckStatus;
  cameraPreview: ReadinessCheckStatus;
  singlePersonFace: ReadinessCheckStatus;
  network: ReadinessCheckStatus;
  fullscreen: ReadinessCheckStatus;
  examCompatibility: ReadinessCheckStatus;
  selectedCameraLabel?: string;
  isLikelyBuiltIn?: boolean;
  overallReady: boolean;
  diagnostics?: Record<string, string>;
}

export interface ExamIntegrityRule {
  id: string;
  name: string;
  enabled: boolean;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  category: 'DETERMINISTIC_POLICY' | 'AI_INFERRED_SUSPICION' | 'TECHNICAL_DISRUPTION';
  warningMessage: string;
  minDurationSeconds: number;
  confidenceThreshold: number;
  requiresProctorReview: boolean;
}

// =========================================================================
// SENTINEL AI CANDIDATE LIFECYCLE PORTAL 360° DATA MODELS
// =========================================================================

export interface CandidateEducation {
  college?: string;
  degree?: string;
  branch?: string;
  graduationYear?: string;
  cgpa?: string;
}

export interface CandidateAccountProfile {
  uid: string; // Firebase Auth UID
  name: string;
  email: string;
  emailVerified: boolean;
  phone?: string;
  education?: CandidateEducation;
  skills?: string[];
  resumeUrl?: string;
  portfolioUrl?: string;
  linkedinUrl?: string;
  githubUrl?: string;
  bio?: string;
  preferredRole?: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  associatedCandidateIds?: string[]; // IDs in legacy or multi-tenant 'candidates' collection
}

export type CandidateAssignmentStatus = 
  | 'ASSIGNED'
  | 'SYSTEM_CHECK'
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'EVALUATION_PENDING'
  | 'COMPLETED'
  | 'EXPIRED';

export interface CandidateAssignment {
  id: string;
  candidateUid: string;
  candidateEmail: string;
  candidateName: string;
  organizationId: string;
  organizationName: string;
  examId: string;
  examTitle: string;
  examType?: string;
  durationMinutes: number;
  roundsCount?: number;
  token: string;
  status: CandidateAssignmentStatus;
  attemptLimit: number;
  attemptsUsed: number;
  assignedAt: string;
  deadlineAt: string;
  instructions?: string;
  score?: number;
  passed?: boolean;
  resultPublished?: boolean;
  resultId?: string;
  recruitmentStage?: RecruitmentStage;
}

export type CandidateNotificationType =
  | 'ASSESSMENT_ASSIGNED'
  | 'ASSESSMENT_REMINDER'
  | 'ASSESSMENT_SUBMITTED'
  | 'RESULT_PUBLISHED'
  | 'INTERVIEW_INVITATION'
  | 'INTERVIEW_CONFIRMED'
  | 'INTERVIEW_RESCHEDULED'
  | 'SELECTION_DECISION'
  | 'OFFER_RELEASED'
  | 'OFFER_RESPONSE_RECORDED'
  | 'DOCUMENTS_REQUESTED'
  | 'DOCUMENTS_VERIFIED'
  | 'DOCUMENTS_REJECTED'
  | 'ONBOARDING_UPDATE'
  | 'SUPPORT_REPLY';

export interface CandidateNotification {
  id: string;
  recipientUid: string;
  recipientEmail: string;
  organizationId: string;
  organizationName: string;
  eventType: CandidateNotificationType;
  title: string;
  message: string;
  relatedRecordId?: string;
  targetTab?: 'overview' | 'assessments' | 'results' | 'applications' | 'interviews' | 'offers' | 'documents' | 'onboarding' | 'notifications' | 'profile' | 'support' | 'settings';
  createdAt: string;
  readAt?: string;
  isRead: boolean;
  deliveryStatus: 'DELIVERED' | 'QUEUED' | 'FAILED';
}

export type RecruitmentStage =
  | 'ASSESSMENT_ASSIGNED'
  | 'ASSESSMENT_IN_PROGRESS'
  | 'ASSESSMENT_SUBMITTED'
  | 'EVALUATION_PENDING'
  | 'RESULT_PUBLISHED'
  | 'SHORTLISTED'
  | 'INTERVIEW_INVITED'
  | 'INTERVIEW_BOOKED'
  | 'INTERVIEW_COMPLETED'
  | 'INTERVIEW_REVIEW'
  | 'SELECTED'
  | 'NOT_SELECTED'
  | 'OFFER_RELEASED'
  | 'OFFER_ACCEPTED'
  | 'OFFER_DECLINED'
  | 'DOCUMENTS_PENDING'
  | 'DOCUMENTS_UNDER_REVIEW'
  | 'DOCUMENTS_VERIFIED'
  | 'ONBOARDING_IN_PROGRESS'
  | 'ONBOARDING_COMPLETED'
  | 'APPLICATION_CLOSED';

export type OfferStatus = 'RELEASED' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED';

export interface CandidateOffer {
  id: string;
  candidateUid: string;
  candidateName: string;
  candidateEmail: string;
  organizationId: string;
  organizationName: string;
  organizationLogo?: string;
  position: string;
  department?: string;
  compensation: string; // e.g. "₹8,50,000 / annum" or "₹25,000 / month stipend"
  startDate: string;
  workLocation: string; // e.g. "Bengaluru, India (Hybrid)"
  workMode: 'REMOTE' | 'HYBRID' | 'ON_SITE';
  termsAndConditions: string[];
  acceptanceDeadline: string;
  signatoryName: string;
  signatoryTitle: string;
  status: OfferStatus;
  releasedAt: string;
  respondedAt?: string;
  responseComments?: string;
  electronicSignature?: {
    signerName: string;
    signedAt: string;
    ipAddress?: string;
    consentText: string;
  };
}

export type DocumentVerificationStatus = 
  | 'NOT_UPLOADED'
  | 'UPLOADED'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'RESUBMISSION_REQUIRED';

export interface CandidateDocumentItem {
  id: string;
  candidateUid: string;
  organizationId: string;
  organizationName?: string;
  documentType: 'PASSPORT_PHOTO' | 'GOVT_ID' | 'MARKSHEET' | 'DEGREE_CERTIFICATE' | 'RESUME' | 'EXPERIENCE_LETTER' | 'OTHER';
  title: string;
  description: string;
  isMandatory: boolean;
  fileUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  fileType?: string;
  uploadedAt?: string;
  status: DocumentVerificationStatus;
  reviewerRemarks?: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface CandidateOnboardingTask {
  id: string;
  title: string;
  description: string;
  category: 'OFFER' | 'DOCUMENT' | 'POLICY' | 'LOGISTICS' | 'IT_SETUP' | 'MEETING' | 'HR_APPROVAL';
  isCompleted: boolean;
  completedAt?: string;
  requiredAction?: string;
  isHRApproval?: boolean;
}

export interface CandidateOnboardingCase {
  id: string;
  candidateUid: string;
  organizationId: string;
  organizationName: string;
  role: string;
  joiningDate: string;
  reportingTime: string;
  reportingLocation: string;
  assignedMentorName: string;
  assignedMentorEmail: string;
  inductionSchedule: Array<{ time: string; topic: string; host: string }>;
  joiningInstructions: string[];
  status: 'IN_PROGRESS' | 'COMPLETED' | 'ON_HOLD';
  tasks: CandidateOnboardingTask[];
  progressPercentage: number;
  finalApprovalBy?: string;
  finalApprovalAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type CandidateSupportCategory =
  | 'EXAM_TECHNICAL_ISSUE'
  | 'ASSESSMENT_ACCESS_PROBLEM'
  | 'RESULT_QUERY'
  | 'INTERVIEW_RESCHEDULE'
  | 'OFFER_CLARIFICATION'
  | 'DOCUMENT_ISSUE'
  | 'ONBOARDING_SUPPORT'
  | 'OTHER';

export interface CandidateSupportTicketMessage {
  id: string;
  senderName: string;
  senderUid: string;
  isStaff: boolean;
  text: string;
  timestamp: string;
}

export interface CandidateSupportTicket {
  id: string;
  ticketNumber: string;
  candidateUid: string;
  candidateName: string;
  candidateEmail: string;
  organizationId?: string;
  organizationName?: string;
  category: CandidateSupportCategory;
  subject: string;
  description: string;
  relatedAssessmentId?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  createdAt: string;
  updatedAt: string;
  messages: CandidateSupportTicketMessage[];
}

// =======================================================
// MULTI-TENANT BRING-YOUR-OWN-EMAIL (BYOE) DEFINITIONS
// =======================================================

export type TenantEmailProvider = 
  | 'GMAIL_APP_PASSWORD' 
  | 'GMAIL_OAUTH2' 
  | 'OUTLOOK_OAUTH2' 
  | 'CUSTOM_SMTP' 
  | 'PLATFORM_DEFAULT';

export type TenantEmailAuthMethod = 
  | 'APP_PASSWORD' 
  | 'OAUTH2' 
  | 'PASSWORD';

export type TenantEmailConnectionStatus = 
  | 'UNCONFIGURED' 
  | 'CONNECTED' 
  | 'ERROR' 
  | 'RATE_LIMITED' 
  | 'SUSPENDED';

export type TenantEmailDeliveryStatus = 
  | 'PENDING' 
  | 'QUEUED' 
  | 'SENDING' 
  | 'SENT' 
  | 'DELIVERED' 
  | 'FAILED' 
  | 'BOUNCED';

export type SentinelEmailEventType = 
  | 'CANDIDATE_REGISTRATION' 
  | 'EMAIL_VERIFICATION' 
  | 'ASSESSMENT_ASSIGNMENT' 
  | 'ASSESSMENT_REMINDER' 
  | 'RESULT_PUBLICATION' 
  | 'INTERVIEW_INVITATION' 
  | 'INTERVIEW_CONFIRMATION' 
  | 'INTERVIEW_RESCHEDULED' 
  | 'SELECTION_DECISION' 
  | 'OFFER_RELEASE' 
  | 'OFFER_ACCEPTANCE' 
  | 'DOCUMENT_REQUEST' 
  | 'DOCUMENT_RESUBMISSION' 
  | 'ONBOARDING_INSTRUCTIONS' 
  | 'JOINING_UPDATES' 
  | 'TEST_EMAIL';

export interface TenantEmailConfig {
  id: string;
  organizationId: string;
  provider: TenantEmailProvider;
  senderDisplayName: string;
  senderEmail: string;
  replyToAddress?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpSecure?: boolean;
  smtpUsername?: string;
  encryptedCredential?: string; // AES-256 encrypted
  credentialMasked?: string;   // Display mask, never plaintext
  oauthClientId?: string;
  oauthTenantId?: string;
  connectionStatus: TenantEmailConnectionStatus;
  lastTestedAt?: string;
  lastError?: string;
  dailyQuota: number;
  sentToday: number;
  lastResetDate: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export interface TenantEmailLog {
  id: string;
  organizationId: string;
  recipientEmail: string;
  recipientName?: string;
  subject: string;
  eventType: SentinelEmailEventType;
  provider: TenantEmailProvider;
  senderEmail: string;
  status: TenantEmailDeliveryStatus;
  attemptsCount: number;
  maxAttempts: number;
  nextRetryAt?: string;
  errorDetails?: string;
  idempotencyKey: string;
  metadata?: Record<string, any>;
  createdAt: string;
  sentAt?: string;
  deliveredAt?: string;
}

export interface EmailBrandingConfig {
  logoUrl?: string;
  brandColor: string;
  footerText: string;
  supportEmail: string;
  signature: string;
}


