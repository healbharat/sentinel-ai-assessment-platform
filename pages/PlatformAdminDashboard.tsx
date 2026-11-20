import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../services/db';
import { 
  Organization, 
  AuditLog, 
  OrganizationSubscription, 
  PlatformInvoice, 
  SecurityIncident, 
  EmergencyActionLog, 
  SystemHealthStatus, 
  PlatformSupportTicket, 
  PlatformUpdateRelease, 
  AdminRole,
  AdminUser,
  UserRole
} from '../types';
import { adminPlatformService } from '../services/adminPlatformService';
import { getAdminSession, logoutAdmin } from '../services/adminAuthService';
import { AdminSidebar, AdminModuleTab } from '../components/admin/AdminSidebar';
import { AdminHeader } from '../components/admin/AdminHeader';

// Tab Components
import { OverviewTab } from './admin/tabs/OverviewTab';
import { OrganizationsTab } from './admin/tabs/OrganizationsTab';
import { SubscriptionsTab } from './admin/tabs/SubscriptionsTab';
import { BillingFinanceTab } from './admin/tabs/BillingFinanceTab';
import { UsersAccessTab } from './admin/tabs/UsersAccessTab';
import { SecurityCenterTab } from './admin/tabs/SecurityCenterTab';
import { EmergencyControlTab } from './admin/tabs/EmergencyControlTab';
import { MonitoringTab } from './admin/tabs/MonitoringTab';
import { PlatformUpdatesTab } from './admin/tabs/PlatformUpdatesTab';
import { AiManagementTab } from './admin/tabs/AiManagementTab';
import { AssessmentOperationsTab } from './admin/tabs/AssessmentOperationsTab';
import { NotificationsTab } from './admin/tabs/NotificationsTab';
import { SupportTicketsTab } from './admin/tabs/SupportTicketsTab';
import { DataManagementTab } from './admin/tabs/DataManagementTab';
import { BusinessAnalyticsTab } from './admin/tabs/BusinessAnalyticsTab';
import { AuditLogsTab } from './admin/tabs/AuditLogsTab';
import { PlatformSettingsTab } from './admin/tabs/PlatformSettingsTab';

export const PlatformAdminDashboard: React.FC = () => {
  const { user, isSuperAdmin } = useAuth();
  const navigate = useNavigate();

  // Active Admin Session (Dedicated admin auth or Super Admin role)
  const [adminSession, setAdminSession] = useState<AdminUser | null>(getAdminSession());
  const [activeTab, setActiveTab] = useState<AdminModuleTab>('overview');
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);

  // Core Data Collections
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [subscriptions, setSubscriptions] = useState<OrganizationSubscription[]>(adminPlatformService.getSubscriptions());
  const [invoices, setInvoices] = useState<PlatformInvoice[]>(adminPlatformService.getInvoices());
  const [incidents, setIncidents] = useState<SecurityIncident[]>(adminPlatformService.getSecurityIncidents());
  const [emergencyLogs, setEmergencyLogs] = useState<EmergencyActionLog[]>(adminPlatformService.getEmergencyLogs());
  const [telemetry, setTelemetry] = useState<SystemHealthStatus[]>(adminPlatformService.getHealthTelemetry());
  const [tickets, setTickets] = useState<PlatformSupportTicket[]>(adminPlatformService.getSupportTickets());
  const [plans, setPlans] = useState(adminPlatformService.getPlans());
  const [releases, setReleases] = useState<PlatformUpdateRelease[]>(adminPlatformService.getPlatformReleases());

  const [totalAssessments, setTotalAssessments] = useState(0);
  const [totalCandidates, setTotalCandidates] = useState(0);

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Auth Gate: Check admin session or Super Admin identity
  useEffect(() => {
    const session = getAdminSession();
    if (!session && !isSuperAdmin && user?.role !== UserRole.SUPER_ADMIN) {
      navigate('/admin/login', { replace: true });
    } else if (session) {
      setAdminSession(session);
    }
  }, [isSuperAdmin, user, navigate]);

  // Load Real Database Data & Real-time Listeners
  const refreshData = () => {
    setSubscriptions(adminPlatformService.getSubscriptions());
    setInvoices(adminPlatformService.getInvoices());
    setIncidents(adminPlatformService.getSecurityIncidents());
    setEmergencyLogs(adminPlatformService.getEmergencyLogs());
    setTelemetry(adminPlatformService.getHealthTelemetry());
    setTickets(adminPlatformService.getSupportTickets());
    setPlans(adminPlatformService.getPlans());
    setReleases(adminPlatformService.getPlatformReleases());
  };

  useEffect(() => {
    const unsubOrgs = db.subscribeToOrganizations((orgs) => {
      setOrganizations(orgs);
    });

    const unsubLogs = db.subscribeToLogs((logs) => {
      setAuditLogs(logs);
    });

    const unsubExams = db.subscribeToExams((exams) => {
      setTotalAssessments(exams.length);
    }, undefined, true);

    const unsubCandidates = db.subscribeToCandidates((candidates) => {
      setTotalCandidates(candidates.length);
    }, undefined, true);

    const unsubSubs = db.subscribeToSubscriptions((subs) => {
      if (subs && subs.length > 0) setSubscriptions(subs);
    });

    const unsubInvs = db.subscribeToInvoices((invs) => {
      if (invs && invs.length > 0) setInvoices(invs);
    });

    const unsubIncs = db.subscribeToSecurityIncidents((incs) => {
      if (incs && incs.length > 0) setIncidents(incs);
    });

    const unsubEmg = db.subscribeToEmergencyActions((acts) => {
      if (acts && acts.length > 0) setEmergencyLogs(acts);
    });

    const unsubTicks = db.subscribeToSupportTickets((ticks) => {
      if (ticks && ticks.length > 0) setTickets(ticks);
    });

    refreshData();

    return () => {
      unsubOrgs();
      unsubLogs();
      unsubExams();
      unsubCandidates();
      unsubSubs();
      unsubInvs();
      unsubIncs();
      unsubEmg();
      unsubTicks();
    };
  }, []);

  const handleLogout = () => {
    logoutAdmin();
    navigate('/admin/login', { replace: true });
  };

  const currentRole: AdminRole = adminSession?.role || 'SUPER_ADMIN';
  const currentAdminName = adminSession?.name || user?.name || 'Super Admin';
  const config = adminPlatformService.getGlobalConfig();

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-900 overflow-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 ${
          toastMessage.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
          toastMessage.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
          'bg-blue-50 border-blue-200 text-blue-800'
        }`}>
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Left Compact Sidebar */}
      <AdminSidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        adminRole={currentRole}
        onLogout={handleLogout}
      />

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <AdminHeader
          admin={adminSession}
          onLogout={handleLogout}
          maintenanceMode={config.maintenanceMode}
          onSearch={(q) => {
            if (q.trim()) setActiveTab('organizations');
          }}
        />

        {/* Dynamic Tab Body */}
        <main className="flex-1 overflow-y-auto p-6 lg:p-8 bg-slate-50/70">
          <div className="max-w-7xl mx-auto space-y-6">
            {activeTab === 'overview' && (
              <OverviewTab
                organizations={organizations}
                auditLogs={auditLogs}
                subscriptions={subscriptions}
                invoices={invoices}
                totalAssessments={totalAssessments}
                totalCandidates={totalCandidates}
                onNavigateTab={setActiveTab}
              />
            )}

            {activeTab === 'organizations' && (
              <OrganizationsTab
                organizations={organizations}
                onRefresh={refreshData}
                showToast={showToast}
              />
            )}

            {activeTab === 'subscriptions' && (
              <SubscriptionsTab
                plans={plans}
                subscriptions={subscriptions}
                onRefresh={refreshData}
                showToast={showToast}
              />
            )}

            {activeTab === 'billing' && (
              <BillingFinanceTab
                invoices={invoices}
                onRefresh={refreshData}
                showToast={showToast}
              />
            )}

            {activeTab === 'users' && (
              <UsersAccessTab
                showToast={showToast}
              />
            )}

            {activeTab === 'security' && (
              <SecurityCenterTab
                incidents={incidents}
                onRefresh={refreshData}
                showToast={showToast}
              />
            )}

            {activeTab === 'emergency' && (
              <EmergencyControlTab
                emergencyLogs={emergencyLogs}
                adminRole={currentRole}
                adminName={currentAdminName}
                onRefresh={refreshData}
                showToast={showToast}
              />
            )}

            {activeTab === 'monitoring' && (
              <MonitoringTab
                telemetry={telemetry}
                onRefresh={refreshData}
                showToast={showToast}
              />
            )}

            {activeTab === 'updates' && (
              <PlatformUpdatesTab
                releases={releases}
                showToast={showToast}
              />
            )}

            {activeTab === 'ai' && (
              <AiManagementTab
                showToast={showToast}
              />
            )}

            {activeTab === 'assessments' && (
              <AssessmentOperationsTab
                totalAssessments={totalAssessments}
                totalCandidates={totalCandidates}
              />
            )}

            {activeTab === 'notifications' && (
              <NotificationsTab
                showToast={showToast}
              />
            )}

            {activeTab === 'support' && (
              <SupportTicketsTab
                tickets={tickets}
                onRefresh={refreshData}
                showToast={showToast}
              />
            )}

            {activeTab === 'data' && (
              <DataManagementTab
                showToast={showToast}
              />
            )}

            {activeTab === 'analytics' && (
              <BusinessAnalyticsTab
                organizations={organizations}
                showToast={showToast}
              />
            )}

            {activeTab === 'audit' && (
              <AuditLogsTab
                logs={auditLogs}
                showToast={showToast}
              />
            )}

            {activeTab === 'settings' && (
              <PlatformSettingsTab
                showToast={showToast}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default PlatformAdminDashboard;
