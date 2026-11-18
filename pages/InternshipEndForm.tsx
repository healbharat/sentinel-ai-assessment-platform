import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Star, Send, CheckCircle2, ChevronRight, ChevronLeft, 
  BookOpen, Laptop, Code, BarChart, ShieldCheck, 
  HelpCircle, Sparkles
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../services/db';
import { generateInternshipSummary } from '../services/aiService';
import { sendInternshipEndNotification } from '../services/emailService';
import { InternshipSubmission } from '../types';
import { Button } from '../components/ui/Button';

const steps = [
  { id: 'basics', title: 'Basics', icon: BookOpen },
  { id: 'project', title: 'Project', icon: Laptop },
  { id: 'challenge', title: 'Learning', icon: Code },
  { id: 'feedback', title: 'Feedback', icon: BarChart },
  { id: 'final', title: 'Submit', icon: ShieldCheck }
];

const InternshipEndForm: React.FC = () => {
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const [formData, setFormData] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    internshipDomain: '',
    duration: '',
    
    // Project Specifics
    projectTitle: '',
    projectDescription: '',
    projectTools: '',
    projectObjective: '',
    projectPerformanceRating: 5,
    
    // Challenges & Skills
    projectChallenges: '',
    projectSolutions: '',
    newSkillsGained: '',
    
    // Feedback & Usage
    overallExperience: 5,
    mentorshipRating: 5,
    portfolioUsed: 'No',
    portfolioLink: '',
    recommendation: 'Yes',
    recommendReason: '',
    
    // Legal & Agreements
    exclusivityAgreement: false,
    finalDeclaration: false,
  });

  const updateForm = (updates: any) => setFormData(prev => ({ ...prev, ...updates }));

  const handleNext = () => {
    if (currentStep < steps.length - 1) setCurrentStep(currentStep + 1);
  };

  const handleBack = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.exclusivityAgreement || !formData.finalDeclaration) {
        alert("Please accept all agreements before submitting.");
        return;
    }

    setIsSubmitting(true);
    try {
      const submissionData = {
        userId: user?.id || 'anon',
        fullName: formData.fullName,
        email: formData.email,
        internshipDomain: formData.internshipDomain,
        duration: formData.duration,
        experienceRating: formData.overallExperience,
        skillsLearned: formData.newSkillsGained,
        projectWorkedOn: formData.projectTitle,
        mentorshipRating: formData.mentorshipRating,
        challengesFaced: formData.projectChallenges,
        challengeSolutions: formData.projectSolutions,
        mostLiked: formData.projectObjective,
        improvements: formData.projectDescription,
        recommendAnswer: formData.recommendation === 'Yes',
        recommendReason: formData.recommendReason,
        improvementRating: formData.projectPerformanceRating,
        careerGoals: formData.portfolioLink || 'None provided',
        isAgreed: formData.finalDeclaration,
        submittedAt: new Date().toISOString(),
      } as InternshipSubmission;

      const { summary, sentiment } = await generateInternshipSummary(submissionData);
      submissionData.aiSummary = summary;
      submissionData.aiSentiment = sentiment;

      await db.addInternshipSubmission(submissionData);
      await sendInternshipEndNotification(submissionData, 'careerplusee@gmail.com');
      setIsSubmitted(true);
    } catch (error) {
      console.error("Submission error:", error);
      alert("Failed to submit. Check your network connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 p-8 md:p-10 rounded-2xl text-center shadow-sm">
          <div className="w-16 h-16 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center mx-auto mb-6 text-emerald-600">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 mb-3">
            Milestone achieved
          </span>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Internship closure completed</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            Your final internship documentation and feedback have been successfully archived. Our team will review your AI Performance Evaluation and share certification updates.
          </p>
          <Button variant="primary" onClick={() => window.location.href = '/dashboard'} className="w-full">
            Return to dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 py-10 px-4 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <header className="mb-8 text-center md:text-left">
          <div className="inline-flex items-center gap-2 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full mb-3 text-xs font-semibold text-blue-700">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            <span>Heal Bharat Services • Final milestone review</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900">Internship closure form</h1>
          <p className="text-sm text-slate-600 mt-1">Provide project documentation and learning observations for your final evaluation.</p>
        </header>

        {/* Stepper */}
        <div className="hidden md:flex justify-between items-center mb-8 gap-2 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          {steps.map((step, index) => {
            const isActive = index === currentStep;
            const isCompleted = index < currentStep;
            return (
              <React.Fragment key={step.id}>
                <div className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xs font-bold border transition-all ${
                    isActive 
                      ? 'bg-blue-600 border-blue-600 text-white shadow-sm' 
                      : isCompleted 
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-600' 
                      : 'bg-slate-100 border-slate-200 text-slate-400'
                  }`}>
                    {isCompleted ? <CheckCircle2 className="w-4 h-4" /> : <step.icon className="w-4 h-4" />}
                  </div>
                  <div>
                    <h3 className={`text-xs font-semibold ${isActive ? 'text-blue-700' : isCompleted ? 'text-slate-800' : 'text-slate-400'}`}>
                      {step.title}
                    </h3>
                  </div>
                </div>
                {index < steps.length - 1 && <div className={`flex-1 h-0.5 rounded-full ${isCompleted ? 'bg-emerald-500' : 'bg-slate-200'}`} />}
              </React.Fragment>
            );
          })}
        </div>

        {/* Mobile Progress Bar */}
        <div className="md:hidden mb-6 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="flex justify-between items-end mb-2">
                <span className="text-blue-600 font-semibold text-xs">{steps[currentStep].title}</span>
                <span className="text-slate-400 text-xs">Step {currentStep + 1} of {steps.length}</span>
            </div>
            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }} className="h-full bg-blue-600 transition-all duration-300" />
            </div>
        </div>

        {/* Form Card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden p-6 md:p-8">
          <form onSubmit={handleSubmit}>
            <AnimatePresence mode="wait">
              {currentStep === 0 && (
                <motion.div key="s0" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-lg font-bold text-slate-900">Personal details & domain</h2>
                    <p className="text-xs text-slate-500">Confirm your participant identity and domain credentials.</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <InputField 
                        label={user ? "Full name (auto-filled)" : "Full name"} 
                        value={formData.fullName} 
                        onChange={user ? undefined : (e: any) => updateForm({ fullName: e.target.value })}
                        readOnly={!!user} 
                        required 
                    />
                    <InputField 
                        label={user ? "Email address (auto-filled)" : "Email address"} 
                        value={formData.email} 
                        onChange={user ? undefined : (e: any) => updateForm({ email: e.target.value })}
                        readOnly={!!user} 
                        required 
                    />
                    <InputField label="Internship domain" placeholder="e.g. Full-Stack Web Development" value={formData.internshipDomain} onChange={(e: any) => updateForm({ internshipDomain: e.target.value })} required />
                    <InputField label="Total duration" placeholder="e.g. 3 Months" value={formData.duration} onChange={(e: any) => updateForm({ duration: e.target.value })} required />
                  </div>
                </motion.div>
              )}

              {currentStep === 1 && (
                <motion.div key="s1" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-5">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-lg font-bold text-slate-900">Project details</h2>
                    <p className="text-xs text-slate-500">Outline your assigned capstone deliverables and architecture.</p>
                  </div>
                  <InputField label="Project title" placeholder="e.g. Real-Time Telehealth Dashboard" value={formData.projectTitle} onChange={(e: any) => updateForm({ projectTitle: e.target.value })} required />
                  <TextAreaField label="Project description" placeholder="Explain the core functionality and user flow..." value={formData.projectDescription} onChange={(e: any) => updateForm({ projectDescription: e.target.value })} required />
                  <TextAreaField label="Technologies and frameworks used" placeholder="React, TypeScript, Firebase, Tailwind CSS..." value={formData.projectTools} onChange={(e: any) => updateForm({ projectTools: e.target.value })} required />
                  <TextAreaField label="Primary objective" placeholder="What core problem was solved by this solution?" value={formData.projectObjective} onChange={(e: any) => updateForm({ projectObjective: e.target.value })} required />
                  
                  <div className="pt-4 border-t border-slate-100">
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">Self-assessed project performance</label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button key={star} type="button" onClick={() => updateForm({ projectPerformanceRating: star })} className="p-1 focus:outline-none">
                          <Star className={`w-6 h-6 transition-colors ${formData.projectPerformanceRating >= star ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'}`} />
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {currentStep === 2 && (
                <motion.div key="s2" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-5">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-lg font-bold text-slate-900">Challenges & skill growth</h2>
                    <p className="text-xs text-slate-500">Reflect on technical hurdles resolved during your tenure.</p>
                  </div>
                  <TextAreaField label="Key technical challenges encountered" value={formData.projectChallenges} onChange={(e: any) => updateForm({ projectChallenges: e.target.value })} required />
                  <TextAreaField label="Solutions and problem-solving methodology applied" value={formData.projectSolutions} onChange={(e: any) => updateForm({ projectSolutions: e.target.value })} required />
                  <TextAreaField label="New skills, libraries, and best practices acquired" value={formData.newSkillsGained} onChange={(e: any) => updateForm({ newSkillsGained: e.target.value })} required />
                </motion.div>
              )}

              {currentStep === 3 && (
                <motion.div key="s3" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-lg font-bold text-slate-900">Portfolio & program feedback</h2>
                    <p className="text-xs text-slate-500">Share your overall internship observations and recommendations.</p>
                  </div>
                  
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">Have you hosted or published this project publicly?</label>
                    <div className="flex gap-2 mb-3">
                      {['Yes', 'No'].map(opt => (
                        <button 
                          key={opt} 
                          type="button" 
                          onClick={() => updateForm({ portfolioUsed: opt })} 
                          className={`px-4 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                            formData.portfolioUsed === opt 
                              ? 'bg-blue-600 border-blue-600 text-white' 
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {formData.portfolioUsed === 'Yes' && (
                       <InputField label="Live URL or repository link" placeholder="https://..." value={formData.portfolioLink} onChange={(e: any) => updateForm({ portfolioLink: e.target.value })} required />
                    )}
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">Would you recommend this program to peers?</label>
                    <div className="flex gap-2 mb-3">
                      {['Yes', 'No'].map(opt => (
                        <button 
                          key={opt} 
                          type="button" 
                          onClick={() => updateForm({ recommendation: opt })} 
                          className={`px-4 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                            formData.recommendation === opt 
                              ? 'bg-blue-600 border-blue-600 text-white' 
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    <TextAreaField label="Reason for your recommendation" value={formData.recommendReason} onChange={(e: any) => updateForm({ recommendReason: e.target.value })} required />
                  </div>

                  <div className="pt-2">
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">Overall internship experience rating</label>
                    <div className="flex gap-2">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button key={star} type="button" onClick={() => updateForm({ overallExperience: star })} className="p-1 focus:outline-none">
                          <Star className={`w-6 h-6 transition-colors ${formData.overallExperience >= star ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'}`} />
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}

              {currentStep === 4 && (
                <motion.div key="s4" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
                  <div className="border-b border-slate-100 pb-3">
                    <h2 className="text-lg font-bold text-slate-900">Final declarations & agreements</h2>
                    <p className="text-xs text-slate-500">Please review and confirm required declarations before submitting.</p>
                  </div>

                  <div className="space-y-3">
                    <AgreementBox 
                      id="ag1"
                      checked={formData.exclusivityAgreement} 
                      onChange={(e: any) => updateForm({ exclusivityAgreement: e.target.checked })}
                      icon={<ShieldCheck className="w-5 h-5 text-blue-600" />}
                      label="I agree that this project work is submitted exclusively for evaluation by Heal Bharat Services and will not be redistributed without permission."
                    />
                    <AgreementBox 
                      id="ag2"
                      checked={formData.finalDeclaration} 
                      onChange={(e: any) => updateForm({ finalDeclaration: e.target.checked })}
                      icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                      label="I confirm that all statements, task submissions, and project records provided are true and reflect my individual effort."
                    />
                  </div>

                  <div className="bg-blue-50 border border-blue-200 p-4 rounded-xl flex items-start gap-3 text-xs text-blue-900">
                    <HelpCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                    <span>
                      Notice: Following submission, your AI performance report will be generated and routed directly to the certification committee.
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Stepper Footer Controls */}
            <div className="mt-8 pt-5 border-t border-slate-100 flex justify-between gap-4">
              {currentStep > 0 ? (
                <Button type="button" variant="secondary" onClick={handleBack} className="flex items-center gap-1.5 text-xs">
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous</span>
                </Button>
              ) : <div />}

              {currentStep < steps.length - 1 ? (
                <Button type="button" variant="primary" onClick={handleNext} className="flex items-center gap-1.5 text-xs">
                  <span>Continue</span>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              ) : (
                <Button 
                  type="submit" 
                  variant="primary"
                  disabled={!formData.finalDeclaration || !formData.exclusivityAgreement || isSubmitting} 
                  className="flex items-center gap-2 text-xs"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Submitting closure form...</span>
                    </>
                  ) : (
                    <>
                      <span>Submit closure record</span>
                      <Send className="w-3.5 h-3.5" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

const InputField = ({ label, readOnly, ...props }: any) => (
  <div className="space-y-1.5">
    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">{label}</label>
    <input 
      {...props} 
      readOnly={readOnly} 
      className={`w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all ${
        readOnly ? 'bg-slate-50 text-slate-500 cursor-not-allowed' : ''
      }`} 
    />
  </div>
);

const TextAreaField = ({ label, ...props }: any) => (
  <div className="space-y-1.5">
    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">{label}</label>
    <textarea 
      {...props} 
      className="w-full bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition-all min-h-[90px] resize-none" 
    />
  </div>
);

const AgreementBox = ({ id, checked, onChange, icon, label }: any) => (
  <label htmlFor={id} className={`flex items-start gap-3.5 p-4 rounded-xl border cursor-pointer transition-all ${
    checked ? 'bg-blue-50/50 border-blue-500' : 'bg-white border-slate-200 hover:bg-slate-50'
  }`}>
    <div className="relative mt-0.5">
      <input type="checkbox" id={id} checked={checked} onChange={onChange} className="sr-only" />
      <div className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all ${
        checked ? 'bg-blue-600 border-blue-600' : 'border-slate-300 bg-white'
      }`}>
        {checked && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
      </div>
    </div>
    <div className="flex gap-3 text-xs leading-relaxed text-slate-700">
      <div className="hidden sm:block flex-shrink-0">{icon}</div>
      <span>{label}</span>
    </div>
  </label>
);

export default InternshipEndForm;
