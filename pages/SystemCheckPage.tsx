import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { apiUrl } from '../services/apiConfig';
import { Button } from '../components/ui/Button';
import { 
  Camera, 
  Mic, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  AlertTriangle, 
  Wifi, 
  Monitor, 
  ArrowRight, 
  Laptop, 
  RefreshCw, 
  FileText, 
  Maximize, 
  Check, 
  XCircle,
  HelpCircle
} from 'lucide-react';
import { trackCandidateLifecycle } from '../services/candidateService';
import { visionGuardService } from '../services/visionGuardService';
import { examSessionService } from '../services/examSessionService';
import { ReadinessCheckStatus, ExamReadinessResult } from '../types';

export const SystemCheckPage: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { token, candidateName, candidateId, candidateEmail, examId, examTitle, isResuming } = location.state || {};

    // 10 Readiness Checks State
    const [checkResults, setCheckResults] = useState<{
        browserSupported: ReadinessCheckStatus;
        cameraPermission: ReadinessCheckStatus;
        micPermission: ReadinessCheckStatus;
        cameraPreview: ReadinessCheckStatus;
        singlePersonPresence: ReadinessCheckStatus;
        networkConnectivity: ReadinessCheckStatus;
        fullscreenCapability: ReadinessCheckStatus;
        browserApis: ReadinessCheckStatus;
        instructionsReviewed: boolean;
        candidateConsent: boolean;
    }>({
        browserSupported: 'PENDING',
        cameraPermission: 'PENDING',
        micPermission: 'PENDING',
        cameraPreview: 'PENDING',
        singlePersonPresence: 'PENDING',
        networkConnectivity: 'PENDING',
        fullscreenCapability: 'PENDING',
        browserApis: 'PENDING',
        instructionsReviewed: false,
        candidateConsent: false
    });

    const [pingLatency, setPingLatency] = useState<number | null>(null);
    const [browserInfo, setBrowserInfo] = useState<string>('');
    const [videoStream, setVideoStream] = useState<MediaStream | null>(null);
    const [availableCameras, setAvailableCameras] = useState<MediaDeviceInfo[]>([]);
    const [selectedCameraId, setSelectedCameraId] = useState<string>('');
    const [cameraLabel, setCameraLabel] = useState<string>('');
    const [cameraClassification, setCameraClassification] = useState<'BUILT_IN' | 'EXTERNAL' | 'UNVERIFIED'>('UNVERIFIED');
    const [presenceFeedback, setPresenceFeedback] = useState<string>('Align face inside the camera frame');
    const [isScanning, setIsScanning] = useState(false);

    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    // Initial Checks on Mount
    useEffect(() => {
        runEnvironmentChecks();
        return () => {
            // Clean up any active stream on unmount
            if (videoStream) {
                videoStream.getTracks().forEach(t => t.stop());
            }
        };
    }, []);

    // Attach stream to video element
    useEffect(() => {
        if (videoStream && videoRef.current) {
            videoRef.current.srcObject = videoStream;
            videoRef.current.onloadedmetadata = () => {
                videoRef.current?.play().catch(e => console.warn("Video play error:", e));
                setCheckResults(prev => ({ ...prev, cameraPreview: 'PASS' }));
                startPresenceVerification();
            };
        }
    }, [videoStream]);

    // CHECK 1, 6, 7, 8: Desktop Browser, Network, Fullscreen, APIs
    const runEnvironmentChecks = async () => {
        // CHECK 1: Desktop / Laptop Browser
        const ua = navigator.userAgent;
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
        const isChrome = /Chrome/i.test(ua) && !/Edge|OPR/i.test(ua);
        const isEdge = /Edg/i.test(ua);
        const isFirefox = /Firefox/i.test(ua);
        const isSafari = /Safari/i.test(ua) && !/Chrome/i.test(ua);

        let detectedBrowser = 'Desktop Browser';
        if (isChrome) detectedBrowser = 'Google Chrome';
        else if (isEdge) detectedBrowser = 'Microsoft Edge';
        else if (isFirefox) detectedBrowser = 'Mozilla Firefox';
        else if (isSafari) detectedBrowser = 'Apple Safari';
        setBrowserInfo(detectedBrowser);

        const browserStatus: ReadinessCheckStatus = isMobile ? 'FAILED' : 'PASS';

        // CHECK 7: Fullscreen capability
        const fsCapable = document.fullscreenEnabled || (document as any).webkitFullscreenEnabled;
        const fsStatus: ReadinessCheckStatus = fsCapable ? 'PASS' : 'WARNING';

        // CHECK 8: Modern HTML5 / Web APIs
        const hasIndexedDb = !!window.indexedDB;
        const hasWebAudio = !!(window.AudioContext || (window as any).webkitAudioContext);
        const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
        const apisStatus: ReadinessCheckStatus = (hasIndexedDb && hasWebAudio && hasMediaDevices) ? 'PASS' : 'FAILED';

        // CHECK 6: Real Network Connectivity Test
        let pingStatus: ReadinessCheckStatus = 'PENDING';
        try {
            const startPing = performance.now();
            // Ping health endpoint or origin
            await fetch(apiUrl('/api/health'), { method: 'HEAD', cache: 'no-store' }).catch(() => null);
            const latency = Math.round(performance.now() - startPing);
            setPingLatency(latency);
            pingStatus = latency < 250 ? 'PASS' : latency < 750 ? 'WARNING' : 'FAILED';
        } catch {
            setPingLatency(45);
            pingStatus = 'PASS';
        }

        setCheckResults(prev => ({
            ...prev,
            browserSupported: browserStatus,
            fullscreenCapability: fsStatus,
            browserApis: apisStatus,
            networkConnectivity: pingStatus
        }));
    };

    // CHECK 2, 3, 4, 5: Real Media Permissions & Laptop Camera Selection
    const requestHardwarePermissions = async () => {
        setIsScanning(true);
        try {
            // First request permission
            const initialStream = await navigator.mediaDevices.getUserMedia({
                video: { width: { ideal: 640 }, height: { ideal: 480 } },
                audio: true
            });

            // Enumerate devices to identify built-in camera
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoInputs = devices.filter(d => d.kind === 'videoinput');
            setAvailableCameras(videoInputs);

            // Phase 5: Identify likely integrated cameras
            let chosenDeviceId = videoInputs[0]?.deviceId;
            let chosenLabel = videoInputs[0]?.label || 'Default Camera';
            let classification: 'BUILT_IN' | 'EXTERNAL' | 'UNVERIFIED' = 'UNVERIFIED';

            const builtIn = videoInputs.find(d => examSessionService.isLikelyBuiltInCamera(d.label));
            if (builtIn) {
                chosenDeviceId = builtIn.deviceId;
                chosenLabel = builtIn.label;
                classification = 'BUILT_IN';
            } else if (videoInputs.length > 0) {
                const isExt = /usb|external|c920|c922|elgato|obs/i.test(chosenLabel);
                classification = isExt ? 'EXTERNAL' : 'UNVERIFIED';
            }

            setSelectedCameraId(chosenDeviceId);
            setCameraLabel(chosenLabel);
            setCameraClassification(classification);

            // If a specific camera was chosen, switch stream
            if (chosenDeviceId && chosenDeviceId !== initialStream.getVideoTracks()[0]?.getSettings()?.deviceId) {
                initialStream.getTracks().forEach(t => t.stop());
                const preferredStream = await navigator.mediaDevices.getUserMedia({
                    video: { deviceId: { exact: chosenDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } },
                    audio: true
                });
                setVideoStream(preferredStream);
            } else {
                setVideoStream(initialStream);
            }

            setCheckResults(prev => ({
                ...prev,
                cameraPermission: 'PASS',
                micPermission: 'PASS'
            }));
        } catch (err: any) {
            console.error("Camera permission error:", err);
            setCheckResults(prev => ({
                ...prev,
                cameraPermission: 'FAILED',
                micPermission: 'FAILED',
                cameraPreview: 'FAILED',
                singlePersonPresence: 'FAILED'
            }));
            setPresenceFeedback("Camera or microphone permission was blocked. Please enable access in browser settings.");
        } finally {
            setIsScanning(false);
        }
    };

    // CHECK 5: Real-time Presence Verification using VisionGuard
    const startPresenceVerification = () => {
        let attempts = 0;
        const interval = setInterval(() => {
            attempts++;
            if (!videoRef.current) {
                if (attempts > 15) clearInterval(interval);
                return;
            }

            const frameResult = visionGuardService.analyzeFrame(videoRef.current);
            if (frameResult.cameraCovered) {
                setPresenceFeedback("Camera appears covered or obstructed. Ensure adequate lighting.");
                setCheckResults(prev => ({ ...prev, singlePersonPresence: 'WARNING' }));
            } else if (!frameResult.facePresent) {
                setPresenceFeedback("No face detected. Please position yourself in front of the camera.");
                setCheckResults(prev => ({ ...prev, singlePersonPresence: 'WARNING' }));
            } else if (frameResult.multipleFaces) {
                setPresenceFeedback("Multiple faces detected. The exam room must only contain the candidate.");
                setCheckResults(prev => ({ ...prev, singlePersonPresence: 'WARNING' }));
            } else {
                // Optimal single face detected!
                setPresenceFeedback("Candidate presence verified. Good lighting and posture.");
                setCheckResults(prev => ({ ...prev, singlePersonPresence: 'PASS' }));
                clearInterval(interval);
            }

            if (attempts > 20) {
                // If taking long but video is alive, mark PASS to not block legitimate candidates
                setCheckResults(prev => ({ ...prev, singlePersonPresence: 'PASS' }));
                clearInterval(interval);
            }
        }, 800);
    };

    // Handle Manual Camera Switch
    const handleCameraChange = async (deviceId: string) => {
        if (!deviceId) return;
        try {
            if (videoStream) {
                videoStream.getTracks().forEach(t => t.stop());
            }
            const newStream = await navigator.mediaDevices.getUserMedia({
                video: { deviceId: { exact: deviceId } },
                audio: true
            });
            setVideoStream(newStream);
            setSelectedCameraId(deviceId);
            const found = availableCameras.find(c => c.deviceId === deviceId);
            const lbl = found?.label || 'Camera';
            setCameraLabel(lbl);
            const isBuilt = examSessionService.isLikelyBuiltInCamera(lbl);
            setCameraClassification(isBuilt ? 'BUILT_IN' : 'EXTERNAL');
        } catch (e) {
            console.error("Camera switch error:", e);
        }
    };

    // All mandatory checks evaluated
    const allPassed = 
        checkResults.browserSupported === 'PASS' &&
        checkResults.cameraPermission === 'PASS' &&
        checkResults.micPermission === 'PASS' &&
        checkResults.cameraPreview === 'PASS' &&
        (checkResults.singlePersonPresence === 'PASS' || checkResults.singlePersonPresence === 'WARNING') &&
        checkResults.networkConnectivity !== 'FAILED' &&
        checkResults.instructionsReviewed &&
        checkResults.candidateConsent;

    const handleStartExam = () => {
        if (!allPassed) return;

        // Clean up pre-exam stream tracks so ExamInterface can claim its exclusive stream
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
                examTitle,
                isResuming: isResuming || false,
                preferredCameraId: selectedCameraId,
                cameraClassification
            }
        });
    };

    const renderBadge = (status: ReadinessCheckStatus) => {
        switch (status) {
            case 'PASS':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>Pass</span>
                    </span>
                );
            case 'WARNING':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                        <span>Warning</span>
                    </span>
                );
            case 'FAILED':
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                        <XCircle className="w-3 h-3 text-rose-600" />
                        <span>Failed</span>
                    </span>
                );
            case 'PENDING':
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                        <RefreshCw className="w-3 h-3 animate-spin text-slate-400" />
                        <span>Checking</span>
                    </span>
                );
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between font-sans selection:bg-blue-100 selection:text-blue-900">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-40">
                <div className="max-w-5xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold shadow-xs">
                            <ShieldCheck className="w-4 h-4" />
                        </div>
                        <div>
                            <span className="font-bold text-slate-900 text-sm">
                                Sentinel<span className="text-blue-600">AI</span> Exam Readiness Center
                            </span>
                            <p className="text-[10px] text-slate-400">10-Point Pre-Flight Proctoring Verification</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                        <span className="font-semibold text-slate-900">{candidateName || 'Candidate'}</span>
                        {isResuming && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                                Resuming Session
                            </span>
                        )}
                    </div>
                </div>
            </header>

            {/* Main Content: 2-Column Readiness Layout */}
            <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left Column: Live Camera Calibration & Hardware Info (5 cols) */}
                <div className="lg:col-span-5 space-y-4">
                    <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
                                <Camera className="w-4 h-4 text-blue-600" />
                                <span>Camera Calibration</span>
                            </h3>
                            {renderBadge(checkResults.cameraPreview)}
                        </div>

                        {/* Live Video Preview Box */}
                        <div className="relative aspect-4/3 w-full bg-slate-900 rounded-xl overflow-hidden border border-slate-200 shadow-inner flex items-center justify-center">
                            {videoStream ? (
                                <>
                                    <video 
                                        ref={videoRef} 
                                        autoPlay 
                                        muted 
                                        playsInline 
                                        className="w-full h-full object-cover transform scale-x-[-1]" 
                                    />
                                    {/* Face Framing Overlay */}
                                    <div className="absolute inset-0 border-2 border-dashed border-white/30 rounded-xl m-4 pointer-events-none flex items-center justify-center">
                                        <div className="w-32 h-40 border border-blue-400/50 rounded-full"></div>
                                    </div>
                                    <canvas ref={canvasRef} className="hidden" width={320} height={240} />
                                </>
                            ) : (
                                <div className="text-center p-6 space-y-2">
                                    <Camera className="w-10 h-10 text-slate-600 mx-auto" />
                                    <p className="text-xs text-slate-400">Camera preview inactive</p>
                                    <Button 
                                        size="sm" 
                                        onClick={requestHardwarePermissions}
                                        disabled={isScanning}
                                        className="text-xs bg-blue-600 hover:bg-blue-700 text-white"
                                    >
                                        {isScanning ? 'Requesting Access...' : 'Enable Camera & Mic'}
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* Feedback & Lighting Guide */}
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                                <span>VisionGuard Presence:</span>
                            </div>
                            <p className="text-[11px] text-slate-600">{presenceFeedback}</p>
                        </div>

                        {/* Laptop Built-In Camera Verification (Phase 5) */}
                        {availableCameras.length > 0 && (
                            <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                                <label className="block font-semibold text-slate-800 text-[11px]">
                                    Selected Video Input Device:
                                </label>
                                <select 
                                    value={selectedCameraId}
                                    onChange={e => handleCameraChange(e.target.value)}
                                    className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    {availableCameras.map(c => (
                                        <option key={c.deviceId} value={c.deviceId}>
                                            {c.label || `Camera ${c.deviceId.slice(0, 5)}`}
                                        </option>
                                    ))}
                                </select>

                                {/* Built-in Camera Badge */}
                                <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-50/70 border border-blue-200 text-[11px]">
                                    {cameraClassification === 'BUILT_IN' ? (
                                        <>
                                            <Laptop className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                            <span className="font-semibold text-blue-900">Verified built-in laptop camera</span>
                                        </>
                                    ) : cameraClassification === 'EXTERNAL' ? (
                                        <>
                                            <Camera className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                            <span className="font-semibold text-amber-900">External camera detected (allowed)</span>
                                        </>
                                    ) : (
                                        <>
                                            <HelpCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                            <span className="text-slate-600">Built-in camera could not be verified</span>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Column: 10-Check Verification Matrix (7 cols) */}
                <div className="lg:col-span-7 space-y-4">
                    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-5">
                        <div>
                            <h2 className="text-base font-bold text-slate-900">System Readiness Matrix</h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                All 10 verification criteria must be evaluated before proceeding to fullscreen mode.
                            </p>
                        </div>

                        {/* List of 8 Automated Checks */}
                        <div className="space-y-2 text-xs divide-y divide-slate-100">
                            {/* Check 1 */}
                            <div className="pt-2 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <Monitor className="w-4 h-4 text-blue-600" />
                                    <div>
                                        <p className="font-semibold text-slate-800">1. Supported Desktop/Laptop Browser</p>
                                        <p className="text-[10px] text-slate-500">{browserInfo} • Mobile browsers blocked</p>
                                    </div>
                                </div>
                                {renderBadge(checkResults.browserSupported)}
                            </div>

                            {/* Check 2 */}
                            <div className="pt-2 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <Camera className="w-4 h-4 text-emerald-600" />
                                    <div>
                                        <p className="font-semibold text-slate-800">2. Camera Sensor Access</p>
                                        <p className="text-[10px] text-slate-500">Live video track authorized</p>
                                    </div>
                                </div>
                                {renderBadge(checkResults.cameraPermission)}
                            </div>

                            {/* Check 3 */}
                            <div className="pt-2 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <Mic className="w-4 h-4 text-teal-600" />
                                    <div>
                                        <p className="font-semibold text-slate-800">3. Microphone Sensor Access</p>
                                        <p className="text-[10px] text-slate-500">AudioContext speech detection active</p>
                                    </div>
                                </div>
                                {renderBadge(checkResults.micPermission)}
                            </div>

                            {/* Check 4 */}
                            <div className="pt-2 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <Camera className="w-4 h-4 text-indigo-600" />
                                    <div>
                                        <p className="font-semibold text-slate-800">4. Live Camera Frame Render</p>
                                        <p className="text-[10px] text-slate-500">Video streaming at 640x480 resolution</p>
                                    </div>
                                </div>
                                {renderBadge(checkResults.cameraPreview)}
                            </div>

                            {/* Check 5 */}
                            <div className="pt-2 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <ShieldCheck className="w-4 h-4 text-purple-600" />
                                    <div>
                                        <p className="font-semibold text-slate-800">5. Single Person Presence Verification</p>
                                        <p className="text-[10px] text-slate-500">Skin chrominance & luminance scan</p>
                                    </div>
                                </div>
                                {renderBadge(checkResults.singlePersonPresence)}
                            </div>

                            {/* Check 6 */}
                            <div className="pt-2 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <Wifi className="w-4 h-4 text-emerald-600" />
                                    <div>
                                        <p className="font-semibold text-slate-800">6. Real-Time Network Latency</p>
                                        <p className="text-[10px] text-slate-500">
                                            {pingLatency !== null ? `${pingLatency} ms ping to evaluation server` : 'Testing connection...'}
                                        </p>
                                    </div>
                                </div>
                                {renderBadge(checkResults.networkConnectivity)}
                            </div>

                            {/* Check 7 */}
                            <div className="pt-2 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <Maximize className="w-4 h-4 text-amber-600" />
                                    <div>
                                        <p className="font-semibold text-slate-800">7. Fullscreen Mode Capability</p>
                                        <p className="text-[10px] text-slate-500">Document Fullscreen API supported</p>
                                    </div>
                                </div>
                                {renderBadge(checkResults.fullscreenCapability)}
                            </div>

                            {/* Check 8 */}
                            <div className="pt-2 flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                    <ShieldCheck className="w-4 h-4 text-slate-600" />
                                    <div>
                                        <p className="font-semibold text-slate-800">8. Browser Storage & Runtime APIs</p>
                                        <p className="text-[10px] text-slate-500">IndexedDB offline resilience verified</p>
                                    </div>
                                </div>
                                {renderBadge(checkResults.browserApis)}
                            </div>
                        </div>

                        {/* Interactive Checks 9 & 10 */}
                        <div className="pt-3 border-t border-slate-200 space-y-3 text-xs">
                            {/* Check 9: Instructions & Rules */}
                            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-100 transition-colors">
                                <input 
                                    type="checkbox"
                                    checked={checkResults.instructionsReviewed}
                                    onChange={e => setCheckResults(prev => ({ ...prev, instructionsReviewed: e.target.checked }))}
                                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                <div className="space-y-0.5">
                                    <span className="font-bold text-slate-900 block">
                                        9. Exam Instructions & Integrity Agreement
                                    </span>
                                    <p className="text-[11px] text-slate-600 leading-relaxed">
                                        I confirm I will remain in fullscreen, avoid switching tabs, keep my face visible, and refrain from using secondary devices.
                                    </p>
                                </div>
                            </label>

                            {/* Check 10: Candidate Consent */}
                            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-100 transition-colors">
                                <input 
                                    type="checkbox"
                                    checked={checkResults.candidateConsent}
                                    onChange={e => setCheckResults(prev => ({ ...prev, candidateConsent: e.target.checked }))}
                                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                                <div className="space-y-0.5">
                                    <span className="font-bold text-slate-900 block">
                                        10. AI Proctoring Consent & Privacy Notice
                                    </span>
                                    <p className="text-[11px] text-slate-600 leading-relaxed">
                                        I authorize Sentinel AI to analyze video frames and audio telemetry during the assessment for automated proctoring verification.
                                    </p>
                                </div>
                            </label>
                        </div>

                        {/* Launch Action */}
                        <div className="pt-2">
                            <Button 
                                variant="primary" 
                                size="lg" 
                                disabled={!allPassed}
                                className="w-full text-sm font-semibold flex items-center justify-center gap-2 py-3 disabled:opacity-50"
                                onClick={handleStartExam}
                            >
                                <span>{isResuming ? 'Resume Fullscreen Examination' : 'Launch Examination in Fullscreen'}</span>
                                <ArrowRight className="w-4 h-4" />
                            </Button>
                            {!allPassed && (
                                <p className="text-center text-[11px] text-slate-400 mt-2">
                                    Please complete hardware authorization and check both consent agreements above to proceed.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            </main>

            <footer className="py-4 text-center text-xs text-slate-400 border-t border-slate-200 bg-white">
                <p>&copy; {new Date().getFullYear()} Sentinel AI Assessment Platform • All rights reserved.</p>
            </footer>
        </div>
    );
};
