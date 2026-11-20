import React, { useState } from 'react';
import { Settings, Save, ShieldCheck, Mail, DollarSign, Database, CheckCircle2 } from 'lucide-react';
import { GlobalSystemConfig } from '../../../types';
import { adminPlatformService } from '../../../services/adminPlatformService';

interface PlatformSettingsTabProps {
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const PlatformSettingsTab: React.FC<PlatformSettingsTabProps> = ({ showToast }) => {
  const [config, setConfig] = useState<GlobalSystemConfig>(adminPlatformService.getGlobalConfig());
  const [saving, setSaving] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    adminPlatformService.updateGlobalConfig(config);
    showToast('Global platform settings updated and persisted!', 'success');
    setSaving(false);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 text-xs max-w-4xl">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
        <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center gap-2">
          <Settings className="w-4 h-4 text-blue-600" />
          <span>Global Governance & Registration Parameters</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="font-semibold text-slate-700 block mb-1">Default Trial Period (Days)</label>
            <input
              type="number"
              value={config.defaultTrialDays}
              onChange={e => setConfig({ ...config, defaultTrialDays: parseInt(e.target.value, 10) || 14 })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Grace Period Days (Overdue Invoices)</label>
            <input
              type="number"
              value={config.defaultGracePeriodDays}
              onChange={e => setConfig({ ...config, defaultGracePeriodDays: parseInt(e.target.value, 10) || 7 })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Goods & Services Tax Rate (%)</label>
            <input
              type="number"
              value={config.gstRatePercentage}
              onChange={e => setConfig({ ...config, gstRatePercentage: parseFloat(e.target.value) || 18 })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-700 block mb-1">Official Support Contact Email</label>
            <input
              type="email"
              value={config.supportContactEmail}
              onChange={e => setConfig({ ...config, supportContactEmail: e.target.value })}
              className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900"
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <label className="flex items-center gap-2.5 cursor-pointer font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={config.publicRegistrationAllowed}
              onChange={e => setConfig({ ...config, publicRegistrationAllowed: e.target.checked })}
              className="rounded text-blue-600"
            />
            <span>Allow Self-Service Organization Registration at /register</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={config.dualApprovalRequiredForCritical}
              onChange={e => setConfig({ ...config, dualApprovalRequiredForCritical: e.target.checked })}
              className="rounded text-blue-600"
            />
            <span>Require Dual Administrative Confirmation for Critical Emergency Overrides</span>
          </label>

          <label className="flex items-center gap-2.5 cursor-pointer font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={config.gdprConsentRequired}
              onChange={e => setConfig({ ...config, gdprConsentRequired: e.target.checked })}
              className="rounded text-blue-600"
            />
            <span>Mandatory DPDP & GDPR Candidate Consent Disclosure on Assessment Entry</span>
          </label>
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-xs flex items-center gap-2 shadow-xs transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Persisting Parameters...' : 'Save Global System Parameters'}</span>
          </button>
        </div>
      </div>
    </form>
  );
};

export default PlatformSettingsTab;
