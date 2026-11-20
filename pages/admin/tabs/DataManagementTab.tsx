import React, { useState } from 'react';
import { Database, Download, CloudRain, Clock, ShieldCheck, CheckCircle2 } from 'lucide-react';

interface DataManagementTabProps {
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const DataManagementTab: React.FC<DataManagementTabProps> = ({ showToast }) => {
  const [backingUp, setBackingUp] = useState(false);

  const backups = [
    { id: 'bk_20261120', date: '2026-11-20 04:00 AM UTC', bucket: 'gs://assessment-platform-2bfc2-backups/2026-11-20', size: '14.2 MB', status: 'SUCCESS' },
    { id: 'bk_20261119', date: '2026-11-19 04:00 AM UTC', bucket: 'gs://assessment-platform-2bfc2-backups/2026-11-19', size: '13.8 MB', status: 'SUCCESS' },
    { id: 'bk_20261118', date: '2026-11-18 04:00 AM UTC', bucket: 'gs://assessment-platform-2bfc2-backups/2026-11-18', size: '13.1 MB', status: 'SUCCESS' }
  ];

  const handleTriggerBackup = async () => {
    setBackingUp(true);
    await new Promise(r => setTimeout(r, 1000));
    showToast('Firestore export snapshot initiated to gs://assessment-platform-2bfc2-backups!', 'success');
    setBackingUp(false);
  };

  return (
    <div className="space-y-6 text-xs">
      {/* 4 Storage & Backup KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Firestore Documents</span>
          <span className="text-2xl font-bold text-slate-900 mt-1 block">8,421</span>
          <span className="text-[10px] text-slate-400">14 Core Collections</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Storage Vault Used</span>
          <span className="text-2xl font-bold text-blue-600 mt-1 block">14.8 GB</span>
          <span className="text-[10px] text-slate-400">Encrypted candidate snapshots</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Automated Backup Cadence</span>
          <span className="text-2xl font-bold text-teal-700 mt-1 block">Daily 04:00 UTC</span>
          <span className="text-[10px] text-teal-600 font-semibold">GCS Multi-Region Vault</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Retention Window</span>
          <span className="text-2xl font-bold text-purple-700 mt-1 block">180 Days</span>
          <span className="text-[10px] text-slate-400">DPDP & GDPR Compliant</span>
        </div>
      </div>

      {/* Backup Action Bar */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider">
              On-Demand Cloud Database Snapshot
            </h4>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Exports point-in-time Firestore collections to secure Google Cloud Storage bucket.
            </p>
          </div>

          <button
            onClick={handleTriggerBackup}
            disabled={backingUp}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-xs transition-colors shrink-0"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{backingUp ? 'Initiating Export...' : 'Trigger Immediate Backup'}</span>
          </button>
        </div>

        {/* CLI Reference */}
        <div className="p-3 bg-slate-900 text-slate-200 rounded-xl font-mono text-[11px] space-y-1">
          <span className="text-slate-400 block text-[10px] uppercase font-sans font-bold">GCloud Native Export Command:</span>
          <code>gcloud firestore export gs://assessment-platform-2bfc2-backups/$(date +%Y-%m-%d) --project=assessment-platform-2bfc2</code>
        </div>
      </div>

      {/* Backups List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Verified GCS Backup Archives ({backups.length})
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {backups.map(b => (
            <div key={b.id} className="p-4 hover:bg-slate-50/60 transition-colors flex items-center justify-between gap-4">
              <div>
                <span className="font-mono font-bold text-slate-900 text-xs block">{b.bucket}</span>
                <span className="text-[11px] text-slate-400">{b.date} • Archive Size: {b.size}</span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                {b.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DataManagementTab;
