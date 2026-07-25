import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Sparkles, ChevronLeft, CheckCircle2, AlertCircle, AlertTriangle, 
  ArrowLeft, Calendar, Award, FileText, BookOpen, Briefcase, Code, 
  User, ExternalLink, RefreshCw, BarChart2, Check, HelpCircle, FileCheck,
  Clock, ArrowDown, Github
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth } from '../firebase';
import { ResumeXRayClaim, UserProfile } from '../types';
import { analyzeResumeXRay, extractExperienceCompanies, parserDebugStore, ParserDebugLog, calculateAIHiringScore } from '../utils/xrayAnalyzer';
import { buildTimeline } from '../utils/timelineAnalyzer';
import { analyzeGitHubProfile } from '../utils/githubAnalyzer';
import { calculateDynamicRecommendation } from '../utils/recommendationEngine';
import GlassCard from '../components/GlassCard';
import UnifiedVerificationSummary from '../components/UnifiedVerificationSummary';

export default function ResumeXRay() {
  const { resumeId } = useParams<{ resumeId: string }>();
  const navigate = useNavigate();

  const [user, setUser] = useState<UserProfile | null>(null);
  const [claims, setClaims] = useState<ResumeXRayClaim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedClaim, setSelectedClaim] = useState<ResumeXRayClaim | null>(null);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [recruiterNotes, setRecruiterNotes] = useState<{ [claimId: string]: string }>({});
  const [assessmentResult, setAssessmentResult] = useState<any | null>(null);
  const [resumeDoc, setResumeDoc] = useState<any | null>(null);

  // Debug states
  const [debugMatchedDocId, setDebugMatchedDocId] = useState<string | null>(null);
  const [debugClaimsList, setDebugClaimsList] = useState<any[]>([]);
  const [debugExperience, setDebugExperience] = useState<any[]>([]);
  const [debugLogStore, setDebugLogStore] = useState<ParserDebugLog | null>(null);
  const [debugExpanded, setDebugExpanded] = useState(false);

  // Auth Listener
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      if (!currentUser) {
        navigate('/login');
        return;
      }
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, [navigate]);

  // Load claims
  useEffect(() => {
    if (!resumeId) return;

    setLoading(true);
    setError(null);
    console.log("[DEBUG 6] Loading ResumeXRay page. resumeId:", resumeId);

    try {
      // Find the matching ResumeAnalysisDoc in local storage
      let matchedDoc: any = null;
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('vh_resume_analyses_')) {
          const analysesStr = localStorage.getItem(key);
          if (analysesStr) {
            const list = JSON.parse(analysesStr);
            const matched = list.find((a: any) => a.id === resumeId);
            if (matched) {
              matchedDoc = matched;
              break;
            }
          }
        }
      }

      if (!matchedDoc) {
        throw new Error('No resume analyzed yet.');
      }

      setDebugMatchedDocId(matchedDoc.id);
      setResumeDoc(matchedDoc);
      setDebugExperience(matchedDoc.parsedInfo?.experience || []);

      if (matchedDoc.parsedInfo) {
        extractExperienceCompanies(matchedDoc.parsedInfo);
        setDebugLogStore({ ...parserDebugStore });
      }

      console.log("[DEBUG 10] Found matching ResumeAnalysisDoc:", matchedDoc);
      
      // Load saved claims from DB
      const savedClaims = db.getResumeXRays(matchedDoc.id);
      setDebugClaimsList(savedClaims || []);
      
      if (!savedClaims || savedClaims.length === 0) {
        throw new Error('No resume analyzed yet.');
      }

      console.log("[DEBUG 11] Loaded saved claims:", savedClaims.length);

      // Load saved recruiter notes for this resume from local storage
      const savedNotesKey = `vh_xray_notes_${resumeId}`;
      const savedNotes = localStorage.getItem(savedNotesKey);
      const parsedNotes = savedNotes ? JSON.parse(savedNotes) : {};
      setRecruiterNotes(parsedNotes);

      // Merge saved notes into claims state
      const claimsWithNotes = savedClaims.map(c => ({
        ...c,
        recruiterNotes: parsedNotes[c.id] || c.recruiterNotes || ''
      }));

      console.log("[DEBUG 13] Setting claims in state. Count:", claimsWithNotes.length);
      setClaims(claimsWithNotes);

      const savedResult = db.getAssessmentResult(matchedDoc.id);
      setAssessmentResult(savedResult);

    } catch (err: any) {
      console.error(err);
      setError(err.message || 'No resume analyzed yet.');
    } finally {
      setLoading(false);
    }
  }, [resumeId]);

  // Handle note edits
  const handleSaveNote = (claimId: string, note: string) => {
    const nextNotes = { ...recruiterNotes, [claimId]: note };
    setRecruiterNotes(nextNotes);
    localStorage.setItem(`vh_xray_notes_${resumeId}`, JSON.stringify(nextNotes));

    // Also update inside claims list state
    setClaims(prev => prev.map(c => {
      if (c.id === claimId) {
        return { ...c, recruiterNotes: note };
      }
      return c;
    }));

    // Update in simulated DB
    const updatedClaims = claims.map(c => {
      if (c.id === claimId) {
        return { ...c, recruiterNotes: note };
      }
      return c;
    });
    db.saveResumeXRays(resumeId!, updatedClaims);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-gray-500 py-12">
        <div className="text-center space-y-4">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-500" />
          <p className="text-sm font-semibold tracking-wide font-sans animate-pulse">Running VeriHire AI X-Ray Scan...</p>
          <p className="text-xs text-gray-400">Authenticating claims and cross-referencing supporting source evidence</p>
        </div>
      </div>
    );
  }

  if (error || claims.length === 0) {
    const displayMsg = error || 'No resume analyzed yet.';
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-gray-500 p-6">
        <GlassCard className="p-8 max-w-md text-center space-y-4 border-slate-200 dark:border-white/5">
          <AlertCircle className="w-12 h-12 text-indigo-500 mx-auto" />
          <h3 className="font-bold text-lg text-gray-900 dark:text-white font-sans">Resume X-Ray Audit</h3>
          <p className="text-sm text-gray-500 dark:text-slate-400 font-medium">
            {displayMsg}
          </p>
          <button
            onClick={() => navigate(-1)}
            className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-500 transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" /> Go Back
          </button>
        </GlassCard>
      </div>
    );
  }

  // Statistics Computations
  const totalClaims = claims.length;
  const verifiedCount = claims.filter(c => c.status === 'VERIFIED').length;
  const pendingCount = claims.filter(c => c.status === 'NEEDS VERIFICATION').length;
  const inconsistentCount = claims.filter(c => c.status === 'INCONSISTENCY DETECTED').length;
  const evidenceCoverage = Math.round((verifiedCount / totalClaims) * 100);

  // Dynamic Recruiter Recommendation based on candidate's actual metrics:
  const fallbackParsed = resumeDoc?.parsedInfo || {
    fullName: resumeDoc?.candidateName || 'Not Provided',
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

  const githubUrl = fallbackParsed.github;
  const hasGithub = githubUrl && githubUrl !== 'Not Available' && githubUrl.trim() !== '';
  const githubAnalysis = hasGithub ? analyzeGitHubProfile(githubUrl, fallbackParsed.technicalSkills || []) : null;

  const dynamicRec = calculateDynamicRecommendation({
    claims,
    assessmentResult,
    githubAnalysis,
    resumeMatchScore
  });

  const recommendationStatus = dynamicRec.status;
  const recommendationColor = dynamicRec.colorClass + ' ' + dynamicRec.bgClass;
  const recommendationDesc = dynamicRec.description;

  // Grouped claim counts
  const categories = Array.from(new Set(claims.map(c => c.category)));

  // Categorized timeline (Education & Experience chronological milestone indicators)
  const milestoneClaims = claims.filter(c => 
    c.category === 'education_college' || 
    c.category === 'education_degree' || 
    c.category === 'experience_company'
  );

  // Filtered Claims
  const filteredClaims = claims.filter(c => {
    const categoryMatches = filterCategory === 'all' || c.category === filterCategory;
    const statusMatches = filterStatus === 'all' || c.status === filterStatus;
    return categoryMatches && statusMatches;
  });

  const getStatusBadgeStyles = (status: ResumeXRayClaim['status']) => {
    switch (status) {
      case 'VERIFIED':
        return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20';
      case 'NEEDS VERIFICATION':
        return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20';
      case 'INCONSISTENCY DETECTED':
        return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20';
    }
  };

  const getStatusLabel = (status: ResumeXRayClaim['status']) => {
    switch (status) {
      case 'VERIFIED':
        return 'Verified';
      case 'NEEDS VERIFICATION':
        return 'Needs Review';
      case 'INCONSISTENCY DETECTED':
        return 'Possible Mismatch';
      default:
        return status;
    }
  };

  const getCategoryIcon = (category: ResumeXRayClaim['category']) => {
    switch (category) {
      case 'personal':
        return <User className="w-4 h-4 text-sky-500" />;
      case 'education_college':
      case 'education_degree':
      case 'education_cgpa':
        return <BookOpen className="w-4 h-4 text-indigo-500" />;
      case 'experience_company':
      case 'experience_role':
      case 'internship':
        return <Briefcase className="w-4 h-4 text-amber-500" />;
      case 'project':
        return <Code className="w-4 h-4 text-emerald-500" />;
      case 'technical_skill':
        return <Code className="w-4 h-4 text-indigo-500" />;
      case 'soft_skill':
        return <User className="w-4 h-4 text-violet-500" />;
      case 'certification':
        return <Award className="w-4 h-4 text-rose-500" />;
      case 'achievement':
        return <Award className="w-4 h-4 text-yellow-500" />;
      case 'language':
        return <FileText className="w-4 h-4 text-cyan-500" />;
      default:
        return <FileText className="w-4 h-4 text-gray-500" />;
    }
  };

  const getCategoryLabel = (category: string) => {
    return category
      .split('_')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-gray-800 dark:text-slate-100 py-8 transition-colors duration-300 relative overflow-x-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Breadcrumbs */}
        <div className="flex justify-between items-center mb-6">
          <button
            onClick={() => navigate(-1)}
            className="group flex items-center space-x-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/5 hover:border-indigo-500/30 text-xs font-semibold cursor-pointer transition-all shadow-sm"
            id="back-btn"
          >
            <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Workspace</span>
          </button>

          <span className="text-[10px] uppercase font-mono tracking-wider bg-indigo-500/10 text-indigo-500 px-3 py-1 rounded-full font-bold">
            ⚡ VeriHire X-Ray Enabled
          </span>
        </div>

        {/* Hero Visual Card with Brand Header */}
        <GlassCard className="p-8 mb-8 border-slate-200 dark:border-white/5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-emerald-500/10 to-indigo-500/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
          <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                  <Sparkles className="w-4 h-4 animate-pulse" />
                </div>
                <span className="text-xs font-bold uppercase tracking-widest text-indigo-500 font-sans">
                  Resume X-Ray Audit Report
                </span>
              </div>
              <h1 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white font-sans tracking-tight">
                Objective Verification Engine
              </h1>
              <p className="text-xs text-gray-500 dark:text-slate-400 max-w-2xl leading-relaxed">
                VeriHire X-Ray evaluates listed achievements, education milestones, and career histories. 
                Using multi-point cryptographic timelines and static dependency maps, we extract pure, un-inflated talent reality.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
              <div className="px-5 py-4 bg-slate-900 text-white rounded-2xl border border-white/5 flex flex-col justify-between items-center text-center">
                <span className="font-mono text-xs uppercase tracking-wider text-slate-400">Claims Verified</span>
                <span className="text-2xl font-black text-emerald-400 font-mono mt-1">{verifiedCount} / {totalClaims}</span>
              </div>
              
              <div className="px-5 py-4 bg-slate-100 dark:bg-slate-900 text-gray-800 dark:text-white rounded-2xl border border-slate-200/50 dark:border-white/5 flex flex-col justify-between items-center text-center">
                <span className="font-mono text-xs uppercase tracking-wider text-gray-400 dark:text-slate-500">Credibility Index</span>
                <span className="text-2xl font-black text-indigo-500 font-mono mt-1">{evidenceCoverage}%</span>
              </div>
            </div>
          </div>

          {/* Dynamic AI Reviewer Next Step Banner */}
          <div className="mt-6 pt-6 border-t border-slate-200/50 dark:border-white/5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative">
            <div className="flex items-center gap-3">
              <div className={`px-3 py-1.5 rounded-xl border text-[11px] font-black tracking-wider uppercase font-sans ${recommendationColor}`}>
                {recommendationStatus}
              </div>
              <div>
                <h4 className="text-xs font-bold text-gray-900 dark:text-white font-sans">
                  AI Reviewer Next Step
                </h4>
                <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5 leading-relaxed font-sans">
                  {recommendationDesc}
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-3 self-end md:self-auto w-full sm:w-auto">
              <button
                onClick={() => navigate(`/resume-assessment/${resumeId}`)}
                className={`flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold shadow-md cursor-pointer transition-all w-full sm:w-auto ${
                  assessmentResult 
                    ? 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500/20 shadow-emerald-500/5' 
                    : 'bg-indigo-600 text-white hover:bg-indigo-500 shadow-indigo-500/10 animate-pulse'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {assessmentResult 
                    ? `AI Assessment: ${assessmentResult.overallScore}%` 
                    : 'Start AI Assessment'}
                </span>
              </button>

              <div className="text-[10px] text-gray-400 font-mono bg-slate-100 dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200/50 dark:border-white/5 w-full sm:w-auto text-center">
                Source Evidence Ratio: {verifiedCount} verified / {inconsistentCount} flagged / {pendingCount} unverified
              </div>
            </div>
          </div>
        </GlassCard>

        {/* Dashboard Visual Summary Cards Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8" id="summary-metrics">
          {/* Card 1: Verified */}
          <GlassCard className="p-5 border-l-4 border-l-emerald-500 border-slate-200 dark:border-white/5 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Verified Claims</span>
              <h3 className="text-2xl font-black text-gray-900 dark:text-white font-mono mt-1">{verifiedCount}</h3>
              <p className="text-[10px] text-emerald-500 font-semibold mt-1 flex items-center">
                <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Successfully verified
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500">
              <Check className="w-5 h-5 stroke-[2.5]" />
            </div>
          </GlassCard>

          {/* Card 2: Needs Verification */}
          <GlassCard className="p-5 border-l-4 border-l-amber-500 border-slate-200 dark:border-white/5 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Needs Review</span>
              <h3 className="text-2xl font-black text-gray-900 dark:text-white font-mono mt-1">{pendingCount}</h3>
              <p className="text-[10px] text-amber-500 font-semibold mt-1 flex items-center">
                <AlertCircle className="w-3.5 h-3.5 mr-1" /> Awaiting active reference
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-500">
              <HelpCircle className="w-5 h-5" />
            </div>
          </GlassCard>

          {/* Card 3: Inconsistencies */}
          <GlassCard className="p-5 border-l-4 border-l-rose-500 border-slate-200 dark:border-white/5 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Possible Mismatches</span>
              <h3 className="text-2xl font-black text-gray-900 dark:text-white font-mono mt-1">{inconsistentCount}</h3>
              <p className="text-[10px] text-rose-500 font-semibold mt-1 flex items-center">
                {inconsistentCount > 0 ? (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5 mr-1" /> Timing or score variance
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Clean timeline audit
                  </>
                )}
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-rose-500/10 flex items-center justify-center text-rose-500">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </GlassCard>

          {/* Card 4: Evidence Coverage Progress */}
          <GlassCard className="p-5 border-l-4 border-l-indigo-500 border-slate-200 dark:border-white/5 flex flex-col justify-between">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[10px] font-bold uppercase text-gray-400 tracking-wider">Evidence Coverage</span>
              <span className="text-sm font-black text-indigo-500 font-mono">{evidenceCoverage}%</span>
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-200/50 dark:border-white/5 mb-2">
              <div className="bg-indigo-500 h-full rounded-full" style={{ width: `${evidenceCoverage}%` }}></div>
            </div>
            <p className="text-[9px] text-gray-400">
              Verified points vs pending claims ratio
            </p>
          </GlassCard>
        </div>

        {/* GitHub Verification Card */}
        {(() => {
          const githubUrl = resumeDoc?.parsedInfo?.github;
          const hasGithub = githubUrl && githubUrl !== 'Not Available' && githubUrl.trim() !== '';
          const githubAnalysis = hasGithub ? analyzeGitHubProfile(githubUrl, resumeDoc?.parsedInfo?.technicalSkills || []) : null;

          return (
            <GlassCard className="p-6 mb-8 border-slate-200 dark:border-white/5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-4 mb-4 flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Github className="w-5 h-5 text-indigo-500" />
                  <div>
                    <h3 className="font-bold text-sm text-gray-900 dark:text-white font-sans flex items-center gap-1.5">
                      <span>GitHub Profile Verification</span>
                      {hasGithub && (
                        <span className="text-[9px] uppercase font-mono bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded font-bold">
                          {githubAnalysis?.status}
                        </span>
                      )}
                    </h3>
                    <p className="text-[10px] text-gray-400">Cross-referencing technical skills and project structures with public repository source code</p>
                  </div>
                </div>
                {hasGithub && githubAnalysis && (
                  <div className="bg-indigo-500/15 border border-indigo-500/20 px-3 py-2 rounded-xl text-center">
                    <span className="block text-[8px] uppercase tracking-wider font-mono font-extrabold text-indigo-400">Match Score</span>
                    <span className="text-xl font-black text-indigo-500 font-mono">{githubAnalysis.matchScore}%</span>
                  </div>
                )}
              </div>

              {!hasGithub || !githubAnalysis ? (
                <div className="py-4 text-center">
                  <p className="text-xs text-gray-400 italic">GitHub profile not provided.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                  {/* Left panel: Info stats */}
                  <div className="md:col-span-5 space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-white/5">
                        <span className="block text-[9px] uppercase tracking-wider text-gray-400 font-mono font-bold">Username</span>
                        <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-indigo-500 hover:underline inline-flex items-center gap-0.5 mt-0.5">
                          @{githubAnalysis.username} <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                      <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-white/5">
                        <span className="block text-[9px] uppercase tracking-wider text-gray-400 font-mono font-bold">Repositories Found</span>
                        <span className="text-xs font-black text-gray-900 dark:text-white font-mono block mt-0.5">{githubAnalysis.repositoryCount} public repos</span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div>
                        <span className="block text-[9px] uppercase tracking-wider text-gray-400 font-mono font-bold mb-1.5">Languages Detected</span>
                        <div className="flex flex-wrap gap-1.5">
                          {githubAnalysis.languages.map((lang, idx) => (
                            <span key={idx} className="text-[10px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/10 px-2 py-0.5 rounded-lg">
                              {lang}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="block text-[9px] uppercase tracking-wider text-gray-400 font-mono font-bold mb-1.5">Frameworks Detected</span>
                        <div className="flex flex-wrap gap-1.5">
                          {githubAnalysis.frameworks.map((fw, idx) => (
                            <span key={idx} className="text-[10px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/10 px-2 py-0.5 rounded-lg">
                              {fw}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-white/5 space-y-1">
                        <span className="block text-[9px] uppercase tracking-wider text-gray-400 font-mono font-bold">Repository Activity & Quality Audit</span>
                        <p className="text-[10px] text-gray-500 dark:text-slate-400 leading-normal">{githubAnalysis.activity}</p>
                        <p className="text-[10px] text-gray-500 dark:text-slate-400 leading-normal border-t border-slate-100 dark:border-white/5 pt-1.5 mt-1.5">{githubAnalysis.consistency}</p>
                      </div>
                    </div>
                  </div>

                  {/* Right panel: Skills corroboration list */}
                  <div className="md:col-span-7 border-t md:border-t-0 md:border-l border-slate-100 dark:border-white/5 pt-6 md:pt-0 md:pl-6 space-y-3">
                    <span className="block text-[9px] uppercase tracking-wider text-gray-400 font-mono font-bold">Resume Technical Skills Comparison</span>
                    
                    {githubAnalysis.skillsComparison.length === 0 ? (
                      <p className="text-xs text-gray-400 italic">No technical skills detected in resume to compare.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {githubAnalysis.skillsComparison.map((item, idx) => (
                          <div 
                            key={idx} 
                            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                              item.found 
                                ? 'bg-emerald-500/5 border-emerald-500/10 dark:border-emerald-500/5' 
                                : 'bg-amber-500/5 border-amber-500/10 dark:border-amber-500/5'
                            }`}
                          >
                            <span className="text-xs font-bold text-gray-900 dark:text-white truncate">{item.skill}</span>
                            <span className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-lg flex items-center gap-1 font-sans flex-shrink-0 ${
                              item.found 
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/10' 
                                : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/10'
                            }`}>
                              {item.found ? (
                                <>
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                  <span>Verified</span>
                                </>
                              ) : (
                                <>
                                  <HelpCircle className="w-2.5 h-2.5" />
                                  <span>Needs Review</span>
                                </>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </GlassCard>
          );
        })()}

        {assessmentResult && resumeDoc && (
          <div className="mb-8">
            <UnifiedVerificationSummary 
              resumeDoc={resumeDoc} 
              assessmentResult={assessmentResult} 
              isRecruiter={false} 
            />
          </div>
        )}

        {/* Interactive Chronological Timeline of Major Claims */}
        {milestoneClaims.length > 0 && (
          <GlassCard className="p-6 mb-8 border-slate-200 dark:border-white/5">
            <h3 className="font-bold text-sm text-gray-900 dark:text-white font-sans mb-4 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-indigo-500" />
              <span>Interactive Verification Timeline</span>
            </h3>
            
            <div className="relative pl-6 border-l-2 border-indigo-500/20 space-y-6 py-2">
              {milestoneClaims.map((claim, idx) => {
                const isVerified = claim.status === 'VERIFIED';
                const isInconsistent = claim.status === 'INCONSISTENCY DETECTED';
                
                return (
                  <div key={claim.id} className="relative group">
                    {/* Timeline Node marker */}
                    <div className={`absolute -left-[31px] top-1 w-4 h-4 rounded-full border-2 bg-white dark:bg-slate-950 flex items-center justify-center ${
                      isVerified ? 'border-emerald-500' : isInconsistent ? 'border-rose-500' : 'border-amber-500'
                    }`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${
                        isVerified ? 'bg-emerald-500' : isInconsistent ? 'bg-rose-500' : 'bg-amber-500'
                      }`} />
                    </div>

                    <div 
                      onClick={() => setSelectedClaim(claim)}
                      className="cursor-pointer bg-slate-50/50 dark:bg-slate-900/30 border border-slate-200/50 dark:border-white/5 p-4 rounded-xl hover:border-indigo-500/40 dark:hover:border-indigo-500/20 transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest bg-slate-200/50 dark:bg-white/5 px-2 py-0.5 rounded">
                            {getCategoryLabel(claim.category)}
                          </span>
                          <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase ${getStatusBadgeStyles(claim.status)}`}>
                            {getStatusLabel(claim.status)}
                          </span>
                        </div>
                        <h4 className="font-bold text-xs text-gray-900 dark:text-white mt-1.5 font-sans">
                          {claim.claim}
                        </h4>
                      </div>

                      <div className="flex items-center gap-4 text-right">
                        <div className="hidden sm:block">
                          <p className="text-[9px] uppercase font-mono text-gray-400">Confidence Score</p>
                          <p className="text-xs font-black text-indigo-500 font-mono">{claim.confidence}%</p>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-slate-400 rotate-180" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        )}

        {/* Career Timeline Analysis */}
        {resumeDoc?.parsedInfo && (() => {
          const { events, gaps } = buildTimeline(resumeDoc.parsedInfo);
          return (
            <GlassCard className="p-6 mb-8 border-slate-200 dark:border-white/5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 pb-3 border-b border-slate-100 dark:border-white/5">
                <div>
                  <h3 className="font-bold text-sm text-gray-900 dark:text-white font-sans flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-indigo-500" />
                    <span>Career Timeline Analysis</span>
                  </h3>
                  <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5">
                    Chronological audit of education, experience, and internships with automated gap detection.
                  </p>
                </div>
              </div>

              {events.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-slate-400 italic">No timeline events found in resume.</p>
              ) : (
                <div className="space-y-4 max-w-2xl mx-auto">
                  {/* Visual Chronological Timeline */}
                  <div className="flex flex-col items-center">
                    {events.map((event, idx) => {
                      const nextEvent = events[idx + 1];
                      const gapAfter = gaps.find(g => 
                        g.startDate.getTime() >= event.endDate.getTime() && 
                        (nextEvent ? g.endDate.getTime() <= nextEvent.startDate.getTime() : true)
                      );

                      return (
                        <React.Fragment key={event.id}>
                          {/* Event Node */}
                          <div className="w-full flex items-stretch">
                            <div className="w-16 flex-shrink-0 flex flex-col items-center justify-center font-mono text-[10px] text-gray-400 font-semibold">
                              <span>{event.startDate.getFullYear()}</span>
                              <span className="text-[8px] opacity-60">to</span>
                              <span>{event.isCurrent ? 'Pres' : event.endDate.getFullYear()}</span>
                            </div>

                            <div className="relative flex flex-col items-center px-4">
                              <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                                event.type === 'education' ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/20 text-sky-500' :
                                event.type === 'experience' ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-500' :
                                'border-teal-500 bg-teal-50 dark:bg-teal-950/20 text-teal-500'
                              }`}>
                                <div className="w-1.5 h-1.5 rounded-full bg-current" />
                              </div>
                              {idx < events.length - 1 && <div className="w-0.5 flex-grow bg-slate-200 dark:bg-white/10" />}
                            </div>

                            <div className="flex-grow pb-4">
                              <div className="bg-slate-50/50 dark:bg-slate-900/30 border border-slate-100 dark:border-white/5 p-3 rounded-xl">
                                <div className="flex items-center gap-1.5 mb-1">
                                  <span className={`text-[9px] uppercase tracking-wider font-mono font-bold px-1.5 py-0.5 rounded ${
                                    event.type === 'education' ? 'bg-sky-500/10 text-sky-500 border border-sky-500/10' :
                                    event.type === 'experience' ? 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/10' :
                                    'bg-teal-500/10 text-teal-500 border border-teal-500/10'
                                  }`}>
                                    {event.type}
                                  </span>
                                  <span className="text-gray-400 dark:text-slate-500 text-[10px] font-medium font-sans">
                                    {event.displayDate}
                                  </span>
                                </div>
                                <h4 className="font-bold text-xs text-gray-900 dark:text-white font-sans">
                                  {event.title}
                                </h4>
                                <p className="text-[11px] text-gray-500 dark:text-slate-400 font-sans mt-0.5">
                                  {event.subtitle}
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Transition connector / Arrow / Gap Block */}
                          {idx < events.length - 1 && (
                            <div className="w-full flex items-stretch min-h-[30px]">
                              <div className="w-16 flex-shrink-0" />
                              <div className="relative flex flex-col items-center px-4">
                                <div className="w-0.5 flex-grow bg-slate-200 dark:bg-white/10" />
                              </div>
                              <div className="flex-grow flex items-center py-2">
                                {gapAfter ? (
                                  <div className="w-full bg-amber-50/50 dark:bg-amber-950/10 border border-dashed border-amber-200 dark:border-amber-900/30 p-3.5 rounded-xl flex items-start gap-3 my-1">
                                    <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                                    <div className="space-y-1">
                                      <p className="text-xs font-bold text-amber-700 dark:text-amber-400 font-sans">
                                        Career Gap Detected: {gapAfter.durationText}
                                      </p>
                                      <p className="text-[10px] text-gray-500 dark:text-slate-400 font-sans">
                                        <span className="font-semibold text-gray-400">Position:</span> {gapAfter.positionText}
                                      </p>
                                      <p className="text-[10px] text-slate-600 dark:text-slate-300 bg-white/60 dark:bg-slate-950/40 p-2 rounded-lg border border-slate-100 dark:border-white/5 font-sans leading-relaxed">
                                        <span className="font-semibold text-amber-600 dark:text-amber-500">Explanation:</span> {gapAfter.explanation || 'No explanation provided.'}
                                      </p>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="flex items-center text-slate-300 dark:text-slate-700 text-xs pl-2 select-none font-sans">
                                    <ArrowDown className="w-3 h-3 text-slate-300 dark:text-slate-700" />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {/* Gap summary status block */}
                  <div className="mt-6 pt-4 border-t border-slate-100 dark:border-white/5">
                    {gaps.length > 0 ? (
                      <div className="bg-amber-50/20 dark:bg-amber-950/5 border border-amber-200/50 dark:border-amber-900/20 p-4 rounded-xl flex items-start gap-3">
                        <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                        <div>
                          <h4 className="text-xs font-bold text-amber-800 dark:text-amber-400 font-sans">
                            {gaps.length} Significant Career Gap{gaps.length > 1 ? 's' : ''} Identified
                          </h4>
                          <p className="text-[10px] text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                            Automated timeline scan flagged {gaps.length} period{gaps.length > 1 ? 's' : ''} of inactivity exceeding 6 months. Review the chronological breakdowns and candidate explanations above.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-emerald-50/20 dark:bg-emerald-950/5 border border-emerald-200/50 dark:border-emerald-900/20 p-4 rounded-xl flex items-start gap-3">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                        <div>
                          <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-400 font-sans">
                            No significant career gaps detected.
                          </h4>
                          <p className="text-[10px] text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                            The candidate has a continuous timeline of verified educational and professional milestones with no gaps exceeding 6 months (excluding normal breaks or overlapping internships).
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </GlassCard>
          );
        })()}

        {/* Categories Tab Navigation & Status Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200 dark:border-white/5">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'all', label: 'All Claims' },
              { id: 'personal', label: 'Personal' },
              { id: 'education_college', label: 'Education' },
              { id: 'experience_company', label: 'Experience' },
              { id: 'project', label: 'Projects' },
              { id: 'technical_skill', label: 'Tech Skills' },
              { id: 'soft_skill', label: 'Soft Skills' },
              { id: 'certification', label: 'Certifications' }
            ].map(cat => (
              <button
                key={cat.id}
                onClick={() => setFilterCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all border ${
                  filterCategory === cat.id
                    ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-500/15'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/5 text-gray-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs text-gray-400 font-semibold font-sans">Filter Status:</span>
            <select
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/5 text-xs text-gray-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-sans"
            >
              <option value="all">All Statuses</option>
              <option value="VERIFIED">🟢 Verified</option>
              <option value="NEEDS VERIFICATION">🟡 Needs Review</option>
              <option value="INCONSISTENCY DETECTED">🔴 Possible Mismatch</option>
            </select>
          </div>
        </div>

        {/* Staggered Grid of Claims */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" id="claims-grid">
          {filteredClaims.length === 0 ? (
            <GlassCard className="p-8 text-center text-gray-500 text-xs border-slate-200 dark:border-white/5 col-span-full">
              <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-400" />
              No claims match the chosen filters. Try resetting category or status filters.
            </GlassCard>
          ) : (
            filteredClaims.map((claim) => {
              const isVerified = claim.status === 'VERIFIED';
              const isInconsistent = claim.status === 'INCONSISTENCY DETECTED';
              
              return (
                <GlassCard
                  key={claim.id}
                  hoverable
                  onClick={() => setSelectedClaim(claim)}
                  className="p-5 flex flex-col justify-between border-slate-200 dark:border-white/5 cursor-pointer relative overflow-hidden"
                >
                  <div>
                    {/* Category Label with Icon */}
                    <div className="flex justify-between items-center mb-3">
                      <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        {getCategoryIcon(claim.category)}
                        <span>{getCategoryLabel(claim.category)}</span>
                      </div>
                      
                      <div className={`w-3.5 h-3.5 rounded-full flex items-center justify-center font-bold ${
                        isVerified ? 'bg-emerald-500 text-white' : isInconsistent ? 'bg-rose-500 text-white' : 'bg-amber-500 text-white'
                      }`}>
                        <div className="w-1.5 h-1.5 rounded-full bg-white"></div>
                      </div>
                    </div>

                    {/* Claim Title */}
                    <h3 className="text-xs font-bold text-gray-900 dark:text-white leading-relaxed line-clamp-3 mb-4 font-sans">
                      {claim.claim}
                    </h3>
                  </div>

                  {/* Footer containing Status Badge and Confidence */}
                  <div className="pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between">
                    <span className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase tracking-wide ${getStatusBadgeStyles(claim.status)}`}>
                      {getStatusLabel(claim.status)}
                    </span>
                    
                    <div className="text-right">
                      <span className="text-[9px] text-gray-400 font-mono">Confidence</span>
                      <p className="font-mono text-xs font-black text-indigo-500">{claim.confidence}%</p>
                    </div>
                  </div>
                </GlassCard>
              );
            })
          )}
        </div>

        {/* Temporary Debug Panel */}
        <div id="debug-panel" className="mt-12 p-6 bg-slate-900 border border-slate-700/50 rounded-2xl space-y-6 text-slate-300 font-mono">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></div>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">VeriHire Debug Console (Temporary)</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
              <span className="text-slate-500 block mb-1 font-bold">URL Parameter (resumeId):</span>
              <span className="text-emerald-400 font-bold">{resumeId}</span>
            </div>
            <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800">
              <span className="text-slate-500 block mb-1 font-bold">Matched Document ID (matchedDoc.id):</span>
              <span className="text-indigo-400 font-bold">{debugMatchedDocId || "NULL (Not Found)"}</span>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-400">1. Raw Resume Experience Array (resume.experience):</h4>
            <pre className="max-h-60 overflow-y-auto p-4 bg-slate-950 text-[11px] leading-relaxed rounded-xl border border-slate-800 whitespace-pre-wrap select-all">
              {JSON.stringify(debugExperience, null, 2)}
            </pre>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold text-slate-400">2. Complete claimsList JSON (db.getResumeXRays):</h4>
            <pre className="max-h-80 overflow-y-auto p-4 bg-slate-950 text-[11px] leading-relaxed rounded-xl border border-slate-800 whitespace-pre-wrap select-all">
              {JSON.stringify(debugClaimsList, null, 2)}
            </pre>
          </div>

          {/* Collapsible Parser Debug Section */}
          <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/40 space-y-0">
            <button 
              onClick={() => setDebugExpanded(!debugExpanded)}
              className="w-full flex items-center justify-between p-4 cursor-pointer hover:bg-slate-950/60 transition-colors text-left"
            >
              <span className="text-sm font-bold text-slate-300">🔍 Live Parser Debug Details</span>
              <span className="text-xs text-indigo-400 font-bold">
                {debugExpanded ? 'Click to Collapse' : 'Click to Expand'}
              </span>
            </button>
            {debugExpanded && (
              <div className="p-4 border-t border-slate-800/60 space-y-4">
                <div className="space-y-1">
                  <h5 className="text-xs font-bold text-indigo-400">1. resume.rawText:</h5>
                  <pre className="max-h-40 overflow-y-auto p-3 bg-slate-950 text-[10px] rounded border border-slate-800 whitespace-pre-wrap select-all">
                    {debugLogStore?.rawText || 'NULL'}
                  </pre>
                </div>

                <div className="space-y-1">
                  <h5 className="text-xs font-bold text-indigo-400">2. lines after split('\n'):</h5>
                  <pre className="max-h-45 overflow-y-auto p-3 bg-slate-950 text-[10px] rounded border border-slate-800 whitespace-pre select-all">
                    {debugLogStore?.lines && debugLogStore.lines.length > 0
                      ? debugLogStore.lines.map((l: string, idx: number) => `[${idx}] ${l}`).join('\n')
                      : 'NULL'}
                  </pre>
                </div>

                <div className="space-y-1">
                  <h5 className="text-xs font-bold text-indigo-400">3. currentSection changes:</h5>
                  <pre className="max-h-32 overflow-y-auto p-3 bg-slate-950 text-[10px] rounded border border-slate-800 whitespace-pre-wrap select-all">
                    {debugLogStore?.sectionChanges && debugLogStore.sectionChanges.length > 0 
                      ? debugLogStore.sectionChanges.join('\n') 
                      : 'No section changes triggered'}
                  </pre>
                </div>

                <div className="space-y-1">
                  <h5 className="text-xs font-bold text-indigo-400">4. experienceLines:</h5>
                  <pre className="max-h-40 overflow-y-auto p-3 bg-slate-950 text-[10px] rounded border border-slate-800 whitespace-pre-wrap select-all">
                    {debugLogStore?.experienceLines && debugLogStore.experienceLines.length > 0 
                      ? debugLogStore.experienceLines.join('\n') 
                      : 'No experience lines extracted'}
                  </pre>
                </div>

                <div className="space-y-1">
                  <h5 className="text-xs font-bold text-indigo-400">5. parsedExpItems:</h5>
                  <pre className="max-h-40 overflow-y-auto p-3 bg-slate-950 text-[10px] rounded border border-slate-800 whitespace-pre-wrap select-all">
                    {JSON.stringify(debugLogStore?.parsedExpItems, null, 2) || 'NULL'}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Interactive Sliding Side Panel for Claim Specifications */}
      <AnimatePresence>
        {selectedClaim && (
          <>
            {/* Backdrop Blur */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.4 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedClaim(null)}
              className="fixed inset-0 bg-black z-40"
            />

            {/* Sliding Panel */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 150 }}
              className="fixed right-0 top-0 h-full w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-white/10 shadow-2xl z-50 overflow-y-auto"
            >
              <div className="p-6 md:p-8 space-y-6">
                
                {/* Close & Header Actions */}
                <div className="flex justify-between items-center pb-4 border-b border-slate-200 dark:border-white/10">
                  <div className="flex items-center space-x-2">
                    {getCategoryIcon(selectedClaim.category)}
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      {getCategoryLabel(selectedClaim.category)} Analysis
                    </span>
                  </div>
                  
                  <button
                    onClick={() => setSelectedClaim(null)}
                    className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 cursor-pointer transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4 rotate-180" />
                  </button>
                </div>

                {/* Claim Headline */}
                <div className="space-y-2">
                  <h2 className="text-base font-extrabold text-gray-900 dark:text-white leading-relaxed font-sans">
                    {selectedClaim.claim}
                  </h2>
                  
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className={`text-[10px] px-2.5 py-1 rounded-xl font-bold uppercase tracking-wider ${getStatusBadgeStyles(selectedClaim.status)}`}>
                      {selectedClaim.status}
                    </span>
                    
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 font-mono">
                      Confidence: {selectedClaim.confidence}%
                    </span>

                    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                      selectedClaim.riskLevel === 'Low'
                        ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                        : selectedClaim.riskLevel === 'Medium'
                        ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                        : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                    }`}>
                      Risk Level: {selectedClaim.riskLevel}
                    </span>
                  </div>
                </div>

                {/* AI Reasoning Section */}
                <div className="p-4 bg-indigo-500/5 border border-indigo-500/10 rounded-2xl space-y-2">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                    <span>Explainable Auditing Synthesis</span>
                  </h4>
                  <p className="text-xs text-gray-700 dark:text-slate-300 leading-relaxed font-sans">
                    {selectedClaim.reason}
                  </p>
                </div>

                {/* Evidence Found Checklist */}
                {selectedClaim.evidence.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Evidence Found ({selectedClaim.evidence.length})</span>
                    </h4>
                    <div className="space-y-2 bg-emerald-500/5 dark:bg-emerald-500/5 p-4 rounded-2xl border border-emerald-500/10">
                      {selectedClaim.evidence.map((ev, i) => (
                        <div key={i} className="flex items-start space-x-2 text-xs text-gray-600 dark:text-slate-300">
                          <Check className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0 stroke-[2.5]" />
                          <span className="font-sans font-medium">{ev}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Missing Evidence Warning Alert */}
                {selectedClaim.missingEvidence.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-amber-500 flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Missing Supporting Evidence</span>
                    </h4>
                    <div className="space-y-2 bg-amber-500/5 p-4 rounded-2xl border border-amber-500/10">
                      {selectedClaim.missingEvidence.map((me, i) => (
                        <div key={i} className="flex items-start space-x-2 text-xs text-gray-600 dark:text-slate-300">
                          <AlertCircle className="w-3.5 h-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
                          <span className="font-sans font-semibold">{me}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Suggested Interview Questions */}
                {selectedClaim.suggestedQuestions.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 flex items-center gap-1">
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>Suggested Verification Interview Questions</span>
                    </h4>
                    <div className="space-y-2 bg-slate-50 dark:bg-slate-950/50 p-4 rounded-2xl border border-slate-200/50 dark:border-white/5">
                      {selectedClaim.suggestedQuestions.map((q, i) => (
                        <div key={i} className="p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-white/5 space-y-1">
                          <p className="text-xs font-bold text-gray-900 dark:text-white font-sans">Question {i+1}:</p>
                          <p className="text-xs text-gray-600 dark:text-slate-300 font-sans italic leading-relaxed">
                            "{q}"
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Improvement Suggestions */}
                {selectedClaim.improvementSuggestions.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-sky-500 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" />
                      <span>Suggestions</span>
                    </h4>
                    <ul className="space-y-1.5 list-disc list-inside text-xs text-gray-600 dark:text-slate-300 pl-2">
                      {selectedClaim.improvementSuggestions.map((s, i) => (
                        <li key={i} className="font-sans leading-relaxed">{s}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Recruiter Notes Area (Real-time storage persistence!) */}
                <div className="pt-4 border-t border-slate-200 dark:border-white/10 space-y-3">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                    <FileCheck className="w-3.5 h-3.5" />
                    <span>Review Notes</span>
                  </h4>
                  <p className="text-[10px] text-gray-400">
                    Add custom review comments or reference notes. Notes are stored securely.
                  </p>
                  
                  <textarea
                    rows={4}
                    value={recruiterNotes[selectedClaim.id] || ''}
                    onChange={(e) => handleSaveNote(selectedClaim.id, e.target.value)}
                    placeholder="Enter custom screening logs, reference feedback, or test credentials..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-slate-950/50 text-xs font-sans text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all placeholder:text-gray-400"
                  />
                </div>

              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
