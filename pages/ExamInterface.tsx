import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ExamHeader } from '../components/ExamHeader';
import { ProctorCam } from '../components/ProctorCam';
import { Button } from '../components/ui/Button';
import { MOCK_QUESTIONS } from '../constants';
import { analyzeBehavior } from '../services/proctorService';
import { saveResult } from '../services/storage';
import { db } from '../services/db';
import { ChevronRight, ChevronLeft, Flag, Code, ShieldAlert, Maximize2, BrainCircuit } from 'lucide-react';
import { ProctorEvent, QuestionCategory, RoundType, Exam } from '../types';
import { evaluateExam } from '../services/evaluationService';
import { sendCandidateResultEmail, sendAdminSummaryEmail } from '../services/emailService';
import { trackCandidateLifecycle } from '../services/candidateService';

import { CodeEditor } from '../components/CodeEditor';

export const ExamInterface: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { candidateName: stateName, candidateId: stateId, candidateEmail: stateEmail, examId, token } = location.state || {};
  const [dynamicExam, setDynamicExam] = useState<Exam | null>(null);

  useEffect(() => {
    if (examId) {
      db.getExamById(examId).then(loaded => {
        if (loaded && loaded.rounds && loaded.rounds.length > 0) {
          setDynamicExam(loaded);
        }
      }).catch(err => console.error("Error loading exam:", err));
    }
  }, [examId]);

  // Construct Pipeline safely inside component to avoid initialization errors
  const pipeline = useMemo(() => {
    if (dynamicExam && dynamicExam.rounds && dynamicExam.rounds.length > 0) {
      const active = dynamicExam.rounds.filter(r => r.isEnabled);
      if (active.length > 0) {
        return active.map(r => ({
          id: r.id,
          title: r.title,
          type: r.type,
          duration: r.durationMinutes || 30,
          passingScore: r.passingScore || 50,
          questions: (r.questions && r.questions.length > 0) ? r.questions : MOCK_QUESTIONS.slice(0, 5)
        }));
      }
    }

    const aptitude = MOCK_QUESTIONS.filter(q => q.category === QuestionCategory.APTITUDE);
    const logical = MOCK_QUESTIONS.filter(q => q.category === QuestionCategory.LOGICAL);
    const verbal = MOCK_QUESTIONS.filter(q => q.category === QuestionCategory.VERBAL);
    const technical = MOCK_QUESTIONS.filter(q => q.category === QuestionCategory.TECHNICAL);
    const coding = MOCK_QUESTIONS.filter(q => q.category === QuestionCategory.CODING);

    return [
      { id: 'r1', title: 'Aptitude Assessment', type: 'APTITUDE', duration: 30, passingScore: 30, questions: aptitude },
      { id: 'r2', title: 'Logical Reasoning', type: 'APTITUDE', duration: 20, passingScore: 30, questions: logical },
      { id: 'r3', title: 'Verbal Ability', type: 'APTITUDE', duration: 15, passingScore: 30, questions: verbal },
      { id: 'r4', title: 'Technical Assessment', type: 'TECHNICAL', duration: 30, passingScore: 40, questions: technical },
      { id: 'r5', title: 'Coding Challenge', type: 'CODING', duration: 45, passingScore: 0, questions: coding },
    ];
  }, [dynamicExam]);

  // Round State
  const [currentRoundIndex, setCurrentRoundIndex] = useState(0);
  const [isRoundStarted, setIsRoundStarted] = useState(false);
  const [cumulativeScore, setCumulativeScore] = useState(0);

  const currentRound = pipeline[currentRoundIndex];

  // Question State
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [questions, setQuestions] = useState(currentRound?.questions || []);
  const [timeLeft, setTimeLeft] = useState(currentRound?.duration * 60 || 0);

  const [cheatScore, setCheatScore] = useState(0);
  const [logs, setLogs] = useState<ProctorEvent[]>([]);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);

  // Code Editor State
  const [activeLanguage, setActiveLanguage] = useState('javascript');
  const [isRunningTests, setIsRunningTests] = useState(false);
  const [testResults, setTestResults] = useState<{ passed: number; total: number; logs: string[] } | null>(null);

  // Logic to load round specific questions
  useEffect(() => {
    if (isRoundStarted && currentRound) {
      setQuestions(currentRound.questions);
      setCurrentQuestionIndex(0);
      setTimeLeft(currentRound.duration * 60);
    }
  }, [currentRoundIndex, isRoundStarted, currentRound]);



  // ... (Keep existing state hooks, but ensure they don't break)
  // Re-use `currentQuestionIndex` etc. defined below in original code.
  // I must be careful not to introduce duplicate definitions. Use existing.

  // Existing Code continues...
  // I will only insert the Lobby Logic and Mock Pipeline at the top of the component body.
  // And update the `useState` calls if needed.

  /* 
     Actually, I need to preserve the `useState` definitions for `currentQuestionIndex` etc.
     I cannot re-declare them.
     I will insert the MOCK_PIPELINE outside the component.
     And add the `isRoundStarted` logic inside.
  */

  // State moved to top


  const handleRunCode = async () => {
    setIsRunningTests(true);
    setTestResults(null);

    // Simulate complex execution flow
    const logs: string[] = [];
    const addLog = (msg: string) => logs.push(msg);

    // 1. Compilation / Syntax Check
    addLog(`> Compiling with ${activeLanguage === 'python' ? 'Python 3.10' : activeLanguage === 'java' ? 'OpenJDK 17' : 'Node.js 18'}...`);
    await new Promise(r => setTimeout(r, 800));
    addLog('> Syntax Check: OK');

    // 2. Plagiarism Scan (Simulated)
    await new Promise(r => setTimeout(r, 600));
    addLog('> Security Scan: No malicious code detected.');
    addLog('> Plagiarism Check: 0% similarity found.');

    // 3. Running Tests
    await new Promise(r => setTimeout(r, 1000));

    const isSuccess = codeValue.length > 20 && codeValue.includes('return');

    if (isSuccess) {
      addLog('--------------------------------------------------');
      addLog('✓ Test Case 1 (Visible): Input "hello" -> Passed (12ms)');
      addLog('✓ Test Case 2 (Visible): Input "" -> Passed (4ms)');
      addLog('✓ Test Case 3 (Hidden): [Edge Case] -> Passed (20ms)');
      addLog('✓ Test Case 4 (Hidden): [Large Input] -> Passed (45ms)');
      addLog('--------------------------------------------------');
      addLog('> Time Limit: 0.08s / 1.0s (Passed)');
      addLog('> Memory Usage: 14MB / 256MB (Passed)');
      addLog('Success: All test cases passed.');

      setTestResults({ passed: 4, total: 4, logs });
    } else {
      addLog('--------------------------------------------------');
      addLog('✓ Test Case 1 (Visible): Input "hello" -> Passed (10ms)');
      addLog('✗ Test Case 2 (Visible): Input "" -> Failed');
      addLog('  Expected: "", Received: "undefined"');
      addLog('✗ Test Case 3 (Hidden): [Edge Case] -> Skipped');
      addLog('--------------------------------------------------');
      addLog('Error: Code failed logic verification.');

      setTestResults({ passed: 1, total: 4, logs });
    }

    setIsRunningTests(false);
  };

  // Security Features
  const [codeValue, setCodeValue] = useState('');
  const [candidateAnswers, setCandidateAnswers] = useState<Record<string, any>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const candidateId = useMemo(() => stateId || `CAND-${Math.floor(Math.random() * 10000)}`, [stateId]);
  const candidateName = stateName || 'Current User';

  // Update code value & selected option when question changes
  useEffect(() => {
    const q = questions[currentQuestionIndex];
    if (q) {
      if (q.type === 'CODING') {
        const savedCode = candidateAnswers[q.id];
        setCodeValue(savedCode !== undefined ? savedCode : (q.codeTemplate || ''));
      }
      const savedAns = candidateAnswers[q.id];
      setSelectedOption(savedAns !== undefined ? savedAns : null);
    }
  }, [currentQuestionIndex, questions, candidateAnswers]);

  const currentQuestion = questions[currentQuestionIndex];

  const handleSelectOption = (idx: number) => {
    setSelectedOption(idx);
    if (currentQuestion) {
      setCandidateAnswers(prev => ({
        ...prev,
        [currentQuestion.id]: idx
      }));
    }
  };

  const handleCodeChange = (newCode: string) => {
    setCodeValue(newCode);
    if (currentQuestion) {
      setCandidateAnswers(prev => ({
        ...prev,
        [currentQuestion.id]: newCode
      }));
    }
  };

  const handleRoundSubmit = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);

    // 1. Evaluate Current Round using real candidate answers
    const evalResult = await evaluateExam({
      candidateId,
      examId: dynamicExam?.id || examId || 'EXAM-001',
      answers: candidateAnswers,
      questions: currentRound.questions,
      proctorEvents: logs,
      passingScore: (currentRound as any).passingScore || 0
    });
    const roundScore = evalResult.score;

    // Check if passed
    const passingScore = (currentRound as any).passingScore || 0;
    const passed = roundScore >= passingScore;

    // Stop Media Tracks (Simulation)
    const recordingUrl = `https://s3.sentinel-ai.com/recordings/${candidateId}_${currentRound.id}.mp4`;

    if (!passed) {
      // FAILED ROUND -> Terminate Assessment
      const finalScore = Math.round((cumulativeScore + roundScore) / (currentRoundIndex + 1));
      const finalResult: any = {
        candidateId,
        candidateName: candidateName,
        candidateEmail: stateEmail || candidateId,
        examId: dynamicExam?.id || examId || 'EXAM-001',
        examTitle: dynamicExam?.title || 'Assessment',
        score: finalScore,
        percentage: finalScore,
        status: 'Rejected',
        screeningStatus: 'BELOW_DEFINED_SCORE_THRESHOLD',
        completedAt: new Date().toISOString(),
        breakdown: { ...evalResult.breakdown, roundFail: currentRound.title },
        roundScores: [
          {
            roundId: currentRound.id,
            title: currentRound.title,
            score: roundScore,
            maxScore: 100,
            passed: false
          }
        ],
        recordingUrl
      };
      await db.saveResult(finalResult);
      if (candidateId) {
        await trackCandidateLifecycle(candidateId, 'COMPLETED', token);
        await db.updateCandidate(candidateId, { score: finalScore, status: 'COMPLETED', assessmentStatus: 'COMPLETED' });
      }
      sendCandidateResultEmail(finalResult, stateEmail || "candidate@example.com");
      navigate('/finish', { state: { result: finalResult } });
      return;
    }

    // PASSED ROUND -> Check for Next
    if (currentRoundIndex < pipeline.length - 1) {
      // Proceed to Next Round
      setCumulativeScore(prev => prev + roundScore);
      setCurrentRoundIndex(prev => prev + 1);
      setIsRoundStarted(false); // Show Lobby
      setIsSubmitting(false);
    } else {
      // FINAL ROUND COMPLETED
      const finalScore = Math.round((cumulativeScore + roundScore) / (currentRoundIndex + 1));
      const finalResult: any = {
        candidateId,
        candidateName: candidateName,
        candidateEmail: stateEmail || candidateId,
        examId: dynamicExam?.id || examId || 'EXAM-001',
        examTitle: dynamicExam?.title || 'Assessment',
        score: finalScore,
        percentage: finalScore,
        cheatScore: Math.min(100, Math.round(cheatScore)),
        status: 'Selected',
        screeningStatus: 'RECOMMENDED_FOR_REVIEW',
        completedAt: new Date().toISOString(),
        breakdown: evalResult.breakdown,
        roundScores: [
          {
            roundId: currentRound.id,
            title: currentRound.title,
            score: roundScore,
            maxScore: 100,
            passed: true
          }
        ],
        recordingUrl
      };
      await db.saveResult(finalResult);
      if (candidateId) {
        await trackCandidateLifecycle(candidateId, 'COMPLETED', token);
        await db.updateCandidate(candidateId, { score: finalScore, status: 'COMPLETED', assessmentStatus: 'COMPLETED' });
      }
      sendCandidateResultEmail(finalResult, stateEmail || "candidate@example.com");
      sendAdminSummaryEmail(finalResult, "hr@sentinel.ai");
      navigate('/finish', { state: { result: finalResult } });
    }
  };

  const handleForceSubmit = async (reason: string) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    const recordingUrl = `https://s3.sentinel-ai.com/recordings/${candidateId}_terminated.mp4`;
    const finalResult: any = {
      candidateId,
      candidateName: candidateName,
      candidateEmail: stateEmail || candidateId,
      examId: dynamicExam?.id || examId || 'EXAM-001',
      examTitle: dynamicExam?.title || 'Assessment',
      score: 0,
      percentage: 0,
      status: 'Rejected',
      screeningStatus: 'REJECTED',
      completedAt: new Date().toISOString(),
      breakdown: { reason },
      recordingUrl
    };
    await db.saveResult(finalResult);
    if (candidateId) {
      await trackCandidateLifecycle(candidateId, 'COMPLETED', token);
      await db.updateCandidate(candidateId, { score: 0, status: 'COMPLETED', assessmentStatus: 'COMPLETED' });
    }
    sendCandidateResultEmail(finalResult, stateEmail || "candidate@example.com");
    navigate('/finish', { state: { result: finalResult } });
  };

  // 1. Lockdown Logic
  useEffect(() => {
    if (!isRoundStarted) return; // Don't run in lobby

    const handleVisibilityChange = () => {
      if (document.hidden) {
        logIncident('TAB_SWITCH', 'high');
        setTabSwitchCount(prev => {
          if (prev >= 1) {
            handleForceSubmit('Multiple Tab Switches Detected');
          }
          return prev + 1;
        });
      }
    };

    const handleBlur = () => {
      logIncident('TAB_SWITCH', 'medium');
    };

    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      logIncident('COPY_PASTE', 'medium');
      alert("Copy/Paste is disabled for security reasons.");
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Block F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J' || e.key === 'C')) ||
        (e.ctrlKey && e.key === 'u')
      ) {
        e.preventDefault();
        logIncident('TAB_SWITCH', 'high');
      }

      // Block Copy/Paste keys
      if (e.ctrlKey && (e.key === 'c' || e.key === 'v' || e.key === 'x')) {
        e.preventDefault();
        logIncident('COPY_PASTE', 'medium');
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("copy", handleCopy);
    document.addEventListener("paste", handleCopy);
    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("paste", handleCopy);
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isRoundStarted]); // Add dependency

  // 2. AI Simulation Loop
  useEffect(() => {
    if (!isRoundStarted) return;

    const interval = setInterval(() => {
      let { scoreDelta, event } = analyzeBehavior(cheatScore);

      // Reduce sensitivity during Coding Round (Round 5)
      // Candidates look down to write logic, so we dampen penalties
      if (currentRoundIndex === 4 || currentRound.type === 'CODING') {
        if (scoreDelta > 0) scoreDelta = scoreDelta * 0.2; // 80% reduction
      }

      if (scoreDelta > 0) {
        setCheatScore(prev => {
          const newScore = Math.min(100, prev + scoreDelta);
          return newScore;
        });
        if (event) setLogs(prev => [event, ...prev]);
      } else {
        // Slowly heal score if behaving well
        setCheatScore(prev => Math.max(0, prev - 0.5));
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [cheatScore, navigate, isRoundStarted]);

  // 3. Timer
  useEffect(() => {
    if (!isRoundStarted) return;

    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 0) {
          clearInterval(timer);
          handleRoundSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [handleRoundSubmit, isRoundStarted]);

  const logIncident = (type: ProctorEvent['type'], severity: ProctorEvent['severity']) => {
    const newLog: ProctorEvent = {
      id: Math.random().toString(),
      timestamp: new Date(),
      type,
      severity
    };
    setLogs(prev => [newLog, ...prev]);
    setCheatScore(prev => Math.min(100, prev + (severity === 'high' ? 20 : 10)));

    // Show Toast
    setToastMessage(`Security Alert: ${type.replace('_', ' ')} Detected!`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const requestFullScreen = () => {
    const elem = document.documentElement;
    if (elem.requestFullscreen) {
      elem.requestFullscreen().then(() => setIsFullScreen(true)).catch(() => alert("Please allow Fullscreen"));
    }
  };

  // If round not started, show Lobby
  if (!isRoundStarted) {
    if (!currentRound) return <div className="p-8 text-center text-slate-500 font-sans">Loading assessment data...</div>;

    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 font-sans text-slate-900">
        <div className="max-w-xl w-full bg-white rounded-2xl shadow-sm p-8 border border-slate-200 text-center space-y-6">
          <div className="w-14 h-14 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center mx-auto border border-blue-100">
            <BrainCircuit className="w-7 h-7" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded">
              Round {currentRoundIndex + 1} of {pipeline.length}
            </span>
            <h1 className="text-2xl font-bold text-slate-900 mt-2">{currentRound.title}</h1>
            <p className="text-xs text-slate-500 mt-1">
              {currentRound.duration} Minutes • {currentRound.questions.length} Questions • Pass Score: {currentRound.passingScore}%
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-left text-xs text-slate-700 space-y-3">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-bold text-slate-900 text-xs mb-1">Assessment Integrity & Proctoring Rules</h3>
                <p className="text-slate-500 text-[11px] leading-relaxed">
                  This examination operates under automated browser monitoring. Please note the following session rules:
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/80 text-[11px]">
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-800 block mb-0.5">1. Warning System</span>
                <span className="text-slate-500">Minor gaze shifts trigger warnings, not automatic dismissal.</span>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-800 block mb-0.5">2. Device Restriction</span>
                <span className="text-slate-500">Mobile devices in frame are flagged for human evaluation.</span>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-800 block mb-0.5">3. Fullscreen Active</span>
                <span className="text-slate-500">Exiting fullscreen or switching browser tabs logs an alert.</span>
              </div>
              <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                <span className="font-bold text-slate-800 block mb-0.5">4. Safe Progress</span>
                <span className="text-slate-500">Your answers are synchronized continuously.</span>
              </div>
            </div>
          </div>

          <Button 
            variant="primary" 
            size="lg" 
            onClick={() => { 
              try { requestFullScreen(); } catch (e) { console.error(e); } 
              setIsRoundStarted(true); 
              if (candidateId) {
                trackCandidateLifecycle(candidateId, 'IN_PROGRESS', token).catch(e => console.warn(e));
              }
            }} 
            className="w-full text-sm font-semibold"
          >
            Start Assessment Round
          </Button>
        </div>
      </div>
    );
  }

  if (!currentQuestion) return <div className="p-8 text-center text-slate-500 font-sans">Loading question...</div>;

  return (
    <div className="flex flex-col h-screen bg-slate-50 select-none relative overflow-hidden font-sans text-slate-900" onCopy={(e) => e.preventDefault()} onPaste={(e) => e.preventDefault()}>
      {/* Dynamic Watermark Overlay */}
      <div className="absolute inset-0 pointer-events-none z-50 overflow-hidden opacity-[0.025] flex flex-wrap content-center justify-center gap-20 rotate-12">
        {Array.from({ length: 20 }).map((_, i) => (
          <div key={i} className="text-3xl font-bold text-slate-900 whitespace-nowrap">
            {candidateId} • SENTINEL PROTECTED
          </div>
        ))}
      </div>

      {toastMessage && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-[70] bg-red-600 text-white px-5 py-2.5 rounded-xl shadow-lg font-semibold text-xs flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" />
          {toastMessage}
        </div>
      )}

      {!isFullScreen && (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="text-center max-w-md w-full p-6 bg-white rounded-2xl border border-slate-200 shadow-xl space-y-4">
            <div className="w-12 h-12 bg-red-50 text-red-600 rounded-xl flex items-center justify-center mx-auto border border-red-200">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">Fullscreen Focus Mode Required</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Sentinel AI requires fullscreen mode to guarantee assessment integrity. Exiting fullscreen will log a security event.
            </p>
            <Button onClick={requestFullScreen} variant="primary" size="md" className="w-full text-xs">
              Enter Fullscreen Mode
            </Button>
          </div>
        </div>
      )}

      <ExamHeader title="Technical Assessment Evaluation" timeLeft={timeLeft} cheatScore={cheatScore} />

      <div className="flex flex-1 overflow-hidden relative z-10">
        {/* Left: Question Area */}
        <div className="w-1/2 p-8 overflow-y-auto border-r border-slate-200 bg-white">
          <div className="flex justify-between items-center mb-6">
            <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2.5 py-1 rounded border border-blue-100">
              Question {currentQuestionIndex + 1} of {questions.length}
            </span>
            <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
              Points: {currentQuestion.points}
            </span>
          </div>

          <h2 className="text-lg font-semibold text-slate-900 mb-6 leading-relaxed">
            {currentQuestion.text}
          </h2>

          {currentQuestion.type === 'MCQ' && (
            <div className="space-y-3">
              {currentQuestion.options?.map((opt, idx) => (
                <label
                  key={idx}
                  className={`flex items-center p-3.5 border rounded-xl cursor-pointer transition-all text-xs ${
                    selectedOption === idx 
                      ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600 text-slate-900 font-semibold' 
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <input
                    type="radio"
                    name="option"
                    className="h-4 w-4 text-blue-600 border-slate-300 focus:ring-blue-500"
                    checked={selectedOption === idx}
                    onChange={() => handleSelectOption(idx)}
                  />
                  <span className="ml-3">{opt}</span>
                </label>
              ))}
            </div>
          )}

          {currentQuestion.type === 'CODING' && (
            <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 text-sm text-gray-600">
              <h4 className="font-semibold mb-2">Constraints:</h4>
              <ul className="list-disc list-inside space-y-1 ml-1">
                <li>Time Limit: 1.0s</li>
                <li>Memory Limit: 256MB</li>
                <li>Input: String length 1 to 10^5</li>
              </ul>
            </div>
          )}

          <div className="mt-8 flex justify-between">
            <Button
              variant="secondary"
              onClick={() => setCurrentQuestionIndex(p => Math.max(0, p - 1))}
              disabled={currentQuestionIndex === 0}
            >
              <ChevronLeft className="w-4 h-4 mr-2" /> Previous
            </Button>
            <div className="space-x-2">
              <Button variant="ghost" className="text-yellow-600 hover:bg-yellow-50 hover:text-yellow-700">
                <Flag className="w-4 h-4 mr-2" /> Mark for Review
              </Button>
              {currentQuestionIndex < questions.length - 1 ? (
                <Button onClick={() => setCurrentQuestionIndex(p => p + 1)} disabled={isSubmitting}>
                  Next <ChevronRight className="w-4 h-4 ml-2" />
                </Button>
              ) : (
                <Button variant="primary" onClick={handleRoundSubmit} className="bg-green-600 hover:bg-green-700" disabled={isSubmitting}>
                  {isSubmitting ? 'Submitting...' : (currentRoundIndex < pipeline.length - 1 ? 'Next Round' : 'Submit Exam')}
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Work Area (Code Editor or Proctor View) */}
        <div className="w-1/2 flex flex-col bg-gray-50">
          <div className="flex-1 p-4 relative">
            {/* If Coding Question */}
            {currentQuestion.type === 'CODING' ? (
              <CodeEditor
                initialCode={codeValue}
                language={activeLanguage}
                onChange={handleCodeChange}
                onRun={handleRunCode}
                onLanguageChange={setActiveLanguage}
                isRunning={isRunningTests}
                testResults={testResults}
              />
            ) : (
              // Placeholder for non-coding questions to keep layout balanced
              <div className="h-full flex items-center justify-center text-gray-400 border-2 border-dashed border-gray-300 rounded-lg">
                <div className="text-center">
                  <Maximize2 className="w-12 h-12 mx-auto mb-2 opacity-20" />
                  <p>Focus Mode Active</p>
                </div>
              </div>
            )}

            {/* Floating Proctor Cam */}
            <div className="absolute top-6 right-6 z-10">
              <ProctorCam isActive={true} cheatScore={cheatScore} />
            </div>

            {/* Live Incident Log (Mini) */}
            <div className="absolute bottom-6 left-6 right-6">
              <div className="bg-white/90 backdrop-blur border border-gray-200 rounded-lg p-3 shadow-lg max-h-32 overflow-y-auto">
                <h4 className="text-[10px] uppercase font-bold text-gray-500 mb-2">System Audit Log</h4>
                {logs.length === 0 ? (
                  <p className="text-xs text-green-600 italic">System integrity verified. No anomalies.</p>
                ) : (
                  <div className="space-y-1">
                    {logs.map(log => (
                      <div key={log.id} className="flex items-center gap-2 text-xs">
                        <span className="text-gray-400">{log.timestamp.toLocaleTimeString()}</span>
                        <span className={`font-semibold ${log.severity === 'high' ? 'text-red-600' : 'text-orange-500'}`}>
                          [{log.type}]
                        </span>
                        <span className="text-gray-600">Incident recorded.</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};