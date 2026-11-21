import React, { useState } from 'react';
import { CandidateAccountProfile } from '../../../types';
import { Button } from '../../ui/Button';
import { User, Mail, Phone, GraduationCap, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { db } from '../../../services/db';

interface ProfileTabProps {
    profile: CandidateAccountProfile;
    onRefresh: () => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({ profile, onRefresh }) => {
    const [name, setName] = useState(profile.name || '');
    const [phone, setPhone] = useState(profile.phone || '');
    const [college, setCollege] = useState(profile.education?.college || '');
    const [degree, setDegree] = useState(profile.education?.degree || '');
    const [branch, setBranch] = useState(profile.education?.branch || '');
    const [graduationYear, setGraduationYear] = useState(profile.education?.graduationYear || '');
    const [cgpa, setCgpa] = useState(profile.education?.cgpa || '');
    const [skills, setSkills] = useState(profile.skills?.join(', ') || '');
    const [resumeUrl, setResumeUrl] = useState(profile.resumeUrl || '');
    const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl || '');
    const [githubUrl, setGithubUrl] = useState(profile.githubUrl || '');
    const [bio, setBio] = useState(profile.bio || '');

    const [saving, setSaving] = useState(false);
    const [msg, setMsg] = useState('');

    // Compute profile completion percentage
    let completedFields = 0;
    const totalFields = 9;
    if (name) completedFields++;
    if (profile.email) completedFields++;
    if (phone) completedFields++;
    if (college) completedFields++;
    if (degree) completedFields++;
    if (graduationYear) completedFields++;
    if (skills) completedFields++;
    if (resumeUrl) completedFields++;
    if (linkedinUrl || githubUrl) completedFields++;

    const completionPercentage = Math.round((completedFields / totalFields) * 100);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setMsg('');

        try {
            const updated: CandidateAccountProfile = {
                ...profile,
                name: name.trim(),
                phone: phone.trim(),
                education: {
                    college: college.trim(),
                    degree: degree.trim(),
                    branch: branch.trim(),
                    graduationYear: graduationYear.trim(),
                    cgpa: cgpa.trim()
                },
                skills: skills.split(',').map(s => s.trim()).filter(Boolean),
                resumeUrl: resumeUrl.trim(),
                linkedinUrl: linkedinUrl.trim(),
                githubUrl: githubUrl.trim(),
                bio: bio.trim(),
                updatedAt: new Date().toISOString()
            };

            await db.saveCandidateAccount(updated);
            setMsg('Profile updated successfully.');
            onRefresh();
        } catch (err: any) {
            setMsg('Error saving profile: ' + err?.message);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Candidate Profile</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                    Maintain your personal details, academic credentials, and professional links.
                </p>
            </div>

            {/* Profile Completion Meter */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                    <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Profile Strength</span>
                        <h3 className="text-xl font-bold text-slate-900">{completionPercentage}% Completed</h3>
                    </div>
                    {completionPercentage === 100 ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                            <span>100% Complete</span>
                        </span>
                    ) : (
                        <span className="text-xs text-slate-400">Complete all fields for higher recruiter visibility</span>
                    )}
                </div>

                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                    <div 
                        className="bg-blue-600 h-full rounded-full transition-all duration-300"
                        style={{ width: `${completionPercentage}%` }}
                    />
                </div>
            </div>

            {msg && (
                <div className={`p-4 rounded-xl text-xs flex items-center gap-2 border ${
                    msg.startsWith('Error') ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                }`}>
                    <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                    <span>{msg}</span>
                </div>
            )}

            {/* Form */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs">
                <form onSubmit={handleSave} className="space-y-6">
                    {/* Basic Info */}
                    <div>
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100">
                            Personal Information
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Full Name</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                    required
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Verified Email</label>
                                <input
                                    type="email"
                                    value={profile.email}
                                    disabled
                                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-400 cursor-not-allowed"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Phone Number</label>
                                <input
                                    type="tel"
                                    value={phone}
                                    onChange={(e) => setPhone(e.target.value)}
                                    placeholder="+91 98765 43210"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Academic Details */}
                    <div>
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100">
                            Academic Background
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">College / Institute</label>
                                <input
                                    type="text"
                                    value={college}
                                    onChange={(e) => setCollege(e.target.value)}
                                    placeholder="College Name"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Graduation Year</label>
                                <input
                                    type="text"
                                    value={graduationYear}
                                    onChange={(e) => setGraduationYear(e.target.value)}
                                    placeholder="2026"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Degree</label>
                                <input
                                    type="text"
                                    value={degree}
                                    onChange={(e) => setDegree(e.target.value)}
                                    placeholder="B.Tech / B.E. / BCA / MCA"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Branch / Major</label>
                                <input
                                    type="text"
                                    value={branch}
                                    onChange={(e) => setBranch(e.target.value)}
                                    placeholder="Computer Science & Engineering"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">CGPA / Percentage</label>
                                <input
                                    type="text"
                                    value={cgpa}
                                    onChange={(e) => setCgpa(e.target.value)}
                                    placeholder="8.8 / 10 or 85%"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Professional & Skills */}
                    <div>
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100">
                            Skills & Professional Links
                        </h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Skills (Comma separated)</label>
                                <input
                                    type="text"
                                    value={skills}
                                    onChange={(e) => setSkills(e.target.value)}
                                    placeholder="Python, React, TypeScript, Node.js, SQL, Docker, AWS"
                                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Resume Link (Drive/Cloud)</label>
                                    <input
                                        type="url"
                                        value={resumeUrl}
                                        onChange={(e) => setResumeUrl(e.target.value)}
                                        placeholder="https://drive.google.com/..."
                                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">LinkedIn Profile</label>
                                    <input
                                        type="url"
                                        value={linkedinUrl}
                                        onChange={(e) => setLinkedinUrl(e.target.value)}
                                        placeholder="https://linkedin.com/in/..."
                                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">GitHub Profile</label>
                                    <input
                                        type="url"
                                        value={githubUrl}
                                        onChange={(e) => setGithubUrl(e.target.value)}
                                        placeholder="https://github.com/..."
                                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex justify-end">
                        <Button
                            type="submit"
                            variant="primary"
                            disabled={saving}
                            className="text-xs font-semibold px-6"
                        >
                            {saving ? 'Saving Changes...' : 'Save Profile Changes'}
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
};
