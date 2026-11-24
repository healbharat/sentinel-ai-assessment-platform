import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useCandidateAuth } from '../../contexts/CandidateAuthContext';
import { CandidatePortalLayout, CandidatePortalTab } from '../../components/candidate/CandidatePortalLayout';
import { OverviewTab } from '../../components/candidate/tabs/OverviewTab';
import { AssessmentsTab } from '../../components/candidate/tabs/AssessmentsTab';
import { ResultsTab } from '../../components/candidate/tabs/ResultsTab';
import { ApplicationsTab } from '../../components/candidate/tabs/ApplicationsTab';
import { InterviewsTab } from '../../components/candidate/tabs/InterviewsTab';
import { OffersTab } from '../../components/candidate/tabs/OffersTab';
import { DocumentsTab } from '../../components/candidate/tabs/DocumentsTab';
import { OnboardingTab } from '../../components/candidate/tabs/OnboardingTab';
import { NotificationsTab } from '../../components/candidate/tabs/NotificationsTab';
import { ProfileTab } from '../../components/candidate/tabs/ProfileTab';
import { SupportTab } from '../../components/candidate/tabs/SupportTab';
import { SettingsTab } from '../../components/candidate/tabs/SettingsTab';
import { 
    CandidateAssignment, 
    CandidateOffer, 
    CandidateDocumentItem, 
    CandidateOnboardingCase, 
    CandidateNotification, 
    CandidateSupportTicket,
    InterviewSession,
    Organization
} from '../../types';
import { db } from '../../services/db';
import { candidatePortalService } from '../../services/candidatePortalService';
import { companyCandidateIntegrationService } from '../../services/companyCandidateIntegrationService';

export const CandidateDashboardPage: React.FC = () => {
    const { candidateUser, candidateProfile, refreshProfile } = useCandidateAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();

    const activeTab = (searchParams.get('tab') as CandidatePortalTab) || 'overview';

    // Multi-tenant state
    const [selectedOrgId, setSelectedOrgId] = useState<string>('all');
    const [organizations, setOrganizations] = useState<Organization[]>([]);

    // Portal data
    const [assignments, setAssignments] = useState<CandidateAssignment[]>([]);
    const [interviews, setInterviews] = useState<InterviewSession[]>([]);
    const [offers, setOffers] = useState<CandidateOffer[]>([]);
    const [documents, setDocuments] = useState<CandidateDocumentItem[]>([]);
    const [onboardingCase, setOnboardingCase] = useState<CandidateOnboardingCase | null>(null);
    const [notifications, setNotifications] = useState<CandidateNotification[]>([]);
    const [tickets, setTickets] = useState<CandidateSupportTicket[]>([]);
    const [results, setResults] = useState<any[]>([]);

    const uid = candidateProfile?.uid || candidateUser?.uid || '';
    const email = candidateProfile?.email || candidateUser?.email || '';
    const name = candidateProfile?.name || email.split('@')[0] || 'Candidate';

    const loadAllData = async () => {
        if (!uid && !email) return;

        try {
            // Sync & load assignments
            const asgns = await candidatePortalService.syncCandidateAssignments(uid, email, name);
            setAssignments(asgns);

            // Load results
            const res = await candidatePortalService.getCandidateResults(uid, email);
            setResults(res);

            // Load candidate-authorized organizations
            const authOrgs = await companyCandidateIntegrationService.getAuthorizedOrganizationsForCandidate(uid, email);
            if (authOrgs && authOrgs.length > 0) {
                setOrganizations(authOrgs as any);
            } else {
                const orgs = await db.getOrganizations();
                setOrganizations(orgs);
            }

            // Load interviews
            const allSessions = await db.getAll<InterviewSession>('interviews');
            setInterviews(allSessions);

            // Load offers
            const myOffers = await db.getCandidateOffers(uid);
            setOffers(myOffers);

            // Load documents
            const myDocs = await db.getCandidateDocuments(uid);
            setDocuments(myDocs);

            // Load onboarding
            const myOnb = await db.getCandidateOnboarding(uid);
            setOnboardingCase(myOnb);

            // Load notifications
            const myNotifs = await db.getCandidateNotifications(uid);
            setNotifications(myNotifs);

            // Load tickets
            const myTickets = await db.getCandidateSupportTickets(uid);
            setTickets(myTickets);
        } catch (err) {
            console.error("Error loading candidate portal data:", err);
        }
    };

    useEffect(() => {
        loadAllData();
    }, [uid, email]);

    // Realtime listeners
    useEffect(() => {
        if (!uid) return;

        const unsubNotifs = db.subscribeToCandidateNotifications(uid, (list) => {
            setNotifications(list);
        });

        const unsubOffers = db.subscribeToCandidateOffers(uid, (list) => {
            setOffers(list);
        });

        const unsubDocs = db.subscribeToCandidateDocuments(uid, (list) => {
            setDocuments(list);
        });

        const unsubOnb = db.subscribeToCandidateOnboarding(uid, (c) => {
            setOnboardingCase(c);
        });

        const unsubTickets = db.subscribeToCandidateSupportTickets(uid, (list) => {
            setTickets(list);
        });

        return () => {
            unsubNotifs();
            unsubOffers();
            unsubDocs();
            unsubOnb();
            unsubTickets();
        };
    }, [uid]);

    const handleTabChange = (tab: CandidatePortalTab) => {
        setSearchParams({ tab });
    };

    const handleStartAssessment = (assignment: CandidateAssignment) => {
        // Secure Exam Engine 4.0 Integration
        navigate('/system-check', {
            state: {
                token: assignment.token,
                candidateName: name,
                candidateId: uid || assignment.candidateEmail,
                candidateEmail: assignment.candidateEmail,
                examId: assignment.examId,
                examTitle: assignment.examTitle,
                isResuming: assignment.status === 'IN_PROGRESS'
            }
        });
    };

    // Filter data if a specific organization is chosen
    const filteredAssignments = selectedOrgId === 'all' 
        ? assignments 
        : assignments.filter(a => a.organizationId === selectedOrgId);

    const filteredOffers = selectedOrgId === 'all'
        ? offers
        : offers.filter(o => o.organizationId === selectedOrgId);

    const filteredInterviews = selectedOrgId === 'all'
        ? interviews
        : interviews.filter(i => i.organizationId === selectedOrgId);

    const filteredResults = selectedOrgId === 'all'
        ? results
        : results.filter(r => r.organizationId === selectedOrgId);

    // Extract organizations candidate is associated with
    const availableOrgs = organizations.map(o => ({ id: o.id, name: o.name }));

    return (
        <CandidatePortalLayout
            activeTab={activeTab}
            onTabChange={handleTabChange}
            selectedOrgId={selectedOrgId}
            onOrgChange={setSelectedOrgId}
            availableOrganizations={availableOrgs}
        >
            {activeTab === 'overview' && (
                <OverviewTab
                    candidateName={name}
                    candidateEmail={email}
                    assignments={filteredAssignments}
                    interviews={filteredInterviews}
                    offers={filteredOffers}
                    documents={documents}
                    onboardingCase={onboardingCase}
                    notifications={notifications}
                    onNavigateTab={handleTabChange}
                    onStartAssessment={handleStartAssessment}
                />
            )}

            {activeTab === 'assessments' && (
                <AssessmentsTab
                    assignments={filteredAssignments}
                    onStartAssessment={handleStartAssessment}
                    onNavigateTab={handleTabChange}
                />
            )}

            {activeTab === 'results' && (
                <ResultsTab
                    results={filteredResults}
                    candidateName={name}
                />
            )}

            {activeTab === 'applications' && (
                <ApplicationsTab
                    candidateUid={uid}
                />
            )}

            {activeTab === 'interviews' && (
                <InterviewsTab
                    interviews={filteredInterviews}
                    candidateUid={uid}
                    candidateName={name}
                    candidateEmail={email}
                    candidatePhone={candidateProfile?.phone}
                    onRefresh={loadAllData}
                />
            )}

            {activeTab === 'offers' && (
                <OffersTab
                    offers={filteredOffers}
                    candidateUid={uid}
                    candidateName={name}
                    onRefresh={loadAllData}
                />
            )}

            {activeTab === 'documents' && (
                <DocumentsTab
                    documents={documents}
                    candidateUid={uid}
                    onRefresh={loadAllData}
                />
            )}

            {activeTab === 'onboarding' && (
                <OnboardingTab
                    onboardingCase={onboardingCase}
                    candidateUid={uid}
                    onRefresh={loadAllData}
                />
            )}

            {activeTab === 'notifications' && (
                <NotificationsTab
                    notifications={notifications}
                    candidateUid={uid}
                    onNavigateTab={handleTabChange}
                    onRefresh={loadAllData}
                />
            )}

            {activeTab === 'profile' && candidateProfile && (
                <ProfileTab
                    profile={candidateProfile}
                    onRefresh={refreshProfile}
                />
            )}

            {activeTab === 'support' && (
                <SupportTab
                    tickets={tickets}
                    candidateUid={uid}
                    candidateName={name}
                    candidateEmail={email}
                    onRefresh={loadAllData}
                />
            )}

            {activeTab === 'settings' && (
                <SettingsTab />
            )}
        </CandidatePortalLayout>
    );
};
