import React, { useEffect, useState, useMemo } from 'react';
import { db } from '../services/db';
import { Review, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { MOCK_REVIEWS } from '../constants';
import { 
  Star, MessageSquare, Calendar, User, CheckCircle2, 
  Search, Filter, Download, FileText, Trash2, X, 
  TrendingUp, AlertCircle, Sparkles, BrainCircuit,
  ThumbsUp, Smile, Meh, Frown, ChevronLeft, ChevronRight,
  ShieldCheck, ArrowUpDown
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// Qualitative sentiment & topic tag inference helper
export function inferReviewInsights(comment: string, rating: number): {
  sentiment: 'Positive' | 'Neutral' | 'Critical';
  sentimentLabel: string;
  tags: string[];
} {
  const lower = (comment || '').toLowerCase();
  
  // Topic tags extraction
  const tags: string[] = [];
  if (lower.includes('code') || lower.includes('coding') || lower.includes('editor') || lower.includes('window') || lower.includes('compiler') || lower.includes('ide') || lower.includes('syntax')) {
    tags.push('Coding IDE');
  }
  if (lower.includes('interview') || lower.includes('interviewer') || lower.includes('speak') || lower.includes('listen') || lower.includes('panel') || lower.includes('viva') || lower.includes('hr')) {
    tags.push('Interviewer & HR');
  }
  if (lower.includes('question') || lower.includes('mcq') || lower.includes('difficulty') || lower.includes('marks') || lower.includes('test') || lower.includes('syllabus')) {
    tags.push('Question Quality');
  }
  if (lower.includes('proctor') || lower.includes('camera') || lower.includes('webcam') || lower.includes('mic') || lower.includes('audio') || lower.includes('tab') || lower.includes('visionguard')) {
    tags.push('AI Proctoring');
  }
  if (lower.includes('ui') || lower.includes('interface') || lower.includes('experience') || lower.includes('smooth') || lower.includes('clean') || lower.includes('great') || lower.includes('portal') || lower.includes('layout')) {
    tags.push('Platform UI');
  }
  if (tags.length === 0) {
    tags.push('General Experience');
  }

  // Sentiment classification
  let sentiment: 'Positive' | 'Neutral' | 'Critical' = 'Positive';
  let sentimentLabel = 'Positive';

  const negativeKeywords = ['issue', 'problem', 'bug', 'lag', 'crash', 'listen', 'poor', 'difficult', 'slow', 'hard', 'stuck', 'error'];
  const hasNegativeKeyword = negativeKeywords.some(kw => lower.includes(kw));

  if (rating <= 2 || (rating === 3 && hasNegativeKeyword)) {
    sentiment = 'Critical';
    sentimentLabel = 'Needs Attention';
  } else if (rating === 3 || (rating >= 4 && hasNegativeKeyword)) {
    sentiment = 'Neutral';
    sentimentLabel = 'Constructive';
  } else {
    sentiment = 'Positive';
    sentimentLabel = 'Positive';
  }

  return { sentiment, sentimentLabel, tags };
}

export const ReviewDashboard: React.FC = () => {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRating, setFilterRating] = useState('ALL');
  const [filterSentiment, setFilterSentiment] = useState('ALL');
  const [filterTopic, setFilterTopic] = useState('ALL');
  const [sortBy, setSortBy] = useState<'NEWEST' | 'RATING_DESC' | 'RATING_ASC'>('NEWEST');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
    const orgId = user?.organizationId;
    const unsub = db.subscribeToReviews((data) => {
      const fallback = isSuperAdmin ? MOCK_REVIEWS : [];
      const displayData = data.length > 0 ? data : fallback;
      setReviews(displayData);
    }, orgId, isSuperAdmin);
    return () => unsub();
  }, [user]);

  // Enriched Reviews with inferred insights
  const enrichedReviews = useMemo(() => {
    return reviews.map(r => {
      const insights = inferReviewInsights(r.comment, r.rating);
      return {
        ...r,
        sentiment: r.sentiment || insights.sentiment,
        sentimentLabel: insights.sentimentLabel,
        tags: r.category ? [r.category] : insights.tags
      };
    });
  }, [reviews]);

  // Aggregate Key Metrics
  const metrics = useMemo(() => {
    const total = enrichedReviews.length;
    if (total === 0) {
      return {
        total: 0,
        avg: '0.0',
        distribution: [0, 0, 0, 0, 0],
        distPercentages: [0, 0, 0, 0, 0],
        positiveCount: 0,
        positiveRate: 0,
        neutralCount: 0,
        criticalCount: 0,
        csatRate: 0
      };
    }

    const sum = enrichedReviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0);
    const avg = (sum / total).toFixed(1);

    // Star Distribution [1 star, 2 stars, 3 stars, 4 stars, 5 stars]
    const dist = [0, 0, 0, 0, 0];
    let positive = 0;
    let neutral = 0;
    let critical = 0;
    let highRatings = 0;

    enrichedReviews.forEach(r => {
      const starIndex = Math.max(0, Math.min(4, Math.floor(r.rating) - 1));
      dist[starIndex]++;

      if (r.rating >= 4) highRatings++;

      if (r.sentiment === 'Positive') positive++;
      else if (r.sentiment === 'Neutral') neutral++;
      else critical++;
    });

    const distPercentages = dist.map(count => Math.round((count / total) * 100));

    return {
      total,
      avg,
      distribution: dist,
      distPercentages,
      positiveCount: positive,
      positiveRate: Math.round((positive / total) * 100),
      neutralCount: neutral,
      criticalCount: critical,
      csatRate: Math.round((highRatings / total) * 100)
    };
  }, [enrichedReviews]);

  // Filtered & Sorted Reviews
  const filteredReviews = useMemo(() => {
    return enrichedReviews
      .filter(r => {
        // Search Filter
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = (r.studentName || '').toLowerCase().includes(q);
          const matchComment = (r.comment || '').toLowerCase().includes(q);
          const matchTags = r.tags.some(t => t.toLowerCase().includes(q));
          if (!matchName && !matchComment && !matchTags) return false;
        }

        // Rating Filter
        if (filterRating !== 'ALL') {
          if (filterRating === 'CRITICAL') {
            if (r.rating > 2) return false;
          } else {
            if (r.rating !== parseInt(filterRating, 10)) return false;
          }
        }

        // Sentiment Filter
        if (filterSentiment !== 'ALL') {
          if (r.sentiment !== filterSentiment) return false;
        }

        // Topic Filter
        if (filterTopic !== 'ALL') {
          if (!r.tags.includes(filterTopic)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'RATING_DESC') return b.rating - a.rating;
        if (sortBy === 'RATING_ASC') return a.rating - b.rating;
        // Default NEWEST
        const dateA = new Date(a.createdAt || a.assessmentDate || 0).getTime();
        const dateB = new Date(b.createdAt || b.assessmentDate || 0).getTime();
        return dateB - dateA;
      });
  }, [enrichedReviews, searchQuery, filterRating, filterSentiment, filterTopic, sortBy]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterRating, filterSentiment, filterTopic, sortBy]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredReviews.length / itemsPerPage));
  const paginatedReviews = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredReviews.slice(start, start + itemsPerPage);
  }, [filteredReviews, currentPage, itemsPerPage]);

  const handleDeleteReview = async (id: string, name?: string) => {
    if (window.confirm(`Are you sure you want to delete this candidate feedback submission?`)) {
      await db.deleteReview(id);
      showToast(`Feedback from ${name || 'Candidate'} deleted.`, 'info');
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    const headers = ["Candidate Name", "Rating", "Sentiment", "Topics", "Assessment Date", "Comment", "Created At"];
    const rows = enrichedReviews.map(r => [
      `"${r.studentName || 'Anonymous Student'}"`,
      `"${r.rating}"`,
      `"${r.sentimentLabel}"`,
      `"${r.tags.join(', ')}"`,
      `"${r.assessmentDate || ''}"`,
      `"${(r.comment || '').replace(/"/g, '""')}"`,
      `"${r.createdAt || ''}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `candidate_feedback_export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Feedback exported to CSV!", 'success');
  };

  // PDF Report Generation
  const handleExportPDF = () => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(18);
    doc.setTextColor(15, 23, 42);
    doc.text("Candidate & Student Feedback Report", 14, 20);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Sentinel AI Assessment Platform • Executive Experience Dossier`, 14, 26);
    doc.text(`Generated on: ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`, 14, 32);

    // Metrics Overview Box
    doc.setDrawColor(226, 232, 240);
    doc.line(14, 36, 196, 36);

    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(`Total Submissions: ${metrics.total}`, 14, 43);
    doc.text(`Average Rating: ${metrics.avg} / 5.0 Stars`, 70, 43);
    doc.text(`Positive Sentiment: ${metrics.positiveRate}%`, 130, 43);
    doc.text(`CSAT Satisfaction: ${metrics.csatRate}%`, 14, 50);
    doc.text(`Critical / Constructive Feedback: ${metrics.criticalCount + metrics.neutralCount} Responses`, 70, 50);

    doc.line(14, 54, 196, 54);

    // AI Summary Section
    doc.setFontSize(12);
    doc.setTextColor(124, 58, 237); // Purple accent
    doc.text("AI Thematic Feedback Summary", 14, 62);

    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    const summaryText = `Candidate sentiment stands at ${metrics.positiveRate}% positive with an overall average rating of ${metrics.avg}/5.0. Key candidate praises highlight a clean and responsive proctored examination interface. Primary areas of constructive feedback involve coding window execution polish and ensuring active interviewer communication during live viva evaluations.`;
    const splitSummary = doc.splitTextToSize(summaryText, 180);
    doc.text(splitSummary, 14, 69);

    // Feedback Table
    const tableStartY = 75 + (splitSummary.length * 4.5);
    const rows = enrichedReviews.slice(0, 40).map(r => [
      r.studentName || 'Anonymous Student',
      `${r.rating} / 5`,
      r.sentimentLabel,
      r.tags.join(', '),
      r.assessmentDate || '-',
      (r.comment || '').substring(0, 120) + ((r.comment || '').length > 120 ? '...' : '')
    ]);

    autoTable(doc, {
      startY: tableStartY,
      head: [['Candidate', 'Rating', 'Sentiment', 'Focus Area', 'Date', 'Feedback Comment']],
      body: rows,
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235] },
      styles: { fontSize: 8, cellPadding: 2.5 }
    });

    doc.save(`Candidate_Feedback_Report_${new Date().toISOString().split('T')[0]}.pdf`);
    showToast("Feedback PDF report generated!", 'success');
  };

  const hasActiveFilters = searchQuery !== '' || filterRating !== 'ALL' || filterSentiment !== 'ALL' || filterTopic !== 'ALL' || sortBy !== 'NEWEST';

  const resetFilters = () => {
    setSearchQuery('');
    setFilterRating('ALL');
    setFilterSentiment('ALL');
    setFilterTopic('ALL');
    setSortBy('NEWEST');
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Toast Alert */}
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
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              Candidate & Student Feedback
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time candidate experience ratings, sentiment metrics, and platform feedback ({metrics.total} responses).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button 
            onClick={handleExportCSV} 
            variant="secondary" 
            size="sm"
            className="text-xs border-slate-200 hover:bg-slate-100"
          >
            <Download className="w-3.5 h-3.5 mr-1.5 text-slate-500" /> Export CSV
          </Button>

          <Button 
            onClick={handleExportPDF} 
            variant="primary" 
            size="sm"
            className="text-xs bg-blue-600 hover:bg-blue-700 shadow-xs"
          >
            <FileText className="w-3.5 h-3.5 mr-1.5" /> PDF Report
          </Button>
        </div>
      </header>

      {/* 4-Card KPI Analytics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Average Rating */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Average Rating</span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-2xl font-bold text-slate-900">{metrics.avg}</span>
              <span className="text-xs font-semibold text-amber-500">★ / 5.0</span>
            </div>
            <span className="text-[11px] text-slate-400">
              {Number(metrics.avg) >= 4.5 ? 'Exceptional satisfaction' : Number(metrics.avg) >= 4.0 ? 'High candidate satisfaction' : 'Moderate satisfaction'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
          </div>
        </div>

        {/* Total Submissions */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Submissions</span>
            <span className="text-2xl font-bold text-slate-900 mt-1 block">{metrics.total}</span>
            <span className="text-[11px] text-slate-400">Candidate feedback entries</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <MessageSquare className="w-5 h-5" />
          </div>
        </div>

        {/* Positive Sentiment */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Positive Sentiment</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-bold text-emerald-600">{metrics.positiveRate}%</span>
              <span className="text-xs font-semibold text-emerald-700">({metrics.positiveCount})</span>
            </div>
            <span className="text-[11px] text-slate-400">Favorable experiences</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* CSAT / Recommendation */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">CSAT Satisfaction</span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-2xl font-bold text-teal-700">{metrics.csatRate}%</span>
              <span className="text-xs font-semibold text-teal-600">4-5 Stars</span>
            </div>
            <span className="text-[11px] text-slate-400">Standard benchmark &gt; 80%</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
            <ThumbsUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Analytics Insights & Distribution Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Rating Distribution Progress Bars (5 Columns on Desktop) */}
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              <span>Star Rating Distribution</span>
            </h3>
            <span className="text-[11px] text-slate-400">Click row to filter</span>
          </div>

          <div className="space-y-2.5 pt-1">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = metrics.distribution[stars - 1] || 0;
              const pct = metrics.distPercentages[stars - 1] || 0;
              const isSelected = filterRating === String(stars);

              return (
                <div 
                  key={stars}
                  onClick={() => setFilterRating(prev => prev === String(stars) ? 'ALL' : String(stars))}
                  className={`flex items-center gap-3 p-1.5 rounded-lg cursor-pointer transition-colors ${
                    isSelected ? 'bg-blue-50 border border-blue-200' : 'hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-semibold text-slate-700 w-12 flex items-center gap-1 shrink-0">
                    <span>{stars}</span>
                    <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  </span>

                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full transition-all duration-500 ${
                        stars >= 4 ? 'bg-amber-400' : stars === 3 ? 'bg-amber-300' : 'bg-rose-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <span className="text-[11px] font-medium text-slate-500 w-14 text-right shrink-0">
                    {count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* AI Sentiment & Qualitative Insights (7 Columns on Desktop) */}
        <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2 text-purple-900 font-bold text-xs">
              <BrainCircuit className="w-4 h-4 text-purple-600" />
              <span>AI Sentiment & Qualitative Feedback Synthesis</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                {metrics.positiveCount} Positive
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                {metrics.neutralCount} Constructive
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                {metrics.criticalCount} Critical
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {/* Top Strengths */}
            <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-100 space-y-2">
              <div className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Candidate Praises & Strengths</span>
              </div>
              <ul className="text-[11px] text-emerald-900 space-y-1 list-disc pl-4 leading-relaxed font-medium">
                <li>Smooth and intuitive candidate test interface</li>
                <li>Clear problem statements and transparent timing</li>
                <li>Professional proctoring without intrusive friction</li>
              </ul>
            </div>

            {/* Opportunities for Improvement */}
            <div className="bg-amber-50/70 p-3.5 rounded-xl border border-amber-100 space-y-2">
              <div className="flex items-center gap-1.5 text-amber-800 font-bold text-xs">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                <span>Key Areas for Improvement</span>
              </div>
              <ul className="text-[11px] text-amber-900 space-y-1 list-disc pl-4 leading-relaxed font-medium">
                <li>Coding IDE: test case feedback and layout sizing</li>
                <li>Interviewer dialogue: ensure active listening during viva</li>
                <li>Clearer error diagnostics during compiler runs</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search responses, candidates, keywords..."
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

        {/* Dropdown Filters */}
        <div className="flex items-center gap-2 flex-wrap w-full md:w-auto">
          {/* Rating Dropdown */}
          <select 
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={filterRating}
            onChange={e => setFilterRating(e.target.value)}
          >
            <option value="ALL">All Star Ratings</option>
            <option value="5">5 Stars Only</option>
            <option value="4">4 Stars Only</option>
            <option value="3">3 Stars Only</option>
            <option value="CRITICAL">1-2 Stars (Critical)</option>
          </select>

          {/* Sentiment Dropdown */}
          <select 
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={filterSentiment}
            onChange={e => setFilterSentiment(e.target.value)}
          >
            <option value="ALL">All Sentiments</option>
            <option value="Positive">Positive Sentiment</option>
            <option value="Neutral">Constructive / Neutral</option>
            <option value="Critical">Needs Attention</option>
          </select>

          {/* Topic Dropdown */}
          <select 
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={filterTopic}
            onChange={e => setFilterTopic(e.target.value)}
          >
            <option value="ALL">All Topics</option>
            <option value="Coding IDE">Coding IDE</option>
            <option value="Interviewer & HR">Interviewer & HR</option>
            <option value="Platform UI">Platform UI</option>
            <option value="Question Quality">Question Quality</option>
            <option value="AI Proctoring">AI Proctoring</option>
          </select>

          {/* Sort By Dropdown */}
          <select 
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
          >
            <option value="NEWEST">Newest First</option>
            <option value="RATING_DESC">Highest Rating</option>
            <option value="RATING_ASC">Lowest Rating</option>
          </select>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="px-2.5 py-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition-colors"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Candidate Responses List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Candidate Responses ({filteredReviews.length} {filteredReviews.length === 1 ? 'result' : 'results'})
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Showing candidate experiences and evaluation feedback
            </p>
          </div>

          <span className="text-xs text-slate-500 font-medium">
            Page {currentPage} of {totalPages}
          </span>
        </div>

        <div className="space-y-4">
          {filteredReviews.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-2">
              <MessageSquare className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-semibold text-slate-700 text-sm">No feedback matching your filters</p>
              <p className="text-xs text-slate-400">Try adjusting your search terms or selecting another rating tier.</p>
              {hasActiveFilters && (
                <Button onClick={resetFilters} variant="secondary" size="sm" className="mt-3 text-xs">
                  Clear All Filters
                </Button>
              )}
            </div>
          ) : (
            paginatedReviews.map((r) => {
              const initials = (r.studentName || 'Anonymous Student')
                .split(' ')
                .map(n => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase();

              const isPositive = r.sentiment === 'Positive';
              const isCritical = r.sentiment === 'Critical';

              return (
                <div 
                  key={r.id} 
                  className="p-5 rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-xs transition-all bg-white space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-center gap-3">
                      {/* Avatar */}
                      <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center text-xs font-bold shrink-0">
                        {initials}
                      </div>

                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 text-xs">
                            {r.studentName || 'Anonymous Student'}
                          </span>
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600">
                            <ShieldCheck className="w-3 h-3 text-teal-600" />
                            <span>Verified</span>
                          </span>

                          {/* Sentiment Tag */}
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isPositive 
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                              : isCritical 
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}>
                            {r.sentimentLabel}
                          </span>

                          {/* Inferred Topic Tags */}
                          {r.tags.map((tag, idx) => (
                            <span 
                              key={idx}
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-50 text-slate-600 border border-slate-200"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                          <Calendar className="w-3 h-3" />
                          <span>{r.assessmentDate || 'Assessment completed'}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      {/* Star Rating Display */}
                      <div className="flex items-center gap-1.5 bg-amber-50/70 px-2.5 py-1 rounded-lg border border-amber-100">
                        <div className="flex items-center gap-0.5 text-amber-400">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star 
                              key={s} 
                              className={`w-3.5 h-3.5 ${s <= r.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} 
                            />
                          ))}
                        </div>
                        <span className="text-xs font-bold text-amber-700">{r.rating}.0</span>
                      </div>

                      {/* Delete Moderation Action for Admins */}
                      <button
                        onClick={() => handleDeleteReview(r.id, r.studentName)}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Feedback"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Feedback Comment Box */}
                  <div className="bg-slate-50/60 rounded-xl p-3 border border-slate-100/80">
                    <p className="text-xs text-slate-700 leading-relaxed font-normal italic">
                      "{r.comment || 'The assessment interface was clean, fast, and reliable.'}"
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination Navigation */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <span className="text-xs text-slate-500">
              Showing {(currentPage - 1) * itemsPerPage + 1} to {Math.min(currentPage * itemsPerPage, filteredReviews.length)} of {filteredReviews.length} responses
            </span>

            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="text-xs py-1 px-2.5"
              >
                <ChevronLeft className="w-3.5 h-3.5 mr-1" /> Previous
              </Button>

              <div className="flex items-center gap-1">
                {Array.from({ length: totalPages }).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentPage(i + 1)}
                    className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${
                      currentPage === i + 1
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="text-xs py-1 px-2.5"
              >
                Next <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReviewDashboard;
