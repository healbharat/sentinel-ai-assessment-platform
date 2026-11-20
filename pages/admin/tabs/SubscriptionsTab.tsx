import React, { useState } from 'react';
import { 
  Award, CheckCircle2, Clock, Edit2, Plus, 
  RotateCcw, ShieldCheck, Sparkles, AlertCircle, ArrowUpRight 
} from 'lucide-react';
import { SubscriptionPlanDef, OrganizationSubscription, OrganizationPlan } from '../../../types';
import { adminPlatformService } from '../../../services/adminPlatformService';

interface SubscriptionsTabProps {
  plans: SubscriptionPlanDef[];
  subscriptions: OrganizationSubscription[];
  onRefresh: () => void;
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const SubscriptionsTab: React.FC<SubscriptionsTabProps> = ({
  plans,
  subscriptions,
  onRefresh,
  showToast
}) => {
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlanDef | null>(null);

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlan) return;
    adminPlatformService.savePlan(editingPlan);
    showToast(`Plan ${editingPlan.name} updated successfully!`, 'success');
    setEditingPlan(null);
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Plan Catalogue Strip */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-600" />
              <span>Subscription Plan Configurations</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Configure commercial pricing tiers, assessment volumes, and AI feature entitlements.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {plans.map(plan => {
            const isInternal = plan.code === 'INTERNAL_UNLIMITED';
            return (
              <div 
                key={plan.id}
                className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between space-y-4 relative ${
                  isInternal ? 'border-purple-200 bg-purple-50/20' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isInternal ? 'bg-purple-100 text-purple-800' : 'bg-blue-50 text-blue-700'
                    }`}>
                      {plan.code}
                    </span>
                    <button
                      onClick={() => setEditingPlan({ ...plan })}
                      className="p-1 text-slate-400 hover:text-blue-600 rounded"
                      title="Edit Plan Entitlements"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <h4 className="font-bold text-slate-900 text-sm mt-2">{plan.name}</h4>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl font-bold text-slate-900">
                      {plan.monthlyPrice === 0 ? 'Free' : `₹${plan.monthlyPrice.toLocaleString()}`}
                    </span>
                    {plan.monthlyPrice > 0 && <span className="text-[10px] text-slate-400">/ month</span>}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{plan.description}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-600">
                  <div className="flex justify-between">
                    <span>Assessments:</span>
                    <span className="font-bold text-slate-800">{isInternal ? 'Unlimited' : plan.assessmentLimit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Candidates:</span>
                    <span className="font-bold text-slate-800">{isInternal ? 'Unlimited' : plan.candidateLimit}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Staff Seats:</span>
                    <span className="font-bold text-slate-800">{isInternal ? 'Unlimited' : plan.staffSeats}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>AI Questions:</span>
                    <span className="font-bold text-slate-800">{isInternal ? 'Unlimited' : plan.aiQuestionQuota}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>AI Proctoring:</span>
                    <span className={`font-bold ${plan.liveProctoring ? 'text-emerald-600' : 'text-slate-400'}`}>
                      {plan.liveProctoring ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Subscriptions Registry */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Organization Subscriptions ({subscriptions.length})
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Plan Tier</th>
                <th className="py-3 px-4">Billing Cycle</th>
                <th className="py-3 px-4">Subscription Status</th>
                <th className="py-3 px-4">Renewal Date</th>
                <th className="py-3 px-4 text-right">Settled Volume</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subscriptions.map(sub => (
                <tr key={sub.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3 px-4 font-bold text-slate-900">
                    {sub.organizationName}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {sub.planCode}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-600 capitalize">
                    {sub.billingCycle.toLowerCase()}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {sub.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {new Date(sub.renewalDate).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 text-right font-bold text-slate-900">
                    ₹{sub.totalPaid.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Plan Modal */}
      {editingPlan && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSavePlan} className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 text-xs animate-in fade-in">
            <h3 className="font-bold text-sm text-slate-900">
              Edit Plan Entitlements: {editingPlan.name}
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Monthly Price (INR)</label>
                <input
                  type="number"
                  value={editingPlan.monthlyPrice}
                  onChange={e => setEditingPlan({ ...editingPlan, monthlyPrice: parseInt(e.target.value, 10) || 0 })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Annual Price (INR)</label>
                <input
                  type="number"
                  value={editingPlan.annualPrice}
                  onChange={e => setEditingPlan({ ...editingPlan, annualPrice: parseInt(e.target.value, 10) || 0 })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Monthly Assessment Limit</label>
                <input
                  type="number"
                  value={editingPlan.assessmentLimit}
                  onChange={e => setEditingPlan({ ...editingPlan, assessmentLimit: parseInt(e.target.value, 10) || 0 })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Monthly Candidate Limit</label>
                <input
                  type="number"
                  value={editingPlan.candidateLimit}
                  onChange={e => setEditingPlan({ ...editingPlan, candidateLimit: parseInt(e.target.value, 10) || 0 })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Staff Seats</label>
                <input
                  type="number"
                  value={editingPlan.staffSeats}
                  onChange={e => setEditingPlan({ ...editingPlan, staffSeats: parseInt(e.target.value, 10) || 0 })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">AI Question Generation Quota</label>
                <input
                  type="number"
                  value={editingPlan.aiQuestionQuota}
                  onChange={e => setEditingPlan({ ...editingPlan, aiQuestionQuota: parseInt(e.target.value, 10) || 0 })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={editingPlan.liveProctoring}
                  onChange={e => setEditingPlan({ ...editingPlan, liveProctoring: e.target.checked })}
                  className="rounded text-blue-600"
                />
                <span>Include VisionGuard Live AI Proctoring</span>
              </label>
            </div>

            <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingPlan(null)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs"
              >
                Save Entitlements
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default SubscriptionsTab;
