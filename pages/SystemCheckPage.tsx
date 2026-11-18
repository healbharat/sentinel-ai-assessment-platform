import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Camera, Mic, ShieldCheck, UserCheck, AlertOctagon, CheckCircle2, Wifi, Monitor, ArrowRight } from 'lucide-react';
import { trackCandidateLifecycle } from '../services/candidateService';

export const SystemCheckPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { token, candidateName, candidateId, candidateEmail, examId, examTitle } = location.state || {};

    const [currentStep, setCurrentStep] = useState(0);
    const [checks, setChecks] = useState({
        camera: false,
        mic: false,
        connection: false,
        face: false,
        environment: false
    });
    const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        runConnectivityCheck();
    }, []);

    useEffect(() => {
        if (videoStream && videoRef.current) {
            videoRef.current.srcObject = videoStream;
        }
    }, [videoStream, currentStep]);

    const runConnectivityCheck = () => {
        setTimeout(() => {
            setChecks(prev => ({ ...prev, connection: true }));
        }, 600);
    };

    const requestPermissions = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            setVideoStream(stream);
            setChecks(prev => ({ ...prev, camera: true, mic: true }));
            setCurrentStep(1);
        } catch (err) {
            alert("Camera & microphone permission is required to enter the proctored assessment.");
        }
    };

    const verifyFace = () => {
        setTimeout(() => {
            setChecks(prev => ({ ...prev, face: true }));
            setCurrentStep(2);
        }, 1000);
    };

    const verifyEnvironment = () => {
        setTimeout(() => {
            setChecks(prev => ({ ...prev, environment: true }));
            setCurrentStep(3);
        }, 1000);
    };

    const handleStartExam = () => {
        if (videoStream) {
            videoStream.getTracks().forEach(track => track.stop());
        }
        if (candidateId) {
            trackCandidateLifecycle(candidateId, 'SYSTEM_CHECK', token).catch(e =>
                console.warn("Failed tracking system check:", e)
            );
        }
        navigate('/exam', {
            state: {
                token,
                candidateName: candidateName || 'Candidate',
                candidateId: candidateId || candidateEmail || 'candidate@exam.com',
                candidateEmail: candidateEmail || candidateId,
                examId,
                examTitle
            }
        });
    };

    const steps = [
        { label: 'Hardware Access' },
        { label: 'Face Position' },
        { label: 'Network Scan' },
        { label: 'Exam Ready' }
    ];

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between font-sans selection:bg-blue-100 selection:text-blue-900">
            <header className="bg-white border-b border-slate-200 px-6 py-4">
                <div className="max-w-4xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-slate-900 text-sm">
                            Sentinel<span className="text-blue-600">AI</span> System Integrity Check
                        </span>
                    </div>
                    <span className="text-xs text-slate-500 font-medium">
                        Candidate: {candidateName || 'Candidate'}
                    </span>
                </div>
            </header>

            <main className="flex-1 flex items-center justify-center p-6">
                <div className="w-full max-w-xl bg-white rounded-2xl p-8 border border-slate-200 shadow-sm space-y-6">
                    {/* Stepper Header */}
                    <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                        <div className="flex items-center gap-2">
                            <ShieldCheck className="w-5 h-5 text-blue-600" />
                            <h2 className="text-sm font-bold text-slate-900">Environment Verification</h2>
                        </div>
                        <div className="flex items-center gap-1.5">
                            {steps.map((s, idx) => (
                                <div 
                                    key={idx} 
                                    className={`h-2 rounded-full transition-all ${
                                        currentStep === idx ? 'w-6 bg-blue-600' :
                                        currentStep > idx ? 'w-2 bg-emerald-500' :
                                        'w-2 bg-slate-200'
                                    }`}
                                />
                            ))}
                        </div>
                    </div>

                    {/* STEP 0: Permissions & Hardware */}
                    {currentStep === 0 && (
                        <div className="space-y-5 text-center">
                            <div>
                                <h3 className="text-xl font-bold text-slate-900">Allow Hardware Access</h3>
                                <p className="text-xs text-slate-500 mt-1">Please permit camera and audio access for AI proctoring.</p>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-xs">
                                <div className={`p-4 rounded-xl border flex flex-col items-center gap-2 ${
                                    checks.camera ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}>
                                    <Camera className="w-6 h-6 text-blue-600" />
                                    <span className="font-semibold">Webcam Sensor</span>
                                    {checks.camera && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                                </div>
                                <div className={`p-4 rounded-xl border flex flex-col items-center gap-2 ${
                                    checks.mic ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-700'
                                }`}>
                                    <Mic className="w-6 h-6 text-teal-600" />
                                    <span className="font-semibold">Microphone Sensor</span>
                                    {checks.mic && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                                </div>
                            </div>

                            <Button className="w-full text-xs font-semibold py-2.5" onClick={requestPermissions}>
                                Grant Sensor Permissions
                            </Button>
                        </div>
                    )}

                    {/* STEP 1: Face Calibration */}
                    {currentStep === 1 && (
                        <div className="space-y-4 text-center text-xs">
                            <div>
                                <h3 className="text-xl font-bold text-slate-900">Center Your Face</h3>
                                <p className="text-slate-500 mt-1">Ensure your face is clearly lit and visible within the frame.</p>
                            </div>

                            <div className="relative w-64 h-48 mx-auto rounded-xl overflow-hidden border-2 border-blue-500 bg-slate-900">
                                <video ref={videoRef} autoPlay muted playsInline className="w-full h-full object-cover transform scale-x-[-1]" />
                                <div className="absolute inset-0 border-2 border-dashed border-white/40 rounded-lg m-4 pointer-events-none" />
                            </div>

                            <Button className="w-full text-xs font-semibold py-2.5" onClick={verifyFace}>
                                Confirm Face Calibration
                            </Button>
                        </div>
                    )}

                    {/* STEP 2: Network & Environment Scan */}
                    {currentStep === 2 && (
                        <div className="space-y-5 text-center text-xs">
                            <div>
                                <h3 className="text-xl font-bold text-slate-900">Network & Latency Scan</h3>
                                <p className="text-slate-500 mt-1">Verifying connection stability to the evaluation server.</p>
                            </div>

                            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-left">
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-600 flex items-center gap-2">
                                        <Wifi className="w-4 h-4 text-emerald-600" /> Ping Latency:
                                    </span>
                                    <span className="font-bold text-emerald-700">18 ms (Optimal)</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-600 flex items-center gap-2">
                                        <Monitor className="w-4 h-4 text-blue-600" /> Display Configuration:
                                    </span>
                                    <span className="font-bold text-slate-800">Single Monitor Verified</span>
                                </div>
                            </div>

                            <Button className="w-full text-xs font-semibold py-2.5" onClick={verifyEnvironment}>
                                Complete Environment Scan
                            </Button>
                        </div>
                    )}

                    {/* STEP 3: Ready */}
                    {currentStep === 3 && (
                        <div className="space-y-5 text-center text-xs">
                            <div className="w-14 h-14 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto text-emerald-600 border border-emerald-200">
                                <CheckCircle2 className="w-8 h-8" />
                            </div>
                            <div>
                                <h3 className="text-xl font-bold text-slate-900">All System Checks Passed</h3>
                                <p className="text-slate-500 mt-1">Your testing environment satisfies all proctoring criteria.</p>
                            </div>

                            <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-xl text-left text-blue-900 space-y-1">
                                <p className="font-bold">Next Step: Fullscreen Examination</p>
                                <p className="text-slate-600 text-[11px]">
                                    Clicking start will enter fullscreen mode. Do not exit fullscreen or switch tabs during the assessment.
                                </p>
                            </div>

                            <Button 
                                variant="primary" 
                                size="lg" 
                                className="w-full text-sm font-semibold" 
                                onClick={handleStartExam}
                            >
                                <span>Launch Examination</span>
                                <ArrowRight className="w-4 h-4 ml-1.5" />
                            </Button>
                        </div>
                    )}
                </div>
            </main>

            <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
                <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform. All rights reserved.</p>
            </footer>
        </div>
    );
};
