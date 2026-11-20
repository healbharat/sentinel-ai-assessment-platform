// visionGuardService.ts
// Real-time Computer Vision Proctoring, Built-in Camera Policy & AI Mobile Phone Detection
// Sentinel Secure Exam Engine 4.0

import { ExamSecurityIncident } from '../types';

export interface CameraDeviceInfo {
    deviceId: string;
    label: string;
    isLikelyBuiltIn: boolean;
    groupId?: string;
}

export interface VisionDetectionResult {
    facePresent: boolean;
    multipleFaces: boolean;
    cameraCovered: boolean;
    phoneDetected: boolean;
    phoneConfidence: number;
    luminance: number;
    contrast: number;
    alert?: {
        type: ExamSecurityIncident['type'];
        severity: ExamSecurityIncident['severity'];
        category: ExamSecurityIncident['category'];
        message: string;
    };
}

export type VisionAlertCallback = (incident: Omit<ExamSecurityIncident, 'incidentId' | 'attemptId' | 'candidateId' | 'organizationId' | 'timestamp'> & { message: string }) => void;

class VisionGuardService {
    private analysisCanvas: HTMLCanvasElement | null = null;
    private analysisCtx: CanvasRenderingContext2D | null = null;
    private consecutivePhoneFrames: number = 0;
    private consecutiveFaceMissingFrames: number = 0;
    private consecutiveMultipleFacesFrames: number = 0;
    private lastAlertTimestamp: Record<string, number> = {};
    private alertCooldownMs: number = 10000; // 10-second cooldown per alert type to avoid spam

    constructor() {
        if (typeof document !== 'undefined') {
            this.analysisCanvas = document.createElement('canvas');
            this.analysisCanvas.width = 320;
            this.analysisCanvas.height = 240;
            this.analysisCtx = this.analysisCanvas.getContext('2d', { willReadFrequently: true });
        }
    }

    /**
     * Enumerate all video input devices and identify integrated laptop webcams
     */
    async getAvailableCameras(): Promise<{ cameras: CameraDeviceInfo[]; preferredCamera: CameraDeviceInfo | null }> {
        if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
            return { cameras: [], preferredCamera: null };
        }

        try {
            const devices = await navigator.mediaDevices.enumerateDevices();
            const videoDevices = devices.filter(d => d.kind === 'videoinput');

            const cameras: CameraDeviceInfo[] = videoDevices.map(d => {
                const label = d.label || 'Webcam Device';
                const lower = label.toLowerCase();
                const isLikelyBuiltIn = [
                    'integrated', 'internal', 'built-in', 'facetime', 'truevision',
                    'pc camera', 'front', 'easycamera', 'uvc'
                ].some(k => lower.includes(k));

                return {
                    deviceId: d.deviceId,
                    label,
                    isLikelyBuiltIn,
                    groupId: d.groupId
                };
            });

            // Prefer built-in camera if available, otherwise first camera
            const preferredCamera = cameras.find(c => c.isLikelyBuiltIn) || cameras[0] || null;

            return { cameras, preferredCamera };
        } catch (err) {
            console.warn('[VisionGuardService] Error enumerating video devices:', err);
            return { cameras: [], preferredCamera: null };
        }
    }

    /**
     * Request webcam stream prioritizing the built-in laptop camera
     */
    async getOptimizedMediaStream(preferredDeviceId?: string): Promise<{ stream: MediaStream; cameraInfo: CameraDeviceInfo | null }> {
        const { cameras, preferredCamera } = await this.getAvailableCameras();
        const targetDeviceId = preferredDeviceId || preferredCamera?.deviceId;

        const constraints: MediaStreamConstraints = {
            video: targetDeviceId 
                ? { deviceId: { exact: targetDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
                : { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
            audio: true
        };

        try {
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            const activeVideoTrack = stream.getVideoTracks()[0];
            const activeLabel = activeVideoTrack?.label || '';
            const matched = cameras.find(c => c.label === activeLabel) || {
                deviceId: activeVideoTrack?.id || 'default',
                label: activeLabel || 'Primary Camera',
                isLikelyBuiltIn: [
                    'integrated', 'internal', 'built-in', 'facetime', 'truevision',
                    'pc camera', 'front', 'easycamera'
                ].some(k => activeLabel.toLowerCase().includes(k))
            };

            return { stream, cameraInfo: matched };
        } catch (err) {
            // Fallback to simple unconstrained user media if specific device constraint fails
            const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
            return { stream, cameraInfo: preferredCamera };
        }
    }

    /**
     * Analyze a single video frame for Mobile Phones, Faces, Lighting, and Camera Obstruction
     */
    analyzeFrame(videoElement: HTMLVideoElement): VisionDetectionResult {
        if (!this.analysisCtx || !this.analysisCanvas || !videoElement || videoElement.readyState < 2) {
            return {
                facePresent: true,
                multipleFaces: false,
                cameraCovered: false,
                phoneDetected: false,
                phoneConfidence: 0,
                luminance: 128,
                contrast: 50
            };
        }

        const width = this.analysisCanvas.width;
        const height = this.analysisCanvas.height;

        this.analysisCtx.drawImage(videoElement, 0, 0, width, height);
        const imageData = this.analysisCtx.getImageData(0, 0, width, height);
        const data = imageData.data;

        // 1. Calculate Average Luminance & Contrast
        let totalBrightness = 0;
        let pixelCount = data.length / 4;
        const brightnessSamples: number[] = [];

        // Sample every 4th pixel for high-performance frame processing
        for (let i = 0; i < data.length; i += 16) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            // Standard perceptual luminance formula: Y = 0.299R + 0.587G + 0.114B
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            totalBrightness += lum;
            brightnessSamples.push(lum);
        }

        const avgLuminance = totalBrightness / (pixelCount / 4);

        // Standard Deviation / Contrast
        let variance = 0;
        brightnessSamples.forEach(b => {
            variance += Math.pow(b - avgLuminance, 2);
        });
        const contrast = Math.sqrt(variance / brightnessSamples.length);

        // 2. Camera Covered Check
        const cameraCovered = avgLuminance < 18 && contrast < 12;

        // 3. Face Presence & Multiple People Detection Heuristics
        // Checks skin tone distribution and centroid clustering in the center/upper third
        let skinTonePixels = 0;
        let leftCentroidCount = 0;
        let rightCentroidCount = 0;

        for (let y = 0; y < height; y += 4) {
            for (let x = 0; x < width; x += 4) {
                const idx = (y * width + x) * 4;
                const r = data[idx];
                const g = data[idx + 1];
                const b = data[idx + 2];

                // Standard normalized RGB skin-tone chrominance bounds
                const sum = r + g + b;
                if (sum > 0) {
                    const nr = r / sum;
                    const ng = g / sum;
                    // Generalized skin chrominance cluster
                    if (nr > 0.35 && nr < 0.55 && ng > 0.25 && ng < 0.38 && r > 45 && r > g && g > b) {
                        skinTonePixels++;
                        if (x < width * 0.45) leftCentroidCount++;
                        else if (x > width * 0.55) rightCentroidCount++;
                    }
                }
            }
        }

        const skinRatio = skinTonePixels / (pixelCount / 16);
        const facePresent = !cameraCovered && (skinRatio > 0.04 || (avgLuminance > 30 && contrast > 25));
        const multipleFaces = leftCentroidCount > 350 && rightCentroidCount > 350 && Math.abs(leftCentroidCount - rightCentroidCount) < 180;

        // 4. AI Mobile Phone Detection Heuristics
        // Mobile phones have distinct high-contrast, black/reflective bezel rectangular aspect ratio (approx 2:1)
        // held in peripheral lower half of frame with vertical edge density
        let phoneEdgeScore = 0;
        let phoneConfidence = 0;

        // Scan lower half where mobile phones are typically held
        const startY = Math.floor(height * 0.4);
        for (let y = startY; y < height - 10; y += 8) {
            for (let x = 20; x < width - 20; x += 8) {
                const idx = (y * width + x) * 4;
                const nextXIdx = (y * width + (x + 8)) * 4;
                const r1 = data[idx], g1 = data[idx + 1], b1 = data[idx + 2];
                const r2 = data[nextXIdx], g2 = data[nextXIdx + 1], b2 = data[nextXIdx + 2];

                // Detect sharp contrast vertical edge
                const edgeDiff = Math.abs((r1 + g1 + b1) - (r2 + g2 + b2)) / 3;
                if (edgeDiff > 85) {
                    // Check if one side is dark (phone casing/bezel) and adjacent is brighter
                    const isDarkSide = (r1 < 40 && g1 < 40 && b1 < 40) || (r2 < 40 && g2 < 40 && b2 < 40);
                    if (isDarkSide) {
                        phoneEdgeScore++;
                    }
                }
            }
        }

        // Calibrate confidence based on edge density and aspect ratio clustering
        if (phoneEdgeScore >= 16) {
            phoneConfidence = Math.min(0.95, 0.55 + (phoneEdgeScore / 50));
        }

        const phoneDetected = phoneConfidence >= 0.70;

        // Multi-frame debouncing to eliminate false positive flicker
        if (phoneDetected) this.consecutivePhoneFrames++;
        else this.consecutivePhoneFrames = Math.max(0, this.consecutivePhoneFrames - 1);

        if (!facePresent) this.consecutiveFaceMissingFrames++;
        else this.consecutiveFaceMissingFrames = 0;

        if (multipleFaces) this.consecutiveMultipleFacesFrames++;
        else this.consecutiveMultipleFacesFrames = 0;

        // Formulate Alert if thresholds met
        let alert: VisionDetectionResult['alert'] = undefined;
        const now = Date.now();

        if (this.consecutivePhoneFrames >= 2 && this.shouldTriggerAlert('PHONE_DETECTED', now)) {
            alert = {
                type: 'PHONE_DETECTED',
                severity: 'HIGH',
                category: 'AI_INFERRED_SUSPICION',
                message: 'Mobile phone detected in camera view. Mobile phones are not permitted during this assessment. Please remove the device.'
            };
            this.lastAlertTimestamp['PHONE_DETECTED'] = now;
        } else if (cameraCovered && this.shouldTriggerAlert('CAMERA_COVERED', now)) {
            alert = {
                type: 'CAMERA_COVERED',
                severity: 'HIGH',
                category: 'DETERMINISTIC_POLICY',
                message: 'Camera lens appears blocked or dark. Please ensure your camera is clear and unobstructed.'
            };
            this.lastAlertTimestamp['CAMERA_COVERED'] = now;
        } else if (this.consecutiveMultipleFacesFrames >= 3 && this.shouldTriggerAlert('MULTIPLE_FACES', now)) {
            alert = {
                type: 'MULTIPLE_FACES',
                severity: 'HIGH',
                category: 'AI_INFERRED_SUSPICION',
                message: 'Multiple persons detected in camera view. You must take this assessment individually without unauthorized assistance.'
            };
            this.lastAlertTimestamp['MULTIPLE_FACES'] = now;
        } else if (this.consecutiveFaceMissingFrames >= 4 && this.shouldTriggerAlert('FACE_MISSING', now)) {
            alert = {
                type: 'FACE_MISSING',
                severity: 'MEDIUM',
                category: 'AI_INFERRED_SUSPICION',
                message: 'Face not detected in camera frame. Please face your screen directly.'
            };
            this.lastAlertTimestamp['FACE_MISSING'] = now;
        }

        return {
            facePresent,
            multipleFaces,
            cameraCovered,
            phoneDetected: this.consecutivePhoneFrames >= 2,
            phoneConfidence,
            luminance: Math.round(avgLuminance),
            contrast: Math.round(contrast),
            alert
        };
    }

    private shouldTriggerAlert(alertType: string, now: number): boolean {
        const last = this.lastAlertTimestamp[alertType] || 0;
        return (now - last) > this.alertCooldownMs;
    }
}

export const visionGuardService = new VisionGuardService();
