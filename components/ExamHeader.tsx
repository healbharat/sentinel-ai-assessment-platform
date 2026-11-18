import React from 'react';
import { Timer, ShieldCheck, AlertCircle } from 'lucide-react';

interface ExamHeaderProps {
  title: string;
  timeLeft: number;
  cheatScore: number;
}

export const ExamHeader: React.FC<ExamHeaderProps> = ({ title, timeLeft, cheatScore }) => {
  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 z-50 sticky top-0 shadow-xs">
      <div className="flex items-center gap-3">
        <div className="h-8 w-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-sm">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xs font-bold text-slate-900 leading-tight">{title}</h1>
          <p className="text-[10px] text-slate-500">Sentinel Secure Examination Session</p>
        </div>
      </div>

      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2 bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
          <Timer className="w-3.5 h-3.5 text-slate-500" />
          <span className={`font-mono text-xs font-bold ${timeLeft < 300 ? 'text-red-600 animate-pulse' : 'text-slate-800'}`}>
            {formatTime(timeLeft)}
          </span>
        </div>

        <div className="flex items-center gap-2" title="Real-time Proctoring Integrity">
          <ShieldCheck className={`w-4 h-4 ${cheatScore > 40 ? 'text-amber-500' : 'text-emerald-600'}`} />
          <div className="flex flex-col">
            <span className="text-[9px] uppercase text-slate-400 font-bold tracking-wider">Integrity</span>
            <div className="w-20 h-1.5 bg-slate-200 rounded-full overflow-hidden">
               <div 
                 className={`h-full transition-all duration-300 ${cheatScore > 40 ? 'bg-amber-500' : 'bg-emerald-600'}`} 
                 style={{ width: `${Math.max(10, 100 - cheatScore)}%` }}
               />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
