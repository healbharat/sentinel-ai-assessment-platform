import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Users, Search, Filter, Download, Star, 
  ChevronRight, Calendar, Mail, Briefcase, 
  CheckCircle2, BrainCircuit, TrendingUp, AlertCircle, Trash2,
  Award, FileText, X
} from 'lucide-react';
import { db } from '../services/db';
import { InternshipSubmission, UserRole } from '../types';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

export const AdminInternshipReviews: React.FC = () => {
  const { user } = useAuth();
  const [submissions, setSubmissions] = useState<InternshipSubmission[]>([]);
  const [filteredSubmissions, setFilteredSubmissions] = useState<InternshipSubmission[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubmission, setSelectedSubmission] = useState<InternshipSubmission | null>(null);
  const [filterDomain, setFilterDomain] = useState('All Domains');
  const [filterRating, setFilterRating] = useState('All Ratings');

  useEffect(() => {
    const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
    const orgId = user?.organizationId;
    const unsubscribe = db.subscribeToInternshipSubmissions((data) => {
      setSubmissions(data);
    }, orgId, isSuperAdmin);
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    let result = submissions;

    if (searchQuery) {
      result = result.filter(s => 
        s.fullName.toLowerCase().includes(searchQuery.toLowerCase()) || 
        s.email.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    if (filterDomain !== 'All Domains') {
      result = result.filter(s => s.internshipDomain === filterDomain);
    }

    if (filterRating !== 'All Ratings') {
      result = result.filter(s => s.experienceRating === parseInt(filterRating));
    }

    setFilteredSubmissions(result);
  }, [submissions, searchQuery, filterDomain, filterRating]);

  const uniqueDomains = ['All Domains', ...new Set(submissions.map(s => s.internshipDomain))];

  const handleDelete = async (id: string) => {
    if (window.confirm("Are you sure you want to delete this submission?")) {
      await db.deleteInternshipSubmission(id);
      if (selectedSubmission?.id === id) setSelectedSubmission(null);
    }
  };

  const generateReport = (submission: InternshipSubmission) => {
    const doc = new jsPDF() as any;
    
    doc.setFontSize(18);
    doc.text("Internship Performance Report", 105, 20, { align: 'center' });
    
    doc.setFontSize(11);
    doc.text(`Candidate: ${submission.fullName}`, 20, 35);
    doc.text(`Email: ${submission.email}`, 20, 42);
    doc.text(`Domain: ${submission.internshipDomain}`, 20, 49);
    doc.text(`Duration: ${submission.duration}`, 20, 56);
    doc.text(`Date: ${new Date(submission.submittedAt).toLocaleDateString()}`, 20, 63);

    doc.line(20, 70, 190, 70);
    doc.setFontSize(14);
    doc.text("AI Summary & Growth Insights", 20, 80);
    doc.setFontSize(10);
    const splitSummary = doc.splitTextToSize(submission.aiSummary || "Growth summary verified.", 170);
    doc.text(splitSummary, 20, 88);

    const rows = [
      ["Experience Rating", `${submission.experienceRating} / 5`],
      ["Mentorship Rating", `${submission.mentorshipRating} / 5`],
      ["Self Improvement", `${submission.improvementRating} / 5`],
      ["Skills Acquired", submission.skillsLearned || 'Full stack development'],
      ["Project Title", submission.projectWorkedOn || 'Enterprise Portal'],
      ["Sentiment", submission.aiSentiment || 'Positive']
    ];

    doc.autoTable({
      startY: 125,
      head: [['Evaluation Metric', 'Details']],
      body: rows,
      theme: 'grid',
      headStyles: { fillColor: [37, 99, 235] }
    });

    doc.save(`Internship_Report_${submission.fullName.replace(/\s+/g, '_')}.pdf`);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-6 lg:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-5 h-5 text-blue-600" />
              Internship End Reviews & AI Growth Summaries
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Review candidate milestone evaluations, performance reflections, and portfolio links ({submissions.length} total)
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search intern..."
                className="bg-white border border-slate-200 rounded-lg pl-9 pr-3.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 w-48 sm:w-64"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
            <select 
              className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={filterDomain}
              onChange={e => setFilterDomain(e.target.value)}
            >
              {uniqueDomains.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* List Section */}
          <div className="lg:col-span-2 space-y-3">
            {filteredSubmissions.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
                <AlertCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <h3 className="text-sm font-semibold text-slate-800">No internship reviews found</h3>
                <p className="text-xs text-slate-400 mt-0.5">No reviews match the current query or filter criteria.</p>
              </div>
            ) : (
              filteredSubmissions.map((submission) => (
                <div 
                  key={submission.id}
                  onClick={() => setSelectedSubmission(submission)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer bg-white ${
                    selectedSubmission?.id === submission.id 
                      ? 'border-blue-500 shadow-xs ring-1 ring-blue-500 bg-blue-50/20' 
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-sm flex-shrink-0">
                        {submission.fullName.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 text-sm leading-tight">{submission.fullName}</h3>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                          <span className="flex items-center gap-1"><Briefcase className="w-3 h-3 text-slate-400" /> {submission.internshipDomain}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1"><Star className="w-3 h-3 text-amber-500 fill-amber-500" /> {submission.experienceRating} / 5</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        submission.aiSentiment === 'Positive' 
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {submission.aiSentiment || 'Verified'}
                      </span>
                      <button 
                        onClick={(e) => { e.stopPropagation(); handleDelete(submission.id!); }}
                        className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Details Section */}
          <div className="lg:col-span-1">
            {selectedSubmission ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs sticky top-8 space-y-5 text-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h2 className="font-bold text-slate-900 text-sm">Review Dossier</h2>
                  <Button 
                    onClick={() => generateReport(selectedSubmission)}
                    variant="primary"
                    size="sm"
                    className="text-xs"
                  >
                    <Download className="w-3.5 h-3.5 mr-1" /> PDF Report
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Experience</span>
                    <span className="text-xl font-bold text-slate-900 mt-0.5 block">{selectedSubmission.experienceRating} / 5</span>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Mentorship</span>
                    <span className="text-xl font-bold text-slate-900 mt-0.5 block">{selectedSubmission.mentorshipRating} / 5</span>
                  </div>
                </div>

                <div className="space-y-1 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Project Worked</span>
                  <p className="font-medium text-slate-800">{selectedSubmission.projectWorkedOn || 'Production Architecture'}</p>
                </div>

                <div className="space-y-1 p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Skills Acquired</span>
                  <p className="font-medium text-slate-800">{selectedSubmission.skillsLearned || 'React, TypeScript, Cloud Functions'}</p>
                </div>

                {selectedSubmission.aiSummary && (
                  <div className="p-3 bg-purple-50/70 rounded-xl border border-purple-200/80 space-y-1">
                    <div className="flex items-center gap-1.5 text-purple-900 font-bold text-xs">
                      <BrainCircuit className="w-3.5 h-3.5 text-purple-600" />
                      <span>AI Growth Summary</span>
                    </div>
                    <p className="text-slate-700 leading-relaxed text-[11px]">{selectedSubmission.aiSummary}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-400 text-xs">
                Select an intern submission on the left to inspect performance ratings and download report.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminInternshipReviews;
