// ExamWarningModal.tsx
// Accessible, Non-Intrusive Security Warning Dialog for Sentinel Secure Exam Engine 4.0

import React from 'react';
import { AlertTriangle, Smartphone, Users, EyeOff, ShieldAlert, XCircle, Check } from 'lucide-react';
import { ExamSecurityIncident } from '../types';

interface ExamWarningModalProps {
    incident: ExamSecurityIncident | null;
    onAcknowledge: () => void;
}

export const ExamWarningModal: React.FC<ExamWarningModalProps> = ({ incident, onAcknowledge }) => {
    if (!incident) return null;

    const getIcon = () => {
        switch (incident.type) {
            case 'PHONE_DETECTED':
                return <Smartphone className="w-8 h-8 text-red-600 animate-bounce" />;
            case 'MULTIPLE_FACES':
                return <Users className="w-8 h-8 text-amber-600" />;
            case 'FACE_MISSING':
                return <EyeOff className="w-8 h-8 text-amber-600" />;
            case 'CAMERA_COVERED':
            case 'CAMERA_DISCONNECTED':
                return <XCircle className="w-8 h-8 text-red-600" />;
            default:
                return <AlertTriangle className="w-8 h-8 text-amber-600" />;
        }
    };

    const getTitle = () => {
        switch (incident.type) {
            case 'PHONE_DETECTED':
                return 'MOBILE PHONE DETECTED';
            case 'MULTIPLE_FACES':
                return 'UNAUTHORIZED PERSON DETECTED';
            case 'FACE_MISSING':
                return 'CANDIDATE FACE NOT VISIBLE';
            case 'TAB_SWITCH':
                return 'WINDOW FOCUS LOST';
            case 'FULLSCREEN_EXIT':
                return 'FULLSCREEN MODE EXITED';
            case 'CAMERA_COVERED':
                return 'CAMERA FEED OBSTRUCTED';
            default:
                return 'EXAM INTEGRITY ADVISORY';
        }
    };

    const getMessage = () => {
        switch (incident.type) {
            case 'PHONE_DETECTED':
                return 'A mobile phone was detected in front of the camera. Mobile phones and electronic devices are strictly prohibited during this examination. Please remove the device immediately.';
            case 'MULTIPLE_FACES':
                return 'Multiple faces were identified in your camera feed. You must complete this assessment alone without assistance from other individuals.';
            case 'FACE_MISSING':
                return 'Your face is not clearly visible in the camera frame. Please center your face towards the screen and ensure proper room lighting.';
            case 'TAB_SWITCH':
                return 'Navigating away from the examination window or switching tabs is monitored. Please remain on the active exam screen.';
            case 'FULLSCREEN_EXIT':
                return 'This assessment requires fullscreen mode. Please re-enter fullscreen to continue answering questions.';
            case 'CAMERA_COVERED':
                return 'Your camera lens appears obstructed or too dark. Please verify your camera view is clean and well-lit.';
            default:
                return 'An integrity policy event was recorded. Please adhere to the proctoring guidelines.';
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center mx-auto">
                    {getIcon()}
                </div>

                <div>
                    <span className="text-[10px] uppercase font-bold tracking-widest text-red-700 bg-red-50 px-2.5 py-0.5 rounded-full border border-red-200 inline-block mb-1.5">
                        Exam Security Warning
                    </span>
                    <h3 className="text-base font-bold text-slate-900">{getTitle()}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed mt-2">
                        {getMessage()}
                    </p>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-left text-[11px] text-slate-500 space-y-1">
                    <p className="font-semibold text-slate-700">Notice to Candidate:</p>
                    <p>
                        This incident has been securely recorded with a timestamp for administrator review. Your saved answers remain safe. Continuing compliance will avoid proctor escalation.
                    </p>
                </div>

                <button
                    onClick={onAcknowledge}
                    className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2"
                >
                    <Check className="w-4 h-4" />
                    <span>I Understand — Resume Assessment</span>
                </button>
            </div>
        </div>
    );
};
