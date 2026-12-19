import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { apiUrl } from '../services/apiConfig';
import { ExamHeader } from '../components/ExamHeader';
import { ProctorCam, ProctorTelemetry } from '../components/ProctorCam';
import { ExamWarningModal } from '../components/ExamWarningModal';
import type { CodingWorkspaceProps, ConsoleExecutionState } from '../components/CodingWorkspace';
import { fetchVerifiedRuntimes, CODING_LANGUAGE_REGISTRY, CodingLanguageSpec } from '../services/codingRuntimeRegistry';
import { runInBrowserPracticeSandbox, runVisiblePracticeTestCases } from '../services/browserPracticeRunner';

const CodingWorkspace = React.lazy<React.ComponentType<CodingWorkspaceProps>>(() =>
  import('../components/CodingWorkspace').then(m => ({ default: m.CodingWorkspace }))
);
import { Button } from '../components/ui/Button';
import { db } from '../services/db';
import { auth } from '../services/firebase';
import { createDemoExam, DEMO_EXAM_ID } from '../data/demoExam';
import { 
  ChevronRight, 
  ChevronLeft, 
  Flag, 
  Code, 
  ShieldAlert, 
  ShieldCheck,
  Maximize2, 
  BrainCircuit, 
  CheckCircle2, 
  HelpCircle, 
  Clock, 
  RotateCcw, 
  Laptop, 
  AlertTriangle,
  Send,
  X,
  FileCheck2,
  Eye,
  Smartphone,
  Mic,
  Monitor,
  Activity
} from 'lucide-react';
import { 
  Exam, 
  ExamRound, 
  Question, 
  ExamAttemptState, 
  ExamSecurityIncident, 
  AutoSaveStatus 
} from '../types';
import { examRecoveryService } from '../services/examRecoveryService';
import { examAutosaveService } from '../services/examAutosaveService';
import { examSessionService, ClaimSessionResult } from '../services/examSessionService';
import { focusGuardService } from '../services/focusGuardService';
import { audioGuardService } from '../services/audioGuardService';
import { examIntegrityRuleEngine } from '../services/examIntegrityRuleEngine';
import { examEvaluationService } from '../services/examEvaluationService';
import { CameraDeviceInfo } from '../services/visionGuardService';
import { companyCandidateIntegrationService } from '../services/companyCandidateIntegrationService';

export const ExamInterface: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { 
    candidateName: stateName, 
    candidateId: stateId, 
    candidateEmail: stateEmail, 
    examId, 
    token,
    isResuming,
    isDemoMode,
    organizationId: stateOrgId,
    preferredCameraId,
    cameraClassification
  } = location.state || {};

  const activeAttemptRef = useRef<ExamAttemptState | null>(null);

  // Core Attempt & Exam State
  const [exam, setExam] = useState<Exam | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<ExamAttemptState | null>(null);
  const [isLoadingAttempt, setIsLoadingAttempt] = useState(true);
  const [sessionConflict, setSessionConflict] = useState<ClaimSessionResult | null>(null);

  // Round & Question Navigation
  const [currentRoundIndex, setCurrentRoundIndex] = useState(0);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [candidateAnswers, setCandidateAnswers] = useState<Record<string, any>>({});
  const [codingDrafts, setCodingDrafts] = useState<Record<string, any>>({});
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<string>>(new Set());

  // Timer & AutoSave
  const [timeLeft, setTimeLeft] = useState<number>(3600);
  const [saveStatus, setSaveStatus] = useState<AutoSaveStatus>('SAVED');
  const [unwrittenCount, setUnwrittenCount] = useState<number>(0);

  // Coding State
  const [codeValue, setCodeValue] = useState<string>('');
  const [activeLanguage, setActiveLanguage] = useState<string>('javascript');
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [isSubmittingCode, setIsSubmittingCode] = useState(false);
  const [customInput, setCustomInput] = useState<string>('');
  const [availableRuntimes, setAvailableRuntimes] = useState<CodingLanguageSpec[]>(CODING_LANGUAGE_REGISTRY);
  const [sandboxEnabled, setSandboxEnabled] = useState<boolean>(false);
  const [codingSubmissions, setCodingSubmissions] = useState<Record<string, any[]>>({});
  const [executionState, setExecutionState] = useState<ConsoleExecutionState>({
    stdout: '',
    stderr: '',
    compileOutput: '',
    testCaseResults: []
  });
  const codeAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let mounted = true;
    auth.currentUser?.getIdToken().catch(() => undefined).then((tok) => {
      fetchVerifiedRuntimes(tok).then((res) => {
        if (!mounted) return;
        setAvailableRuntimes(res.runtimes);
        setSandboxEnabled(res.sandboxEnabled);
      });
    });
    return () => { mounted = false; };
  }, []);

  // Proctoring & Integrity
  const [cheatScore, setCheatScore] = useState<number>(0);
  const [activeWarning, setActiveWarning] = useState<ExamSecurityIncident | null>(null);
  const [incidentLog, setIncidentLog] = useState<ExamSecurityIncident[]>([]);
  const [proctorTelemetry, setProctorTelemetry] = useState<ProctorTelemetry>({
    facePresent: true,
    phoneDetected: false,
    multipleFaces: false,
    cameraCovered: false,
    liveStatus: 'Initializing VisionGuard...',
    streamError: false
  });
  const [audioSpikeActive, setAudioSpikeActive] = useState(false);
  const [tabFocused, setTabFocused] = useState(true);
  const [cameraInfo, setCameraInfo] = useState<CameraDeviceInfo | null>(null);
  const [isFullScreen, setIsFullScreen] = useState<boolean>(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isFinalSubmitting, setIsFinalSubmitting] = useState(false);

  const candidateId = useMemo(() => stateId || stateEmail || 'candidate-session', [stateId, stateEmail]);
  const candidateName = stateName || 'Candidate';
  const candidateEmail = stateEmail || candidateId;

  // 1. Initialize or Resume Candidate Attempt
  useEffect(() => {
    let isMounted = true;

    async function initExam() {
      try {
        setIsLoadingAttempt(true);

        // Fetch Exam Definition or Fallback to Full Client Demo Assessment
        let loadedExam: Exam | null = null;
        if (examId && examId !== DEMO_EXAM_ID) {
          loadedExam = await db.getExamById(examId);
        }

        const isDemo = Boolean(isDemoMode || !examId || examId === DEMO_EXAM_ID);
        const demoFallback = createDemoExam(stateOrgId || 'heal_bharat');
        const examObj: Exam = loadedExam || demoFallback;
        const durationMinutes = examObj.durationMinutes || 30;

        const invitation = {
          id: `inv_${candidateId}_${examObj.id}`,
          candidateId,
          candidateName,
          candidateEmail,
          examId: examObj.id,
          examTitle: examObj.title,
          organizationId: examObj.organizationId || 'heal_bharat',
          token: token || `tok_${Date.now()}`,
          status: 'IN_PROGRESS' as const,
          used: false,
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          createdAt: new Date().toISOString()
        };

        // Initialize or Resume Attempt via examRecoveryService
        const attempt = await examRecoveryService.initializeOrResumeAttempt(
          token || invitation.token,
          invitation,
          examObj,
          durationMinutes
        );

        if (!isMounted) return;

        setExam(examObj);
        activeAttemptRef.current = attempt;
        setActiveAttempt(attempt);
        setCurrentRoundIndex(attempt.currentRoundIndex || 0);
        setCurrentQuestionIndex(attempt.currentQuestionIndex || 0);
        setCandidateAnswers(attempt.answers || {});
        setCodingDrafts(attempt.codingDrafts || {});
        setFlaggedQuestions(new Set(attempt.flaggedQuestions || []));
        setTimeLeft(attempt.timeRemainingSeconds);

        // Initialize AutoSave Engine
        examAutosaveService.init(attempt);
        examAutosaveService.subscribe((status, _time, count) => {
          setSaveStatus(status);
          setUnwrittenCount(count);
        });

        // Claim Single-Session Lease
        const claim = await examSessionService.claimSession(
          candidateId,
          candidateEmail,
          examObj.id,
          attempt.attemptId,
          attempt.organizationId,
          cameraClassification === 'BUILT_IN' ? 'Integrated Webcam' : 'Camera'
        );

        if (!claim.success && !isDemo) {
          setSessionConflict(claim);
        }

        // Start FocusGuard & AudioGuard
        focusGuardService.start(handleSecurityIncident);

        // Authoritative Real-Time Integration: Mark Exam In Progress across Company & Candidate Portal
        companyCandidateIntegrationService.onExamStarted({
          token: token || invitation.token,
          candidateId,
          candidateEmail,
          examId: examObj.id,
          organizationId: attempt.organizationId || examObj.organizationId || 'heal_bharat'
        }).catch(syncErr => console.warn("Real-time exam start sync deferred:", syncErr));

        setIsLoadingAttempt(false);
      } catch (err) {
        console.error("Initialization error:", err);
        setIsLoadingAttempt(false);
      }
    }

    initExam();

    return () => {
      isMounted = false;
      focusGuardService.stop();
      audioGuardService.stop();
      examSessionService.releaseSession();
      examAutosaveService.flushNow();
      examAutosaveService.destroy();
    };
  }, [examId, candidateId, token]);

  // Active Rounds from Exam
  const activeRounds: ExamRound[] = useMemo(() => {
    if (!exam || !exam.rounds) return [];
    return exam.rounds.filter(r => r.isEnabled !== false);
  }, [exam]);

  const currentRound: ExamRound | undefined = activeRounds[currentRoundIndex];
  const roundQuestions: Question[] = useMemo(() => {
    return currentRound?.questions || [];
  }, [currentRound]);

  const currentQuestion: Question | undefined = roundQuestions[currentQuestionIndex];

  // Sync Code Value and Selected Option on Question Switch
  useEffect(() => {
    if (!currentQuestion) return;

    if (currentQuestion.type === 'CODING') {
      const savedDraft = codingDrafts[currentQuestion.id];
      if (savedDraft && savedDraft.code) {
        setCodeValue(savedDraft.code);
        setActiveLanguage(savedDraft.language || 'javascript');
      } else {
        setCodeValue(currentQuestion.codeTemplate || '// Write your solution below\nfunction solution() {\n  return true;\n}\n');
      }
    }

    // Scroll to top of question
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [currentQuestion, currentRoundIndex, currentQuestionIndex]);

  // Server-Authoritative Timer Countdown
  useEffect(() => {
    if (isLoadingAttempt || !activeAttempt || sessionConflict) return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          handleFinalSubmit(true); // Auto-submit when time expires
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isLoadingAttempt, activeAttempt, sessionConflict]);

  // Real-time Fullscreen & Tab Focus Tracking
  useEffect(() => {
    const syncFullscreen = () => setIsFullScreen(Boolean(document.fullscreenElement));
    const syncFocus = () => setTabFocused(!document.hidden && document.hasFocus());
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('visibilitychange', syncFocus);
    window.addEventListener('focus', syncFocus);
    window.addEventListener('blur', syncFocus);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('visibilitychange', syncFocus);
      window.removeEventListener('focus', syncFocus);
      window.removeEventListener('blur', syncFocus);
    };
  }, []);

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Security Incident Callback (From VisionGuard, FocusGuard, AudioGuard)
  const handleSecurityIncident = useCallback((incidentData: any) => {
    const currentAttempt = activeAttemptRef.current || activeAttempt;
    if (!currentAttempt) return;

    const incident: ExamSecurityIncident = {
      incidentId: `inc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      attemptId: currentAttempt.attemptId,
      candidateId,
      organizationId: currentAttempt.organizationId,
      type: incidentData.type,
      severity: incidentData.severity || 'MEDIUM',
      message: incidentData.message || 'Proctoring advisory',
      metadata: incidentData.metadata,
      timestamp: new Date().toISOString()
    };

    if (incident.type === 'AUDIO_SPIKE') {
      setAudioSpikeActive(true);
      setTimeout(() => setAudioSpikeActive(false), 4000);
    }

    // Add to real-time live detection feed
    setIncidentLog(prev => [incident, ...prev].slice(0, 15));

    // Calculate score impact via rule engine
    const cheatDelta = examIntegrityRuleEngine.calculateCheatScore([incident]);
    setCheatScore(prev => Math.min(100, Math.round(prev + cheatDelta)));

    // Save incident to Firestore & attempt history
    db.saveExamIncident(incident).catch(e => console.warn("Incident save error:", e));

    // Show warning dialog with explicit candidate acknowledgment (Phase 9)
    // Only display modal for HIGH severity or mobile phone / multi-face detections
    if (incident.severity === 'HIGH' || incident.type === 'PHONE_DETECTED' || incident.type === 'MULTIPLE_FACES') {
      setActiveWarning(incident);
    }
  }, [activeAttempt, candidateId]);

  // Audio Stream Connection to AudioGuard
  const handleCameraReady = useCallback((info: CameraDeviceInfo) => {
    setCameraInfo(info);
    // Connect microphone stream to audioGuard
    navigator.mediaDevices.getUserMedia({ audio: true }).then(audioStream => {
      audioGuardService.start(audioStream, handleSecurityIncident);
    }).catch(e => console.warn("Microphone connect error:", e));
  }, [handleSecurityIncident]);

  // Handle MCQ Option Selection
  const handleSelectOption = (optionIndex: number) => {
    if (!currentQuestion) return;

    const updated = {
      ...candidateAnswers,
      [currentQuestion.id]: optionIndex
    };
    setCandidateAnswers(updated);

    // Continuous Debounced Auto-Save (Phase 6)
    examAutosaveService.recordAnswer(currentQuestion.id, optionIndex);
  };

  // Handle Coding Draft Changes
  const handleCodeChange = (newCode: string) => {
    if (!currentQuestion) return;
    setCodeValue(newCode);

    const updated = {
      ...codingDrafts,
      [currentQuestion.id]: {
        questionId: currentQuestion.id,
        code: newCode,
        language: activeLanguage,
        lastSaved: new Date().toISOString()
      }
    };
    setCodingDrafts(updated);

    // Continuous Debounced Auto-Save
    examAutosaveService.recordCodingDraft(currentQuestion.id, newCode, activeLanguage);
  };

  // Handle Question Flagging
  const handleToggleFlag = () => {
    if (!currentQuestion) return;
    const nextSet = new Set(flaggedQuestions);
    const isNowFlagged = !nextSet.has(currentQuestion.id);
    if (isNowFlagged) {
      nextSet.add(currentQuestion.id);
    } else {
      nextSet.delete(currentQuestion.id);
    }
    setFlaggedQuestions(nextSet);
    examAutosaveService.recordFlag(currentQuestion.id, isNowFlagged);
  };

  // Navigation handlers
  const handleNextQuestion = () => {
    if (currentQuestionIndex < roundQuestions.length - 1) {
      const nextIdx = currentQuestionIndex + 1;
      setCurrentQuestionIndex(nextIdx);
      examAutosaveService.recordNavigation(currentRoundIndex, nextIdx);
    } else if (currentRoundIndex < activeRounds.length - 1) {
      // Advance to next round
      const nextRound = currentRoundIndex + 1;
      setCurrentRoundIndex(nextRound);
      setCurrentQuestionIndex(0);
      examAutosaveService.recordNavigation(nextRound, 0);
    } else {
      setShowSubmitModal(true);
    }
  };

  const handlePrevQuestion = () => {
    if (currentQuestionIndex > 0) {
      const prevIdx = currentQuestionIndex - 1;
      setCurrentQuestionIndex(prevIdx);
      examAutosaveService.recordNavigation(currentRoundIndex, prevIdx);
    } else if (currentRoundIndex > 0) {
      const prevRound = currentRoundIndex - 1;
      const lastQIndex = (activeRounds[prevRound]?.questions?.length || 1) - 1;
      setCurrentRoundIndex(prevRound);
      setCurrentQuestionIndex(lastQIndex);
      examAutosaveService.recordNavigation(prevRound, lastQIndex);
    }
  };

  const handleJumpToQuestion = (roundIdx: number, qIdx: number) => {
    setCurrentRoundIndex(roundIdx);
    setCurrentQuestionIndex(qIdx);
    examAutosaveService.recordNavigation(roundIdx, qIdx);
  };

  const executeCodeRequest = async (mode: 'RUN_VISIBLE' | 'CUSTOM_STDIN' | 'SUBMIT') => {
    if (!currentQuestion) return;
    if (mode === 'SUBMIT') setIsSubmittingCode(true);
    else setIsRunningTests(true);

    codeAbortRef.current?.abort();
    const controller = new AbortController();
    codeAbortRef.current = controller;

    const visibleTestCases = (currentQuestion.testCases || []).filter((tc: any) => !tc.isHidden && !tc.hidden);

    try {
      if (!sandboxEnabled && mode !== 'SUBMIT') {
        const effectiveCodingMode = exam?.codingMode === 'ENTERPRISE' ? 'ENTERPRISE' : 'STANDARD';
        if (effectiveCodingMode === 'STANDARD') {
          if (mode === 'CUSTOM_STDIN') {
            const prac = await runInBrowserPracticeSandbox({
              code: codeValue,
              language: activeLanguage,
              customInput
            });
            setExecutionState({
              verdict: prac.verdict,
              stdout: prac.stdout,
              stderr: prac.stderr,
              compileOutput: '',
              exitCode: prac.exitCode,
              runtimeMs: prac.runtimeMs,
              testCaseResults: [],
              message: prac.message
            });
          } else {
            const prac = await runVisiblePracticeTestCases({
              code: codeValue,
              language: activeLanguage,
              visibleTestCases
            });
            setExecutionState({
              verdict: prac.verdict,
              stdout: prac.stdout,
              stderr: prac.stderr,
              compileOutput: '',
              runtimeMs: prac.runtimeMs,
              testCaseResults: prac.testCaseResults,
              message: prac.message
            });
          }
          return;
        }
      }

      const idToken = await auth.currentUser?.getIdToken().catch(() => null);
      if (!idToken) {
        setExecutionState({
          verdict: 'INFRASTRUCTURE_UNAVAILABLE',
          stdout: '',
          stderr: '',
          compileOutput: '',
          testCaseResults: [],
          message: 'Automated code execution requires an authenticated session. Your code draft is auto-saved.'
        });
        return;
      }

      const endpoint = mode === 'SUBMIT' ? '/api/exam/code/submit' : '/api/exam/code/run';
      const resp = await fetch(apiUrl(endpoint), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${idToken}`
        },
        signal: controller.signal,
        body: JSON.stringify({
          attemptId: activeAttemptRef.current?.attemptId || activeAttempt?.attemptId,
          examId: exam?.id,
          questionId: currentQuestion.id,
          language: activeLanguage,
          code: codeValue,
          customInput: mode === 'CUSTOM_STDIN' ? customInput : undefined,
          mode,
          visibleTestCases
        })
      });
      const data = await resp.json().catch(() => ({}));

      if (resp.status === 503 || data.code === 'SANDBOX_DISABLED' || data.verdict === 'PENDING_EVALUATION') {
        if (mode === 'SUBMIT' && data.submission) {
          setCodingSubmissions(prev => ({
            ...prev,
            [currentQuestion.id]: [data.submission, ...(prev[currentQuestion.id] || [])]
          }));
        }
        setExecutionState({
          verdict: 'PENDING_EVALUATION',
          stdout: '',
          stderr: '',
          compileOutput: '',
          testCaseResults: [],
          message: mode === 'SUBMIT'
            ? 'Source code submitted and saved for manual evaluator review (Pending Evaluation).'
            : (data.error || 'Execution worker unavailable. Your code is preserved and marked Pending Evaluation.')
        });
        return;
      }

      setExecutionState({
        verdict: data.verdict || (data.success ? 'ACCEPTED' : 'RUNTIME_ERROR'),
        stdout: data.stdout || '',
        stderr: data.stderr || '',
        compileOutput: data.compileOutput || '',
        exitCode: data.exitCode,
        runtimeMs: data.runtimeMs,
        memoryKb: data.memoryKb,
        testCaseResults: data.results || data.testCaseResults || [],
        message: data.error
      });

      if (mode === 'SUBMIT' && data.submission) {
        setCodingSubmissions(prev => ({
          ...prev,
          [currentQuestion.id]: [data.submission, ...(prev[currentQuestion.id] || [])]
        }));
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setExecutionState(prev => ({ ...prev, message: 'Execution cancelled by candidate.' }));
      } else {
        setExecutionState({
          verdict: 'INFRASTRUCTURE_UNAVAILABLE',
          stdout: '',
          stderr: err?.message || 'Execution failed',
          compileOutput: '',
          testCaseResults: [],
          message: 'Network or execution service error. Your code draft remains saved.'
        });
      }
    } finally {
      setIsRunningTests(false);
      setIsSubmittingCode(false);
    }
  };

  const handleRunCode = () => executeCodeRequest('RUN_VISIBLE');
  const handleRunCustomInput = () => executeCodeRequest('CUSTOM_STDIN');
  const handleSubmitCodeQuestion = () => executeCodeRequest('SUBMIT');
  const handleCancelCodeExecution = () => {
    codeAbortRef.current?.abort();
    setIsRunningTests(false);
    setIsSubmittingCode(false);
  };
  const handleClearConsole = () => {
    setExecutionState({ stdout: '', stderr: '', compileOutput: '', testCaseResults: [] });
  };

  // Final Assessment Submission Flow (Phase 11: Real Deterministic Evaluation)
  const handleFinalSubmit = async (isAutoSubmit = false) => {
    if (isFinalSubmitting) return;
    setIsFinalSubmitting(true);

    try {
      // 1. Flush any unwritten answers to Firestore & IndexedDB
      await examAutosaveService.flushNow();

      if (!activeAttempt || !exam) {
        throw new Error("Active attempt or assessment data is unavailable.");
      }

      // 2. Execute Real Deterministic Evaluation
      const report = await examEvaluationService.evaluateAttempt(activeAttempt, exam);

      // 3. Authoritative Real-Time Integration: Save result (isPublished: false), update directory & portal assignment
      const timeSpent = Math.max(1, Math.round(((exam.durationMinutes * 60) - timeLeft) / 60));
      await companyCandidateIntegrationService.onExamSubmitted({
        attemptId: activeAttempt.attemptId,
        token: token || activeAttempt.token,
        candidateId,
        candidateEmail,
        candidateName,
        examId: exam.id,
        examTitle: exam.title,
        organizationId: activeAttempt.organizationId || exam.organizationId || 'heal_bharat',
        score: report.score,
        percentage: report.percentage,
        status: report.status as any,
        cheatScore: report.cheatScore,
        breakdown: { mcq: report.percentage, coding: 0 },
        roundScores: report.roundScores,
        timeTakenMinutes: timeSpent
      });

      // 4. Mark attempt finalized in Firestore
      await db.updateExamAttempt(activeAttempt.attemptId, {
        status: 'SUBMITTED',
        submittedAt: new Date().toISOString()
      });

      // 5. Release session lease
      await examSessionService.releaseSession();

      // 6. Navigate to Finish Screen with report details
      navigate('/finish', {
        state: {
          result: {
            candidateId,
            candidateName,
            candidateEmail,
            examId: exam.id,
            examTitle: exam.title,
            score: report.score,
            percentage: report.percentage,
            cheatScore: report.cheatScore,
            status: report.status,
            completedAt: new Date().toISOString(),
            submissionReferenceId: report.submissionReferenceId,
            roundScores: report.roundScores,
            incidentSummary: report.incidentSummary
          }
        }
      });
    } catch (err) {
      console.error("Submission error:", err);
      alert("Submission encountered a network delay. Your answers have been preserved locally. Retrying submit...");
      setIsFinalSubmitting(false);
    }
  };

  // Loading State
  if (isLoadingAttempt) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center font-sans text-xs text-slate-500">
        <div className="w-10 h-10 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mb-3"></div>
        <span className="font-semibold text-slate-700 text-sm">Initializing Sentinel Secure Exam Session...</span>
        <span className="text-[11px] text-slate-400 mt-1">Rehydrating questions, saved answers, and security leases</span>
      </div>
    );
  }

  // Active Concurrent Session Conflict Screen (Phase 3)
  if (sessionConflict) {
    return (
      <div className="min-h-screen bg-slate-900/90 backdrop-blur-md flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-2xl max-w-md w-full p-6 text-center shadow-2xl border border-slate-200 space-y-4 animate-in fade-in zoom-in-95">
          <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
            <AlertTriangle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">An Exam Session is Already Active</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Sentinel AI enforces one candidate, one active session lease. Another device or browser window currently holds the active token for this attempt.
          </p>

          {sessionConflict.existingSession && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-left text-xs space-y-1">
              <div className="flex justify-between text-slate-600">
                <span>Active Device:</span>
                <span className="font-semibold text-slate-900">{sessionConflict.existingSession.browser}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Last Active:</span>
                <span className="font-semibold text-slate-900">{new Date(sessionConflict.existingSession.lastActive).toLocaleTimeString()}</span>
              </div>
            </div>
          )}

          <div className="pt-2 flex flex-col gap-2">
            <Button
              variant="primary"
              onClick={async () => {
                if (!activeAttempt || !exam) return;
                const recovered = await examSessionService.recoverSession(
                  candidateId,
                  candidateEmail,
                  exam.id,
                  activeAttempt.attemptId,
                  activeAttempt.organizationId,
                  'Integrated Webcam'
                );
                if (recovered.success) {
                  setSessionConflict(null);
                } else {
                  alert("Could not revoke previous session. Please wait 45 seconds for lease to expire.");
                }
              }}
              className="w-full text-xs py-2.5 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Authorize & Recover Session Here</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => navigate('/')}
              className="w-full text-xs py-2"
            >
              Exit Examination
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Total answers & questions counts
  const totalQuestionsAllRounds = activeRounds.reduce((acc, r) => acc + (r.questions?.length || 0), 0);
  const totalAnsweredAllRounds = Object.keys(candidateAnswers).length + Object.keys(codingDrafts).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans select-none">
      {/* 1. Header with Live Status, Server-Authoritative Timer & Save Indicator */}
      <ExamHeader
        title={exam?.title || 'Proctored Assessment'}
        roundTitle={currentRound?.title}
        roundIndex={currentRoundIndex}
        totalRounds={activeRounds.length}
        candidateName={candidateName}
        candidateEmail={candidateEmail}
        timeLeft={timeLeft}
        cheatScore={cheatScore}
        saveStatus={saveStatus}
        cameraActive={true}
        isBuiltInCamera={cameraClassification === 'BUILT_IN'}
        onFinishClick={() => setShowSubmitModal(true)}
        isSubmitting={isFinalSubmitting}
      />

      {/* Client Showcase Demo Mode Banner */}
      {(isDemoMode || exam?.id === DEMO_EXAM_ID) && (
        <div className="bg-blue-600 text-white px-4 py-2 text-xs font-medium flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 max-w-7xl mx-auto w-full justify-between">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-white/20 font-bold text-[10px] uppercase tracking-wider">
                Live Client Demo
              </span>
              <span>
                Multi-Round MCQs &amp; Real-Time AI Proctoring (VisionGuard, Phone Detection, FocusGuard, AudioGuard) are active (Automated Coding Sandbox: Disabled).
              </span>
            </div>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-[11px] font-semibold flex items-center gap-1 transition-colors shrink-0"
            >
              <Maximize2 className="w-3 h-3" />
              <span>{isFullScreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Main Work Area: Left (Question/Code) + Right (Palette & Proctor Cam) */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Question Interface (8 cols) */}
        <main className="lg:col-span-8 space-y-4">
          {currentQuestion ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              {/* Question Top Bar */}
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    Question {currentQuestionIndex + 1} of {roundQuestions.length}
                  </span>
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    {currentQuestion.type || 'MCQ'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleFlag}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      flaggedQuestions.has(currentQuestion.id)
                        ? 'bg-amber-50 text-amber-700 border-amber-300'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Flag className={`w-3.5 h-3.5 ${flaggedQuestions.has(currentQuestion.id) ? 'fill-amber-500 text-amber-500' : ''}`} />
                    <span>{flaggedQuestions.has(currentQuestion.id) ? 'Flagged' : 'Flag for Review'}</span>
                  </button>
                </div>
              </div>

              {/* Question Text */}
              <div className="space-y-3">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900 leading-relaxed">
                  {currentQuestion.text}
                </h2>
                {currentQuestion.codeSnippet && (
                  <pre className="p-4 bg-slate-900 text-emerald-400 font-mono text-xs rounded-xl overflow-x-auto border border-slate-800">
                    <code>{currentQuestion.codeSnippet}</code>
                  </pre>
                )}
              </div>

              {/* Work Area: CODING vs MCQ */}
              {currentQuestion.type === 'CODING' ? (
                <div className="pt-2">
                  <React.Suspense fallback={<div className="p-8 text-center text-xs text-slate-500 border border-slate-200 rounded-lg bg-slate-50">Loading Enterprise Coding Workspace...</div>}>
                    <CodingWorkspace
                      question={currentQuestion}
                    code={codeValue}
                    language={activeLanguage}
                      availableRuntimes={availableRuntimes}
                      sandboxEnabled={sandboxEnabled}
                      codingMode={exam?.codingMode === 'ENTERPRISE' ? 'ENTERPRISE' : 'STANDARD'}
                    customInput={customInput}
                    onCustomInputChange={setCustomInput}
                    onCodeChange={handleCodeChange}
                    onLanguageChange={setActiveLanguage}
                    onRunCode={handleRunCode}
                    onRunCustomInput={handleRunCustomInput}
                    onSubmitCode={handleSubmitCodeQuestion}
                    onCancelExecution={handleCancelCodeExecution}
                    onClearConsole={handleClearConsole}
                    onPasteDetected={(chars) => {
                      if (chars >= 80) {
                        handleSecurityIncident({
                          type: 'SUSPICIOUS_ACTIVITY',
                          severity: 'MEDIUM',
                          message: `Large paste detected in code editor (${chars} chars)`
                        });
                      }
                    }}
                    isRunning={isRunningTests}
                    isSubmitting={isSubmittingCode}
                    executionState={executionState}
                    submissions={codingSubmissions[currentQuestion.id] || []}
                      saveStatus={saveStatus}
                    />
                  </React.Suspense>
                </div>
              ) : (
                <div className="space-y-3 pt-2">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Select the best option:
                  </span>
                  <div className="space-y-2.5">
                    {currentQuestion.options?.map((opt, idx) => {
                      const isSelected = candidateAnswers[currentQuestion.id] === idx;
                      const optionLetter = String.fromCharCode(65 + idx);
                      return (
                        <button
                          type="button"
                          key={idx}
                          onClick={() => handleSelectOption(idx)}
                          className={`w-full text-left p-4 rounded-xl border transition-all flex items-start gap-3.5 ${
                            isSelected
                              ? 'bg-blue-50/80 border-blue-600 text-blue-900 shadow-xs ring-1 ring-blue-600'
                              : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50 hover:border-slate-300'
                          }`}
                        >
                          <span className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 border ${
                            isSelected
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}>
                            {optionLetter}
                          </span>
                          <span className="text-xs sm:text-sm font-medium leading-normal pt-0.5">
                            {opt}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Question Navigation Bottom Bar */}
              <div className="flex items-center justify-between pt-6 border-t border-slate-100">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handlePrevQuestion}
                  disabled={currentQuestionIndex === 0 && currentRoundIndex === 0}
                  className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </Button>

                <div className="flex items-center gap-2">
                  {currentQuestionIndex < roundQuestions.length - 1 ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleNextQuestion}
                      className="flex items-center gap-1.5 text-xs font-semibold px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      <span>Next Question</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  ) : currentRoundIndex < activeRounds.length - 1 ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleNextQuestion}
                      className="flex items-center gap-1.5 text-xs font-semibold px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white"
                    >
                      <span>Next Round ({activeRounds[currentRoundIndex + 1]?.title})</span>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setShowSubmitModal(true)}
                      className="flex items-center gap-1.5 text-xs font-semibold px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      <Send className="w-4 h-4" />
                      <span>Review & Submit Exam</span>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
              <HelpCircle className="w-12 h-12 text-slate-400 mx-auto" />
              <h3 className="font-bold text-slate-800 text-base">No questions available in this round</h3>
              <p className="text-xs text-slate-500">Please advance to the next round or notify your exam administrator.</p>
              <Button size="sm" onClick={() => setShowSubmitModal(true)}>
                Finish Assessment
              </Button>
            </div>
          )}
        </main>

        {/* Right Column: Docked ProctorCam + Question Palette (4 cols) */}
        <aside className="lg:col-span-4 space-y-4">
          {/* 1. Real-time Proctor Camera Widget */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                <Laptop className="w-3.5 h-3.5 text-blue-600" />
                <span>AI Vision Proctoring</span>
              </span>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Camera stream live" />
            </div>

            {/* Live Camera Feed */}
            <ProctorCam
              isActive={true}
              cheatScore={cheatScore}
              onIncident={handleSecurityIncident}
              onCameraReady={handleCameraReady}
              onTelemetry={setProctorTelemetry}
            />

            {/* Live Multi-Sensor Proctoring Telemetry */}
            <div className="pt-2 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-600 flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5 text-blue-600" />
                  Live Detections
                </span>
                <span className={`font-bold ${cheatScore > 50 ? 'text-red-600' : cheatScore > 20 ? 'text-amber-600' : 'text-emerald-600'}`}>
                  Trust: {Math.max(0, 100 - cheatScore)}%
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                {/* Vision / Face Sensor */}
                <div className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 font-semibold ${
                  proctorTelemetry.cameraCovered || proctorTelemetry.multipleFaces
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : !proctorTelemetry.facePresent
                      ? 'bg-amber-50 border-amber-200 text-amber-700'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  <Eye className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {proctorTelemetry.cameraCovered
                      ? 'Lens Covered'
                      : proctorTelemetry.multipleFaces
                        ? 'Multi-Face'
                        : !proctorTelemetry.facePresent
                          ? 'Face Missing'
                          : 'Face Verified'}
                  </span>
                </div>

                {/* Object / Phone Sensor */}
                <div className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 font-semibold ${
                  proctorTelemetry.phoneDetected
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  <Smartphone className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {proctorTelemetry.phoneDetected ? 'Phone Detected' : 'No Phone'}
                  </span>
                </div>

                {/* FocusGuard / Tab Sensor */}
                <div className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 font-semibold ${
                  !tabFocused
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  <Monitor className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {tabFocused ? 'Tab Focused' : 'Tab Unfocused'}
                  </span>
                </div>

                {/* AudioGuard Sensor */}
                <div className={`px-2 py-1.5 rounded-lg border flex items-center gap-1.5 font-semibold ${
                  audioSpikeActive
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}>
                  <Mic className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {audioSpikeActive ? 'Voice Spike' : 'Audio Quiet'}
                  </span>
                </div>
              </div>

              {/* Live Incident Event Feed */}
              <div className="bg-slate-50 rounded-xl border border-slate-200/80 p-2.5">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  <span>Real-Time Event Log</span>
                  <span>{incidentLog.length} events</span>
                </div>
                {incidentLog.length === 0 ? (
                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5 py-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    All sensors active — no violations detected
                  </p>
                ) : (
                  <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                    {incidentLog.map((inc) => (
                      <div
                        key={inc.incidentId}
                        className="text-[10px] bg-white border border-slate-200 rounded-lg px-2 py-1 flex items-center justify-between gap-2"
                      >
                        <span className={`font-bold truncate ${
                          inc.severity === 'HIGH' ? 'text-red-600' : inc.severity === 'MEDIUM' ? 'text-amber-600' : 'text-slate-700'
                        }`}>
                          {inc.type.replace(/_/g, ' ')}
                        </span>
                        <span className="text-slate-400 shrink-0">
                          {new Date(inc.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 2. Question Palette Grid */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Question Palette
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">
                {totalAnsweredAllRounds}/{totalQuestionsAllRounds} Answered
              </span>
            </div>

            {/* Rounds Selector if multiple */}
            {activeRounds.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                {activeRounds.map((rnd, rIdx) => (
                  <button
                    key={rnd.id || rIdx}
                    type="button"
                    onClick={() => handleJumpToQuestion(rIdx, 0)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors ${
                      currentRoundIndex === rIdx
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Round {rIdx + 1}
                  </button>
                ))}
              </div>
            )}

            {/* Grid of Question Numbers for Current Round */}
            <div className="grid grid-cols-5 gap-2">
              {roundQuestions.map((q, idx) => {
                const isCurrent = idx === currentQuestionIndex;
                const isAnswered = candidateAnswers[q.id] !== undefined || codingDrafts[q.id] !== undefined;
                const isFlagged = flaggedQuestions.has(q.id);

                let badgeClass = 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300';
                if (isCurrent) {
                  badgeClass = 'bg-blue-600 text-white border-blue-600 ring-2 ring-blue-300';
                } else if (isFlagged) {
                  badgeClass = 'bg-amber-100 text-amber-800 border-amber-300 font-bold';
                } else if (isAnswered) {
                  badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-300 font-semibold';
                }

                return (
                  <button
                    key={q.id || idx}
                    type="button"
                    onClick={() => handleJumpToQuestion(currentRoundIndex, idx)}
                    className={`h-9 rounded-xl text-xs font-bold border flex items-center justify-center transition-all relative ${badgeClass}`}
                  >
                    <span>{idx + 1}</span>
                    {isFlagged && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 absolute top-1 right-1" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-[10px] text-slate-500">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-emerald-50 border border-emerald-300"></span>
                <span>Answered</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-blue-600"></span>
                <span>Current</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-amber-100 border border-amber-300"></span>
                <span>Flagged</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded bg-slate-100 border border-slate-200"></span>
                <span>Unanswered</span>
              </div>
            </div>

            {/* Quick Submit */}
            <Button
              variant="primary"
              onClick={() => setShowSubmitModal(true)}
              className="w-full text-xs font-bold py-2.5 mt-2 bg-blue-600 hover:bg-blue-700 text-white"
            >
              Finish Assessment
            </Button>
          </div>
        </aside>
      </div>

      {/* 3. Non-Intrusive Security Warning Dialog (Phase 9) */}
      <ExamWarningModal
        incident={activeWarning}
        onAcknowledge={() => setActiveWarning(null)}
      />

      {/* 4. Final Submission Confirmation Dialog */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-900 text-base">Submit Examination</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to finalize and submit your assessment? Once submitted, your answers will be sealed and submitted for evaluation.
            </p>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2">
              <div className="flex justify-between text-slate-700">
                <span>Total Questions:</span>
                <span className="font-bold text-slate-900">{totalQuestionsAllRounds}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Questions Answered:</span>
                <span className="font-bold">{totalAnsweredAllRounds}</span>
              </div>
              <div className="flex justify-between text-rose-700">
                <span>Unanswered Questions:</span>
                <span className="font-bold">{Math.max(0, totalQuestionsAllRounds - totalAnsweredAllRounds)}</span>
              </div>
              {flaggedQuestions.size > 0 && (
                <div className="flex justify-between text-amber-700">
                  <span>Flagged Questions:</span>
                  <span className="font-bold">{flaggedQuestions.size}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowSubmitModal(false)}
                disabled={isFinalSubmitting}
                className="text-xs font-semibold"
              >
                Continue Assessment
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleFinalSubmit(false)}
                disabled={isFinalSubmitting}
                className="text-xs font-semibold px-5 bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isFinalSubmitting ? 'Evaluating...' : 'Yes, Finalize & Submit'}</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
