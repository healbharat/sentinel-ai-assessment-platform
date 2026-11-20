import React, { useState, useMemo } from 'react';
import { 
  DollarSign, Download, CheckCircle2, AlertCircle, 
  Clock, ArrowUpRight, FileText, CreditCard, RotateCcw, X 
} from 'lucide-react';
import { PlatformInvoice } from '../../../types';
import { adminPlatformService } from '../../../services/adminPlatformService';

interface BillingFinanceTabProps {
  invoices: PlatformInvoice[];
  onRefresh: () => void;
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const BillingFinanceTab: React.FC<BillingFinanceTabProps> = ({
  invoices,
  onRefresh,
  showToast
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Revenue Metrics
  const metrics = useMemo(() => {
    const paid = invoices.filter(i => i.status === 'PAID');
    const totalRevenue = paid.reduce((sum, i) => sum + i.totalAmount, 0);
    const mrr = paid.reduce((sum, i) => sum + i.amount, 0);
    const arr = mrr * 12;
    const overdue = invoices.filter(i => i.status === 'OVERDUE');
    const pending = invoices.filter(i => i.status === 'PENDING');

    return {
      totalRevenue,
      mrr,
      arr,
      paidCount: paid.length,
      overdueCount: overdue.length,
      pendingCount: pending.length
    };
  }, [invoices]);

  const filteredInvoices = invoices.filter(i => {
    const q = search.toLowerCase();
    const matchSearch = search === '' || 
      i.invoiceNumber.toLowerCase().includes(q) ||
      i.organizationName.toLowerCase().includes(q) ||
      (i.paymentReference && i.paymentReference.toLowerCase().includes(q));

    const matchStatus = statusFilter === 'ALL' || i.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const handleMarkPaid = (inv: PlatformInvoice) => {
    const updated: PlatformInvoice = {
      ...inv,
      status: 'PAID',
      paidAt: new Date().toISOString(),
      paymentReference: inv.paymentReference || 'MANUAL-ADMIN-' + Date.now().toString(36)
    };
    adminPlatformService.saveInvoice(updated);
    showToast(`Invoice ${inv.invoiceNumber} marked as settled!`, 'success');
    onRefresh();
  };

  const handleProcessRefund = (inv: PlatformInvoice) => {
    if (window.confirm(`Issue refund for ${inv.invoiceNumber} (₹${inv.totalAmount.toLocaleString()})?`)) {
      const updated: PlatformInvoice = {
        ...inv,
        status: 'REFUNDED'
      };
      adminPlatformService.saveInvoice(updated);
      showToast(`Refund logged for ${inv.invoiceNumber}.`, 'info');
      onRefresh();
    }
  };

  const handleExportCSV = () => {
    const headers = ["Invoice #", "Organization", "Plan", "Base Amount", "GST Tax (18%)", "Total Amount", "Status", "Billing Date", "Paid At", "Payment Ref"];
    const rows = invoices.map(i => [
      `"${i.invoiceNumber}"`,
      `"${i.organizationName}"`,
      `"${i.planCode}"`,
      `"${i.amount}"`,
      `"${i.taxAmount}"`,
      `"${i.totalAmount}"`,
      `"${i.status}"`,
      `"${new Date(i.billingDate).toLocaleDateString()}"`,
      `"${i.paidAt ? new Date(i.paidAt).toLocaleDateString() : '-'}"`,
      `"${i.paymentReference || '-'}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `sentinel_financial_invoices_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Financial records exported to CSV!", 'success');
  };

  return (
    <div className="space-y-6">
      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Monthly Recurring (MRR)</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">₹{metrics.mrr.toLocaleString()}</span>
            <span className="text-[11px] text-emerald-600 block mt-0.5 font-medium">+14.2% from prior period</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Annual Run Rate (ARR)</span>
            <span className="text-2xl font-bold text-teal-700 mt-1 block">₹{metrics.arr.toLocaleString()}</span>
            <span className="text-[11px] text-slate-400 block mt-0.5">Projected annual volume</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <TrendingUpIcon className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Paid Invoices</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">{metrics.paidCount}</span>
            <span className="text-[11px] text-emerald-600 block mt-0.5 font-medium">100% Settled Receipts</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Pending / Overdue</span>
            <span className="text-2xl font-bold text-amber-700 mt-1 block">{metrics.pendingCount + metrics.overdueCount}</span>
            <span className="text-[11px] text-amber-600 block mt-0.5 font-medium">In grace period</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter & Export Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by invoice number, organization, or payment reference..."
          className="w-full md:w-80 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 font-semibold text-slate-700"
          >
            <option value="ALL">All Invoice Statuses</option>
            <option value="PAID">Paid / Settled</option>
            <option value="PENDING">Pending Payment</option>
            <option value="OVERDUE">Overdue</option>
            <option value="REFUNDED">Refunded</option>
          </select>

          <button
            onClick={handleExportCSV}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Export Financials
          </button>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Invoices & Payment Transactions ({filteredInvoices.length})
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Organization</th>
                <th className="py-3 px-4">Plan</th>
                <th className="py-3 px-4">Amount & Tax</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Billing Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredInvoices.map(inv => (
                <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3 px-4 font-mono font-bold text-slate-900">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-800">
                    {inv.organizationName}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">
                      {inv.planCode}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-bold text-slate-900 block">₹{inv.totalAmount.toLocaleString()}</span>
                    <span className="text-[10px] text-slate-400">Base: ₹{inv.amount.toLocaleString()} + GST (18%)</span>
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      inv.status === 'PAID' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                      inv.status === 'PENDING' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                      inv.status === 'REFUNDED' ? 'bg-purple-50 text-purple-700 border border-purple-200' :
                      'bg-red-50 text-red-700 border border-red-200'
                    }`}>
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {new Date(inv.billingDate).toLocaleDateString()}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {inv.status === 'PENDING' && (
                        <button
                          onClick={() => handleMarkPaid(inv)}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded text-[11px]"
                        >
                          Mark Paid
                        </button>
                      )}

                      {inv.status === 'PAID' && (
                        <button
                          onClick={() => handleProcessRefund(inv)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-[11px]"
                        >
                          Refund
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// Mini Trending Up Icon helper
const TrendingUpIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
  </svg>
);

export default BillingFinanceTab;
