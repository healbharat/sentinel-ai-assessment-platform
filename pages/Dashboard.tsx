import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db as dbService } from '../services/db';
import { db } from '../services/firebase';
import { collection, onSnapshot } from 'firebase/firestore';
import { Button } from '../components/ui/Button';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { UserRole } from '../types';
import { DEMO_EXAM_ID } from '../data/demoExam';
import {
  Users,
  BrainCircuit,
  TrendingUp,
  AlertTriangle,
  Search,
  Filter,
  Plus,
  Download,
  Trash2,
  FileText,
  Sheet,
  Star,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Lock,
  Clock,
  Play
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const DashboardCard: React.FC<{
  title: string;
  value: string;
  sub: string;
  icon: React.ReactNode;
  trend?: 'up' | 'down';
}> = ({ title, value, sub, icon, trend }) => (
  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-all">
    <div className="flex justify-between items-start">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
        <h3 className="text-2xl font-bold text-slate-900 mt-1 tracking-tight">{value}</h3>
      </div>
      <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg text-slate-700">
        {icon}
      </div>
    </div>
    <div className="mt-3 flex items-center text-xs">
      <span className={`font-semibold px-2 py-0.5 rounded ${trend === 'up' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
        }`}>
        {trend === 'up' ? '↑' : '↓'} {sub}
      </span>
      <span className="text-slate-400 ml-2">vs previous period</span>
    </div>
  </div>
);

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { settings } = useSettings();
  const [candidates, setCandidates] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [exams, setExams] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalCandidates: 0,
    avgScore: 0,
    avgCheatScore: 0,
    hiringVelocity: '0 Days',
    debugCounts: {
      candidates: 0,
      results: 0,
      applications: 0,
      users: 0,
      questions: 0
    }
  });

  const [funnelData, setFunnelData] = useState<any[]>([]);
  const [performanceData, setPerformanceData] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [searchFilter, setSearchFilter] = useState('');

  // Lock State Logic
  const [isLocked, setIsLocked] = useState(false);
  const [orgStatus, setOrgStatus] = useState<string>('');

  useEffect(() => {
    if (!user) return;

    if (user.organizationId) {
      const checkStatus = async () => {
        const org = await dbService.getOrganizationById(user.organizationId!);
        if (org && (org.status === 'PENDING_VERIFICATION' || org.status === 'PENDING_APPROVAL' || org.status === 'MORE_INFORMATION_REQUIRED' || org.status === 'SUSPENDED')) {
          if (user.role !== UserRole.SUPER_ADMIN) {
            setIsLocked(true);
            setOrgStatus(org.status.replace(/_/g, ' '));
          }
        } else {
          setIsLocked(false);
        }
      };

      checkStatus();
    }
  }, [user]);

  useEffect(() => {
    const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
    const orgId = user?.organizationId;

    const loadInitial = async () => {
      const cands = await dbService.getCandidates(orgId, isSuperAdmin);
      setCandidates(cands);
      setStats(prev => ({
        ...prev,
        totalCandidates: cands.length
      }));
    };
    loadInitial();

    const unsubResults = dbService.subscribeToResults((resList) => {
      setStats(prev => ({ ...prev, debugCounts: { ...prev.debugCounts, results: resList.length } }));
      setResults(resList);

      const totalScore = resList.reduce((acc, curr) => acc + (curr.score || 0), 0);
      const totalCheat = resList.reduce((acc, curr) => acc + (curr.cheatScore || 0), 0);
      const avgScore = resList.length ? Math.round(totalScore / resList.length) : 0;
      const avgCheat = resList.length ? (totalCheat / resList.length).toFixed(1) : '0';

      const totalMcq = resList.reduce((acc, curr) => acc + (curr.breakdown?.mcq || 0), 0);
      const totalCoding = resList.reduce((acc, curr) => acc + (curr.breakdown?.coding || 0), 0);
      const avgMcq = resList.length ? Math.round(totalMcq / resList.length) : 0;
      const avgCoding = resList.length ? Math.round(totalCoding / resList.length) : 0;

      setPerformanceData([
        { name: 'Technical', score: avgMcq },
        { name: 'Coding', score: avgCoding },
        { name: 'Overall', score: avgScore }
      ]);

      setStats(prev => ({
        ...prev,
        avgScore,
        avgCheatScore: Number(avgCheat)
      }));
    }, orgId, isSuperAdmin);

    const unsubCandidates = dbService.subscribeToCandidates((list) => {
      setStats(prev => ({ ...prev, debugCounts: { ...prev.debugCounts, candidates: list.length } }));
      setCandidates(list);
      setStats(prev => ({
        ...prev,
        totalCandidates: list.length
      }));
    }, orgId, isSuperAdmin);

    const unsubExams = dbService.subscribeToExams((examList) => {
      const sorted = [...examList].sort(
        (a: any, b: any) => new Date(b.updatedAt || b.createdAt || 0).getTime() - new Date(a.updatedAt || a.createdAt || 0).getTime()
      );
      setExams(sorted);
    }, orgId, isSuperAdmin);

    return () => {
      unsubResults();
      unsubCandidates();
      unsubExams();
    };
  }, [user]);

  useEffect(() => {
    const invited = candidates.length;
    const screened = candidates.filter(c => c.screeningStatus && c.screeningStatus !== 'PENDING').length;
    const assessed = results.length;
    const shortlisted = results.filter(r => r.status === 'Shortlisted' || r.status === 'Selected').length;
    const selected = results.filter(r => r.status === 'Selected').length;

    setFunnelData([
      { stage: 'Invited', count: invited },
      { stage: 'Screened', count: screened },
      { stage: 'Assessed', count: assessed },
      { stage: 'Shortlisted', count: shortlisted },
      { stage: 'Selected', count: selected }
    ]);
  }, [candidates, results]);

  const handleDeleteResult = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete the result for ${name}?`)) return;
    await dbService.deleteResult(id);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (!confirm(`Are you sure you want to delete ${selectedIds.length} items?`)) return;

    for (const id of selectedIds) {
      await dbService.deleteResult(id);
    }
    setSelectedIds([]);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === results.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(results.map(r => r.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(sid => sid !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleDownloadCSV = () => {
    const headers = ['Candidate Name', 'Email', 'Department', 'Score', 'Trust Score (Risk %)', 'Status', 'Completed Date'];
    const csvRows = results.map(r => {
      const row = [
        r.candidateName || 'Unknown',
        r.candidateEmail || r.candidateId || 'N/A',
        r.department || '--',
        r.score,
        r.cheatScore,
        r.status,
        new Date(r.completedAt).toLocaleString()
      ];
      return row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(',');
    });

    const csvContent = [headers.join(','), ...csvRows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `assessment_results_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadPDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Sentinel AI - Assessment Results Summary', 14, 20);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, 28);

    const tableColumn = ["Candidate", "Email", "Score", "Risk %", "Status", "Date"];
    const tableRows = results.map(r => [
      r.candidateName || 'Unknown',
      r.candidateEmail || 'N/A',
      r.score,
      `${r.cheatScore}%`,
      r.status,
      new Date(r.completedAt).toLocaleDateString()
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 35,
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235] },
    });

    doc.save(`assessment_report_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const onStartTest = () => {
    navigate('/exam', {
      state: {
        isDemoMode: true,
        examId: DEMO_EXAM_ID,
        candidateName: user?.name || 'Client Evaluator',
        candidateId: user?.email || 'demo@sentinel.ai',
        candidateEmail: user?.email || 'demo@sentinel.ai',
        organizationId: user?.organizationId || 'org_heal_bharat'
      }
    });
  };

  if (!user) return null;

  if (isLocked) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
          <div className="w-14 h-14 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-amber-200">
            <Lock className="w-6 h-6 text-amber-600" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-1">Workspace Under Review</h2>
          <p className="text-xs text-slate-500 mb-6">Your organization account is currently being verified by the Platform Super Admin.</p>
          <div className="bg-slate-50 rounded-xl p-4 text-left space-y-2 mb-6 border border-slate-200 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Status:</span>
              <span className="font-bold text-amber-700 uppercase">{orgStatus}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Estimated Review Time:</span>
              <span className="font-semibold text-slate-800">Within 24 Hours</span>
            </div>
          </div>
          <Button onClick={logout} variant="outline" className="w-full text-xs">
            Sign Out
          </Button>
        </div>
      </div>
    );
  }

  const filteredResults = results.filter(r =>
    !searchFilter ||
    (r.candidateName && r.candidateName.toLowerCase().includes(searchFilter.toLowerCase())) ||
    (r.candidateEmail && r.candidateEmail.toLowerCase().includes(searchFilter.toLowerCase())) ||
    (r.status && r.status.toLowerCase().includes(searchFilter.toLowerCase()))
  );

  return (
    <div className="bg-slate-50 min-h-full">
      {/* Top Application Header */}
      <header className="bg-white border-b border-slate-200 h-18 px-8 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">
            Dashboard Overview
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Welcome back, {user.name || 'Admin'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={onStartTest}
            className="text-xs"
          >
            <Play className="w-3.5 h-3.5 text-blue-600" />
            <span>Launch Exam Demo</span>
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/create-assessment')}
            className="text-xs"
          >
            <Plus className="w-4 h-4 mr-1" />
            <span>New Assessment</span>
          </Button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="p-8 space-y-6 max-w-7xl mx-auto">
        {/* Platform Super Admin Entry Banner (If Super Admin) */}
        {user.role === UserRole.SUPER_ADMIN && (
          <div className="bg-white p-5 rounded-2xl border border-blue-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 bg-blue-50 text-blue-700 rounded-xl flex items-center justify-center font-bold">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                    Platform Super Admin
                  </span>
                  <span className="text-xs text-slate-500">
                    SaaS Management & Approvals
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                  Manage registered Companies, Colleges & Training Centers
                </h3>
              </div>
            </div>
            <Button
              onClick={() => navigate('/platform-admin')}
              variant="outline"
              size="sm"
              className="text-xs font-semibold text-blue-700 border-blue-300 hover:bg-blue-50"
            >
              Open Platform Admin Center →
            </Button>
          </div>
        )}

        {/* Proctoring Protocol Notice */}
        <div className="bg-blue-50/60 border border-blue-200/70 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-700">
          <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="leading-relaxed">
            <span className="font-bold text-slate-900 mr-1.5">
              Proctoring Integrity Framework:
            </span>
            VisionGuard and browser signals provide reviewable indicators to support human evaluators. In-browser monitoring assesses focus and face presence within the webcam field; external devices outside camera range must be verified via reviewable audit playback.
          </div>
        </div>

        {/* KPI Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <DashboardCard
            title="Total Candidates"
            value={stats.totalCandidates.toString()}
            sub="Active"
            trend="up"
            icon={<Users className="w-5 h-5 text-blue-600" />}
          />
          <DashboardCard
            title="Proctoring Risk Rate"
            value={`${stats.avgCheatScore}%`}
            sub="Low Risk"
            trend="down"
            icon={<AlertTriangle className="w-5 h-5 text-amber-600" />}
          />
          <DashboardCard
            title="Average Skill Score"
            value={`${stats.avgScore} / 100`}
            sub="Standardized"
            trend="up"
            icon={<BrainCircuit className="w-5 h-5 text-purple-600" />}
          />
          <DashboardCard
            title="Evaluation Velocity"
            value={stats.totalCandidates > 0 ? '4 Days' : 'Same-Day'}
            sub="Automated"
            trend="up"
            icon={<TrendingUp className="w-5 h-5 text-teal-600" />}
          />
        </div>

        {/* Analytics & Performance Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recruitment Funnel */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Candidate Pipeline Stages</h3>
                <p className="text-xs text-slate-500">Funnel progression across assessment rounds</p>
              </div>
              <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                Live Funnel
              </span>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={funnelData}>
                  <defs>
                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis dataKey="stage" axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748B', fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                    itemStyle={{ color: '#2563EB', fontWeight: 600 }}
                  />
                  <Area type="monotone" dataKey="count" stroke="#2563EB" strokeWidth={2.5} fillOpacity={1} fill="url(#colorCount)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Category Performance */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Performance by Domain</h3>
                <p className="text-xs text-slate-500">Average benchmark score across categories</p>
              </div>
              <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                Normalized
              </span>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={performanceData} layout="vertical" barSize={24}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#F1F5F9" />
                  <XAxis type="number" domain={[0, 100]} tick={{ fill: '#64748B', fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={85} axisLine={false} tickLine={false} tick={{ fill: '#334155', fontSize: 12, fontWeight: 500 }} />
                  <Tooltip cursor={{ fill: '#F8FAFC' }} contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }} />
                  <Bar dataKey="score" fill="#0D9488" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Assessments Results Table */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-center gap-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                Recent Assessment Results
                <span className="text-xs font-normal text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  {results.length} total
                </span>
              </h2>
            </div>
            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Search candidate..."
                  className="w-full sm:w-60 pl-9 pr-3.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <Button onClick={handleDownloadCSV} variant="secondary" size="sm" className="text-xs">
                <Sheet className="w-3.5 h-3.5 text-teal-600 mr-1.5" /> CSV
              </Button>
              <Button onClick={handleDownloadPDF} variant="secondary" size="sm" className="text-xs">
                <FileText className="w-3.5 h-3.5 text-blue-600 mr-1.5" /> PDF
              </Button>

              {selectedIds.length > 0 && (
                <Button variant="danger" size="sm" onClick={handleBulkDelete} className="text-xs">
                  <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete ({selectedIds.length})
                </Button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                <tr>
                  <th className="px-5 py-3.5 pl-6 w-10">
                    <input
                      type="checkbox"
                      checked={results.length > 0 && selectedIds.length === results.length}
                      onChange={toggleSelectAll}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                    />
                  </th>
                  <th className="px-5 py-3.5">Candidate</th>
                  <th className="px-5 py-3.5">Department</th>
                  <th className="px-5 py-3.5">Score</th>
                  <th className="px-5 py-3.5">Integrity Flag</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Completed Date</th>
                  <th className="px-5 py-3.5 text-right pr-6">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredResults.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-slate-400 italic">
                      No assessment submissions found.
                    </td>
                  </tr>
                ) : (
                  filteredResults.map((c) => (
                    <tr key={c.id || c.candidateId || Math.random()} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 pl-6">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(c.id)}
                          onChange={() => toggleSelectOne(c.id)}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-slate-100 text-slate-700 font-bold flex items-center justify-center text-xs flex-shrink-0">
                            {String(c.candidateName || 'C').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 block">{c.candidateName || 'Unknown'}</span>
                            <span className="text-[11px] text-slate-400">{c.candidateEmail || c.candidateId || 'N/A'}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{c.department || 'Engineering'}</td>
                      <td className="px-5 py-3.5">
                        <span className="font-bold text-slate-900">{c.score}</span>
                        <span className="text-slate-400 text-[11px]"> / 100</span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${c.cheatScore < 20 ? 'bg-emerald-50 text-emerald-700' :
                          c.cheatScore < 50 ? 'bg-amber-50 text-amber-800' :
                            'bg-red-50 text-red-700'
                          }`}>
                          {c.cheatScore}% Risk
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold ${c.status === 'Selected' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                          c.status === 'Shortlisted' ? 'bg-blue-50 text-blue-700 border border-blue-200' :
                            'bg-slate-100 text-slate-700'
                          }`}>
                          {c.status || 'Under Review'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-500 font-mono text-[11px]">
                        {new Date(c.completedAt || Date.now()).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3.5 text-right pr-6">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => navigate('/result-details', { state: { result: c } })}
                            className="text-xs font-semibold text-blue-600 hover:text-blue-800 px-2 py-1 rounded hover:bg-blue-50"
                          >
                            Report
                          </button>
                          <button
                            onClick={() => handleDeleteResult(c.id, c.candidateName)}
                            className="text-slate-400 hover:text-red-600 p-1 rounded"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Assessments (Published & Drafts) */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Assessments &amp; Pipelines ({exams.length})</h2>
              <p className="text-[11px] text-slate-500 mt-0.5">Published assessments and saved drafts for your workspace</p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => navigate('/create-assessment')} className="text-xs">
              <Plus className="w-3.5 h-3.5 mr-1" /> Create Assessment
            </Button>
          </div>
          {exams.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">No assessments created yet. Click "New Assessment" to build one.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {exams.slice(0, 10).map((ex) => (
                <div key={ex.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 text-xs">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 truncate">{ex.title || 'Untitled Assessment'}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        ex.status === 'PUBLISHED' || ex.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {ex.status || 'DRAFT'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {ex.rounds?.length || 1} Rounds • {ex.questionCount || 0} Questions • {ex.durationMinutes || 0} mins
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/assessments/${ex.id}`)} className="text-[11px]">
                      View Details
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/create-assessment?examId=${ex.id}`)} className="text-[11px]">
                      Edit
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
