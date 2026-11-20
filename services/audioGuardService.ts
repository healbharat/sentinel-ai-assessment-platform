// audioGuardService.ts
// Real-time Audio Stream Monitoring & Persistent Noise/Speech Detection
// Sentinel Secure Exam Engine 4.0

import { ExamSecurityIncident } from '../types';

export type AudioAlertCallback = (event: Omit<ExamSecurityIncident, 'incidentId' | 'attemptId' | 'candidateId' | 'organizationId' | 'timestamp'> & { message: string }) => void;

class AudioGuardService {
    private audioContext: AudioContext | null = null;
    private analyser: AnalyserNode | null = null;
    private mediaStreamSource: MediaStreamAudioSourceNode | null = null;
    private animationFrameId: number | null = null;
    private isMonitoring: boolean = false;
    private onAlert: AudioAlertCallback | null = null;
    private consecutiveLoudFrames: number = 0;
    private lastAlertTime: number = 0;
    private alertCooldownMs: number = 15000;

    /**
     * Start monitoring microphone audio volume and voice activity
     */
    start(stream: MediaStream, callback: AudioAlertCallback): void {
        if (typeof window === 'undefined' || !window.AudioContext) return;
        this.stop();
        this.onAlert = callback;

        try {
            const audioTracks = stream.getAudioTracks();
            if (audioTracks.length === 0) return;

            this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
            this.analyser = this.audioContext.createAnalyser();
            this.analyser.fftSize = 256;
            this.analyser.smoothingTimeConstant = 0.8;

            this.mediaStreamSource = this.audioContext.createMediaStreamSource(stream);
            this.mediaStreamSource.connect(this.analyser);
            this.isMonitoring = true;

            this.monitorAudioLoop();
        } catch (err) {
            console.warn('[AudioGuardService] Could not initialize Web Audio proctoring:', err);
        }
    }

    private monitorAudioLoop = (): void => {
        if (!this.isMonitoring || !this.analyser) return;

        const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(dataArray);

        // Calculate Root Mean Square (RMS) volume
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i] * dataArray[i];
        }
        const rms = Math.sqrt(sum / dataArray.length);

        // Threshold for elevated voice / speech volume (> 65 on 0-255 scale)
        if (rms > 65) {
            this.consecutiveLoudFrames++;
        } else {
            this.consecutiveLoudFrames = Math.max(0, this.consecutiveLoudFrames - 1);
        }

        const now = Date.now();
        // Sustained elevated audio across ~30 frames (~1.5 seconds)
        if (this.consecutiveLoudFrames >= 30 && (now - this.lastAlertTime > this.alertCooldownMs)) {
            this.lastAlertTime = now;
            this.consecutiveLoudFrames = 0;
            if (this.onAlert) {
                this.onAlert({
                    type: 'AUDIO_SPIKE',
                    severity: 'LOW',
                    category: 'AI_INFERRED_SUSPICION',
                    message: 'Elevated ambient audio or voice activity detected. Please ensure a quiet assessment environment.'
                });
            }
        }

        this.animationFrameId = requestAnimationFrame(this.monitorAudioLoop);
    };

    /**
     * Stop audio stream monitoring and release resources
     */
    stop(): void {
        this.isMonitoring = false;
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = null;
        }
        if (this.mediaStreamSource) {
            try { this.mediaStreamSource.disconnect(); } catch {}
            this.mediaStreamSource = null;
        }
        if (this.audioContext && this.audioContext.state !== 'closed') {
            try { this.audioContext.close(); } catch {}
            this.audioContext = null;
        }
        this.analyser = null;
        this.onAlert = null;
    }
}

export const audioGuardService = new AudioGuardService();
