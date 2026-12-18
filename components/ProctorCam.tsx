// ProctorCam.tsx
// Real-time AI Vision Proctoring, Built-in Camera Verification & Frame Analysis
// Sentinel Secure Exam Engine 4.0

import React, { useEffect, useRef, useState } from 'react';
import { Camera, AlertTriangle, Eye, ShieldCheck, Smartphone, EyeOff, Users, Laptop } from 'lucide-react';
import { visionGuardService, CameraDeviceInfo } from '../services/visionGuardService';
import { ExamSecurityIncident } from '../types';

export interface ProctorTelemetry {
  facePresent: boolean;
  phoneDetected: boolean;
  multipleFaces: boolean;
  cameraCovered: boolean;
  liveStatus: string;
  streamError: boolean;
}

interface ProctorCamProps {
  isActive: boolean;
  cheatScore: number;
  onIncident?: (incident: Omit<ExamSecurityIncident, 'incidentId' | 'attemptId' | 'candidateId' | 'organizationId' | 'timestamp'> & { message: string }) => void;
  onCameraReady?: (info: CameraDeviceInfo) => void;
  onTelemetry?: (telemetry: ProctorTelemetry) => void;
}

export const ProctorCam: React.FC<ProctorCamProps> = ({ 
  isActive, 
  cheatScore, 
  onIncident,
  onCameraReady,
  onTelemetry
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [streamError, setStreamError] = useState(false);
  const [cameraInfo, setCameraInfo] = useState<CameraDeviceInfo | null>(null);
  const [liveStatus, setLiveStatus] = useState<string>("Initializing VisionGuard...");
  const [phoneAlert, setPhoneAlert] = useState(false);
  const [facePresent, setFacePresent] = useState(true);

  // Initialize Camera Stream with Built-in Camera Policy
  useEffect(() => {
    let stream: MediaStream | null = null;
    let isMounted = true;

    if (isActive) {
      visionGuardService.getOptimizedMediaStream().then(({ stream: mediaStream, cameraInfo: info }) => {
        if (!isMounted) {
          mediaStream.getTracks().forEach(t => t.stop());
          return;
        }

        stream = mediaStream;
        if (info) {
          setCameraInfo(info);
          if (onCameraReady) onCameraReady(info);
        }

        if (videoRef.current) {
          videoRef.current.srcObject = mediaStream;
        }

        // Monitor camera track disconnection
        const videoTrack = mediaStream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            setStreamError(true);
            if (onIncident) {
              onIncident({
                type: 'CAMERA_DISCONNECTED',
                severity: 'HIGH',
                category: 'DETERMINISTIC_POLICY',
                message: 'Webcam feed was disconnected. Please reconnect your camera immediately.'
              });
            }
          };
        }
      }).catch(err => {
        console.error('[ProctorCam] Camera access failed:', err);
        if (isMounted) setStreamError(true);
      });
    }

    return () => {
      isMounted = false;
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [isActive]);

  // Real-Time Frame Processing Loop (Runs every 800ms)
  useEffect(() => {
    if (!isActive || streamError) return;

    const interval = setInterval(() => {
      if (videoRef.current && videoRef.current.readyState >= 2) {
        const result = visionGuardService.analyzeFrame(videoRef.current);

        setFacePresent(result.facePresent);
        setPhoneAlert(result.phoneDetected);

        // Update real status indicator
        let statusText = "VisionGuard Verified";
        if (result.phoneDetected) {
          statusText = "WARNING: Phone in Frame";
        } else if (!result.facePresent) {
          statusText = "Face Not Visible";
        } else if (result.multipleFaces) {
          statusText = "Multiple People Detected";
        } else if (result.cameraCovered) {
          statusText = "Camera Lens Covered";
        }
        setLiveStatus(statusText);

        if (onTelemetry) {
          onTelemetry({
            facePresent: result.facePresent,
            phoneDetected: result.phoneDetected,
            multipleFaces: result.multipleFaces,
            cameraCovered: result.cameraCovered,
            liveStatus: statusText,
            streamError: false
          });
        }

        // Trigger real incident alert if detected
        if (result.alert && onIncident) {
          onIncident(result.alert);
        }
      }
    }, 800);

    return () => clearInterval(interval);
  }, [isActive, streamError, onIncident]);

  const getBorderColor = () => {
    if (phoneAlert || cheatScore > 60) return 'border-red-500';
    if (!facePresent || cheatScore > 30) return 'border-amber-500';
    return 'border-emerald-500';
  };

    return (
    <div className={`relative w-full h-44 bg-slate-900 rounded-xl overflow-hidden border-2 shadow-md transition-colors ${getBorderColor()}`}>
      {streamError ? (
        <div className="flex flex-col items-center justify-center h-full text-white bg-slate-950 p-2 text-center">
          <Camera className="w-6 h-6 mb-1 text-red-500" />
          <span className="text-[11px] font-bold text-red-400">Camera Disconnected</span>
          <span className="text-[9px] text-slate-400 mt-0.5">Please reconnect video source</span>
        </div>
      ) : (
        <>
          <video 
            ref={videoRef} 
            autoPlay 
            muted 
            playsInline 
            className="w-full h-full object-cover transform scale-x-[-1]" 
          />

          {/* Top Status Badges */}
          <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between pointer-events-none">
            <div className="flex items-center gap-1 bg-slate-900/80 backdrop-blur-xs px-1.5 py-0.5 rounded text-[9px] text-emerald-400 font-medium">
              <Eye className="w-3 h-3 text-emerald-400" />
              <span>VisionGuard 4.0</span>
            </div>

            {cameraInfo?.isLikelyBuiltIn && (
              <div className="flex items-center gap-1 bg-blue-900/80 backdrop-blur-xs px-1.5 py-0.5 rounded text-[9px] text-blue-200 font-medium" title="Verified Integrated Camera">
                <Laptop className="w-3 h-3 text-blue-300" />
                <span>Built-in</span>
              </div>
            )}
          </div>

          {/* Bottom Live Diagnostic Bar */}
          <div className="absolute bottom-0 left-0 right-0 bg-slate-950/85 backdrop-blur-xs px-2 py-1 flex items-center justify-between text-[9px]">
            <div className="flex items-center gap-1.5 min-w-0">
              <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                phoneAlert ? 'bg-red-500 animate-ping' : 
                !facePresent ? 'bg-amber-400' : 'bg-emerald-400'
              }`} />
              <span className={`truncate font-semibold ${
                phoneAlert ? 'text-red-300' : 
                !facePresent ? 'text-amber-300' : 'text-slate-300'
              }`}>
                {liveStatus}
              </span>
            </div>

            {phoneAlert && (
              <Smartphone className="w-3.5 h-3.5 text-red-400 animate-bounce shrink-0" />
            )}
          </div>
        </>
      )}
    </div>
  );
};
