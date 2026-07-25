import { useState, useEffect, FormEvent, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User, Shield, FileText, CheckCircle, BarChart3, Briefcase, Plus,
  Sparkles, Compass, AlertCircle, Edit, MapPin, ExternalLink, RefreshCw,
  Github
} from 'lucide-react';
import { auth, db } from '../firebase';
import { UserProfile, CandidateProfile, JobListing, ResumeAnalysisDoc, ResumeXRayClaim } from '../types';
import GlassCard from '../components/GlassCard';
import { calculateAIHiringScore } from '../utils/xrayAnalyzer';
import { calculateDynamicRecommendation } from '../utils/recommendationEngine';
import { analyzeGitHubProfile } from '../utils/githubAnalyzer';

export default function CandidateDashboard() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [profile, setProfile] = useState<CandidateProfile | null>(null);
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [activeTab, setActiveTab] = useState<'profile' | 'applications' | 'browse'>('profile');
  const [editing, setEditing] = useState(false);
  const [headline, setHeadline] = useState('');
  const [location, setLocation] = useState('');
  const [github, setGithub] = useState('');
  const [newSkill, setNewSkill] = useState('');
  const [applyMessage, setApplyMessage] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [auditProgress, setAuditProgress] = useState(false);
  const [latestResumeId, setLatestResumeId] = useState<string | null>(null);
  const [latestResume, setLatestResume] = useState<ResumeAnalysisDoc | null>(null);
  const [claims, setClaims] = useState<ResumeXRayClaim[]>([]);
  
  // Apply Modal states
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedJobToApply, setSelectedJobToApply] = useState<JobListing | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  const navigate = useNavigate();

  const dynamicRec = useMemo(() => {
    if (!latestResumeId) return null;

    const fallbackParsed = latestResume?.parsedInfo || {
      fullName: latestResume?.candidateName || 'Not Provided',
      email: '',
      phone: '',
      address: '',
      linkedin: '',
      github: '',
      portfolio: '',
      technicalSkills: [],
      softSkills: [],
      education: [],
      experience: [],
      projects: [],
      certifications: [],
      internships: [],
      achievements: [],
      languages: []
    };

    const hiringScoreResult = calculateAIHiringScore(claims, fallbackParsed);
    const resumeMatchScore = hiringScoreResult.overallScore;

    const assessmentResult = latestResumeId ? db.getAssessmentResult(latestResumeId) : null;

    const githubUrl = fallbackParsed.github;
    const hasGithub = githubUrl && githubUrl !== 'Not Available' && githubUrl !== 'Not Provided' && githubUrl.trim() !== '';
    const githubAnalysis = hasGithub ? analyzeGitHubProfile(githubUrl, fallbackParsed.technicalSkills || []) : null;

    return calculateDynamicRecommendation({
      claims,
      assessmentResult,
      githubAnalysis,
      resumeMatchScore
    });
  }, [latestResumeId, latestResume, claims]);

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      if (!currentUser) {
        navigate('/login');
        return;
      }
      if (currentUser.role !== 'candidate') {
        navigate(`/${currentUser.role}`);
        return;
      }
      setUser(currentUser);
      const candProfile = db.getCandidateProfile(currentUser.uid);
      setProfile(candProfile);
      setHeadline(candProfile.headline);
      setLocation(candProfile.location);
      setGithub(candProfile.github || '');

      const analyses = db.getResumeAnalyses(currentUser.uid);
      if (analyses.length > 0) {
        const latest = analyses[0];
        setLatestResumeId(latest.id);
        setLatestResume(latest);
        setClaims(db.getResumeXRays(latest.id));
      } else {
        setLatestResumeId(null);
        setLatestResume(null);
        setClaims([]);
      }
    });

    setJobs(db.getJobs());

    return () => unsubscribe();
  }, [navigate]);

  const parseYearsFromDuration = (durationStr: string): number => {
    if (!durationStr) return 0;
    const years = durationStr.match(/\b(19\d\d|20\d\d)\b/g);
    if (!years) {
      const yrMatch = durationStr.match(/(\d+)\s*yr/i) || durationStr.match(/(\d+)\s*year/i);
      if (yrMatch) {
        return parseInt(yrMatch[1], 10);
      }
      const moMatch = durationStr.match(/(\d+)\s*month/i) || durationStr.match(/(\d+)\s*mo/i);
      if (moMatch) {
        return parseInt(moMatch[1], 10) / 12;
      }
      return 0;
    }
    
    if (years.length === 2) {
      const y1 = parseInt(years[0], 10);
      const y2 = parseInt(years[1], 10);
      return Math.abs(y2 - y1);
    } else if (years.length === 1) {
      const y1 = parseInt(years[0], 10);
      const lower = durationStr.toLowerCase();
      if (lower.includes('present') || lower.includes('current') || lower.includes('now') || lower.includes('till date')) {
        const currentYear = 2026;
        return Math.max(0, currentYear - y1);
      }
      return 1;
    }
    return 0;
  };

  const getExperienceDisplay = () => {
    if (!latestResume) return "Fresher or Experience not specified";
    const expList = latestResume.parsedInfo?.experience || [];
    let totalYears = 0;
    expList.forEach((item: any) => {
      if (item.duration) {
        totalYears += parseYearsFromDuration(item.duration);
      }
    });

    if (totalYears === 0 && latestResume.parsedInfo?.rawText) {
      const match = latestResume.parsedInfo.rawText.match(/(\d+)\+?\s*(years? of experience|years? experience|yrs? of experience|yrs? exp)/i);
      if (match) {
        totalYears = parseInt(match[1], 10);
      }
    }

    if (totalYears > 0) {
      return `${Math.round(totalYears)} Years Exp`;
    }
    return "Fresher";
  };

  const getVerificationDisplay = () => {
    if (!latestResume) {
      return "Awaiting Review";
    }
    if (claims.length === 0) {
      return "Awaiting Review";
    }
    
    const total = claims.length;
    const verifiedCount = claims.filter(c => c.status === 'VERIFIED').length;
    const rejectedCount = claims.filter(c => c.status === 'REJECTED').length;
    const inconsistencyCount = claims.filter(c => c.status === 'INCONSISTENCY DETECTED').length;
    
    if (rejectedCount > 0) {
      return "Verification Issues Found";
    }
    if (inconsistencyCount > 0) {
      return "Possible Mismatch Detected";
    }
    if (verifiedCount === total) {
      return "Verified";
    }
    if (verifiedCount > 0) {
      return "Partially Verified";
    }
    return "Under Review";
  };

  const handleUpdateProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    const updated = await db.updateCandidateProfile(user.uid, {
      headline,
      location,
      github
    });
    setProfile(updated);
    setEditing(false);
  };

  const handleAddSkill = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !profile || !newSkill.trim()) return;

    setAuditProgress(true);
    // Simulate VeriHire AI extracting codebase evidence
    setTimeout(async () => {
      const skills = [...profile.skills];
      if (!skills.includes(newSkill)) {
        skills.push(newSkill);
      }

      // Generate a verified entry
      const randomScore = Math.floor(Math.random() * 15) + 81; // 81-96
      const verifiedSkills = [
        ...profile.verifiedSkills,
        {
          skill: newSkill,
          score: randomScore,
          evidence: `Verified via automatic analysis of repositories. Located 8 original commits mapping proper production ${newSkill} structures in open source logs.`,
          status: 'verified' as const
        }
      ];

      const updated = await db.updateCandidateProfile(user.uid, {
        skills,
        verifiedSkills
      });

      setProfile(updated);
      setNewSkill('');
      setAuditProgress(false);
    }, 2000);
  };

  const handleApplyClick = (job: JobListing) => {
    setSelectedJobToApply(job);
    setShowApplyModal(true);
  };

  const handleConfirmApply = async () => {
    if (!user || !profile || !selectedJobToApply) return;
    setIsApplying(true);
    setApplyError(null);
    setApplyMessage(null);

    try {
      await db.applyForJob(user.uid, selectedJobToApply.id);
      setApplyMessage(`Successfully applied to ${selectedJobToApply.title}! Our explainable AI model has generated matching confidence metrics.`);
      // Refresh profile
      setProfile(db.getCandidateProfile(user.uid));
      setShowApplyModal(false);
      setSelectedJobToApply(null);
      setTimeout(() => setApplyMessage(null), 5000);
    } catch (err: any) {
      setApplyError(err.message || 'Application failure.');
      setTimeout(() => setApplyError(null), 5000);
    } finally {
      setIsApplying(false);
    }
  };

  if (!user || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center dark:bg-slate-950 bg-white text-gray-500">
        <RefreshCw className="w-6 h-6 animate-spin mr-2 text-indigo-500" /> Loading profile parameters...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-gray-800 dark:text-slate-100 py-8 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Banner with Glass */}
        <GlassCard className="p-6 mb-8 border-slate-200 dark:border-white/5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl"></div>
          <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
            <div className="flex flex-col md:flex-row items-center gap-4 text-center md:text-left">
              <img
                src={user.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`}
                alt={profile.fullName}
                className="w-16 h-16 rounded-full object-cover border-2 border-indigo-500/20"
              />
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <h1 className="text-xl font-bold text-gray-900 dark:text-white font-sans">
                    {profile.fullName && profile.fullName !== 'Not Provided' ? profile.fullName : "Candidate"}
                  </h1>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 uppercase tracking-wider w-fit mx-auto sm:mx-0">
                    <Shield className="w-3 h-3 mr-1" /> {getVerificationDisplay()}
                  </span>
                </div>
                <p className="text-xs text-gray-600 dark:text-slate-400 mt-1">
                  {profile.headline && profile.headline !== 'Not Provided' ? profile.headline : "Role not detected"}
                </p>
                <div className="flex items-center justify-center md:justify-start gap-3 mt-2 text-[11px] text-gray-500 flex-wrap">
                  <span className="flex items-center">
                    <MapPin className="w-3 h-3 mr-1 text-indigo-500" />
                    {profile.location && profile.location !== 'Not Provided'
                      ? profile.location
                      : "Location not specified"}
                  </span>
                  <span className="flex items-center">
                    <Briefcase className="w-3 h-3 mr-1 text-cyan-500" />
                    {getExperienceDisplay()}
                  </span>
                  {profile.github && profile.github !== 'Not Provided' && (
                    <a
                      href={profile.github}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center text-indigo-500 hover:underline font-medium"
                    >
                      <Github className="w-3 h-3 mr-1 text-indigo-500" />
                      GitHub Profile
                    </a>
                  )}
                </div>
              </div>
            </div>

             <div className="flex flex-wrap gap-2.5">
              <button
                onClick={() => navigate('/resume-upload')}
                className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer transition-all shadow-md shadow-indigo-500/10"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Upload & Audit Resume</span>
              </button>

              {latestResumeId && (
                <button
                  onClick={() => navigate(`/resume-xray/${latestResumeId}`)}
                  className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 text-white text-xs font-bold cursor-pointer transition-all shadow-md shadow-emerald-500/15"
                >
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  <span>View Resume X-Ray</span>
                </button>
              )}
              
              <button
                onClick={() => setEditing(!editing)}
                className="flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer transition-all"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>{editing ? 'Cancel Edit' : 'Modify Profile'}</span>
              </button>
            </div>
          </div>

          {editing && (
            <form onSubmit={handleUpdateProfile} className="mt-6 pt-6 border-t border-slate-200/50 dark:border-white/5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Headline</label>
                  <input
                    type="text"
                    value={headline}
                    onChange={e => setHeadline(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Location</label>
                  <input
                    type="text"
                    value={location}
                    onChange={e => setLocation(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">GitHub Profile URL (Optional)</label>
                  <input
                    type="url"
                    value={github}
                    onChange={e => setGithub(e.target.value)}
                    placeholder="https://github.com/username"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                  />
                </div>
              </div>
              <button type="submit" className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shadow-lg shadow-indigo-500/10">
                Save Changes
              </button>
            </form>
          )}
        </GlassCard>

        {/* Dynamic AI Recommendation (Requirement 10 Consistency) */}
        {latestResumeId && dynamicRec && (
          <GlassCard className="p-6 border-slate-200 dark:border-white/5 mb-8">
            <span className="text-[9px] font-bold text-indigo-500 uppercase tracking-wider block mb-2 font-mono">
              AI Recruiter Assessment & Hiring Recommendation
            </span>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className={`px-3 py-1 rounded-full text-xs font-black tracking-wide uppercase ${dynamicRec.badgeClass}`}>
                  {dynamicRec.status}
                </span>
                <div>
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white font-sans">
                    Hiring Evaluation Decision
                  </h4>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5 leading-relaxed font-sans">
                    {dynamicRec.description}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="text-[10px] text-gray-400 font-mono">Status: Verified Match Engine Active</span>
              </div>
            </div>
          </GlassCard>
        )}

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-white/5 mb-8 gap-6">
          {[
            { id: 'profile', label: 'My Skill Evidence Matrix', icon: <BarChart3 className="w-4 h-4" /> },
            { id: 'applications', label: 'Active Applications', icon: <FileText className="w-4 h-4" /> },
            { id: 'browse', label: 'Match My Profile', icon: <Compass className="w-4 h-4" /> }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                setApplyError(null);
                setApplyMessage(null);
              }}
              className={`flex items-center gap-1.5 pb-3 font-medium text-xs border-b-2 transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'border-indigo-500 text-indigo-500'
                  : 'border-transparent text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Alert/Status messages */}
        {applyMessage && (
          <div className="mb-6 p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
            <CheckCircle className="w-4 h-4" /> {applyMessage}
          </div>
        )}
        {applyError && (
          <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> {applyError}
          </div>
        )}

        {/* Tab content: Profile & Verification */}
        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Left Col: Skill addition */}
            <div className="space-y-6">
              <GlassCard className="p-6 border-slate-200 dark:border-white/5">
                <div className="flex items-center space-x-1.5 mb-3">
                  <Sparkles className="w-4 h-4 text-indigo-500 animate-pulse" />
                  <h3 className="font-bold text-sm text-gray-900 dark:text-white font-sans">Verify a Skill</h3>
                </div>
                <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed mb-4">
                  Input a framework or technology. VeriHire AI will instantly crawl connected repositories, extract verifiable engineering evidence, and generate objective match scores.
                </p>

                <form onSubmit={handleAddSkill} className="space-y-3">
                  <input
                    type="text"
                    required
                    value={newSkill}
                    onChange={e => setNewSkill(e.target.value)}
                    placeholder="e.g. Next.js, Docker, AWS Lambda"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                  />
                  <button
                    type="submit"
                    disabled={auditProgress}
                    className="w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 flex items-center justify-center space-x-1.5 cursor-pointer transition-colors shadow-lg shadow-indigo-500/15"
                  >
                    {auditProgress ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Analyzing codebase traces...</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Verify Skill</span>
                      </>
                    )}
                  </button>
                </form>
              </GlassCard>

              {/* Skills summary checklist */}
              <GlassCard className="p-6 border-slate-200 dark:border-white/5">
                <h4 className="font-bold text-xs uppercase tracking-wider text-gray-400 mb-3">Skills List</h4>
                <div className="flex flex-wrap gap-1.5">
                  {profile.skills.map((s, i) => (
                    <span key={i} className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800/80 rounded-lg text-xs text-gray-600 dark:text-slate-300 border border-slate-200/50 dark:border-white/5 font-mono">
                      {s}
                    </span>
                  ))}
                </div>
              </GlassCard>
            </div>

            {/* Right Col: AI Verification Evidence Records (Takes 2 columns space) */}
            <div className="lg:col-span-2 space-y-6">
              <h3 className="font-bold text-base text-gray-900 dark:text-white font-sans">Verified Skill Milestones</h3>
              
              {profile.verifiedSkills.length === 0 ? (
                <GlassCard className="p-8 text-center text-gray-500 text-xs border-slate-200 dark:border-white/5">
                  <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                  No audited evidence records on file. Enter a skill on the left to invoke the verification model.
                </GlassCard>
              ) : (
                <div className="space-y-4">
                  {profile.verifiedSkills.map((vSkill, idx) => (
                    <GlassCard key={idx} className="p-5 border-l-4 border-l-indigo-500 border-slate-200 dark:border-white/5">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h4 className="font-bold text-sm text-gray-900 dark:text-white font-sans">{vSkill.skill}</h4>
                          <span className="text-[10px] text-indigo-500 font-semibold tracking-wide flex items-center mt-1">
                            <CheckCircle className="w-3.5 h-3.5 mr-1" /> VERIFIED EVIDENCE
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-mono text-lg font-black text-indigo-500">{vSkill.score}%</span>
                          <p className="text-[9px] text-gray-400 dark:text-slate-500 uppercase tracking-widest font-mono">Match Score</p>
                        </div>
                      </div>

                      <p className="text-xs text-gray-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/40 p-3 rounded-xl border border-slate-100 dark:border-white/5 leading-relaxed italic">
                        "{vSkill.evidence}"
                      </p>
                    </GlassCard>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tab content: Applications */}
        {activeTab === 'applications' && (
          <div className="space-y-6">
            <h3 className="font-bold text-base text-gray-900 dark:text-white font-sans">Active Application Logs</h3>
            
            {profile.appliedJobs.length === 0 ? (
              <GlassCard className="p-8 text-center text-gray-500 text-xs border-slate-200 dark:border-white/5">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                No submitted application records. Head to the "Match My Profile" tab to apply for jobs.
              </GlassCard>
            ) : (
              <div className="space-y-4">
                {profile.appliedJobs.map((app, idx) => (
                  <GlassCard key={idx} className="p-6 border-slate-200 dark:border-white/5">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-white/5 pb-4">
                      <div>
                        <h4 className="font-bold text-sm text-gray-900 dark:text-white font-sans">{app.title}</h4>
                        <p className="text-xs text-indigo-500 font-semibold mt-0.5">{app.company}</p>
                        <div className="flex flex-wrap items-center gap-3 mt-1.5">
                          <p className="text-[10px] text-gray-400">Applied on {new Date(app.appliedDate).toLocaleDateString()}</p>
                          <span className="text-[10px] text-gray-300 dark:text-slate-700">|</span>
                          <span className="text-[10px] text-gray-500 dark:text-slate-400 font-medium">
                            Review: <span className="font-bold text-indigo-500">{app.recruiterReviewStatus || 'Awaiting Review'}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className={`px-2.5 py-1 rounded-xl font-bold text-[10px] uppercase tracking-wider border ${
                          app.status === 'Applied'
                            ? 'bg-blue-500/10 text-blue-500 border-blue-500/20'
                            : app.status === 'Under Review'
                            ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                            : app.status === 'Assessment Pending'
                            ? 'bg-orange-500/10 text-orange-500 border-orange-500/20'
                            : app.status === 'Interview Scheduled'
                            ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 animate-pulse'
                            : app.status === 'Rejected'
                            ? 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                            : app.status === 'Selected'
                            ? 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20'
                            : 'bg-slate-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 border border-slate-200 dark:border-white/5'
                        }`}>
                          {app.status}
                        </span>
                        
                        <div className="text-right">
                          <span className="font-mono font-black text-indigo-500 text-lg">{app.resumeMatch ?? app.aiScore}%</span>
                          <p className="text-[9px] text-gray-400 dark:text-slate-500 uppercase tracking-widest font-mono">Resume Match %</p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4">
                      <h5 className="text-[10px] uppercase tracking-wider font-bold text-indigo-500 mb-1.5">Match Explanation</h5>
                      <p className="text-xs text-gray-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-900/40 p-3.5 rounded-xl border border-slate-100 dark:border-white/5 leading-relaxed">
                        {app.explanation}
                      </p>
                    </div>
                  </GlassCard>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab content: Browse/Apply */}
        {activeTab === 'browse' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
              <div>
                <h3 className="font-bold text-base text-gray-900 dark:text-white font-sans">Active Positions Available</h3>
                <p className="text-xs text-gray-500 dark:text-slate-400">Apply instantly to see your matching score.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {jobs.map((job) => {
                const alreadyApplied = profile.appliedJobs.some(a => a.id === job.id);
                return (
                  <GlassCard key={job.id} className="p-6 flex flex-col justify-between border-slate-200 dark:border-white/5">
                    <div>
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-bold text-sm text-gray-900 dark:text-white font-sans">{job.title}</h4>
                          <p className="text-xs text-indigo-500 font-semibold mt-0.5">{job.department}</p>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[9px] bg-slate-100 dark:bg-slate-800 text-gray-600 dark:text-slate-400 font-mono border border-slate-200 dark:border-white/5">
                          {job.type}
                        </span>
                      </div>

                      <p className="text-xs text-gray-500 dark:text-slate-400 mt-3 line-clamp-3 leading-relaxed">
                        {job.description}
                      </p>

                      <div className="mt-4 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">Requirements Summary</p>
                        <ul className="text-xs text-gray-600 dark:text-slate-300 space-y-1 list-disc list-inside">
                          {job.requirements.map((req, idx) => (
                            <li key={idx} className="truncate">{req}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-5 pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] text-gray-400">
                        <span>Salary: {job.salaryRange}</span>
                        <span>{job.location}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleApplyClick(job)}
                      disabled={alreadyApplied}
                      className={`mt-6 w-full py-2 rounded-xl text-xs font-semibold text-center transition-all cursor-pointer ${
                        alreadyApplied
                          ? 'bg-slate-100 dark:bg-slate-850 text-slate-400 dark:text-slate-600 cursor-not-allowed border border-slate-200 dark:border-white/5'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/10'
                      }`}
                    >
                      {alreadyApplied ? 'Already Applied' : 'Apply Instantly'}
                    </button>
                  </GlassCard>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {/* Apply Workflow Confirmation & Validation Popup */}
      {showApplyModal && selectedJobToApply && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => { if (!isApplying) setShowApplyModal(false); }}
          />
          
          {/* Modal Container */}
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl p-6 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {!latestResumeId ? (
              // No Resume Uploaded State
              <div className="space-y-4 text-center py-4">
                <div className="mx-auto w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-gray-900 dark:text-white font-sans">Resume Required</h4>
                  <p className="text-xs text-gray-500 dark:text-slate-400 mt-2 font-medium">
                    Upload your resume before applying.
                  </p>
                </div>
                <div className="flex flex-col gap-2 pt-2">
                  <button
                    onClick={() => {
                      setShowApplyModal(false);
                      navigate('/resume-upload');
                    }}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md shadow-indigo-500/10"
                  >
                    Go to Resume Upload
                  </button>
                  <button
                    onClick={() => setShowApplyModal(false)}
                    className="w-full py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              // Confirm Application State
              <div className="space-y-4">
                <div className="flex items-center gap-3 border-b border-slate-100 dark:border-white/5 pb-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-gray-900 dark:text-white font-sans">Confirm Application</h4>
                    <p className="text-[10px] text-gray-400">VeriHire Dynamic Application Workflow</p>
                  </div>
                </div>

                <div className="space-y-2 bg-slate-50 dark:bg-slate-950/40 p-4 rounded-xl border border-slate-100 dark:border-white/5">
                  <div className="text-xs">
                    <span className="text-gray-400 block">Position:</span>
                    <span className="font-bold text-gray-900 dark:text-white">{selectedJobToApply.title}</span>
                  </div>
                  <div className="text-xs">
                    <span className="text-gray-400 block">Department:</span>
                    <span className="font-semibold text-indigo-500">{selectedJobToApply.department}</span>
                  </div>
                  <div className="text-xs pt-1">
                    <span className="text-gray-400 block">Active Resume:</span>
                    <span className="font-mono text-[10px] text-emerald-500 flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" /> {latestResume?.fileName || 'Primary_Resume.pdf'}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-gray-500 dark:text-slate-400 leading-relaxed">
                  Your verified skill evidence, professional experience, and academic traces will be dynamically summarized and transmitted directly to the recruiter's secure matrix dashboard.
                </p>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setShowApplyModal(false)}
                    disabled={isApplying}
                    className="flex-1 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmApply}
                    disabled={isApplying}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-md shadow-indigo-500/10 flex items-center justify-center gap-1"
                  >
                    {isApplying ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Applying...
                      </>
                    ) : (
                      'Confirm Apply'
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
