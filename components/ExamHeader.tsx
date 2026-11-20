import React from 'react';
import { 
  Timer, 
  ShieldCheck, 
  AlertCircle, 
  CheckCircle2, 
  Loader2, 
  CloudOff, 
  RefreshCw, 
  Video, 
  User, 
  Laptop
} from 'lucide-react';
import { AutoSaveStatus } from '../types';

interface ExamHeaderProps {
  title: string;
  roundTitle?: string;
  roundIndex?: number;
  totalRounds?: number;
  candidateName?: string;
  candidateEmail?: string;
  timeLeft: number;
  cheatScore: number;
  saveStatus?: AutoSaveStatus;
  cameraActive?: boolean;
  isBuiltInCamera?: boolean;
  cameraLabel?: string;
  onFinishClick?: () => void;
  isSubmitting?: boolean;
}

export const ExamHeader: React.FC<ExamHeaderProps> = ({ 
  title, 
  roundTitle,
  roundIndex,
  totalRounds,
  candidateName,
  candidateEmail,
  timeLeft, 
  cheatScore,
  saveStatus = 'SAVED',
  cameraActive = true,
  isBuiltInCamera = true,
  cameraLabel,
  onFinishClick,
  isSubmitting = false
}) => {
  const formatTime = (seconds: number) => {
    if (seconds <= 0) return '00:00';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const renderSavePill = () => {
    switch (saveStatus) {
      case 'SAVING':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
            <span>Saving...</span>
          </div>
        );
      case 'OFFLINE_SAVED':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200" title="Offline. Changes saved locally to IndexedDB and will sync when reconnected.">
            <CloudOff className="w-3 h-3 text-amber-600" />
            <span>Offline — Saved Locally</span>
          </div>
        );
      case 'SYNCING':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <RefreshCw className="w-3 h-3 animate-spin text-indigo-600" />
            <span>Syncing Changes...</span>
          </div>
        );
      case 'ERROR':
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200" title="Auto-save failed. Retrying automatically.">
            <AlertCircle className="w-3 h-3 text-rose-600" />
            <span>Save Failed — Retrying</span>
          </div>
        );
      case 'SAVED':
      default:
        return (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200" title="All progress and drafts backed up securely to server.">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            <span>All Saved</span>
          </div>
        );
    }
  };

  const integrityLevel = cheatScore <= 15 ? 'HIGH' : cheatScore <= 45 ? 'MODERATE' : 'ELEVATED';

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-6 z-50 sticky top-0 shadow-xs">
      {/* Left: Branding & Assessment Title */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="h-9 w-9 bg-blue-600 rounded-xl flex items-center justify-center text-white font-bold shadow-xs shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[200px] sm:max-w-xs">{title}</h1>
            {roundTitle && (
              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                {roundIndex !== undefined && totalRounds ? `Round ${roundIndex + 1}/${totalRounds}: ` : ''}{roundTitle}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            <span>Sentinel Secure Exam Engine 4.0</span>
            {candidateName && (
              <>
                <span>•</span>
                <span className="font-medium text-slate-700 flex items-center gap-1 truncate">
                  <User className="w-2.5 h-2.5 text-slate-400" />
                  {candidateName}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Center: Live Auto-Save Pill */}
      <div className="hidden lg:flex items-center gap-2">
        {renderSavePill()}
        {cameraActive && (
          <div 
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-50 text-slate-700 border border-slate-200"
            title={cameraLabel || (isBuiltInCamera ? 'Integrated laptop camera verified' : 'Camera active')}
          >
            {isBuiltInCamera ? (
              <Laptop className="w-3 h-3 text-blue-600" />
            ) : (
              <Video className="w-3 h-3 text-emerald-600" />
            )}
            <span className="truncate max-w-[120px]">{isBuiltInCamera ? 'Built-in Cam' : 'Camera Live'}</span>
          </div>
        )}
      </div>

      {/* Right: Timer, Integrity, and Submit Action */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        {/* Countdown Timer */}
        <div 
          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border transition-colors ${
            timeLeft < 300 
              ? 'bg-rose-50 border-rose-200 text-rose-700 animate-pulse' 
              : timeLeft < 900
              ? 'bg-amber-50 border-amber-200 text-amber-800'
              : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}
          title="Server-authoritative assessment countdown"
        >
          <Timer className={`w-4 h-4 ${timeLeft < 300 ? 'text-rose-600' : 'text-slate-500'}`} />
          <span className="font-mono text-xs sm:text-sm font-bold tracking-tight">
            {formatTime(timeLeft)}
          </span>
        </div>

        {/* Proctoring Integrity Indicator */}
        <div 
          className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-100 bg-slate-50/50"
          title={`Proctoring Integrity: ${integrityLevel} (Cheat score: ${cheatScore}/100)`}
        >
          <ShieldCheck 
            className={`w-4 h-4 ${
              cheatScore > 45 ? 'text-rose-500' : cheatScore > 15 ? 'text-amber-500' : 'text-emerald-600'
            }`} 
          />
          <div className="flex flex-col">
            <span className="text-[9px] uppercase text-slate-400 font-bold tracking-wider">Integrity</span>
            <div className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all duration-300 ${
                  cheatScore > 45 ? 'bg-rose-500' : cheatScore > 15 ? 'bg-amber-500' : 'bg-emerald-600'
                }`} 
                style={{ width: `${Math.max(10, 100 - cheatScore)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Finish Button */}
        {onFinishClick && (
          <button
            type="button"
            onClick={onFinishClick}
            disabled={isSubmitting}
            className="px-3 sm:px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-all shadow-xs flex items-center gap-1.5"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Submitting...</span>
              </>
            ) : (
              <span>Submit Exam</span>
            )}
          </button>
        )}
      </div>
    </header>
  );
};
