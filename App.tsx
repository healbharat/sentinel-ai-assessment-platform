import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { SettingsProvider } from './contexts/SettingsContext';
import { RequireAuth } from './components/RequireAuth';
import { DashboardLayout } from './components/DashboardLayout';
import { WorkdayAuthProvider } from './contexts/WorkdayAuthContext';
import { CandidateAuthProvider } from './contexts/CandidateAuthContext';
import { RequireCandidateAuth } from './components/candidate/RequireCandidateAuth';

// Route-level code-split lazy pages (Phase 4 Bundle Optimization)
const LandingPage = lazy(() => import('./pages/LandingPage').then(m => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })));
const RegisterOrganizationPage = lazy(() => import('./pages/RegisterOrganizationPage').then(m => ({ default: m.RegisterOrganizationPage })));
const OrganizationStatusPage = lazy(() => import('./pages/OrganizationStatusPage').then(m => ({ default: m.OrganizationStatusPage })));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage').then(m => ({ default: m.ForgotPasswordPage })));
const Dashboard = lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })));
const ExamInterface = lazy(() => import('./pages/ExamInterface').then(m => ({ default: m.ExamInterface })));
const FinishScreen = lazy(() => import('./pages/FinishScreen').then(m => ({ default: m.FinishScreen })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then(m => ({ default: m.SettingsPage })));
const CreateAssessment = lazy(() => import('./pages/CreateAssessment').then(m => ({ default: m.CreateAssessment })));
const AssessmentDetailsPage = lazy(() => import('./pages/AssessmentDetailsPage').then(m => ({ default: m.AssessmentDetailsPage })));
const QuestionBank = lazy(() => import('./pages/QuestionBank').then(m => ({ default: m.QuestionBank })));
const CandidatesPage = lazy(() => import('./pages/CandidatesPage').then(m => ({ default: m.CandidatesPage })));
const CandidateDetailPage = lazy(() => import('./pages/CandidateDetailPage').then(m => ({ default: m.CandidateDetailPage })));
const ExamEntryPage = lazy(() => import('./pages/ExamEntryPage').then(m => ({ default: m.ExamEntryPage })));
const SystemCheckPage = lazy(() => import('./pages/SystemCheckPage').then(m => ({ default: m.SystemCheckPage })));
const ResultDetailsPage = lazy(() => import('./pages/ResultDetailsPage').then(m => ({ default: m.ResultDetailsPage })));
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage').then(m => ({ default: m.AuditLogsPage })));
const ReviewPage = lazy(() => import('./pages/ReviewPage').then(m => ({ default: m.ReviewPage })));
const ReviewDashboard = lazy(() => import('./pages/ReviewDashboard').then(m => ({ default: m.ReviewDashboard })));
const AdminInterviewPage = lazy(() => import('./pages/AdminInterviewPage').then(m => ({ default: m.AdminInterviewPage })));
const InterviewBookingPage = lazy(() => import('./pages/InterviewBookingPage').then(m => ({ default: m.InterviewBookingPage })));
const InterviewerLoginPage = lazy(() => import('./pages/InterviewerLoginPage').then(m => ({ default: m.InterviewerLoginPage })));
const InterviewerDashboard = lazy(() => import('./pages/InterviewerDashboard').then(m => ({ default: m.InterviewerDashboard })));
const DocumentVerificationPage = lazy(() => import('./pages/DocumentVerificationPage').then(m => ({ default: m.DocumentVerificationPage })));
const VerificationDashboard = lazy(() => import('./pages/VerificationDashboard').then(m => ({ default: m.VerificationDashboard })));
const TaskSubmissionPage = lazy(() => import('./pages/TaskSubmissionPage').then(m => ({ default: m.TaskSubmissionPage })));
const TaskSubmissionsDashboard = lazy(() => import('./pages/TaskSubmissionsDashboard').then(m => ({ default: m.TaskSubmissionsDashboard })));
const InternshipEndForm = lazy(() => import('./pages/InternshipEndForm'));
const AdminInternshipReviews = lazy(() => import('./pages/AdminInternshipReviews'));
const PlatformAdminDashboard = lazy(() => import('./pages/PlatformAdminDashboard').then(m => ({ default: m.PlatformAdminDashboard })));
const AdminLoginPage = lazy(() => import('./pages/admin/AdminLoginPage').then(m => ({ default: m.AdminLoginPage })));
const AdminMfaPage = lazy(() => import('./pages/admin/AdminMfaPage').then(m => ({ default: m.AdminMfaPage })));
const AdminForgotPasswordPage = lazy(() => import('./pages/admin/AdminForgotPasswordPage').then(m => ({ default: m.AdminForgotPasswordPage })));
const AdminSecurityPage = lazy(() => import('./pages/admin/AdminSecurityPage').then(m => ({ default: m.AdminSecurityPage })));
const CodingEvaluationDashboard = lazy(() => import('./pages/admin/CodingEvaluationDashboard').then(m => ({ default: m.CodingEvaluationDashboard })));
const PilotCompanyOnboardingWizard = lazy(() => import('./components/onboarding/PilotCompanyOnboardingWizard').then(m => ({ default: m.PilotCompanyOnboardingWizard })));

// Workday Lazy Pages
const WorkdayLayout = lazy(() => import('./pages/workday/WorkdayLayout').then(m => ({ default: m.WorkdayLayout })));
const WorkdayLogin = lazy(() => import('./pages/workday/WorkdayLogin').then(m => ({ default: m.WorkdayLogin })));
const StudentDashboard = lazy(() => import('./pages/workday/StudentDashboard').then(m => ({ default: m.StudentDashboard })));
const CompanyDashboard = lazy(() => import('./pages/workday/CompanyDashboard').then(m => ({ default: m.CompanyDashboard })));
const AdminPanel = lazy(() => import('./pages/workday/AdminPanel').then(m => ({ default: m.AdminPanel })));
const JobListingPage = lazy(() => import('./pages/workday/JobListingPage').then(m => ({ default: m.JobListingPage })));
const JobDetailsPage = lazy(() => import('./pages/workday/JobDetailsPage').then(m => ({ default: m.JobDetailsPage })));

// Candidate Lifecycle Portal 360° Lazy Pages
const CandidateRegisterPage = lazy(() => import('./pages/candidate/CandidateRegisterPage').then(m => ({ default: m.CandidateRegisterPage })));
const CandidateLoginPage = lazy(() => import('./pages/candidate/CandidateLoginPage').then(m => ({ default: m.CandidateLoginPage })));
const CandidateForgotPasswordPage = lazy(() => import('./pages/candidate/CandidateForgotPasswordPage').then(m => ({ default: m.CandidateForgotPasswordPage })));
const CandidateVerifyEmailPage = lazy(() => import('./pages/candidate/CandidateVerifyEmailPage').then(m => ({ default: m.CandidateVerifyEmailPage })));
const CandidateDashboardPage = lazy(() => import('./pages/candidate/CandidateDashboardPage').then(m => ({ default: m.CandidateDashboardPage })));

const PageLoader: React.FC = () => (
  <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center text-xs text-slate-500">
    <div className="w-8 h-8 border-2 border-blue-600/20 border-t-blue-600 rounded-full animate-spin mb-2.5" />
    <span className="font-medium text-slate-600">Loading workspace...</span>
  </div>
);

const App: React.FC = () => {
  return (
    <SettingsProvider>
      <AuthProvider>
        <WorkdayAuthProvider>
          <CandidateAuthProvider>
            <BrowserRouter>
              <div className="font-sans text-slate-900">
                <Suspense fallback={<PageLoader />}>
                  <Routes>
                    {/* Public Routes */}
                    <Route path="/" element={<LandingPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterOrganizationPage />} />
                    <Route path="/register-organization" element={<RegisterOrganizationPage />} />
                    <Route path="/organization-status" element={<OrganizationStatusPage />} />
                    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                    <Route path="/start/:token" element={<ExamEntryPage />} />
                    <Route path="/system-check" element={<SystemCheckPage />} />
                    <Route path="/feedback" element={<ReviewPage />} />
                    <Route path="/book-interview/:sessionId" element={<InterviewBookingPage />} />
                    <Route path="/interviewer-login/:accessId" element={<InterviewerLoginPage />} />
                    <Route path="/interviewer-dashboard" element={<InterviewerDashboard />} />
                    <Route path="/verify-docs/:studentId" element={<DocumentVerificationPage />} />
                    <Route path="/submit-task" element={<TaskSubmissionPage />} />
                    <Route path="/internship-end" element={<InternshipEndForm />} />

                    {/* Candidate Lifecycle Portal 360° Authentication & Dashboard */}
                    <Route path="/candidate/register" element={<CandidateRegisterPage />} />
                    <Route path="/candidate/login" element={<CandidateLoginPage />} />
                    <Route path="/candidate/forgot-password" element={<CandidateForgotPasswordPage />} />
                    <Route path="/candidate/verify-email" element={<CandidateVerifyEmailPage />} />
                    <Route path="/candidate/dashboard" element={<RequireCandidateAuth><CandidateDashboardPage /></RequireCandidateAuth>} />
                    <Route path="/candidate/assessments" element={<Navigate to="/candidate/dashboard?tab=assessments" replace />} />
                    <Route path="/candidate/results" element={<Navigate to="/candidate/dashboard?tab=results" replace />} />
                    <Route path="/candidate/applications" element={<Navigate to="/candidate/dashboard?tab=applications" replace />} />
                    <Route path="/candidate/interviews" element={<Navigate to="/candidate/dashboard?tab=interviews" replace />} />
                    <Route path="/candidate/offers" element={<Navigate to="/candidate/dashboard?tab=offers" replace />} />
                    <Route path="/candidate/documents" element={<Navigate to="/candidate/dashboard?tab=documents" replace />} />
                    <Route path="/candidate/onboarding" element={<Navigate to="/candidate/dashboard?tab=onboarding" replace />} />
                    <Route path="/candidate/notifications" element={<Navigate to="/candidate/dashboard?tab=notifications" replace />} />
                    <Route path="/candidate/profile" element={<Navigate to="/candidate/dashboard?tab=profile" replace />} />
                    <Route path="/candidate/support" element={<Navigate to="/candidate/dashboard?tab=support" replace />} />
                    <Route path="/candidate" element={<Navigate to="/candidate/dashboard" replace />} />

                    {/* Pilot Company Onboarding Wizard */}
                    <Route path="/onboarding-wizard" element={<RequireAuth><PilotCompanyOnboardingWizard /></RequireAuth>} />

                    {/* Dedicated Super Admin 360° Authentication Routes */}
                    <Route path="/admin/login" element={<AdminLoginPage />} />
                    <Route path="/admin/verify-mfa" element={<AdminMfaPage />} />
                    <Route path="/admin/forgot-password" element={<AdminForgotPasswordPage />} />
                    <Route path="/admin/security" element={<AdminSecurityPage />} />

                    {/* Enterprise Super Admin 360° Console */}
                    <Route path="/platform-admin" element={<PlatformAdminDashboard />} />
                    <Route path="/platform-admin/*" element={<PlatformAdminDashboard />} />

                    {/* Protected Dashboard Routes (with Sidebar) */}
                    <Route element={<RequireAuth><DashboardLayout /></RequireAuth>}>
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/candidates" element={<CandidatesPage />} />
                      <Route path="/candidates/:candidateId" element={<CandidateDetailPage />} />
                      <Route path="/settings" element={<SettingsPage />} />
                      <Route path="/question-bank" element={<QuestionBank />} />
                      <Route path="/result-details" element={<ResultDetailsPage />} />
                      <Route path="/audit-logs" element={<AuditLogsPage />} />
                      <Route path="/reviews" element={<ReviewDashboard />} />
                      <Route path="/interviews" element={<AdminInterviewPage />} />
                      <Route path="/verification" element={<VerificationDashboard />} />
                      <Route path="/create-assessment" element={<CreateAssessment />} />
                      <Route path="/assessments/:examId" element={<AssessmentDetailsPage />} />
                      <Route path="/task-submissions" element={<TaskSubmissionsDashboard />} />
                      <Route path="/internship-reviews" element={<AdminInternshipReviews />} />
                      <Route path="/coding-reviews" element={<CodingEvaluationDashboard />} />
                    </Route>

                    {/* Standalone Protected Routes (No Sidebar) */}
                    <Route path="/exam" element={<ExamInterface />} />
                    <Route path="/finish" element={<FinishScreen />} />

                    {/* Workday Routes */}
                    <Route path="/workday/login" element={<WorkdayLogin />} />
                    <Route path="/workday" element={<WorkdayLayout />}>
                      <Route index element={<Navigate to="/workday/login" replace />} />
                      <Route path="student" element={<StudentDashboard />} />
                      <Route path="company" element={<CompanyDashboard />} />
                      <Route path="admin" element={<AdminPanel />} />
                      <Route path="jobs" element={<JobListingPage />} />
                      <Route path="jobs/:id" element={<JobDetailsPage />} />
                    </Route>

                    {/* Fallback */}
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </Suspense>
              </div>
            </BrowserRouter>
          </CandidateAuthProvider>
        </WorkdayAuthProvider>
      </AuthProvider>
    </SettingsProvider>
  );
};

export default App;
