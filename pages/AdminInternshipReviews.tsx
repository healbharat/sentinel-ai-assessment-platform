import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, Search, Filter, Download, Star, 
  ChevronRight, Calendar, Mail, Briefcase, 
  CheckCircle2, BrainCircuit, TrendingUp, AlertCircle, Trash2,
  Award, FileText, X, Sparkles, ExternalLink, ThumbsUp, Code,
  Clock, ShieldCheck, Heart, Target, Layers
} from 'lucide-react';
import { db } from '../services/db';
import { InternshipSubmission, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const AdminInternshipReviews: React.FC = () => {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<InternshipSubmission[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubmission, setSelectedSubmission] = useState<InternshipSubmission | null>(null);
  const [filterDomain, setFilterDomain] = useState('All Domains');
  const [filterRating, setFilterRating] = useState('All Ratings');
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
    const orgId = user?.organizationId;
    const unsubscribe = db.subscribeToInternshipSubmissions((data) => {
      setSubmissions(data);

      // Auto-select first review on initial load or preserve current
      setSelectedSubmission(prev => {
        if (!prev && data.length > 0) return data[0];
        if (prev) {
          const fresh = data.find(s => s.id === prev.id);
          return fresh || data[0] || null;
        }
        return null;
      });
    }, orgId, isSuperAdmin);
    return () => unsubscribe();
  }, [user]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    const total = submissions.length;
    if (total === 0) return { total: 0, avgExperience: '0.0', avgMentorship: '0.0', recommendRate: 0, topDomain: 'None' };

    const sumExp = submissions.reduce((sum, s) => sum + (Number(s.experienceRating) || 0), 0);
    const sumMentor = submissions.reduce((sum, s) => sum + (Number(s.mentorshipRating) || 0), 0);
    const recommendCount = submissions.filter(s => s.recommendAnswer === true || s.aiSentiment === 'Positive').length;

    // Top domain calculation
    const domainCounts: Record<string, number> = {};
    submissions.forEach(s => {
      const d = s.internshipDomain?.trim() || 'General';
      domainCounts[d] = (domainCounts[d] || 0) + 1;
    });
    const sortedDomains = Object.entries(domainCounts).sort((a, b) => b[1] - a[1]);
    const topDomain = sortedDomains[0] ? sortedDomains[0][0] : 'General';

    return {
      total,
      avgExperience: (sumExp / total).toFixed(1),
      avgMentorship: (sumMentor / total).toFixed(1),
      recommendRate: Math.round((recommendCount / total) * 100),
      topDomain
    };
  }, [submissions]);

  // Filtered Submissions
  const filteredSubmissions = useMemo(() => {
    return submissions.filter(s => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = 
        s.fullName.toLowerCase().includes(q) || 
        s.email.toLowerCase().includes(q) ||
        (s.internshipDomain && s.internshipDomain.toLowerCase().includes(q)) ||
        (s.projectWorkedOn && s.projectWorkedOn.toLowerCase().includes(q)) ||
        (s.skillsLearned && s.skillsLearned.toLowerCase().includes(q));

      if (!matchesSearch) return false;

      if (filterDomain !== 'All Domains' && s.internshipDomain !== filterDomain) {
        return false;
      }

      if (filterRating !== 'All Ratings') {
        const ratingNum = parseInt(filterRating);
        if (s.experienceRating !== ratingNum) return false;
      }

      return true;
    });
  }, [submissions, searchQuery, filterDomain, filterRating]);

  const uniqueDomains = useMemo(() => {
    const set = new Set(submissions.map(s => s.internshipDomain).filter(Boolean));
    return ['All Domains', ...Array.from(set)];
  }, [submissions]);

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Are you sure you want to delete the internship review for ${name}?`)) {
      await db.deleteInternshipSubmission(id);
      if (selectedSubmission?.id === id) {
        const remaining = submissions.filter(s => s.id !== id);
        setSelectedSubmission(remaining[0] || null);
      }
      showToast(`Review for ${name} deleted.`, 'info');
    }
  };

  // Generate Official PDF Performance Report
  const generateReport = (submission: InternshipSubmission) => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text("Internship End Performance & Reflection Report", 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Sentinel AI Evaluation Platform • Official Dossier`, 14, 26);
    
    // Intern Details Box
    doc.setTextColor(15, 23, 42);
    doc.text(`Candidate Name: ${submission.fullName}`, 14, 38);
    doc.text(`Email Address: ${submission.email}`, 14, 44);
    doc.text(`Internship Track: ${submission.internshipDomain}`, 14, 50);
    doc.text(`Duration: ${submission.duration || '3 Months'}`, 14, 56);
    doc.text(`Submitted On: ${new Date(submission.submittedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`, 14, 62);

    doc.setDrawColor(226, 232, 240);
    doc.line(14, 68, 196, 68);

    // AI Growth Insights Section
    doc.setFontSize(12);
    doc.setTextColor(124, 58, 237); // Purple accent
    doc.text("AI Performance & Growth Trajectory Summary", 14, 76);

    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const summaryText = submission.aiSummary || "Candidate demonstrated consistent milestone delivery, practical technical problem-solving, and positive collaboration across project deliverables.";
    const splitSummary = doc.splitTextToSize(summaryText, 180);
    doc.text(splitSummary, 14, 83);

    // Metrics Table
    const tableStartY = 86 + (splitSummary.length * 5);
    const rows = [
      ["Overall Experience Rating", `${submission.experienceRating} / 5 Stars`],
      ["Mentorship Quality Rating", `${submission.mentorshipRating} / 5 Stars`],
      ["Self-Improvement & Growth Score", `${submission.improvementRating} / 5 Stars`],
      ["Would Recommend Organization", submission.recommendAnswer ? "Yes, Highly Recommended" : "No"],
      ["Primary Project Worked On", submission.projectWorkedOn || 'Enterprise SaaS Portal'],
      ["Skills & Frameworks Mastered", submission.skillsLearned || 'Full Stack Architecture, APIs, Clean Code'],
      ["Challenges & Problem Solving", submission.challengesFaced || 'Managing responsive layouts and asynchronous sync'],
      ["Resolution Approach", submission.challengeSolutions || 'Architected modular state handling and systematic testing'],
      ["Career Aspirations", submission.careerGoals || 'Full Stack Software Engineer'],
      ["Sentiment Analysis", submission.aiSentiment || 'Positive']
    ];

    autoTable(doc, {
      startY: tableStartY,
      head: [['Evaluation Area', 'Performance Reflection']],
      body: rows,
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235] },
      styles: { fontSize: 8.5, cellPadding: 3.5 }
    });

    doc.save(`Internship_Report_${submission.fullName.replace(/\s+/g, '_')}.pdf`);
    showToast(`PDF report generated for ${submission.fullName}!`, 'success');
  };

  // Export Full CSV Roster
  const handleExportCSV = () => {
    const headers = [
      "Full Name", "Email", "Domain", "Duration", "Experience (1-5)", 
      "Mentorship (1-5)", "Improvement (1-5)", "Recommend", "Project", "Skills", "Submitted Date", "Sentiment"
    ];
    const rows = submissions.map(s => [
      `"${s.fullName}"`,
      `"${s.email}"`,
      `"${s.internshipDomain}"`,
      `"${s.duration || ''}"`,
      `"${s.experienceRating}"`,
      `"${s.mentorshipRating}"`,
      `"${s.improvementRating}"`,
      `"${s.recommendAnswer ? 'Yes' : 'No'}"`,
      `"${(s.projectWorkedOn || '').replace(/"/g, '""')}"`,
      `"${(s.skillsLearned || '').replace(/"/g, '""')}"`,
      `"${new Date(s.submittedAt).toLocaleDateString()}"`,
      `"${s.aiSentiment || 'Positive'}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `internship_reviews_roster_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("CSV roster exported successfully!", 'success');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-6 lg:p-8 space-y-6">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 ${
          toastMessage.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
          toastMessage.type === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
          'bg-blue-50 border-blue-200 text-blue-800'
        }`}>
          {toastMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-blue-600" />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Header Section */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-xs">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Internship End Reviews & AI Growth Summaries
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Review candidate milestone evaluations, performance reflections, and portfolio links ({submissions.length} total).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button 
            onClick={handleExportCSV} 
            variant="secondary" 
            size="sm"
            className="text-xs border-slate-200 hover:bg-slate-100"
          >
            <Download className="w-3.5 h-3.5 mr-1.5 text-slate-500" /> Export CSV Roster
          </Button>
        </div>
      </header>

      {/* KPI Overview Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Submissions</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">{metrics.total}</span>
            <span className="text-[11px] text-slate-400">Intern reviews completed</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Average Experience</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-bold text-slate-900">{metrics.avgExperience}</span>
              <span className="text-xs font-semibold text-amber-500">★ / 5.0</span>
            </div>
            <span className="text-[11px] text-slate-400">Intern satisfaction score</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Star className="w-5 h-5 fill-amber-500" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Mentorship Rating</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-bold text-teal-700">{metrics.avgMentorship}</span>
              <span className="text-xs font-semibold text-teal-600">★ / 5.0</span>
            </div>
            <span className="text-[11px] text-slate-400">Guidance & support quality</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <Heart className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Recommendation Rate</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-bold text-emerald-600">{metrics.recommendRate}%</span>
              <span className="text-xs font-semibold text-emerald-600">Positive</span>
            </div>
            <span className="text-[11px] text-slate-400">Top domain: {metrics.topDomain}</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <ThumbsUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by intern name, email, project, skills..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-7 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto">
          {/* Domain Filter Dropdown */}
          <select 
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 flex-1 md:flex-initial"
            value={filterDomain}
            onChange={e => setFilterDomain(e.target.value)}
          >
            {uniqueDomains.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          {/* Rating Filter Dropdown */}
          <select 
            className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 flex-1 md:flex-initial"
            value={filterRating}
            onChange={e => setFilterRating(e.target.value)}
          >
            <option value="All Ratings">All Ratings</option>
            <option value="5">5 Stars Only</option>
            <option value="4">4 Stars Only</option>
            <option value="3">3 Stars Only</option>
          </select>
        </div>
      </div>

      {/* Split-Screen Master-Detail Layout */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col lg:flex-row min-h-[660px]">
        {/* Left Column: Reviews Roster */}
        <div className="w-full lg:w-96 lg:shrink-0 border-r border-slate-200 flex flex-col bg-slate-50/40">
          <div className="px-4 py-3 bg-white border-b border-slate-100 flex items-center justify-between">
            <span className="font-bold text-xs text-slate-800 uppercase tracking-wider">
              Intern Submissions ({filteredSubmissions.length})
            </span>
            <span className="text-[11px] text-slate-400">
              {metrics.total} Total
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredSubmissions.length === 0 ? (
              <div className="p-10 text-center text-slate-400 text-xs space-y-2">
                <AlertCircle className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-700">No internship reviews found</p>
                <p className="text-[11px]">Try adjusting your search query or domain filter.</p>
              </div>
            ) : (
              filteredSubmissions.map(submission => {
                const isSelected = selectedSubmission?.id === submission.id;
                const initials = submission.fullName
                  .split(' ')
                  .map(n => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase();

                const isPositive = submission.recommendAnswer !== false && submission.aiSentiment !== 'Negative';

                return (
                  <div
                    key={submission.id}
                    onClick={() => setSelectedSubmission(submission)}
                    className={`p-4 cursor-pointer transition-all border-l-4 ${
                      isSelected 
                        ? 'bg-blue-50/80 border-blue-600 shadow-xs' 
                        : 'border-transparent hover:bg-slate-100/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        {/* Avatar */}
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                          isSelected ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-700'
                        }`}>
                          {initials || 'IN'}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-1">
                            <h3 className="font-bold text-slate-900 text-xs truncate">
                              {submission.fullName}
                            </h3>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              isPositive 
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                                : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}>
                              {submission.aiSentiment || 'POSITIVE'}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-slate-500">
                            <span className="flex items-center gap-1 truncate text-slate-700 font-medium">
                              <Briefcase className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">{submission.internshipDomain}</span>
                            </span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5 font-bold text-amber-600 shrink-0">
                              <Star className="w-3 h-3 fill-amber-500 text-amber-500" />
                              <span>{submission.experienceRating}/5</span>
                            </span>
                          </div>

                          {submission.projectWorkedOn && (
                            <p className="text-[10px] text-slate-400 truncate">
                              Project: {submission.projectWorkedOn}
                            </p>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (submission.id) handleDelete(submission.id, submission.fullName);
                        }}
                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors shrink-0"
                        title="Delete review"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Detailed Review Dossier */}
        <div className="flex-1 min-w-0 bg-slate-50/50 p-6 lg:p-8 overflow-y-auto">
          {selectedSubmission ? (
            <div className="max-w-3xl mx-auto space-y-6 text-xs">
              {/* Profile Card Header */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0 flex-1">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center font-bold text-base shadow-xs shrink-0">
                    {selectedSubmission.fullName.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-slate-900 truncate">
                        {selectedSubmission.fullName}
                      </h2>
                      <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-[10px] font-bold">
                        {selectedSubmission.internshipDomain}
                      </span>
                    </div>
                    <p className="text-slate-500 text-xs mt-0.5 truncate">{selectedSubmission.email}</p>
                    <div className="flex items-center gap-3 text-slate-400 text-[11px] mt-1 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>Submitted: {new Date(selectedSubmission.submittedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-teal-600" />
                        <span>Duration: {selectedSubmission.duration || '3 Months'}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button 
                    onClick={() => generateReport(selectedSubmission)}
                    variant="primary"
                    size="sm"
                    className="text-xs bg-blue-600 hover:bg-blue-700 shadow-xs whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 mr-1.5" /> PDF Report
                  </Button>
                  <button
                    onClick={() => {
                      if (selectedSubmission.id) handleDelete(selectedSubmission.id, selectedSubmission.fullName);
                    }}
                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-slate-200"
                    title="Delete Review"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Performance Scorecard Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Overall Experience</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl font-bold text-slate-900">{selectedSubmission.experienceRating}</span>
                    <span className="text-xs font-semibold text-amber-500">★ / 5</span>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Mentorship Quality</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl font-bold text-teal-700">{selectedSubmission.mentorshipRating}</span>
                    <span className="text-xs font-semibold text-teal-600">★ / 5</span>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Self Growth Score</span>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-xl font-bold text-purple-700">{selectedSubmission.improvementRating}</span>
                    <span className="text-xs font-semibold text-purple-600">★ / 5</span>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Recommend Org</span>
                  <div className="flex items-center gap-1.5 mt-1">
                    {selectedSubmission.recommendAnswer ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-bold text-xs bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Yes
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-600 font-bold text-xs bg-slate-100 px-2 py-0.5 rounded-full">
                        Neutral
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* AI Growth Summary Box (Sentinel Purple Theme #7C3AED) */}
              <div className="bg-purple-50/70 rounded-2xl border border-purple-200 p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-purple-900 font-bold text-xs">
                    <BrainCircuit className="w-4 h-4 text-purple-600" />
                    <span>AI Performance & Growth Trajectory Synthesis</span>
                  </div>
                  <span className="px-2.5 py-0.5 bg-purple-100 text-purple-800 border border-purple-200 rounded-full text-[10px] font-bold uppercase tracking-wider">
                    {selectedSubmission.aiSentiment || 'Positive Sentiment'}
                  </span>
                </div>
                <p className="text-slate-700 leading-relaxed text-xs">
                  {selectedSubmission.aiSummary || 
                    "Candidate achieved high milestone completion with commendable growth in domain execution, teamwork integration, and technical problem solving. Highly suited for entry-level engineering roles."}
                </p>
              </div>

              {/* Project & Skills Showcase Card */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block flex items-center gap-1.5">
                    <Code className="w-3.5 h-3.5 text-blue-600" />
                    <span>Primary Project Undertaken</span>
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    {selectedSubmission.projectWorkedOn || 'Enterprise Architecture Solution'}
                  </p>
                </div>

                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                    Skills & Technologies Mastered
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(selectedSubmission.skillsLearned || 'React, TypeScript, Node.js, REST APIs, Git')
                      .split(/[,;\n]+/)
                      .filter(Boolean)
                      .map((skill, idx) => (
                        <span 
                          key={idx} 
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg text-[11px] border border-slate-200"
                        >
                          {skill.trim()}
                        </span>
                      ))}
                  </div>
                </div>
              </div>

              {/* Challenges & Problem Solving Reflection */}
              {(selectedSubmission.challengesFaced || selectedSubmission.challengeSolutions) && (
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-blue-600" />
                    <span>Problem Solving & Overcoming Challenges</span>
                  </h4>
                  
                  {selectedSubmission.challengesFaced && (
                    <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Challenge Faced:</span>
                      <p className="text-slate-700 leading-relaxed">{selectedSubmission.challengesFaced}</p>
                    </div>
                  )}

                  {selectedSubmission.challengeSolutions && (
                    <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-100 space-y-1">
                      <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">How It Was Resolved:</span>
                      <p className="text-emerald-900 leading-relaxed font-medium">{selectedSubmission.challengeSolutions}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Feedback on Culture & Future Goals */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {selectedSubmission.mostLiked && (
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Most Liked About Company</span>
                    <p className="text-slate-800 font-medium leading-relaxed">{selectedSubmission.mostLiked}</p>
                  </div>
                )}

                {selectedSubmission.careerGoals && (
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Career Aspirations</span>
                    <p className="text-slate-800 font-medium leading-relaxed">{selectedSubmission.careerGoals}</p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 text-xs py-20 space-y-3">
              <Award className="w-10 h-10 text-slate-300" />
              <p className="font-semibold text-slate-700 text-sm">Select an intern submission to inspect dossier</p>
              <p className="text-slate-400 max-w-xs text-center">
                Choose an intern review from the roster on the left to examine ratings, skill accomplishments, and generate reports.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminInternshipReviews;
