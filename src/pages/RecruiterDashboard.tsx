import { useState, useEffect, FormEvent, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Briefcase, PlusCircle, CheckCircle, BarChart3, Shield,
  RefreshCw, FileText, AlertTriangle, ExternalLink, Building, Info, Plus, X, Sparkles,
  Check, Award, Calendar, Download, TrendingUp, HelpCircle, XCircle, ChevronLeft, ArrowLeft,
  Clock, ArrowDown, AlertCircle, CheckCircle2, Github, ClipboardList
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { auth, db } from '../firebase';
import { UserProfile, RecruiterProfile, JobListing, ResumeAnalysis, ResumeXRayClaim, InterviewQuestionsResult } from '../types';
import GlassCard from '../components/GlassCard';
import { analyzeResumeXRay, calculateAIHiringScore } from '../utils/xrayAnalyzer';
import { buildTimeline } from '../utils/timelineAnalyzer';
import { analyzeGitHubProfile } from '../utils/githubAnalyzer';
import { calculateDynamicRecommendation } from '../utils/recommendationEngine';
import AIDecisionPanel from '../components/AIDecisionPanel';
import CategoryAnalyticsGrid from '../components/CategoryAnalyticsGrid';
import ClaimDetailDrawer from '../components/ClaimDetailDrawer';
import UnifiedVerificationSummary from '../components/UnifiedVerificationSummary';
import { downloadAssessmentReportPDF } from '../utils/pdfGenerator';

export default function RecruiterDashboard() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [profile, setProfile] = useState<RecruiterProfile | null>(null);
  const [activeTab, setActiveTab] = useState<'applicants' | 'jobs' | 'post-job'>('applicants');
  const [jobs, setJobs] = useState<JobListing[]>([]);
  const [analyses, setAnalyses] = useState<ResumeAnalysis[]>([]);
  const [selectedAnalysis, setSelectedAnalysis] = useState<ResumeAnalysis | null>(null);
  const [subTab, setSubTab] = useState<'evaluation' | 'match' | 'analytics'>('evaluation');
  const [checkedActions, setCheckedActions] = useState<Record<string, boolean>>({});
  const [claimsList, setClaimsList] = useState<ResumeXRayClaim[]>([]);
  const [editingNotesClaimId, setEditingNotesClaimId] = useState<string | null>(null);
  const [claimNotesText, setClaimNotesText] = useState<string>('');
  const [viewingEvidenceClaimId, setViewingEvidenceClaimId] = useState<string | null>(null);

  // Reset subtab and checked actions when candidate changes
  useEffect(() => {
    setSubTab('evaluation');
    setViewingEvidenceClaimId(null);
    setEditingNotesClaimId(null);
    if (selectedAnalysis) {
      const checklistKey = `vh_checklist_${selectedAnalysis.id}`;
      const persistedChecklistStr = localStorage.getItem(checklistKey);
      setCheckedActions(persistedChecklistStr ? JSON.parse(persistedChecklistStr) : {});
      
      const claims = getClaimsForAnalysis(selectedAnalysis);
      setClaimsList(claims);
    } else {
      setCheckedActions({});
      setClaimsList([]);
    }
  }, [selectedAnalysis?.id]);

  // Filter, search and sort state
  const [claimSearch, setClaimSearch] = useState('');
  const [claimStatusFilter, setClaimStatusFilter] = useState('All');
  const [claimSortBy, setClaimSortBy] = useState('Confidence');

  // Recruiter assessment comments & recommendation states
  const [recruiterCommentsText, setRecruiterCommentsText] = useState<string>('');
  const [aiRecommendationText, setAiRecommendationText] = useState<string>('');
  const [appStatus, setAppStatus] = useState<string>('Applied');
  const [recReviewStatus, setRecReviewStatus] = useState<string>('Awaiting Review');

  // AI Interview Questions states
  const [interviewQuestions, setInterviewQuestions] = useState<InterviewQuestionsResult | null>(null);
  const [isGeneratingInterviewQuestions, setIsGeneratingInterviewQuestions] = useState(false);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);

  // Feedback alerts state
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 5000);
  };

  // Reset filter & load recruiter notes when candidate changes
  useEffect(() => {
    setClaimSearch('');
    setClaimStatusFilter('All');
    setClaimSortBy('Confidence');
    setExpandedQuestionId(null);

    if (selectedAnalysis) {
      const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
      const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : selectedAnalysis.id;
      const res = db.getAssessmentResult(xrayResumeId);
      if (res) {
        setRecruiterCommentsText(res.recruiterComments || '');
        setAiRecommendationText(res.aiRecommendation || 'Proceed with normal review');
      } else {
        setRecruiterCommentsText('');
        setAiRecommendationText('Proceed with normal review');
      }

      // Load specific application status
      const candidateProfile = db.getCandidateProfile(selectedAnalysis.candidateId);
      const application = candidateProfile.appliedJobs.find(app => app.id === selectedAnalysis.jobId);
      if (application) {
        setAppStatus(application.status || 'Applied');
        setRecReviewStatus(application.recruiterReviewStatus || 'Awaiting Review');
      } else {
        setAppStatus('Applied');
        setRecReviewStatus('Awaiting Review');
      }

      // Load existing generated interview questions
      const existingIQ = db.getInterviewQuestions(xrayResumeId);
      setInterviewQuestions(existingIQ);
    } else {
      setRecruiterCommentsText('');
      setAiRecommendationText('Proceed with normal review');
      setAppStatus('Applied');
      setRecReviewStatus('Awaiting Review');
      setInterviewQuestions(null);
    }
  }, [selectedAnalysis?.id]);

  const handleSaveRecruiterComments = async () => {
    if (!selectedAnalysis) return;
    const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
    const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : selectedAnalysis.id;
    const res = db.getAssessmentResult(xrayResumeId);
    
    if (res) {
      const updated = {
        ...res,
        recruiterComments: recruiterCommentsText,
        aiRecommendation: aiRecommendationText
      };
      db.saveAssessmentResult(xrayResumeId, updated);
    }

    // Save candidate application status and recruiter review status
    await db.updateApplicationStatus(selectedAnalysis.candidateId, selectedAnalysis.jobId, appStatus, recReviewStatus);
    
    showToast("Candidate application status, review metrics, and screening recommendations successfully updated and synchronized!");
  };

  const handleGenerateInterviewQuestions = async () => {
    if (!selectedAnalysis) return;
    
    setIsGeneratingInterviewQuestions(true);
    try {
      const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
      const resumeDoc = candAnalyses.length > 0 ? candAnalyses[0] : null;
      if (!resumeDoc) {
        throw new Error("Candidate parsed resume not found.");
      }
      
      const assessmentResult = db.getAssessmentResult(resumeDoc.id);
      if (!assessmentResult) {
        throw new Error("Technical assessment result not found. Please ensure the candidate has completed the assessment.");
      }
      
      const response = await fetch("/api/gemini/generate-interview-questions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          resumeText: resumeDoc.parsedInfo?.rawText || "",
          candidateName: selectedAnalysis.candidateName,
          candidateSkills: resumeDoc.parsedInfo?.technicalSkills || [],
          assessmentResult
        })
      });
      
      if (!response.ok) {
        throw new Error("Failed to call generation API");
      }
      
      const data = await response.json();
      if (!data.questions) {
        throw new Error("No questions returned from API");
      }
      
      const result: InterviewQuestionsResult = {
        candidateId: selectedAnalysis.candidateId,
        resumeId: resumeDoc.id,
        generatedAt: new Date().toISOString(),
        questions: data.questions
      };
      
      await db.saveInterviewQuestions(resumeDoc.id, result);
      setInterviewQuestions(result);
    } catch (err: any) {
      console.error("Error generating interview questions:", err);
      showToast(err.message || "Failed to generate interview questions. Please try again.", "error");
    } finally {
      setIsGeneratingInterviewQuestions(false);
    }
  };

  const handleDownloadPDFReport = (candidateName: string, assessmentResult: any) => {
    downloadAssessmentReportPDF(candidateName, assessmentResult);
  };

  // Memoized dynamic calculations and stats for the selected candidate
  const statsAndMetrics = useMemo(() => {
    if (!selectedAnalysis) return null;

    const claims = claimsList.length > 0 ? claimsList : getClaimsForAnalysis(selectedAnalysis);
    const totalClaims = claims.length;
    const verifiedClaims = claims.filter(c => c.status === 'VERIFIED').length;
    const rejectedClaims = claims.filter(c => c.status === 'REJECTED').length;
    const pendingClaims = claims.filter(c => c.status === 'NEEDS VERIFICATION').length;
    const inconsistentClaims = claims.filter(c => c.status === 'INCONSISTENCY DETECTED').length;
    const needsVerificationCount = claims.filter(c => c.status === 'NEEDS VERIFICATION' || c.status === 'INCONSISTENCY DETECTED').length;

    const averageConfidence = totalClaims > 0 ? Math.round(claims.reduce((sum, c) => sum + c.confidence, 0) / totalClaims) : 0;
    const highestConfidence = totalClaims > 0 ? Math.max(...claims.map(c => c.confidence)) : 0;
    const lowestConfidence = totalClaims > 0 ? Math.min(...claims.map(c => c.confidence)) : 0;

    // Overall Completion % (Requirement 2)
    const overallCompletionPercent = totalClaims > 0 ? Math.round(((verifiedClaims + rejectedClaims) / totalClaims) * 100) : 0;

    // Credibility Score (Legacy calculation)
    const verificationScore = totalClaims > 0 ? Math.round((verifiedClaims / totalClaims) * 100) : 0;

    let scoreLabel = 'High Risk';
    let scoreColor = 'text-rose-500';
    let scoreBg = 'bg-rose-500/10';
    let scoreBorder = 'border-rose-500/20';
    if (verificationScore >= 90) {
      scoreLabel = 'Excellent';
      scoreColor = 'text-emerald-500';
      scoreBg = 'bg-emerald-500/10';
      scoreBorder = 'border-emerald-500/20';
    } else if (verificationScore >= 75) {
      scoreLabel = 'Good';
      scoreColor = 'text-indigo-500';
      scoreBg = 'bg-indigo-500/10';
      scoreBorder = 'border-indigo-500/20';
    } else if (verificationScore >= 50) {
      scoreLabel = 'Moderate';
      scoreColor = 'text-amber-500';
      scoreBg = 'bg-amber-500/10';
      scoreBorder = 'border-amber-500/20';
    }

    // Category Analytics helper
    const getCategoryStats = (label: string, categories: string[]) => {
      const catClaims = claims.filter(c => categories.includes(c.category));
      const totalCount = catClaims.length;
      const verifiedCount = catClaims.filter(c => c.status === 'VERIFIED').length;
      const pendingCount = catClaims.filter(c => c.status === 'NEEDS VERIFICATION' || c.status === 'INCONSISTENCY DETECTED').length;
      const rejectedCount = catClaims.filter(c => c.status === 'REJECTED').length;
      const avgConfidence = totalCount > 0 ? Math.round(catClaims.reduce((sum, c) => sum + c.confidence, 0) / totalCount) : 0;
      const percentage = totalCount > 0 ? Math.round((verifiedCount / totalCount) * 100) : 0;
      return { label, total: totalCount, verified: verifiedCount, pending: pendingCount, rejected: rejectedCount, avgConfidence, percentage };
    };

    const categoryData = [
      getCategoryStats('Personal', ['personal']),
      getCategoryStats('Education', ['education_degree', 'education_college', 'education_cgpa']),
      getCategoryStats('Experience', ['experience_company', 'experience_role', 'internship']),
      getCategoryStats('Projects', ['project']),
      getCategoryStats('Technical Skills', ['technical_skill']),
      getCategoryStats('Soft Skills', ['soft_skill']),
      getCategoryStats('Certifications', ['certification', 'achievement', 'language'])
    ];

    // Fetch Parsed Resume from local DB (Requirement 6)
    const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
    const resumeDoc = candAnalyses.length > 0 ? candAnalyses[0] : null;
    const parsed = resumeDoc?.parsedInfo;

    // 6. Resume Summary Generation (Requirement 6)
    const internshipsCount = parsed?.internships?.length || 0;
    const projectsCount = parsed?.projects?.length || 0;
    const skillsCount = parsed?.technicalSkills?.length || 0;
    const certificationsCount = parsed?.certifications?.length || 0;

    const coreLanguage = parsed?.technicalSkills?.find(s => 
      ['Python', 'TypeScript', 'JavaScript', 'React', 'Rust', 'Go', 'Java', 'C++', 'AWS', 'Kubernetes'].includes(s)
    ) || parsed?.technicalSkills?.[0] || 'TypeScript';

    const highCgpa = parsed?.education?.some(e => {
      const cgpaNum = parseFloat(e.cgpa);
      return !isNaN(cgpaNum) && cgpaNum >= 3.5 || e.cgpa.toLowerCase().includes('first') || e.cgpa.toLowerCase().includes('distinction');
    });
    const academicText = highCgpa ? 'Good academic consistency' : 'Standard educational credentials';

    // 7. Strength Detection (Requirement 7)
    const strengths: string[] = [];
    if (parsed) {
      if (parsed.technicalSkills && parsed.technicalSkills.length >= 5) {
        strengths.push('Strong Technical Stack');
      }
      const hasVerifiedEdu = claims.some(c => c.category.startsWith('education') && c.status === 'VERIFIED');
      if (hasVerifiedEdu) {
        strengths.push('Verified Education');
      }
      if (parsed.projects && parsed.projects.length >= 2) {
        strengths.push('Good Project Portfolio');
      }
      if ((parsed.internships && parsed.internships.length > 0) || claims.some(c => c.category === 'internship')) {
        strengths.push('Relevant Internship');
      }
      const hasHighConfidenceSkills = claims.some(c => c.category === 'technical_skill' && c.confidence >= 90);
      if (hasHighConfidenceSkills) {
        strengths.push('High Confidence Skills');
      }
    }
    if (strengths.length === 0) {
      strengths.push('Verified Technical Profile');
    }

    // 8. Weakness Detection (Requirement 8)
    const weaknesses: string[] = [];
    if (parsed) {
      if (!parsed.github || parsed.github.toLowerCase().includes('placeholder') || parsed.github === '') {
        weaknesses.push('Missing GitHub Link');
      }
      if (!parsed.portfolio || parsed.portfolio.toLowerCase().includes('placeholder') || parsed.portfolio === '') {
        weaknesses.push('Missing Portfolio Link');
      }
      const hasUnverifiedCerts = parsed.certifications && parsed.certifications.length > 0 && claims.some(c => c.category === 'certification' && c.status !== 'VERIFIED');
      if (hasUnverifiedCerts || (parsed.certifications && parsed.certifications.length === 0)) {
        weaknesses.push('Missing Certification Proof');
      }
      const hasLowExpEvidence = claims.some(c => c.category.startsWith('experience') && c.confidence < 75);
      if (hasLowExpEvidence) {
        weaknesses.push('Low Experience Evidence');
      }
      weaknesses.push('No formal reference recommendation letters attached');
    }
    if (weaknesses.length === 0) {
      weaknesses.push('Minor evidence gaps in subsidiary milestones');
    }

    // 9. Risk Assessment (Requirement 9)
    const highRiskCount = claims.filter(c => c.riskLevel === 'High').length;
    const mediumRiskCount = claims.filter(c => c.riskLevel === 'Medium').length;
    const lowRiskCount = claims.filter(c => c.riskLevel === 'Low').length;
    
    let overallRisk: 'Low Risk' | 'Medium Risk' | 'High Risk' = 'Low Risk';
    let riskReason = '';
    let riskColorClass = 'text-emerald-500';
    let riskBgClass = 'bg-emerald-500/10 border-emerald-500/20';

    if (rejectedClaims > 0 || inconsistentClaims > 0 || highRiskCount > 0) {
      overallRisk = 'High Risk';
      riskColorClass = 'text-rose-500';
      riskBgClass = 'bg-rose-500/10 border-rose-500/20';
      riskReason = rejectedClaims > 0 
        ? `Triggered by ${rejectedClaims} rejected claim(s) and critical verification flags.`
        : `Timeline overlaps or unverified high-risk career milestones detected.`;
    } else if (pendingClaims / totalClaims > 0.4 || averageConfidence < 75 || mediumRiskCount > 1) {
      overallRisk = 'Medium Risk';
      riskColorClass = 'text-amber-500';
      riskBgClass = 'bg-amber-500/10 border-amber-500/20';
      riskReason = `Pending verifications account for ${Math.round((pendingClaims / totalClaims) * 100)}% of candidate profile.`;
    } else {
      overallRisk = 'Low Risk';
      riskColorClass = 'text-emerald-500';
      riskBgClass = 'bg-emerald-500/10 border-emerald-500/20';
      riskReason = 'Profile verifications indicate high data accuracy and fully cohesive career milestones.';
    }

    // 10. Hiring Recommendation (Requirement 10)
    const fallbackParsed = parsed || {
      fullName: selectedAnalysis?.candidateName || 'Not Provided',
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

    let hiringScoreResult = calculateAIHiringScore(claims, fallbackParsed);
    const resumeMatchScore = hiringScoreResult.overallScore;

    const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : selectedAnalysis?.id;
    const assessmentResult = xrayResumeId ? db.getAssessmentResult(xrayResumeId) : null;

    const githubUrl = fallbackParsed.github;
    const hasGithub = githubUrl && githubUrl !== 'Not Available' && githubUrl.trim() !== '';
    const githubAnalysis = hasGithub ? analyzeGitHubProfile(githubUrl, fallbackParsed.technicalSkills || []) : null;

    const dynamicRec = calculateDynamicRecommendation({
      claims,
      assessmentResult,
      githubAnalysis,
      resumeMatchScore
    });

    const hiringRecommendation = dynamicRec.status;
    const recBadgeClass = dynamicRec.badgeClass;
    const recDescription = dynamicRec.description;

    let recAction = 'Needs Review';
    if (hiringRecommendation === 'Highly Recommended') recAction = 'Proceed to Direct Offer';
    else if (hiringRecommendation === 'Recommended') recAction = 'Proceed to Interview / Offer';
    else if (hiringRecommendation === 'Recommended with Training') recAction = 'Schedule Training & Offer';
    else if (hiringRecommendation === 'Needs Further Technical Interview') recAction = 'Schedule Technical Round 2';
    else if (hiringRecommendation === 'Needs Skill Improvement') recAction = 'Reject / Hold for Training';
    else if (hiringRecommendation === 'High Hiring Risk') recAction = 'In-depth Manual Reference Check';
    else if (hiringRecommendation === 'Not Recommended') recAction = 'Reject candidate';

    const rec = {
      status: hiringRecommendation,
      badgeClass: recBadgeClass,
      description: recDescription,
      action: recAction
    };

    const aiExplanation = dynamicRec.description;

    // Checklist items tailored dynamically
    const checklistItems = [
      { id: 'email', label: 'Verify Email Address', checked: !!checkedActions['email'], category: 'personal' },
      { id: 'phone', label: 'Verify Phone Number', checked: !!checkedActions['phone'], category: 'personal' },
      { id: 'edu', label: 'Verify Academic Degrees', checked: !!checkedActions['edu'], category: 'education' },
      { id: 'emp', label: 'Verify Previous Employment Records', checked: !!checkedActions['emp'], category: 'experience' },
      { id: 'cert', label: 'Verify Certifications & Credentials', checked: !!checkedActions['cert'], category: 'certification' },
      { id: 'projects', label: 'Review Hands-on Project Portfolio', checked: !!checkedActions['projects'], category: 'project' },
      { id: 'ref', label: 'Contact Listed Professional References', checked: !!checkedActions['ref'], category: 'experience' },
      { id: 'interview', label: 'Conduct Specialized Technical Interview', checked: !!checkedActions['interview'], category: 'technical_skill' }
    ].filter(item => {
      if (item.id === 'email') return !!parsed?.email;
      if (item.id === 'phone') return !!parsed?.phone;
      if (item.id === 'edu') return claims.some(c => c.category.startsWith('education'));
      if (item.id === 'emp') return claims.some(c => c.category.startsWith('experience') || c.category === 'internship');
      if (item.id === 'cert') return claims.some(c => c.category === 'certification');
      if (item.id === 'projects') return claims.some(c => c.category === 'project');
      if (item.id === 'ref') return verificationScore < 85 || claims.some(c => c.riskLevel === 'Medium' || c.riskLevel === 'High');
      if (item.id === 'interview') return claims.some(c => c.category === 'technical_skill');
      return true;
    });

    const completedChecklistCount = checklistItems.filter(item => checkedActions[item.id]).length;
    const totalChecklistCount = checklistItems.length;
    const checklistProgressPercent = totalChecklistCount > 0 ? Math.round((completedChecklistCount / totalChecklistCount) * 100) : 0;

    const verifiedPercent = totalClaims > 0 ? Math.round((verifiedClaims / totalClaims) * 100) : 0;
    const pendingPercent = totalClaims > 0 ? Math.round((pendingClaims / totalClaims) * 100) : 0;
    const rejectedPercent = totalClaims > 0 ? Math.round((rejectedClaims / totalClaims) * 100) : 0;
    const inconsistencyPercent = totalClaims > 0 ? Math.round((inconsistentClaims / totalClaims) * 100) : 0;

    if (assessmentResult) {
      let finalScore = hiringScoreResult.overallScore;
      let components = [...hiringScoreResult.components];
      
      if (assessmentResult.overallScore >= 80) {
        finalScore = Math.min(100, finalScore + 5);
        components.push({
          name: "Technical Assessment Bonus",
          weight: 5,
          score: 100,
          confidence: assessmentResult.integrityScore ?? 100,
          explanation: `Excellent performance of ${assessmentResult.overallScore}% in the personalized technical assessment. Dynamic recruitment bonus applied.`,
          strengths: assessmentResult.strengths || [],
          weaknesses: []
        });
      } else if (assessmentResult.overallScore < 60) {
        finalScore = Math.max(0, finalScore - 15);
        components.push({
          name: "Technical Assessment Penalty",
          weight: 15,
          score: 30,
          confidence: assessmentResult.integrityScore ?? 100,
          explanation: `Gaps identified in core technologies during secure assessment (Score: ${assessmentResult.overallScore}%).`,
          strengths: [],
          weaknesses: assessmentResult.weaknesses || []
        });
      } else {
        components.push({
          name: "Technical Assessment Baseline",
          weight: 0,
          score: assessmentResult.overallScore,
          confidence: assessmentResult.integrityScore ?? 100,
          explanation: `Satisfactory completion of assessment with a score of ${assessmentResult.overallScore}%.`,
          strengths: assessmentResult.strengths || [],
          weaknesses: assessmentResult.weaknesses || []
        });
      }
      
      hiringScoreResult = {
        ...hiringScoreResult,
        overallScore: finalScore,
        components
      };
    }

    return {
      claims,
      hiringScoreResult,
      totalClaims,
      verifiedClaims,
      rejectedClaims,
      pendingClaims,
      inconsistentClaims,
      needsVerificationCount,
      averageConfidence,
      highestConfidence,
      lowestConfidence,
      overallCompletionPercent,
      verificationScore,
      scoreLabel,
      scoreColor,
      scoreBg,
      scoreBorder,
      categoryData,
      parsed,
      internshipsCount,
      projectsCount,
      skillsCount,
      certificationsCount,
      coreLanguage,
      academicText,
      strengths,
      weaknesses,
      highRiskCount,
      mediumRiskCount,
      lowRiskCount,
      overallRisk,
      riskReason,
      riskColorClass,
      riskBgClass,
      hiringRecommendation,
      recBadgeClass,
      recDescription,
      rec,
      aiExplanation,
      checklistItems,
      checklistProgressPercent,
      verifiedPercent,
      pendingPercent,
      rejectedPercent,
      inconsistencyPercent
    };
  }, [claimsList, selectedAnalysis?.id, checkedActions]);

  // Memoized filtered claims for search & status filtering
  const filteredClaims = useMemo(() => {
    if (!selectedAnalysis) return [];
    const claims = claimsList.length > 0 ? claimsList : getClaimsForAnalysis(selectedAnalysis);
    if (!claims) return [];
    
    return claims.filter(c => {
      // Search matching
      const matchesSearch = claimSearch === '' || 
        c.claim.toLowerCase().includes(claimSearch.toLowerCase()) ||
        c.category.toLowerCase().includes(claimSearch.toLowerCase()) ||
        (c.recruiterNotes && c.recruiterNotes.toLowerCase().includes(claimSearch.toLowerCase()));

      // Status/Risk/Category filtering
      let matchesFilter = true;
      if (claimStatusFilter === 'Verified') {
        matchesFilter = c.status === 'VERIFIED';
      } else if (claimStatusFilter === 'Needs Verification') {
        matchesFilter = c.status === 'NEEDS VERIFICATION' || c.status === 'INCONSISTENCY DETECTED';
      } else if (claimStatusFilter === 'Rejected') {
        matchesFilter = c.status === 'REJECTED';
      } else if (claimStatusFilter === 'High Risk') {
        matchesFilter = c.riskLevel === 'High';
      } else if (claimStatusFilter === 'Low Risk') {
        matchesFilter = c.riskLevel === 'Low';
      } else if (claimStatusFilter === 'Education') {
        matchesFilter = c.category.startsWith('education');
      } else if (claimStatusFilter === 'Experience') {
        matchesFilter = c.category.startsWith('experience') || c.category === 'internship';
      } else if (claimStatusFilter === 'Projects') {
        matchesFilter = c.category === 'project';
      } else if (claimStatusFilter === 'Technical Skills') {
        matchesFilter = c.category === 'technical_skill';
      } else if (claimStatusFilter === 'Certifications') {
        matchesFilter = c.category === 'certification';
      }

      return matchesSearch && matchesFilter;
    });
  }, [claimsList, selectedAnalysis?.id, claimSearch, claimStatusFilter]);

  // Memoized sorted claims
  const sortedClaims = useMemo(() => {
    return [...filteredClaims].sort((a, b) => {
      if (claimSortBy === 'Confidence') {
        return b.confidence - a.confidence;
      }
      if (claimSortBy === 'Risk') {
        const riskScore = (r: string) => r === 'High' ? 3 : r === 'Medium' ? 2 : 1;
        return riskScore(b.riskLevel) - riskScore(a.riskLevel);
      }
      if (claimSortBy === 'Newest') {
        const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return timeB - timeA;
      }
      if (claimSortBy === 'Oldest') {
        const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
        const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
        return timeA - timeB;
      }
      if (claimSortBy === 'Category') {
        return a.category.localeCompare(b.category);
      }
      if (claimSortBy === 'Verification Status') {
        const statusScore = (s: string) => {
          if (s === 'REJECTED') return 4;
          if (s === 'INCONSISTENCY DETECTED') return 3;
          if (s === 'NEEDS VERIFICATION') return 2;
          return 1;
        };
        return statusScore(b.status) - statusScore(a.status);
      }
      return 0;
    });
  }, [filteredClaims, claimSortBy]);

  // Fetch real resume claims dynamically
  const getClaimsForAnalysis = (analysis: ResumeAnalysis): ResumeXRayClaim[] => {
    if (!analysis) return [];
    const candAnalyses = db.getResumeAnalyses(analysis.candidateId);
    const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : analysis.id;
    return db.getResumeXRays(xrayResumeId);
  };

  const handleUpdateClaimStatus = (claimId: string, newStatus: ResumeXRayClaim['status']) => {
    if (!selectedAnalysis) return;
    const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
    const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : selectedAnalysis.id;
    const currentClaims = getClaimsForAnalysis(selectedAnalysis);
    const updated = currentClaims.map(c => c.id === claimId ? { ...c, status: newStatus } : c);
    setClaimsList(updated);
    db.saveResumeXRays(xrayResumeId, updated);
  };

  const handleUpdateClaimNotes = (claimId: string, notes: string) => {
    if (!selectedAnalysis) return;
    const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
    const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : selectedAnalysis.id;
    const currentClaims = getClaimsForAnalysis(selectedAnalysis);
    const updated = currentClaims.map(c => c.id === claimId ? { ...c, recruiterNotes: notes } : c);
    setClaimsList(updated);
    db.saveResumeXRays(xrayResumeId, updated);
  };

  const handleExportPDF = (candidateName: string, stats: any, recommendation: any, categoryData: any, strengths: string[], weaknesses: string[]) => {
    const doc = new jsPDF();
    
    // PAGE 1: EXECUTIVE SUMMARY
    // Header styling
    doc.setFillColor(15, 23, 42); // slate-900 background for header
    doc.rect(0, 0, 210, 40, 'F');
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(255, 255, 255);
    doc.text("VERIHIRE SYSTEM AUDIT REPORT", 20, 20);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184); // light slate gray
    doc.text(`INTELLIGENT RECRUITER AUDITING SYSTEM  |  GENERATED ON: ${new Date().toLocaleDateString()}`, 20, 30);
    
    // Candidate Profile Section
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text("1. Candidate Profile & Resume Summary", 20, 52);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(51, 65, 85);
    doc.text(`Candidate Name: ${candidateName}`, 20, 62);
    doc.text(`Target Job Title: ${selectedAnalysis?.jobTitle || 'N/A'}`, 20, 68);
    doc.text(`Global Match Score: ${selectedAnalysis?.matchScore || 0}%`, 20, 74);
    
    // Resume summary indicators (Requirement 6)
    if (statsAndMetrics) {
      doc.text(`Core Tech Language: ${statsAndMetrics.coreLanguage}`, 110, 62);
      doc.text(`Projects Analyzed: ${statsAndMetrics.projectsCount}`, 110, 68);
      doc.text(`Total Skills Identified: ${statsAndMetrics.skillsCount}`, 110, 74);
    }
    
    // Verification Summary
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text("2. Verification Summary Statistics", 20, 88);
    
    // Draw table background
    doc.setFillColor(248, 250, 252);
    doc.rect(20, 93, 170, 38, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.rect(20, 93, 170, 38, 'S');
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text("Verification Metric", 25, 99);
    doc.text("Count / Value", 120, 99);
    doc.line(20, 102, 190, 102);
    
    doc.setFont("helvetica", "normal");
    doc.text("Total Claims Audited", 25, 107);
    doc.setFont("helvetica", "bold");
    doc.text(`${stats.total}`, 120, 107);
    
    doc.setFont("helvetica", "normal");
    doc.text("Verified Claims", 25, 113);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(16, 185, 129); // green
    doc.text(`${stats.verified}`, 120, 113);
    doc.setTextColor(71, 85, 105);
    
    doc.setFont("helvetica", "normal");
    doc.text("Pending/Needs Verification", 25, 119);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(245, 158, 11); // amber
    doc.text(`${stats.pending}`, 120, 119);
    doc.setTextColor(71, 85, 105);
    
    doc.setFont("helvetica", "normal");
    doc.text("Rejected / Possible Mismatches", 25, 125);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(239, 68, 68); // rose
    doc.text(`${stats.inconsistent}`, 120, 125);
    doc.setTextColor(71, 85, 105);
    
    // Verification Score Highlight
    doc.setFillColor(239, 246, 255); // blue bg
    doc.rect(20, 136, 170, 18, 'F');
    doc.rect(20, 136, 170, 18, 'S');
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text("Overall Verification Credibility Score:", 25, 147);
    doc.setFontSize(12);
    doc.setTextColor(79, 70, 229);
    doc.text(`${stats.score}% - ${stats.scoreLabel}`, 110, 147);
    
    // Recruiter Recommendation
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(15, 23, 42);
    doc.text("3. Hiring Next Step & Explanation", 20, 166);
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(79, 70, 229);
    doc.text(recommendation.status, 20, 173);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    const splitDesc = doc.splitTextToSize(recommendation.description, 170);
    doc.text(splitDesc, 20, 179);
    
    // AI Explainability paragraph (Requirement 2)
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text("Explainable System Insights:", 20, 196);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    if (statsAndMetrics) {
      const splitExplanation = doc.splitTextToSize(statsAndMetrics.aiExplanation, 170);
      doc.text(splitExplanation, 20, 202);
    }
    
    // Page 1 Footer
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text("VeriHire Verification Engine - Confidential Executive Report (Page 1 of 2)", 20, 285);
    
    // PAGE 2: DEEP DIVE AUDIT DETAILS
    doc.addPage();
    
    // Page 2 Header
    doc.setFillColor(15, 23, 42); // slate-900 background for header
    doc.rect(0, 0, 210, 30, 'F');
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.setTextColor(255, 255, 255);
    doc.text("VERIHIRE SYSTEM AUDIT REPORT  |  DEEP DIVE", 20, 15);
    doc.setFontSize(8);
    doc.text(`CANDIDATE: ${candidateName.toUpperCase()}`, 20, 23);
    
    // 4. Category Analytics
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("4. Category-Wise Verification Breakdowns", 20, 42);
    
    doc.setFillColor(250, 250, 250);
    doc.rect(20, 47, 170, 52, 'F');
    doc.rect(20, 47, 170, 52, 'S');
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text("Category", 24, 53);
    doc.text("Verified", 70, 53);
    doc.text("Pending", 95, 53);
    doc.text("Rejected", 120, 53);
    doc.text("Avg Confidence", 145, 53);
    doc.text("Verified %", 172, 53);
    doc.line(20, 56, 190, 56);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    let catY = 62;
    categoryData.forEach((cat: any) => {
      doc.setFont("helvetica", "bold");
      doc.text(cat.label, 24, catY);
      doc.setFont("helvetica", "normal");
      doc.text(`${cat.verified}`, 70, catY);
      doc.text(`${cat.pending}`, 95, catY);
      doc.text(`${cat.rejected}`, 120, catY);
      doc.text(`${cat.avgConfidence}%`, 145, catY);
      doc.text(`${cat.percentage}%`, 172, catY);
      catY += 6;
    });
    
    // 5. Interactive Recruiter Checklist Status
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("5. Recruiter Verification Checklist", 20, 110);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    if (statsAndMetrics) {
      doc.text(`Checklist Completion: ${statsAndMetrics.checklistProgressPercent}% (${statsAndMetrics.checklistItems.filter((i:any) => checkedActions[i.id]).length}/${statsAndMetrics.checklistItems.length} tasks completed)`, 20, 116);
      
      let checkY = 122;
      statsAndMetrics.checklistItems.forEach((item: any) => {
        const isChecked = checkedActions[item.id];
        doc.setFont("helvetica", isChecked ? "bold" : "normal");
        doc.setTextColor(isChecked ? 16 : 100, isChecked ? 185 : 116, isChecked ? 129 : 139);
        doc.text(isChecked ? "[X]" : "[ ]", 25, checkY);
        doc.setTextColor(71, 85, 105);
        doc.text(item.label, 35, checkY);
        checkY += 5.5;
      });
    }
    
    // Strengths & Weaknesses (on Page 2)
    const riskY = 172;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text("6. Audit Insights & Risk Assessment", 20, riskY);
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(16, 185, 129); // green for strengths
    doc.text("KEY VERIFIED STRENGTHS:", 20, riskY + 8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    let sy2 = riskY + 13;
    strengths.slice(0, 3).forEach((str) => {
      doc.text(`• ${str}`, 20, sy2);
      sy2 += 5;
    });
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(239, 68, 68); // red for weaknesses
    doc.text("IDENTIFIED RISK GAPS & WEAKNESSES:", 20, sy2 + 3);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(71, 85, 105);
    let wy2 = sy2 + 8;
    weaknesses.slice(0, 3).forEach((wk) => {
      doc.text(`• ${wk}`, 20, wy2);
      wy2 += 5;
    });
    
    // Recruiter Notes & Saved Claims Section
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text("7. Review Notes", 20, wy2 + 4);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    let notesWritten = false;
    let noteY = wy2 + 9;
    
    const claimsWithNotes = (statsAndMetrics?.claims || []).filter((c: any) => !!c.recruiterNotes);
    if (claimsWithNotes.length > 0) {
      claimsWithNotes.slice(0, 3).forEach((c: any) => {
        notesWritten = true;
        const claimText = c.claim.length > 50 ? c.claim.substring(0, 47) + "..." : c.claim;
        const noteText = c.recruiterNotes.length > 70 ? c.recruiterNotes.substring(0, 67) + "..." : c.recruiterNotes;
        doc.setFont("helvetica", "bold");
        doc.text(`Claim: "${claimText}"`, 20, noteY);
        doc.setFont("helvetica", "normal");
        doc.text(`Review Note: ${noteText}`, 25, noteY + 4.5);
        noteY += 10;
      });
    }
    
    if (!notesWritten) {
      doc.text("No workspace claim notes recorded. All dynamic claims list was evaluated as compliant.", 20, noteY);
    }
    
    // Page 2 Footer
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text("VeriHire Verification Engine - Confidential Executive Report (Page 2 of 2)", 20, 285);
    
    // Save PDF
    doc.save(`VeriHire_XRay_Report_${candidateName.replace(/\s+/g, '_')}.pdf`);
  };

  // New Job state
  const [jobTitle, setJobTitle] = useState('');
  const [department, setDepartment] = useState('Engineering');
  const [location, setLocation] = useState('San Francisco, CA (Hybrid)');
  const [jobType, setJobType] = useState<'Full-time' | 'Part-time' | 'Contract' | 'Remote'>('Full-time');
  const [description, setDescription] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [salaryRange, setSalaryRange] = useState('$150,000 - $180,000');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      if (!currentUser) {
        navigate('/login');
        return;
      }
      if (currentUser.role !== 'recruiter') {
        navigate(`/${currentUser.role}`);
        return;
      }
      setUser(currentUser);
      setProfile(db.getRecruiterProfile(currentUser.uid));
    });

    setJobs(db.getJobs());
    setAnalyses(db.getAnalyses());

    return () => unsubscribe();
  }, [navigate]);

  const handlePostJob = async (e: FormEvent) => {
    e.preventDefault();
    if (!jobTitle || !description) return;

    const requirements = requirementsText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);

    const newJob = await db.addJob({
      title: jobTitle,
      department,
      location,
      type: jobType,
      description,
      requirements,
      salaryRange
    });

    // Reset Form
    setJobTitle('');
    setDescription('');
    setRequirementsText('');
    setSalaryRange('$150,000 - $180,000');
    setSuccessMsg(`Position for "${newJob.title}" posted successfully! Active candidates are now being matched.`);
    setJobs(db.getJobs());

    // Update recruiter active jobs count in mock profile
    if (user && profile) {
      const updated = await db.updateRecruiterProfile(user.uid, {
        activeJobsCount: profile.activeJobsCount + 1
      });
      setProfile(updated);
    }

    setTimeout(() => {
      setSuccessMsg(null);
      setActiveTab('jobs');
    }, 2500);
  };

  const renderEvaluationSummary = () => {
    if (!selectedAnalysis) return null;

    const metrics = statsAndMetrics;
    if (!metrics) return null;

    const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
    const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : selectedAnalysis.id;
    const assessmentResult = xrayResumeId ? db.getAssessmentResult(xrayResumeId) : null;

    // Calculate Scores for the Summary Card
    const resumeMatchScore = selectedAnalysis.matchScore || 0;
    const assessmentScore = assessmentResult ? assessmentResult.overallScore : null;
    
    const githubUrl = metrics.parsed?.github;
    const hasGithub = githubUrl && githubUrl !== 'Not Available' && githubUrl.trim() !== '';
    const githubAnalysis = hasGithub ? analyzeGitHubProfile(githubUrl, metrics.parsed?.technicalSkills || []) : null;
    const githubMatchScore = githubAnalysis ? githubAnalysis.matchScore : null;
    const integrityScore = assessmentResult ? (assessmentResult.integrityScore ?? 100) : null;

    // Overall Hiring Score formula combining Resume, Assessment, and GitHub
    let overallHiringScore = 0;
    let scoreFormulaLabel = "";
    if (assessmentScore !== null) {
      if (githubMatchScore !== null) {
        overallHiringScore = Math.round((resumeMatchScore * 0.3) + (assessmentScore * 0.5) + (githubMatchScore * 0.2));
        scoreFormulaLabel = "Weighted: 30% Resume, 50% Assessment, 20% GitHub";
      } else {
        overallHiringScore = Math.round((resumeMatchScore * 0.4) + (assessmentScore * 0.6));
        scoreFormulaLabel = "Weighted: 40% Resume, 60% Assessment (GitHub N/A)";
      }
    } else {
      if (githubMatchScore !== null) {
        overallHiringScore = Math.round((resumeMatchScore * 0.6) + (githubMatchScore * 0.4));
        scoreFormulaLabel = "Weighted: 60% Resume, 40% GitHub (Assessment Pending)";
      } else {
        overallHiringScore = resumeMatchScore;
        scoreFormulaLabel = "Baseline: 100% Resume Analysis (Assessment/GitHub N/A)";
      }
    }

    // High conviction levels based on overall hiring score
    let hiringScoreLevel = "Needs Review";
    let hiringScoreColor = "text-amber-500 border-amber-500/20 bg-amber-500/5";
    if (overallHiringScore >= 85) {
      hiringScoreLevel = "Outstanding Match";
      hiringScoreColor = "text-emerald-500 border-emerald-500/20 bg-emerald-500/5";
    } else if (overallHiringScore >= 70) {
      hiringScoreLevel = "Strong Match";
      hiringScoreColor = "text-indigo-500 border-indigo-500/20 bg-indigo-500/5";
    } else if (overallHiringScore < 50) {
      hiringScoreLevel = "Caution / Match Gaps";
      hiringScoreColor = "text-rose-500 border-rose-500/20 bg-rose-500/5";
    }

    const timelineData = metrics.parsed ? buildTimeline(metrics.parsed) : { events: [], gaps: [] };

    return (
      <div className="space-y-6 text-slate-800 dark:text-slate-100 animate-fadeIn">
        {/* Candidate Summary Card (Top Bento Grid) */}
        <div className="p-6 border border-indigo-500/10 rounded-2xl bg-indigo-50/5 dark:bg-indigo-950/5 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-200/50 dark:border-white/5 pb-4 gap-3">
            <div>
              <h4 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider font-sans">
                Unified Candidate Evaluation Summary
              </h4>
              <p className="text-[10px] text-gray-400 font-mono mt-0.5">{scoreFormulaLabel}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-bold uppercase px-3 py-1 rounded-full border ${hiringScoreColor}`}>
                {hiringScoreLevel}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Overall Hiring Score */}
            <div className="p-4 bg-gradient-to-br from-indigo-500/10 to-indigo-600/5 border border-indigo-500/20 rounded-xl flex flex-col justify-between col-span-2 lg:col-span-1 shadow-sm">
              <span className="text-[9px] uppercase font-black text-indigo-500 dark:text-indigo-400 tracking-wider font-sans">Overall Hiring Score</span>
              <div className="my-2.5">
                <span className="text-3xl font-black font-mono text-indigo-500 dark:text-indigo-400">{overallHiringScore}%</span>
              </div>
              <span className="text-[8px] text-gray-400 leading-snug">Calculated aggregate recommendation</span>
            </div>

            {/* Resume Match Score */}
            <div className="p-4 bg-slate-900/40 border border-white/5 rounded-xl flex flex-col justify-between shadow-sm">
              <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider font-sans">Resume Match</span>
              <div className="my-2.5">
                <span className="text-2xl font-black font-mono text-white">{resumeMatchScore}%</span>
              </div>
              <span className="text-[8px] text-gray-400 leading-snug">Skill & history fit alignment</span>
            </div>

            {/* Assessment Score */}
            <div className="p-4 bg-slate-900/40 border border-white/5 rounded-xl flex flex-col justify-between shadow-sm">
              <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider font-sans">Assessment Grade</span>
              <div className="my-2.5">
                {assessmentScore !== null ? (
                  <span className={`text-2xl font-black font-mono ${
                    assessmentScore >= 80 ? 'text-emerald-500' : assessmentScore >= 60 ? 'text-amber-500' : 'text-rose-500'
                  }`}>{assessmentScore}%</span>
                ) : (
                  <span className="text-xs font-semibold text-gray-500 italic block py-1.5">Pending</span>
                )}
              </div>
              <span className="text-[8px] text-gray-400 leading-snug">Competency test performance</span>
            </div>

            {/* GitHub Match Score */}
            <div className="p-4 bg-slate-900/40 border border-white/5 rounded-xl flex flex-col justify-between shadow-sm">
              <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider font-sans">GitHub Match</span>
              <div className="my-2.5">
                {githubMatchScore !== null ? (
                  <span className="text-2xl font-black font-mono text-emerald-400">{githubMatchScore}%</span>
                ) : (
                  <span className="text-xs font-semibold text-gray-500 italic block py-1.5">N/A</span>
                )}
              </div>
              <span className="text-[8px] text-gray-400 leading-snug">Open-source codebase audit</span>
            </div>

            {/* Integrity Score */}
            <div className="p-4 bg-slate-900/40 border border-white/5 rounded-xl flex flex-col justify-between shadow-sm">
              <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider font-sans">Proctor Integrity</span>
              <div className="my-2.5">
                {integrityScore !== null ? (
                  <span className={`text-2xl font-black font-mono ${
                    integrityScore >= 90 ? 'text-emerald-500' : integrityScore >= 70 ? 'text-amber-500' : 'text-rose-500'
                  }`}>{integrityScore}%</span>
                ) : (
                  <span className="text-xs font-semibold text-gray-500 italic block py-1.5">N/A</span>
                )}
              </div>
              <span className="text-[8px] text-gray-400 leading-snug">Assessment compliance rating</span>
            </div>
          </div>

          {/* AI Recommendation Policy Disclaimer Card */}
          <div className="p-3 bg-indigo-500/5 border border-indigo-500/10 rounded-xl flex items-start gap-2">
            <Info className="w-4 h-4 text-indigo-400 mt-0.5 flex-shrink-0" />
            <p className="text-[10px] text-gray-400 leading-relaxed font-sans">
              <strong className="text-indigo-400">Recruiter Autonomy Mandate:</strong> The hiring scores and reviews are powered by automated recommendation guidelines only. The absolute, final selection and screening decisions always remain exclusively in the hands of the recruiter.
            </p>
          </div>
        </div>

        {/* 10 Unified Modules Stack */}
        <div className="space-y-6">
          
          {/* Section: Resume & Timeline */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 1. Resume Analysis */}
            <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm">
              <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                <FileText className="w-4 h-4 text-indigo-400" />
                <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">1. Resume Match Analysis</h5>
              </div>
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-slate-950/40 p-2 border border-white/5 rounded-lg">
                    <span className="text-[8px] uppercase text-gray-400 block font-mono">Skills Match</span>
                    <span className="text-sm font-bold font-mono text-indigo-400">{selectedAnalysis.matchBreakdown.technicalSkills}%</span>
                  </div>
                  <div className="bg-slate-950/40 p-2 border border-white/5 rounded-lg">
                    <span className="text-[8px] uppercase text-gray-400 block font-mono">Exp Relevance</span>
                    <span className="text-sm font-bold font-mono text-indigo-400">{selectedAnalysis.matchBreakdown.experienceRelevance}%</span>
                  </div>
                  <div className="bg-slate-950/40 p-2 border border-white/5 rounded-lg">
                    <span className="text-[8px] uppercase text-gray-400 block font-mono">Culture Fit</span>
                    <span className="text-sm font-bold font-mono text-indigo-400">{selectedAnalysis.matchBreakdown.culturalAlignment}%</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] uppercase font-bold text-indigo-400 block font-mono">Identified Strengths</span>
                  <ul className="text-[10px] text-gray-300 space-y-1 list-disc list-inside">
                    {selectedAnalysis.fitExplanation.strengths.slice(0, 3).map((st, idx) => (
                      <li key={idx} className="truncate">{st}</li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1">
                  <span className="text-[9px] uppercase font-bold text-amber-500 block font-mono">Detected Gaps</span>
                  <ul className="text-[10px] text-gray-300 space-y-1 list-disc list-inside">
                    {selectedAnalysis.fitExplanation.gaps.slice(0, 2).map((gap, idx) => (
                      <li key={idx} className="truncate">{gap}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* 2. Career Timeline Analysis */}
            <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm">
              <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                <Calendar className="w-4 h-4 text-indigo-400" />
                <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">2. Career Timeline Analysis</h5>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-400 font-sans">Reconstructed Milestones:</span>
                  <span className="font-mono font-bold text-white">{timelineData.events.length} Events</span>
                </div>
                <div className="space-y-2">
                  <span className="text-[9px] uppercase font-bold text-indigo-400 block font-mono">Gap Detection Audit</span>
                  {timelineData.gaps.length > 0 ? (
                    <div className="space-y-1.5">
                      {timelineData.gaps.map((gap: any, idx: number) => (
                        <div key={idx} className="p-2 bg-rose-500/5 border border-rose-500/10 rounded-lg flex items-start gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 mt-0.5 flex-shrink-0" />
                          <div className="text-[9px] leading-snug">
                            <strong className="text-rose-400">{gap.duration} Gap: </strong>
                            <span className="text-gray-300">Between {gap.afterJob} and {gap.beforeJob}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-2.5 bg-emerald-500/5 border border-emerald-500/10 rounded-lg flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span className="text-[10px] text-emerald-400 font-medium">No chronological gaps or timeline conflicts detected. Work history is consistent.</span>
                    </div>
                  )}
                </div>
                {timelineData.events.length > 0 && (
                  <div className="p-2 bg-slate-950/40 border border-white/5 rounded-lg">
                    <span className="text-[8px] uppercase text-gray-400 block font-mono">Earliest Tracked Entry</span>
                    <span className="text-[10px] text-indigo-300 block font-bold mt-0.5 truncate">
                      {timelineData.events[timelineData.events.length - 1].title} at {timelineData.events[timelineData.events.length - 1].subtitle}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section: Verification & Integrity */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 3. Resume Verification */}
            <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm">
              <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                <CheckCircle2 className="w-4 h-4 text-indigo-400" />
                <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">3. Resume Verification</h5>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-400">Credibility Rating:</span>
                  <span className={`font-mono font-bold ${metrics.scoreColor}`}>{metrics.verificationScore}% ({metrics.scoreLabel})</span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-gray-400">Verifications Completed:</span>
                  <span className="font-mono font-bold text-white">{metrics.checklistProgressPercent}%</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-center pt-1">
                  <div className="bg-slate-950/40 p-1.5 border border-white/5 rounded-lg">
                    <span className="text-[7px] uppercase text-gray-400 block">Total</span>
                    <span className="text-xs font-bold font-mono text-white">{metrics.totalClaims}</span>
                  </div>
                  <div className="bg-slate-950/40 p-1.5 border border-white/5 rounded-lg">
                    <span className="text-[7px] uppercase text-emerald-500 block">Verified</span>
                    <span className="text-xs font-bold font-mono text-emerald-400">{metrics.verifiedClaims}</span>
                  </div>
                  <div className="bg-slate-950/40 p-1.5 border border-white/5 rounded-lg">
                    <span className="text-[7px] uppercase text-amber-500 block">Review</span>
                    <span className="text-xs font-bold font-mono text-amber-400">{metrics.pendingClaims}</span>
                  </div>
                  <div className="bg-slate-950/40 p-1.5 border border-white/5 rounded-lg">
                    <span className="text-[7px] uppercase text-rose-500 block">Rejected</span>
                    <span className="text-xs font-bold font-mono text-rose-400">{metrics.rejectedClaims}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. Integrity Score */}
            <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm">
              <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                <Shield className="w-4 h-4 text-indigo-400" />
                <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">4. Proctor Integrity Score</h5>
              </div>
              <div className="space-y-3">
                {assessmentResult ? (
                  <>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-gray-400">Proctor Trust Score:</span>
                      <span className={`font-mono font-bold ${
                        (assessmentResult.integrityScore ?? 100) >= 90 ? 'text-emerald-500' : 'text-rose-500'
                      }`}>{assessmentResult.integrityScore ?? 100}%</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-gray-400">Logged Security Warnings:</span>
                      <span className={`font-mono font-bold ${
                        (assessmentResult.violationsCount ?? 0) === 0 ? 'text-emerald-500' : 'text-rose-500 animate-pulse'
                      }`}>{assessmentResult.violationsCount ?? 0} Flagged</span>
                    </div>
                    {assessmentResult.violationsLog && assessmentResult.violationsLog.length > 0 ? (
                      <div className="p-2 bg-rose-500/5 border border-rose-500/10 rounded-lg max-h-16 overflow-y-auto">
                        <span className="text-[8px] text-rose-400 uppercase font-bold block mb-1">Recent Violation Event:</span>
                        <p className="text-[9px] text-gray-300 leading-normal">
                          {assessmentResult.violationsLog[0].details}
                        </p>
                      </div>
                    ) : (
                      <div className="p-2 bg-emerald-500/5 border border-emerald-500/10 rounded-lg flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="text-[9px] text-emerald-400 font-semibold uppercase tracking-wider">No proctor anomalies logged</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-4 space-y-2">
                    <p className="text-[10px] text-gray-500 italic">No proctor integrity data available. Technical assessment pending.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section: Technical Assessment & Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 5. Technical Assessment Report */}
            <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm">
              <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                <Award className="w-4 h-4 text-indigo-400" />
                <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">5. Technical Assessment Report</h5>
              </div>
              <div className="space-y-3">
                {assessmentResult ? (
                  <>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-gray-400">Overall Grade:</span>
                      <span className="font-mono font-bold text-indigo-400">{assessmentResult.overallScore}%</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="bg-slate-950/40 p-2 border border-white/5 rounded-lg">
                        <span className="text-[7px] uppercase text-gray-400 block font-mono">MCQ Score</span>
                        <span className="text-xs font-bold font-mono text-indigo-400">{assessmentResult.mcqScore ?? 0}%</span>
                      </div>
                      <div className="bg-slate-950/40 p-2 border border-white/5 rounded-lg">
                        <span className="text-[7px] uppercase text-gray-400 block font-mono">Coding</span>
                        <span className="text-xs font-bold font-mono text-emerald-400">{assessmentResult.codingScore ?? 0}%</span>
                      </div>
                      <div className="bg-slate-950/40 p-2 border border-white/5 rounded-lg">
                        <span className="text-[7px] uppercase text-gray-400 block font-mono">Scenario</span>
                        <span className="text-xs font-bold font-mono text-amber-400">{assessmentResult.scenarioScore ?? 0}%</span>
                      </div>
                    </div>
                    <div className="text-[10px] text-gray-400 leading-normal truncate">
                      <strong>Tested Strengths: </strong> {assessmentResult.strengths?.[0] || 'N/A'}
                    </div>
                  </>
                ) : (
                  <div className="text-center py-6">
                    <p className="text-[10px] text-gray-500 italic">Candidate has not completed their technical assessment yet.</p>
                  </div>
                )}
              </div>
            </div>

            {/* 6. Resume vs Assessment Comparison */}
            <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm">
              <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                <RefreshCw className="w-4 h-4 text-indigo-400" />
                <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">6. Resume vs Assessment Comparison</h5>
              </div>
              <div className="space-y-3">
                {assessmentResult ? (
                  <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1">
                    {assessmentResult.resumeComparison && assessmentResult.resumeComparison.slice(0, 3).map((comp: any, idx: number) => (
                      <div key={idx} className="flex justify-between items-center text-[11px] p-2 bg-slate-950/30 rounded-lg">
                        <div>
                          <span className="font-bold text-white block">{comp.skill}</span>
                          <span className="text-[8px] text-gray-400">
                            {comp.claimedInResume ? 'Claimed in Resume' : 'Not explicitly in Resume'}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-mono font-bold text-white text-xs block">{comp.assessmentScore}%</span>
                          <span className={`text-[8px] font-bold ${
                            comp.status === 'Verified' ? 'text-emerald-500' : 'text-amber-500'
                          }`}>{comp.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <p className="text-[10px] text-gray-500 italic">No cross-verification comparison matrix. Assessment pending.</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section: GitHub Verification */}
          <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <Github className="w-4 h-4 text-indigo-400" />
              <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">7. Open-Source GitHub Verification</h5>
            </div>
            {githubAnalysis ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-gray-400">GitHub Profile:</span>
                    <span className="font-mono text-white font-bold">@{githubAnalysis.username}</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-gray-400">Repository Count:</span>
                    <span className="font-mono text-white">{githubAnalysis.repositoryCount} repositories</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-gray-400">Match Accuracy:</span>
                    <span className="font-mono text-emerald-400 font-bold">{githubAnalysis.matchScore}%</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-gray-400">Codebase Audit:</span>
                    <span className="font-mono text-indigo-400 font-bold capitalize">{githubAnalysis.verificationStatus}</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <span className="text-[9px] uppercase font-bold text-indigo-400 block font-mono">Detected Technologies</span>
                  <div className="flex flex-wrap gap-1">
                    {githubAnalysis.languages.slice(0, 3).map((lang, idx) => (
                      <span key={idx} className="text-[8px] font-mono bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded">
                        {lang}
                      </span>
                    ))}
                    {githubAnalysis.frameworks.slice(0, 3).map((fw, idx) => (
                      <span key={idx} className="text-[8px] font-mono bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded">
                        {fw}
                      </span>
                    ))}
                  </div>
                  <p className="text-[9px] text-gray-400 italic leading-snug mt-1.5 truncate">
                    {githubAnalysis.activity}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3 bg-slate-950/40 border border-white/5 rounded-xl text-center">
                <p className="text-[10px] text-gray-500 italic">No public GitHub profile was provided by the candidate or connection is unavailable.</p>
              </div>
            )}
          </div>

          {/* Section: Interview Questions & Recommendations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 8. AI Interview Questions */}
            <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm">
              <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">8. Generated Interview Questions</h5>
              </div>
              <div className="space-y-3">
                {interviewQuestions ? (
                  <div className="space-y-2 max-h-[140px] overflow-y-auto pr-1">
                    {interviewQuestions.questions.map((q, idx) => (
                      <div key={idx} className="p-2 bg-slate-950/40 border border-white/5 rounded-lg space-y-1">
                        <span className="text-[8px] font-mono text-indigo-400 uppercase font-black">Question {idx + 1}</span>
                        <p className="text-[10px] text-white leading-relaxed font-semibold">{q.questionText}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 bg-slate-950/40 border border-white/5 rounded-xl text-center space-y-2">
                    <p className="text-[10px] text-gray-500 italic">No custom screening questions generated yet.</p>
                    <button
                      onClick={() => setSubTab('match')}
                      className="px-3 py-1 bg-indigo-600/20 hover:bg-indigo-600/40 border border-indigo-500/30 text-indigo-400 rounded-lg text-[9px] font-bold transition-all cursor-pointer"
                    >
                      Go generate questions
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 9. AI Hiring Recommendation & Live Tracking Status */}
            <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-white/5 pb-2">
                  <Users className="w-4 h-4 text-indigo-400" />
                  <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">9. Live Candidate Tracking & Status</h5>
                </div>
                
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 block font-mono uppercase tracking-wider">Screening Recommendation</label>
                    <select
                      value={aiRecommendationText}
                      onChange={(e) => setAiRecommendationText(e.target.value)}
                      className="w-full text-[10px] bg-slate-950 border border-white/5 rounded-xl px-2.5 py-1.5 font-bold text-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="Highly Recommended">Highly Recommended (Outstanding Fit)</option>
                      <option value="Recommended">Recommended (Strong verified claims)</option>
                      <option value="Needs Manual Verification">Needs Manual Review (Competency gaps)</option>
                      <option value="Do Not Proceed">Do Not Proceed (Discrepancy flag)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 block font-mono uppercase tracking-wider">Candidate Workflow Status</label>
                    <select
                      value={appStatus}
                      onChange={(e) => setAppStatus(e.target.value)}
                      className="w-full text-[10px] bg-slate-950 border border-white/5 rounded-xl px-2.5 py-1.5 font-bold text-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="Applied">Applied (Initial Intake)</option>
                      <option value="Under Review">Under Review (Portfolio Audit)</option>
                      <option value="Assessment Pending">Assessment Pending (Technical Proctor)</option>
                      <option value="Interview Scheduled">Interview Scheduled (Verified Live Panel)</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Selected">Selected (Job Offer Extracted)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-gray-400 block font-mono uppercase tracking-wider">Recruiter Review Metric</label>
                    <select
                      value={recReviewStatus}
                      onChange={(e) => setRecReviewStatus(e.target.value)}
                      className="w-full text-[10px] bg-slate-950 border border-white/5 rounded-xl px-2.5 py-1.5 font-bold text-gray-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    >
                      <option value="Awaiting Review">Awaiting Review</option>
                      <option value="Under Active Review">Under Active Review</option>
                      <option value="Technical Review Completed">Technical Review Completed</option>
                      <option value="Discrepancy Found">Discrepancy Found</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 10. Recruiter Notes */}
          <div className="p-5 bg-slate-900/40 border border-white/5 rounded-2xl space-y-4 shadow-sm">
            <div className="flex items-center gap-2 border-b border-white/5 pb-2">
              <PlusCircle className="w-4 h-4 text-indigo-400" />
              <h5 className="text-[11px] uppercase font-bold tracking-wider text-white">10. Recruiter Notes & Evaluation Comments</h5>
            </div>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <textarea
                  value={recruiterCommentsText}
                  onChange={(e) => setRecruiterCommentsText(e.target.value)}
                  placeholder="Write screening notes, verification feedback, or hiring decisions..."
                  rows={4}
                  className="w-full text-xs bg-slate-950 border border-white/5 rounded-xl p-3 text-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed font-normal"
                />
              </div>
              <div className="flex justify-end">
                <button
                  onClick={handleSaveRecruiterComments}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-500/10 cursor-pointer"
                >
                  Save Notes & Recommendation
                </button>
              </div>
            </div>
          </div>

        </div>
      </div>
    );
  };

  const renderAnalyticsView = () => {
    return renderUpgradedAnalyticsView();
  };

  const renderUpgradedAnalyticsView = () => {
    if (!selectedAnalysis) return null;

    const metrics = statsAndMetrics;
    if (!metrics) return null;

    const {
      claims,
      totalClaims,
      verifiedClaims,
      rejectedClaims,
      pendingClaims,
      inconsistentClaims,
      needsVerificationCount,
      averageConfidence,
      highestConfidence,
      lowestConfidence,
      overallCompletionPercent,
      verificationScore,
      scoreLabel,
      scoreColor,
      scoreBg,
      scoreBorder,
      categoryData,
      parsed,
      internshipsCount,
      projectsCount,
      skillsCount,
      certificationsCount,
      coreLanguage,
      academicText,
      strengths,
      weaknesses,
      highRiskCount,
      mediumRiskCount,
      lowRiskCount,
      overallRisk,
      riskReason,
      riskColorClass,
      riskBgClass,
      hiringRecommendation,
      recBadgeClass,
      recDescription,
      rec,
      aiExplanation,
      checklistItems,
      checklistProgressPercent,
      verifiedPercent,
      pendingPercent,
      rejectedPercent,
      inconsistencyPercent,
      hiringScoreResult
    } = metrics;

    const getClaimVisualRiskBadge = (claim: ResumeXRayClaim) => {
      if (claim.status === 'VERIFIED') {
        return (
          <span className="text-[10px] font-bold text-emerald-500 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Verified (Low Risk)</span>
          </span>
        );
      }
      if (claim.status === 'NEEDS VERIFICATION') {
        return (
          <span className="text-[10px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Needs Review (Medium Risk)</span>
          </span>
        );
      }
      if (claim.status === 'INCONSISTENCY DETECTED') {
        return (
          <span className="text-[10px] font-bold text-violet-500 bg-violet-500/10 border border-violet-500/20 px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Timeline Conflict (High Risk)</span>
          </span>
        );
      }
      if (claim.status === 'REJECTED') {
        return (
          <span className="text-[10px] font-bold text-rose-500 bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <XCircle className="w-3.5 h-3.5" />
            <span>Rejected Gap (High Risk)</span>
          </span>
        );
      }
      return null;
    };

    const selectedClaimForEvidence = claims.find(c => c.id === viewingEvidenceClaimId);

    const strengthsSummary = strengths;
    const weaknessesSummary = weaknesses;

    return (
      <div className="space-y-6 animate-fadeIn" id="recruiter-analytics-container">
        
        {/* Title and Download PDF Button */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-slate-900/40 p-4 rounded-xl border border-white/5">
          <div>
            <span className="text-[10px] uppercase font-black text-indigo-500 tracking-widest bg-indigo-500/10 px-2.5 py-1 rounded-full">
              INTELLIGENT COMPLIANCE REPORT
            </span>
            <h4 className="text-sm font-bold text-white mt-2 font-sans">Explainable Decision Analytics</h4>
          </div>
          <button
            onClick={() => handleExportPDF(
              selectedAnalysis.candidateName,
              { score: verificationScore, scoreLabel, total: totalClaims, verified: verifiedClaims, pending: pendingClaims, inconsistent: inconsistentClaims },
              rec,
              categoryData,
              strengthsSummary,
              weaknessesSummary
            )}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer border border-white/10 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-indigo-400" />
            <span>Export Verification Summary PDF</span>
          </button>
        </div>

        {/* Explainable AI Hiring Score Panel (Requirements 1, 2, 3, 4, 5, 6) */}
        <div className="bg-slate-900/30 p-6 rounded-2xl border border-white/5 space-y-6" id="explainable-ai-hiring-score-engine">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/5 pb-4">
            <div>
              <span className="text-[10px] uppercase font-black text-indigo-400 tracking-widest bg-indigo-500/10 px-2.5 py-1 rounded-full">
                EXPLAINABLE HIRING SCORE ENGINE
              </span>
              <h3 className="text-sm font-bold text-white mt-2 font-sans flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-400" />
                <span>Candidate Core Hiring Evaluation</span>
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-gray-400">Integrity Confidence:</span>
              <span className="text-[10px] text-indigo-400 font-bold font-mono bg-indigo-500/10 px-2.5 py-1 rounded-full border border-indigo-500/20">{hiringScoreResult.authenticityScore}% Authenticity</span>
            </div>
          </div>

          {/* Layout with 2 columns: Left for score wheel & details, Right for component breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Column 1: Overall Score & Level */}
            <div className="lg:col-span-4 flex flex-col items-center justify-center bg-slate-950/40 p-5 rounded-xl border border-white/5 text-center space-y-4">
              <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider">Overall Hiring Score</span>
              
              {/* Elegant Circular Score Indicator */}
              <div className="relative w-32 h-32 flex items-center justify-center">
                {/* SVG circle track and indicator */}
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 144 144">
                  <circle
                    cx="72"
                    cy="72"
                    r="58"
                    className="stroke-slate-800"
                    strokeWidth="8"
                    fill="transparent"
                  />
                  <circle
                    cx="72"
                    cy="72"
                    r="58"
                    className={
                      hiringScoreResult.overallScore >= 95 ? "stroke-emerald-500" :
                      hiringScoreResult.overallScore >= 85 ? "stroke-emerald-500" :
                      hiringScoreResult.overallScore >= 75 ? "stroke-indigo-500" :
                      hiringScoreResult.overallScore >= 60 ? "stroke-amber-500" : "stroke-rose-500"
                    }
                    strokeWidth="8"
                    fill="transparent"
                    strokeDasharray={2 * Math.PI * 58}
                    strokeDashoffset={2 * Math.PI * 58 * (1 - hiringScoreResult.overallScore / 100)}
                    strokeLinecap="round"
                    style={{ transition: 'stroke-dashoffset 1s ease-in-out' }}
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center">
                  <span className="text-2xl font-black font-mono text-white">{hiringScoreResult.overallScore}</span>
                  <span className="text-[9px] text-gray-500 font-mono">/ 100</span>
                </div>
              </div>

              <div className="space-y-1 w-full">
                <span className="text-[9px] text-gray-500 block font-semibold">HIRING NEXT STEP</span>
                <span className={`text-[11px] font-bold uppercase tracking-wide px-3 py-1 rounded-full border inline-block ${
                  hiringScoreResult.overallScore >= 95 ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                  hiringScoreResult.overallScore >= 85 ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" :
                  hiringScoreResult.overallScore >= 75 ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20" :
                  hiringScoreResult.overallScore >= 60 ? "bg-amber-500/10 text-amber-400 border-amber-500/20" :
                  hiringScoreResult.overallScore >= 40 ? "bg-amber-500/10 text-amber-400 border-amber-500/20" :
                  "bg-rose-500/10 text-rose-400 border-rose-500/20"
                }`}>
                  {hiringScoreResult.recommendation}
                </span>
              </div>

              {/* Risk level info based on score */}
              <div className="pt-2 border-t border-white/5 w-full">
                <span className="text-[9px] text-gray-500 font-medium">
                  Risk Level: <strong className={
                    hiringScoreResult.overallScore >= 85 ? "text-emerald-400" :
                    hiringScoreResult.overallScore >= 60 ? "text-amber-400" : "text-rose-400"
                  }>{
                    hiringScoreResult.overallScore >= 85 ? "Low Hiring Risk" :
                    hiringScoreResult.overallScore >= 60 ? "Moderate Hiring Risk" : "High Hiring Risk"
                  }</strong>
                </span>
              </div>
            </div>

            {/* Column 2: Weighted Component Breakdown */}
            <div className="lg:col-span-8 flex flex-col justify-between space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {hiringScoreResult.components.map((comp) => {
                  const barColor = comp.score >= 85 ? 'bg-emerald-500' : comp.score >= 75 ? 'bg-indigo-500' : comp.score >= 60 ? 'bg-amber-500' : 'bg-rose-500';
                  const textColor = comp.score >= 85 ? 'text-emerald-400' : comp.score >= 75 ? 'text-indigo-400' : comp.score >= 60 ? 'text-amber-400' : 'text-rose-400';
                  return (
                    <div key={comp.name} className="p-3 bg-slate-900/40 rounded-xl border border-white/5 flex flex-col justify-between space-y-2">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span>{comp.name}</span>
                          <span className="text-[9px] text-gray-500 font-normal font-mono">({comp.weight}%)</span>
                        </span>
                        <span className={`text-xs font-black font-mono ${textColor}`}>{comp.score}/100</span>
                      </div>
                      
                      {/* Horizontal progress bar */}
                      <div className="space-y-1">
                        <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
                          <div className={`h-full ${barColor}`} style={{ width: `${comp.score}%` }}></div>
                        </div>
                        <div className="flex justify-between text-[8px] text-gray-400">
                          <span>Confidence level:</span>
                          <span className="font-bold font-mono">{comp.confidence}%</span>
                        </div>
                      </div>

                      <p className="text-[10px] text-gray-300 leading-normal line-clamp-2 mt-0.5">
                        {comp.explanation}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 3: Explainable Summary (Major Strengths, Weaknesses, Verified Skills, Risk Factors) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-white/5">
            {/* Strengths */}
            <div className="p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl space-y-2">
              <span className="text-[9px] font-bold text-emerald-400 tracking-wider uppercase block">MAJOR STRENGTHS</span>
              <ul className="space-y-1.5">
                {hiringScoreResult.majorStrengths.map((str, idx) => (
                  <li key={idx} className="text-[10px] text-gray-300 flex items-start gap-1 leading-snug">
                    <span className="text-emerald-400 mt-0.5">•</span>
                    <span>{str}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Weaknesses */}
            <div className="p-3 bg-rose-500/5 border border-rose-500/10 rounded-xl space-y-2">
              <span className="text-[9px] font-bold text-rose-400 tracking-wider uppercase block">MAJOR WEAKNESSES</span>
              <ul className="space-y-1.5">
                {hiringScoreResult.majorWeaknesses.map((wk, idx) => (
                  <li key={idx} className="text-[10px] text-gray-300 flex items-start gap-1 leading-snug">
                    <span className="text-rose-400 mt-0.5">•</span>
                    <span>{wk}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Top Verified Skills */}
            <div className="p-3 bg-indigo-500/5 border border-indigo-500/10 rounded-xl space-y-2">
              <span className="text-[9px] font-bold text-indigo-400 tracking-wider uppercase block">TOP VERIFIED SKILLS</span>
              <div className="flex flex-wrap gap-1">
                {hiringScoreResult.topVerifiedSkills.length > 0 ? (
                  hiringScoreResult.topVerifiedSkills.map((sk, idx) => (
                    <span key={idx} className="text-[9px] font-mono text-indigo-300 bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded">
                      {sk}
                    </span>
                  ))
                ) : (
                  <span className="text-[10px] text-gray-500 italic">No verified skills yet</span>
                )}
              </div>
            </div>

            {/* Risk Factors */}
            <div className="p-3 bg-slate-900/60 border border-white/5 rounded-xl space-y-2">
              <span className="text-[9px] font-bold text-amber-400 tracking-wider uppercase block">KEY RISK FACTORS</span>
              <ul className="space-y-1.5">
                {hiringScoreResult.riskFactors.map((rf, idx) => (
                  <li key={idx} className="text-[10px] text-gray-300 flex items-start gap-1 leading-snug">
                    <span className="text-amber-500 mt-0.5">•</span>
                    <span>{rf}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Dynamic Verification Summary Grid (Requirement 5 & 12) */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          
          {/* Total Claims Audited */}
          <div className="p-4 bg-slate-900/50 rounded-xl border border-white/5 flex flex-col justify-between">
            <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider">Total Claims</span>
            <div className="my-2">
              <span className="text-2xl font-black font-mono text-white">{totalClaims}</span>
              <span className="text-[10px] text-gray-400 ml-1">audited</span>
            </div>
            <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
              <div className="h-full bg-indigo-500 w-full"></div>
            </div>
            <span className="text-[9px] text-gray-400 mt-1.5">Parsed resume parameters</span>
          </div>

          {/* Verified Claims */}
          <div className="p-4 bg-slate-900/50 rounded-xl border border-white/5 flex flex-col justify-between">
            <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider">Verified Claims</span>
            <div className="my-2">
              <span className="text-2xl font-black font-mono text-emerald-500">{verifiedClaims}</span>
              <span className="text-[10px] text-gray-400 ml-1">({verifiedPercent}%)</span>
            </div>
            <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500" style={{ width: `${verifiedPercent}%` }}></div>
            </div>
            <span className="text-[9px] text-gray-400 mt-1.5">Confirmed accuracy metrics</span>
          </div>

          {/* Needs Verification (Pending) */}
          <div className="p-4 bg-slate-900/50 rounded-xl border border-white/5 flex flex-col justify-between">
            <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider">Needs Review</span>
            <div className="my-2">
              <span className="text-2xl font-black font-mono text-amber-500">{pendingClaims}</span>
              <span className="text-[10px] text-gray-400 ml-1">({pendingPercent}%)</span>
            </div>
            <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
              <div className="h-full bg-amber-500" style={{ width: `${pendingPercent}%` }}></div>
            </div>
            <span className="text-[9px] text-gray-400 mt-1.5">Outstanding checkmarks</span>
          </div>

          {/* Rejected Claims */}
          <div className="p-4 bg-slate-900/50 rounded-xl border border-white/5 flex flex-col justify-between">
            <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider">Rejected Claims</span>
            <div className="my-2">
              <span className="text-2xl font-black font-mono text-rose-500">{rejectedClaims}</span>
              <span className="text-[10px] text-gray-400 ml-1">({rejectedPercent}%)</span>
            </div>
            <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
              <div className="h-full bg-rose-500" style={{ width: `${rejectedPercent}%` }}></div>
            </div>
            <span className="text-[9px] text-gray-400 mt-1.5">Flagged discrepancy items</span>
          </div>

          {/* Overall Verification Score */}
          <div className="p-4 bg-indigo-950/20 rounded-xl border border-indigo-500/10 flex flex-col justify-between">
            <span className="text-[9px] uppercase font-bold text-indigo-400 tracking-wider">Credibility Rating</span>
            <div className="my-2 flex items-baseline gap-1.5">
              <span className={`text-2xl font-black font-mono ${scoreColor}`}>{verificationScore}%</span>
              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${scoreBg} ${scoreColor} border ${scoreBorder}`}>
                {scoreLabel}
              </span>
            </div>
            <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
              <div className={`h-full ${verificationScore >= 75 ? 'bg-indigo-500' : 'bg-amber-500'}`} style={{ width: `${verificationScore}%` }}></div>
            </div>
            <span className="text-[9px] text-gray-400 mt-1.5">Overall Trust Integrity Score</span>
          </div>

        </div>

        {/* Verification Progress, Risk Profile & Checklist Grid (Requirements 1, 2, 4) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Progress Card & Risk distribution (Requirements 2, 4) */}
          <div className="lg:col-span-6 space-y-6">
            
            {/* Interactive Verification Progress Card (Requirement 2) */}
            <div className="p-5 bg-slate-900/50 rounded-2xl border border-white/5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                <h5 className="text-[10px] uppercase font-bold text-white tracking-wider flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-indigo-400" />
                  <span>Interactive Verification Progress</span>
                </h5>
                <span className="text-[9px] font-mono text-gray-400">{overallCompletionPercent}% Completed</span>
              </div>

              <div className="space-y-3.5">
                {/* Verified bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Verified Claims
                    </span>
                    <span className="font-mono text-emerald-400 font-bold">{verifiedClaims} / {totalClaims} ({verifiedPercent}%)</span>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full transition-all duration-500" style={{ width: `${verifiedPercent}%` }}></div>
                  </div>
                </div>

                {/* Pending bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span> Pending Review
                    </span>
                    <span className="font-mono text-amber-400 font-bold">{pendingClaims} / {totalClaims} ({pendingPercent}%)</span>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-amber-500 h-full transition-all duration-500" style={{ width: `${pendingPercent}%` }}></div>
                  </div>
                </div>

                {/* Rejected bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-rose-500"></span> Rejected Gaps
                    </span>
                    <span className="font-mono text-rose-400 font-bold">{rejectedClaims} / {totalClaims} ({rejectedPercent}%)</span>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-rose-500 h-full transition-all duration-500" style={{ width: `${rejectedPercent}%` }}></div>
                  </div>
                </div>

                {/* Chronology Inconsistencies */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-gray-400 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-violet-500"></span> Possible Mismatches
                    </span>
                    <span className="font-mono text-violet-400 font-bold">{inconsistentClaims} / {totalClaims} ({inconsistencyPercent}%)</span>
                  </div>
                  <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-violet-500 h-full transition-all duration-500" style={{ width: `${inconsistencyPercent}%` }}></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Risk Assessment & Distribution Panel (Requirement 4 & 9) */}
            <div className={`p-5 rounded-2xl border ${riskBgClass} space-y-3.5`}>
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 ${riskColorClass}`}>
                  <Shield className="w-4 h-4" />
                  <span>Candidate Risk Distribution</span>
                </span>
                <span className={`text-[10px] font-mono font-black uppercase px-2.5 py-0.5 rounded-md ${riskBgClass} ${riskColorClass} border`}>
                  {overallRisk}
                </span>
              </div>

              {/* Counts */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-2 bg-slate-900/30 rounded-xl border border-white/5">
                  <span className="text-xs text-gray-400 block mb-1">Low Risk</span>
                  <span className="text-lg font-black font-mono text-emerald-500">{lowRiskCount}</span>
                </div>
                <div className="p-2 bg-slate-900/30 rounded-xl border border-white/5">
                  <span className="text-xs text-gray-400 block mb-1">Medium Risk</span>
                  <span className="text-lg font-black font-mono text-amber-500">{mediumRiskCount}</span>
                </div>
                <div className="p-2 bg-slate-900/30 rounded-xl border border-white/5">
                  <span className="text-xs text-gray-400 block mb-1">High Risk</span>
                  <span className="text-lg font-black font-mono text-rose-500">{highRiskCount}</span>
                </div>
              </div>

              <p className="text-xs text-gray-300 leading-relaxed font-normal">
                {riskReason}
              </p>
            </div>

          </div>

          {/* Interactive Recruiter Checklist (Requirement 1) */}
          <div className="lg:col-span-6 p-5 bg-slate-900/50 rounded-2xl border border-white/5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-2.5">
                <h5 className="text-[10px] uppercase font-bold text-white tracking-wider flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-indigo-400" />
                  <span>Interactive Recruiter Checklist</span>
                </h5>
                <span className="text-[8px] font-bold uppercase tracking-widest text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full">
                  Tailored dynamically
                </span>
              </div>

              <div className="space-y-2.5 max-h-[190px] overflow-y-auto pr-1">
                {checklistItems.map((action) => (
                  <label
                    key={action.id}
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-white/5 cursor-pointer transition-all border border-transparent hover:border-white/5"
                  >
                    <input
                      type="checkbox"
                      checked={!!checkedActions[action.id]}
                      onChange={() => {
                        const updated = { ...checkedActions, [action.id]: !checkedActions[action.id] };
                        setCheckedActions(updated);
                        localStorage.setItem(`vh_checklist_${selectedAnalysis.id}`, JSON.stringify(updated));
                      }}
                      className="w-4 h-4 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                    />
                    <span className={`text-xs select-none transition-colors ${checkedActions[action.id] ? 'line-through text-gray-500 font-normal' : 'text-gray-300 font-semibold'}`}>
                      {action.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-normal">Checklist Progress:</span>
                <span className="text-xs text-indigo-400 font-black font-mono">{checklistProgressPercent}%</span>
              </div>
              <div className="w-1/2 bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500 transition-all duration-300" style={{ width: `${checklistProgressPercent}%` }}></div>
              </div>
            </div>
          </div>

        </div>

        {/* Explainable AI Decision Panel (Requirement 6, 10, 11) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-slate-900/30 p-6 rounded-2xl border border-white/5">
          
          {/* Resume Summary Block (Requirement 6) */}
          <div className="md:col-span-4 flex flex-col justify-between border-b md:border-b-0 md:border-r border-white/5 pb-6 md:pb-0 md:pr-6">
            <div>
              <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
                Automated Resume Summary
              </span>
              <div className="space-y-3.5">
                <div>
                  <h6 className="text-xs font-bold text-white font-sans">{parsed?.fullName || selectedAnalysis.candidateName}</h6>
                  <p className="text-[10px] text-gray-400 mt-0.5">{parsed?.email} • {parsed?.phone}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-2 bg-slate-900/40 rounded-xl border border-white/5 text-center">
                    <span className="text-[9px] text-gray-400 block">Internships</span>
                    <span className="text-sm font-black font-mono text-indigo-400">{internshipsCount}</span>
                  </div>
                  <div className="p-2 bg-slate-900/40 rounded-xl border border-white/5 text-center">
                    <span className="text-[9px] text-gray-400 block">Projects</span>
                    <span className="text-sm font-black font-mono text-indigo-400">{projectsCount}</span>
                  </div>
                  <div className="p-2 bg-slate-900/40 rounded-xl border border-white/5 text-center">
                    <span className="text-[9px] text-gray-400 block">Skills Parsed</span>
                    <span className="text-sm font-black font-mono text-indigo-400">{skillsCount}</span>
                  </div>
                  <div className="p-2 bg-slate-900/40 rounded-xl border border-white/5 text-center">
                    <span className="text-[9px] text-gray-400 block">Certs Audited</span>
                    <span className="text-sm font-black font-mono text-indigo-400">{certificationsCount}</span>
                  </div>
                </div>

                <div className="text-[11px] text-gray-300 leading-normal bg-white/5 p-2.5 rounded-xl border border-white/5">
                  Candidate specializes in <strong className="text-white">{coreLanguage}</strong>. {academicText}. Detected {projectsCount} key technical projects and {certificationsCount} credentials.
                </div>
              </div>
            </div>
          </div>

          {/* Hiring Recommendation & Textual Explanation (Requirement 10, 11) */}
          <div className="md:col-span-8 flex flex-col justify-between space-y-4">
            <div>
              <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
                Explainable Decision Engine
              </span>
              <div className="flex items-center gap-3 mb-3">
                <span className={`px-3 py-1 rounded-full text-xs font-black tracking-wide uppercase ${recBadgeClass}`}>
                  {hiringRecommendation}
                </span>
                <span className="text-[10px] text-gray-400 font-mono">Suggested Action: {rec.action}</span>
              </div>
            </div>

            <div className="bg-white/5 border border-white/5 rounded-xl p-4">
              <h5 className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider mb-2">
                Why this next step?
              </h5>
              <p className="text-xs text-gray-300 leading-relaxed font-normal">
                {aiExplanation}
              </p>
            </div>

            <div className="text-[10px] text-gray-400 flex items-center gap-1.5 leading-snug">
              <Shield className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
              <span>VeriHire Next Step Engine integrates claim confidence, verification score, and risk assessment checks.</span>
            </div>
          </div>

        </div>

        {/* Strengths & Weaknesses Panel (Requirement 7 & 8) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Strengths (Requirement 7) */}
          <div className="p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-xl">
            <h5 className="text-[10px] uppercase font-bold text-emerald-500 tracking-wider mb-3 flex items-center gap-1">
              <Check className="w-4 h-4 text-emerald-500" />
              <span>Key Audited Strengths</span>
            </h5>
            <ul className="space-y-2.5">
              {strengthsSummary.map((str, idx) => (
                <li key={idx} className="text-xs text-gray-300 flex items-start gap-2 font-normal">
                  <span className="text-emerald-500 mt-0.5">•</span>
                  <span>{str}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Weaknesses (Requirement 8) */}
          <div className="p-4 bg-rose-500/5 border border-rose-500/10 rounded-xl">
            <h5 className="text-[10px] uppercase font-bold text-rose-500 tracking-wider mb-3 flex items-center gap-1">
              <AlertTriangle className="w-4 h-4 text-rose-500" />
              <span>Identified Risk Gaps & Weaknesses</span>
            </h5>
            <ul className="space-y-2.5">
              {weaknessesSummary.map((wk, idx) => (
                <li key={idx} className="text-xs text-gray-300 flex items-start gap-2 font-normal">
                  <span className="text-rose-500 mt-0.5">•</span>
                  <span>{wk}</span>
                </li>
              ))}
            </ul>
          </div>

        </div>

        {/* Category Analytics Panel (Requirement 13) */}
        <div className="p-5 bg-slate-900/50 rounded-2xl border border-white/5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
            <h5 className="text-[10px] uppercase font-bold text-white tracking-wider flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-indigo-400" />
              <span>Verification Category Analytics</span>
            </h5>
            <span className="text-[9px] text-gray-400">Claims split category-wise</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {categoryData.map((cat, idx) => (
              <div key={idx} className="p-3 bg-slate-900/40 rounded-xl border border-white/5 space-y-2 flex flex-col justify-between">
                <div className="flex justify-between items-start">
                  <span className="text-xs font-bold text-white">{cat.label}</span>
                  <span className="text-[10px] font-mono text-gray-400">{cat.verified}/{cat.total} verified</span>
                </div>
                <div className="space-y-1 mt-1">
                  <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div className="bg-indigo-500 h-full" style={{ width: `${cat.percentage}%` }}></div>
                  </div>
                  <div className="flex justify-between text-[9px] text-gray-400">
                    <span>Verified %:</span>
                    <span className="font-bold text-indigo-400 font-mono">{cat.percentage}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Claim Details & Interactive Action Panel (Requirement 3) */}
        <div className="p-5 bg-slate-900/50 rounded-2xl border border-white/5 space-y-4" id="claims-workspace-section">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <div>
              <h5 className="text-[11px] uppercase font-bold text-white tracking-wider flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>Interactive Claims & Verification Workspace</span>
              </h5>
              <p className="text-[10px] text-gray-400 mt-1">Directly verify, reject or add compliance reviews to any self-reported claim</p>
            </div>
            <div className="text-[9px] text-gray-400 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
              <span>Fully Reactive & Auto-saved</span>
            </div>
          </div>

          {/* Claims List */}
          <div className="space-y-3.5 max-h-[500px] overflow-y-auto pr-1">
            {claims.map((c) => {
              const statusColors = {
                'VERIFIED': 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20',
                'NEEDS VERIFICATION': 'bg-amber-500/10 text-amber-500 border border-amber-500/20',
                'INCONSISTENCY DETECTED': 'bg-violet-500/10 text-violet-500 border border-violet-500/20',
                'REJECTED': 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
              };

              const riskColors = {
                'Low': 'bg-emerald-500/10 text-emerald-500',
                'Medium': 'bg-amber-500/10 text-amber-500',
                'High': 'bg-rose-500/10 text-rose-500'
              };

              return (
                <div key={c.id} className="p-4 rounded-xl bg-slate-900/40 border border-white/5 space-y-3">
                  
                  {/* Claim metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/5 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-black uppercase tracking-widest text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded">
                        {c.category.replace(/_/g, ' ')}
                      </span>
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${statusColors[c.status]}`}>
                        {c.status === 'VERIFIED' ? 'Verified' : c.status === 'NEEDS VERIFICATION' ? 'Needs Review' : c.status === 'INCONSISTENCY DETECTED' ? 'Possible Mismatch' : c.status === 'REJECTED' ? 'Rejected' : c.status}
                      </span>
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded ${riskColors[c.riskLevel]}`}>
                        {c.riskLevel} Risk
                      </span>
                    </div>
                    <span className="text-[9px] text-gray-400 font-mono">Confidence: {c.confidence}%</span>
                  </div>

                  {/* Claim Text */}
                  <div className="text-xs text-white leading-relaxed font-semibold">
                    {c.claim}
                  </div>

                  {/* Displaying Current Recruiter Notes (if any) */}
                  {c.recruiterNotes && editingNotesClaimId !== c.id && (
                    <div className="p-2.5 rounded-lg bg-indigo-500/5 border border-indigo-500/10 flex items-start gap-2">
                      <Info className="w-3.5 h-3.5 text-indigo-400 mt-0.5 flex-shrink-0" />
                      <div className="text-xs">
                        <span className="font-bold text-indigo-300 block text-[9px] uppercase tracking-wider">Review Notes:</span>
                        <p className="text-gray-300 mt-0.5 leading-relaxed">{c.recruiterNotes}</p>
                      </div>
                    </div>
                  )}

                  {/* Inline Recruiter Note Editor (Requirement 3d) */}
                  {editingNotesClaimId === c.id ? (
                    <div className="space-y-2 p-3 bg-slate-900/60 rounded-xl border border-white/5 animate-fadeIn">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block">Edit Compliance Notes</label>
                      <textarea
                        rows={2}
                        value={claimNotesText}
                        onChange={(e) => setClaimNotesText(e.target.value)}
                        placeholder="Add professional notes, interview records, or verification discrepancies here..."
                        className="w-full p-2 text-xs rounded-xl border border-white/5 bg-slate-900 text-white focus:ring-1 focus:ring-indigo-500 outline-none"
                      />
                      <div className="flex justify-end gap-2 text-xs">
                        <button
                          onClick={() => setEditingNotesClaimId(null)}
                          className="px-2.5 py-1 rounded bg-slate-800 text-gray-400 hover:bg-slate-700 font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => {
                            handleUpdateClaimNotes(c.id, claimNotesText);
                            setEditingNotesClaimId(null);
                          }}
                          className="px-2.5 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-500 font-bold cursor-pointer"
                        >
                          Save Notes
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {/* Verification action panel (Requirement 3) */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/5">
                    
                    {/* Primary actions (Status setting) */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        onClick={() => handleUpdateClaimStatus(c.id, 'VERIFIED')}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer border ${
                          c.status === 'VERIFIED'
                            ? 'bg-emerald-500 text-white border-emerald-500'
                            : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                        <span>Verify</span>
                      </button>

                      <button
                        onClick={() => handleUpdateClaimStatus(c.id, 'NEEDS VERIFICATION')}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer border ${
                          c.status === 'NEEDS VERIFICATION'
                            ? 'bg-amber-500 text-slate-950 border-amber-500'
                            : 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20'
                        }`}
                      >
                        <HelpCircle className="w-3 h-3" />
                        <span>Needs Review</span>
                      </button>

                      <button
                        onClick={() => handleUpdateClaimStatus(c.id, 'REJECTED')}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer border ${
                          c.status === 'REJECTED'
                            ? 'bg-rose-500 text-white border-rose-500'
                            : 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20'
                        }`}
                      >
                        <XCircle className="w-3 h-3" />
                        <span>Reject</span>
                      </button>
                    </div>

                    {/* Secondary actions (Notes & Evidence modal trigger) */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setEditingNotesClaimId(c.id);
                          setClaimNotesText(c.recruiterNotes || '');
                        }}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-800 hover:bg-slate-700 text-gray-300 border border-white/5 transition-colors cursor-pointer"
                      >
                        Add/Edit Note
                      </button>

                      <button
                        onClick={() => setViewingEvidenceClaimId(c.id)}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/15 transition-colors cursor-pointer flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" />
                        <span>View Evidence</span>
                      </button>
                    </div>

                  </div>

                </div>
              );
            })}
          </div>
        </div>

        {/* Evidence Dialog Modal (Requirement 3e) */}
        {viewingEvidenceClaimId && selectedClaimForEvidence && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fadeIn" id="evidence-modal">
            <div className="w-full max-w-2xl bg-slate-900 border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
              
              {/* Modal header */}
              <div className="p-4 border-b border-white/5 flex items-center justify-between bg-slate-900">
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-black uppercase tracking-widest text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded">
                    {selectedClaimForEvidence.category.replace(/_/g, ' ')}
                  </span>
                  <h5 className="text-xs font-bold text-white font-sans">Claim Source Evidence</h5>
                </div>
                <button
                  onClick={() => setViewingEvidenceClaimId(null)}
                  className="p-1 rounded-lg bg-slate-800 text-gray-400 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal scrollable body */}
              <div className="p-5 overflow-y-auto space-y-4 text-xs leading-relaxed text-gray-300">
                
                {/* Excerpt */}
                <div className="space-y-1.5">
                  <span className="text-[9px] font-black uppercase text-gray-400 tracking-wider">Source Excerpt</span>
                  <div className="p-3.5 rounded-xl bg-slate-950/50 border border-white/5 font-mono text-[11px] leading-relaxed text-white">
                    {selectedClaimForEvidence.evidence && selectedClaimForEvidence.evidence.length > 0
                      ? selectedClaimForEvidence.evidence.map((ev, idx) => (
                          <p key={idx} className={idx > 0 ? 'mt-2 border-t border-white/5 pt-2' : ''}>{ev}</p>
                        ))
                      : 'No public source code or text excerpt indexed.'}
                  </div>
                </div>

                {/* AI assessment reasoning */}
                <div className="space-y-1.5">
                  <span className="text-[9px] font-black uppercase text-gray-400 tracking-wider">System Verification Assessment</span>
                  <div className="p-3 bg-indigo-950/10 border border-indigo-500/10 rounded-xl leading-relaxed text-gray-300 font-normal">
                    {selectedClaimForEvidence.reason || 'Verification engine cross-referenced this claim with educational registrar credentials and historic career registry logs.'}
                  </div>
                </div>

                {/* Missing proof (if any) */}
                {selectedClaimForEvidence.missingEvidence && selectedClaimForEvidence.missingEvidence.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[9px] font-black uppercase text-amber-400 tracking-wider">Missing Proof Gaps</span>
                    <ul className="list-disc pl-4 space-y-1 text-amber-300 font-medium">
                      {selectedClaimForEvidence.missingEvidence.map((me, idx) => (
                        <li key={idx}>{me}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Suggested Questions for Interview */}
                {selectedClaimForEvidence.suggestedQuestions && selectedClaimForEvidence.suggestedQuestions.length > 0 && (
                  <div className="space-y-2 p-3.5 bg-slate-950/20 border border-white/5 rounded-xl">
                    <span className="text-[9px] font-black uppercase text-indigo-400 tracking-wider block">Suggested Verification Questions</span>
                    <ul className="space-y-2 pl-1">
                      {selectedClaimForEvidence.suggestedQuestions.map((q, idx) => (
                        <li key={idx} className="flex gap-2 text-gray-300 font-normal">
                          <span className="text-indigo-400 font-bold font-mono">Q{idx+1}:</span>
                          <span>{q}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              </div>

              {/* Modal footer */}
              <div className="p-4 border-t border-white/5 bg-slate-950/20 flex justify-end">
                <button
                  onClick={() => setViewingEvidenceClaimId(null)}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shadow-lg"
                >
                  Close Inspector
                </button>
              </div>

            </div>
          </div>
        )}

      </div>
    );
  };

  if (!user || !profile) {
    return (
      <div className="min-h-screen flex items-center justify-center dark:bg-slate-950 bg-white text-gray-500">
        <RefreshCw className="w-6 h-6 animate-spin mr-2 text-indigo-500" /> Loading recruiter workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-gray-800 dark:text-slate-100 py-8 transition-colors duration-300">
      {toastMessage && (
        <div className="fixed top-4 right-4 z-[9999] p-4 rounded-xl shadow-2xl border flex items-center gap-2.5 animate-in slide-in-from-top-4 duration-300 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-xs font-semibold border-slate-200 dark:border-white/10 max-w-md">
          {toastMessage.type === 'success' ? (
            <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
          )}
          <span className="text-gray-700 dark:text-slate-200 leading-normal">{toastMessage.text}</span>
          <button 
            onClick={() => setToastMessage(null)}
            className="ml-auto text-gray-400 hover:text-gray-600 dark:hover:text-slate-200 cursor-pointer font-bold text-xs"
          >
            ✕
          </button>
        </div>
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Recruiter Header Banner */}
        <GlassCard className="p-6 mb-8 border-slate-200 dark:border-white/5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl"></div>
          <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
            <div className="flex flex-col md:flex-row items-center gap-4 text-center md:text-left">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-400 text-white flex items-center justify-center shadow-lg font-sans font-black text-lg">
                {profile.companyName ? profile.companyName.charAt(0) : 'E'}
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white font-sans">{profile.companyName} Workspace</h1>
                <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">Managed by: <strong className="text-gray-700 dark:text-slate-200">{user.displayName}</strong></p>
                <div className="flex items-center justify-center md:justify-start gap-4 mt-2 text-[11px] text-gray-400">
                  <span className="flex items-center"><Building className="w-3.5 h-3.5 mr-1" /> {profile.companySize}</span>
                  <span className="flex items-center"><Briefcase className="w-3.5 h-3.5 mr-1 text-indigo-500" /> {profile.activeJobsCount} Active Roles</span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse"></span>
              <span className="text-[10px] font-bold text-indigo-500 tracking-wider uppercase">SaaS License active</span>
            </div>
          </div>
        </GlassCard>

        {/* Action Tabs */}
        <div className="flex border-b border-slate-200 dark:border-white/5 mb-8 gap-6">
          {[
            { id: 'applicants', label: 'Explainable Applicant Matrix', icon: <Users className="w-4 h-4" /> },
            { id: 'jobs', label: 'Manage Job Listings', icon: <Briefcase className="w-4 h-4" /> },
            { id: 'post-job', label: 'Draft New Position', icon: <PlusCircle className="w-4 h-4" /> }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
                setSelectedAnalysis(null);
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

        {/* Tab content: Explainable AI Applicants */}
        {activeTab === 'applicants' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Left Col: Candidates List */}
            <div className="lg:col-span-1 space-y-4">
              <h3 className="font-bold text-xs text-gray-400 uppercase tracking-widest">Active Applicants</h3>
              
              {analyses.map((an) => {
                const candAnalyses = db.getResumeAnalyses(an.candidateId);
                const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : an.id;
                const assessmentResult = xrayResumeId ? db.getAssessmentResult(xrayResumeId) : null;
                return (
                  <GlassCard
                    key={an.id}
                    hoverable
                    onClick={() => setSelectedAnalysis(an)}
                    className={`p-4 border-l-4 transition-all cursor-pointer border-slate-200 dark:border-white/5 ${
                      selectedAnalysis?.id === an.id
                        ? 'border-l-indigo-500 bg-indigo-500/5 dark:bg-indigo-500/5'
                        : 'border-l-transparent'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-xs text-gray-900 dark:text-white truncate font-sans">{an.candidateName}</h4>
                        <p className="text-[10px] text-gray-400 mt-0.5">Applied to: <span className="font-semibold">{an.jobTitle}</span></p>
                        {assessmentResult && (
                          <div className="mt-1.5 flex items-center text-[9px] text-indigo-500 dark:text-indigo-400 font-bold font-sans">
                            <Award className="w-3 h-3 mr-0.5" /> Technical Assessment: {assessmentResult.overallScore}%
                          </div>
                        )}
                      </div>
                      <div className="text-right font-mono font-normal">
                        <span className="font-black text-indigo-500 text-sm">{an.matchScore}%</span>
                        <p className="text-[8px] text-gray-400 uppercase tracking-wider">Score</p>
                      </div>
                    </div>
                  </GlassCard>
                );
              })}
            </div>

            {/* Right Col: Interactive Deep Analysis Panel */}
            <div className="lg:col-span-2">
              {selectedAnalysis ? (
                <GlassCard className="p-6 border-slate-200 dark:border-white/5">
                  {/* Detailed Analysis Title */}
                  <div className="flex justify-between items-start border-b border-slate-100 dark:border-white/5 pb-4 mb-4">
                    <div>
                      <span className="text-[9px] uppercase font-bold tracking-widest text-indigo-500 bg-indigo-500/10 px-2.5 py-1 rounded-full">
                        EVIDENCE AUDIT REPORT
                      </span>
                      <h3 className="text-lg font-bold text-gray-900 dark:text-white mt-2.5 font-sans">{selectedAnalysis.candidateName}</h3>
                      <p className="text-xs text-gray-400 mt-0.5">Target: <strong className="text-indigo-500">{selectedAnalysis.jobTitle}</strong></p>
                      
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          onClick={() => {
                            const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
                            const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : selectedAnalysis.id;
                            navigate(`/resume-xray/${xrayResumeId}`);
                          }}
                          className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 hover:from-emerald-400 hover:to-indigo-500 text-white text-xs font-bold cursor-pointer transition-all shadow-md shadow-emerald-500/10"
                        >
                          <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                          <span>View Resume X-Ray Matrix</span>
                        </button>

                        {(() => {
                          const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
                          const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : selectedAnalysis.id;
                          const assessmentResult = xrayResumeId ? db.getAssessmentResult(xrayResumeId) : null;
                          if (!assessmentResult) return null;
                          return (
                            <button
                              onClick={() => navigate(`/resume-assessment/${xrayResumeId}`)}
                              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-500 border border-indigo-500/20 text-xs font-bold cursor-pointer transition-all"
                            >
                              <Award className="w-3.5 h-3.5 text-indigo-500" />
                              <span>View Technical Assessment ({assessmentResult.overallScore}%)</span>
                            </button>
                          );
                        })()}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="font-mono text-3xl font-black text-indigo-500">{selectedAnalysis.matchScore}%</span>
                      <p className="text-[9px] text-gray-400 uppercase tracking-widest font-mono">Global Match Score</p>
                    </div>
                  </div>

                  {/* Sub-Tabs for Match breakdown vs Recruiter Analytics */}
                  <div className="flex border-b border-slate-100 dark:border-white/5 mb-6 gap-6 overflow-x-auto whitespace-nowrap scrollbar-none">
                    <button
                      onClick={() => setSubTab('evaluation')}
                      className={`pb-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                        subTab === 'evaluation'
                          ? 'border-indigo-500 text-indigo-500'
                          : 'border-transparent text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200'
                      }`}
                    >
                      <ClipboardList className="w-3.5 h-3.5 text-indigo-500" />
                      Unified Evaluation Summary
                    </button>
                    <button
                      onClick={() => setSubTab('match')}
                      className={`pb-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                        subTab === 'match'
                          ? 'border-indigo-500 text-indigo-500'
                          : 'border-transparent text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200'
                      }`}
                    >
                      Explainable Match Breakdown
                    </button>
                    <button
                      onClick={() => setSubTab('analytics')}
                      className={`pb-2.5 text-xs font-semibold border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                        subTab === 'analytics'
                          ? 'border-indigo-500 text-indigo-500'
                          : 'border-transparent text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
                      Intelligent Recruiter Analytics
                    </button>
                  </div>

                  {subTab === 'evaluation' ? (
                    renderEvaluationSummary()
                  ) : subTab === 'match' ? (
                    <>
                      {/* Multi-Score progress bar */}
                      <div className="mb-6">
                        <h4 className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-3">Matching Score Breakdown</h4>
                        <div className="grid grid-cols-3 gap-4">
                          <div>
                            <div className="flex justify-between text-xs font-semibold mb-1">
                              <span className="text-gray-500">Technical Skills</span>
                              <span className="text-indigo-500 font-mono">{selectedAnalysis.matchBreakdown.technicalSkills}%</span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                              <div className="bg-indigo-500 h-full" style={{ width: `${selectedAnalysis.matchBreakdown.technicalSkills}%` }}></div>
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-xs font-semibold mb-1">
                              <span className="text-gray-500">Experience Rel.</span>
                              <span className="text-indigo-500 font-mono">{selectedAnalysis.matchBreakdown.experienceRelevance}%</span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                              <div className="bg-indigo-500 h-full" style={{ width: `${selectedAnalysis.matchBreakdown.experienceRelevance}%` }}></div>
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-xs font-semibold mb-1">
                              <span className="text-gray-500">Culture Fit</span>
                              <span className="text-indigo-500 font-mono">{selectedAnalysis.matchBreakdown.culturalAlignment}%</span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                              <div className="bg-indigo-500 h-full" style={{ width: `${selectedAnalysis.matchBreakdown.culturalAlignment}%` }}></div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* GitHub Verification Card */}
                      {(() => {
                        const githubUrl = statsAndMetrics?.parsed?.github;
                        const hasGithub = githubUrl && githubUrl !== 'Not Available' && githubUrl.trim() !== '';
                        const githubAnalysis = hasGithub ? analyzeGitHubProfile(githubUrl, statsAndMetrics?.parsed?.technicalSkills || []) : null;

                        return (
                          <div className="mb-6 p-5 border border-indigo-500/10 rounded-2xl bg-indigo-50/5 dark:bg-indigo-950/5 space-y-4 text-slate-800 dark:text-slate-100 animate-fade-in">
                            <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-white/5 pb-3 flex-wrap gap-2">
                              <div className="flex items-center gap-2">
                                <Github className="w-5 h-5 text-indigo-500" />
                                <div>
                                  <h5 className="font-bold text-xs text-gray-900 dark:text-white uppercase tracking-wider font-sans flex items-center gap-1.5">
                                    <span>GitHub Profile Verification</span>
                                    {hasGithub && (
                                      <span className="text-[9px] uppercase font-mono bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded font-bold">
                                        {githubAnalysis?.status}
                                      </span>
                                    )}
                                  </h5>
                                  <p className="text-[10px] text-gray-400 font-sans">Comparing profile repositories and activities with resume claims</p>
                                </div>
                              </div>
                              {hasGithub && githubAnalysis && (
                                <div className="bg-indigo-500/15 border border-indigo-500/20 px-3 py-1.5 rounded-xl text-center">
                                  <span className="block text-[8px] uppercase tracking-wider font-mono font-extrabold text-indigo-400">Match Score</span>
                                  <span className="text-sm font-black text-indigo-500 font-mono">{githubAnalysis.matchScore}%</span>
                                </div>
                              )}
                            </div>

                            {!hasGithub || !githubAnalysis ? (
                              <div className="py-2 text-center">
                                <p className="text-xs text-gray-400 italic font-sans">GitHub profile not provided.</p>
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                                {/* Left stats */}
                                <div className="md:col-span-5 space-y-3 text-xs">
                                  <div className="grid grid-cols-2 gap-3">
                                    <div className="p-2.5 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-200/30 dark:border-white/5">
                                      <span className="block text-[8px] uppercase tracking-wider text-gray-400 font-mono font-bold">Username</span>
                                      <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-indigo-500 hover:underline inline-flex items-center gap-0.5 mt-0.5 truncate max-w-full font-sans">
                                        @{githubAnalysis.username} <ExternalLink className="w-2.5 h-2.5 flex-shrink-0" />
                                      </a>
                                    </div>
                                    <div className="p-2.5 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-200/30 dark:border-white/5">
                                      <span className="block text-[8px] uppercase tracking-wider text-gray-400 font-mono font-bold">Repositories</span>
                                      <span className="text-xs font-black text-gray-900 dark:text-white font-mono block mt-0.5">{githubAnalysis.repositoryCount} public</span>
                                    </div>
                                  </div>

                                  <div className="space-y-2">
                                    <div>
                                      <span className="block text-[8px] uppercase tracking-wider text-gray-400 font-mono font-semibold mb-1">Languages Found</span>
                                      <div className="flex flex-wrap gap-1">
                                        {githubAnalysis.languages.map((lang, idx) => (
                                          <span key={idx} className="text-[9px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 px-1.5 py-0.5 rounded font-sans">
                                            {lang}
                                          </span>
                                        ))}
                                      </div>
                                    </div>

                                    <div>
                                      <span className="block text-[8px] uppercase tracking-wider text-gray-400 font-mono font-semibold mb-1">Frameworks Found</span>
                                      <div className="flex flex-wrap gap-1">
                                        {githubAnalysis.frameworks.map((fw, idx) => (
                                          <span key={idx} className="text-[9px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded font-sans">
                                            {fw}
                                          </span>
                                        ))}
                                      </div>
                                    </div>

                                    <div className="p-2.5 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-200/30 dark:border-white/5 space-y-1">
                                      <span className="block text-[8px] uppercase tracking-wider text-gray-400 font-mono font-semibold">Activity & Consistency</span>
                                      <p className="text-[10px] text-gray-500 dark:text-slate-400 leading-normal font-sans">{githubAnalysis.activity}</p>
                                      <p className="text-[10px] text-gray-500 dark:text-slate-400 leading-normal border-t border-slate-200/30 dark:border-white/5 pt-1 mt-1 font-sans">{githubAnalysis.consistency}</p>
                                    </div>
                                  </div>
                                </div>

                                {/* Right comparison list */}
                                <div className="md:col-span-7 border-t md:border-t-0 md:border-l border-slate-200/50 dark:border-white/5 pt-4 md:pt-0 md:pl-4 space-y-2">
                                  <span className="block text-[8px] uppercase tracking-wider text-gray-400 font-mono font-bold mb-2">Claim Validation Comparison</span>
                                  
                                  {githubAnalysis.skillsComparison.length === 0 ? (
                                    <p className="text-xs text-gray-400 italic font-sans">No technical skills detected to compare.</p>
                                  ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      {githubAnalysis.skillsComparison.map((item, idx) => (
                                        <div 
                                          key={idx} 
                                          className={`p-2 rounded-xl border flex items-center justify-between gap-2 ${
                                            item.found 
                                              ? 'bg-emerald-500/5 border-emerald-500/10' 
                                              : 'bg-amber-500/5 border-amber-500/10'
                                          }`}
                                        >
                                          <span className="text-xs font-semibold text-gray-900 dark:text-white truncate font-sans">{item.skill}</span>
                                          <span className={`text-[8px] font-extrabold uppercase px-1.5 py-0.5 rounded flex items-center gap-0.5 font-sans flex-shrink-0 ${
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
                          </div>
                        );
                      })()}

                      {/* Career Timeline Analysis */}
                      {statsAndMetrics?.parsed && (() => {
                        const { events, gaps } = buildTimeline(statsAndMetrics.parsed);
                        return (
                          <div className="mb-6 p-5 border border-indigo-500/10 rounded-2xl bg-indigo-50/5 dark:bg-indigo-950/5 space-y-6 text-slate-800 dark:text-slate-100">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/50 dark:border-white/5 pb-3">
                              <div>
                                <h5 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider font-sans flex items-center gap-1.5">
                                  <Clock className="w-4 h-4 text-indigo-500" />
                                  <span>Career Timeline Analysis</span>
                                </h5>
                                <p className="text-[10px] text-gray-400">Chronological timeline reconstruction with automated gap detection</p>
                              </div>
                            </div>

                            {events.length === 0 ? (
                              <p className="text-xs text-gray-500 dark:text-slate-400 italic">No timeline events found in resume.</p>
                            ) : (
                              <div className="space-y-4 max-w-2xl mx-auto">
                                <div className="flex flex-col items-center">
                                  {events.map((event, idx) => {
                                    const nextEvent = events[idx + 1];
                                    const gapAfter = gaps.find(g => 
                                      g.startDate.getTime() >= event.endDate.getTime() && 
                                      (nextEvent ? g.endDate.getTime() <= nextEvent.startDate.getTime() : true)
                                    );

                                    return (
                                      <div key={event.id} className="w-full flex flex-col">
                                        {/* Event Node */}
                                        <div className="w-full flex items-stretch">
                                          <div className="w-16 flex-shrink-0 flex flex-col items-center justify-center font-mono text-[9px] text-gray-400 font-semibold">
                                            <span>{event.startDate.getFullYear()}</span>
                                            <span className="text-[7px] opacity-60">to</span>
                                            <span>{event.isCurrent ? 'Pres' : event.endDate.getFullYear()}</span>
                                          </div>

                                          <div className="relative flex flex-col items-center px-4">
                                            <div className={`w-3 h-3 rounded-full border-2 flex items-center justify-center ${
                                              event.type === 'education' ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/20 text-sky-500' :
                                              event.type === 'experience' ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/20 text-indigo-500' :
                                              'border-teal-500 bg-teal-50 dark:bg-teal-950/20 text-teal-500'
                                            }`}>
                                              <div className="w-1 h-1 rounded-full bg-current" />
                                            </div>
                                            {idx < events.length - 1 && <div className="w-0.5 flex-grow bg-slate-200 dark:bg-white/10" />}
                                          </div>

                                          <div className="flex-grow pb-4">
                                            <div className="bg-slate-50/50 dark:bg-slate-900/30 border border-slate-100 dark:border-white/5 p-2.5 rounded-xl">
                                              <div className="flex items-center gap-1.5 mb-1">
                                                <span className={`text-[8px] uppercase tracking-wider font-mono font-bold px-1.5 py-0.5 rounded ${
                                                  event.type === 'education' ? 'bg-sky-500/10 text-sky-500 border border-sky-500/10' :
                                                  event.type === 'experience' ? 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/10' :
                                                  'bg-teal-500/10 text-teal-500 border border-teal-500/10'
                                                }`}>
                                                  {event.type}
                                                </span>
                                                <span className="text-gray-400 dark:text-slate-500 text-[9px] font-medium font-sans">
                                                  {event.displayDate}
                                                </span>
                                              </div>
                                              <h4 className="font-bold text-xs text-gray-900 dark:text-white font-sans">
                                                {event.title}
                                              </h4>
                                              <p className="text-[10px] text-gray-500 dark:text-slate-400 font-sans mt-0.5">
                                                {event.subtitle}
                                              </p>
                                            </div>
                                          </div>
                                        </div>

                                        {/* Transition / Gap Arrow */}
                                        {idx < events.length - 1 && (
                                          <div className="w-full flex items-stretch min-h-[25px]">
                                            <div className="w-16 flex-shrink-0" />
                                            <div className="relative flex flex-col items-center px-4">
                                              <div className="w-0.5 flex-grow bg-slate-200 dark:bg-white/10" />
                                            </div>
                                            <div className="flex-grow flex items-center py-1">
                                              {gapAfter ? (
                                                <div className="w-full bg-amber-50/50 dark:bg-amber-950/10 border border-dashed border-amber-200 dark:border-amber-900/30 p-3 rounded-xl flex items-start gap-2.5 my-1">
                                                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                                                  <div className="space-y-0.5">
                                                    <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 font-sans">
                                                      Career Gap Detected: {gapAfter.durationText}
                                                    </p>
                                                    <p className="text-[9px] text-gray-500 dark:text-slate-400 font-sans">
                                                      <span className="font-semibold text-gray-400">Position:</span> {gapAfter.positionText}
                                                    </p>
                                                    <p className="text-[9px] text-slate-600 dark:text-slate-300 bg-white/60 dark:bg-slate-950/40 p-2 rounded-lg border border-slate-100 dark:border-white/5 font-sans leading-normal">
                                                      <span className="font-semibold text-amber-600 dark:text-amber-500 font-sans">Explanation:</span> {gapAfter.explanation || 'No explanation provided.'}
                                                    </p>
                                                  </div>
                                                </div>
                                              ) : (
                                                <div className="flex items-center text-slate-300 dark:text-slate-700 pl-1 select-none">
                                                  <ArrowDown className="w-3 h-3 text-slate-300 dark:text-slate-700" />
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>

                                {/* Summary Footer for recruiter */}
                                <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-white/5">
                                  {gaps.length > 0 ? (
                                    <div className="bg-amber-50/20 dark:bg-amber-950/5 border border-amber-200/50 dark:border-amber-900/20 p-3 rounded-xl flex items-start gap-2.5">
                                      <AlertCircle className="w-3.5 h-3.5 text-amber-500 flex-shrink-0 mt-0.5" />
                                      <div>
                                        <h4 className="text-[11px] font-bold text-amber-800 dark:text-amber-400 font-sans">
                                          {gaps.length} Significant Career Gap{gaps.length > 1 ? 's' : ''} Identified
                                        </h4>
                                        <p className="text-[10px] text-gray-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                                          Chronological gap scan flagged {gaps.length} gap period{gaps.length > 1 ? 's' : ''} longer than 6 months.
                                        </p>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="bg-emerald-50/20 dark:bg-emerald-950/5 border border-emerald-200/50 dark:border-emerald-900/20 p-3 rounded-xl flex items-start gap-2.5">
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0 mt-0.5" />
                                      <div>
                                        <h4 className="text-[11px] font-bold text-emerald-800 dark:text-emerald-400 font-sans">
                                          No significant career gaps detected.
                                        </h4>
                                        <p className="text-[10px] text-gray-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                                          Continuous education and professional history verified.
                                        </p>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Secure Technical Assessment Section */}
                      {(() => {
                        const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
                        const xrayResumeId = candAnalyses.length > 0 ? candAnalyses[0].id : selectedAnalysis.id;
                        const assessmentResult = xrayResumeId ? db.getAssessmentResult(xrayResumeId) : null;
                        
                        return (
                          <div className="mb-6 p-5 border border-indigo-500/10 rounded-2xl bg-indigo-50/10 dark:bg-indigo-950/5 space-y-6 text-slate-800 dark:text-slate-100">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/50 dark:border-white/5 pb-3">
                              <div className="flex items-center gap-2">
                                <Shield className="w-5 h-5 text-indigo-500 animate-pulse" />
                                <div>
                                  <h5 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider font-sans">
                                    Technical Assessment Report
                                  </h5>
                                  <p className="text-[10px] text-gray-400">Cryptographically proctored candidate competence diagnostics</p>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[9px] uppercase font-mono tracking-wider bg-indigo-500/10 text-indigo-500 px-2.5 py-0.5 rounded-full font-bold">
                                  Secure Proctor Mode Active
                                </span>
                                {assessmentResult && (
                                  <button
                                    onClick={() => handleDownloadPDFReport(selectedAnalysis.candidateName, assessmentResult)}
                                    className="flex items-center gap-1.5 text-[10px] bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1.5 rounded-xl font-bold transition-all shadow-md cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5" /> Download Assessment Report
                                  </button>
                                )}
                              </div>
                            </div>

                            {assessmentResult ? (
                              <div className="space-y-6">
                                {/* Top Metrics Overview */}
                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 text-center">
                                  <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-white/5 rounded-xl">
                                    <span className="text-[9px] uppercase font-bold text-gray-400 block font-mono">Overall Grade</span>
                                    <span className={`text-lg font-mono font-black block mt-1 ${
                                      assessmentResult.overallScore >= 80 ? 'text-emerald-500' :
                                      assessmentResult.overallScore >= 60 ? 'text-amber-500' : 'text-rose-500'
                                    }`}>{assessmentResult.overallScore}%</span>
                                  </div>
                                  
                                  <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-white/5 rounded-xl">
                                    <span className="text-[9px] uppercase font-bold text-gray-400 block font-mono">Proctor Integrity</span>
                                    <span className={`text-lg font-mono font-black block mt-1 ${
                                      (assessmentResult.integrityScore ?? 100) >= 90 ? 'text-emerald-500' :
                                      (assessmentResult.integrityScore ?? 100) >= 70 ? 'text-amber-500' : 'text-rose-500'
                                    }`}>{assessmentResult.integrityScore ?? 100}%</span>
                                  </div>

                                  <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-white/5 rounded-xl col-span-2 md:col-span-1">
                                    <span className="text-[9px] uppercase font-bold text-gray-400 block font-mono">Violations Logged</span>
                                    <span className={`text-lg font-mono font-black block mt-1 ${
                                      (assessmentResult.violationsCount ?? 0) === 0 ? 'text-emerald-500' : 'text-rose-500 animate-pulse'
                                    }`}>{assessmentResult.violationsCount ?? 0} / 3</span>
                                  </div>
                                </div>

                                {/* Core Competency Breakdowns */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                  <div className="p-3 bg-slate-100/50 dark:bg-slate-900/30 border border-slate-200/30 dark:border-white/5 rounded-xl space-y-1">
                                    <span className="text-[9px] uppercase font-bold text-gray-400 font-mono">MCQ Score</span>
                                    <div className="flex justify-between items-baseline">
                                      <span className="text-base font-black font-mono text-indigo-500">{assessmentResult.mcqScore ?? 0}%</span>
                                      <span className="text-[8px] text-gray-400 font-mono">Correct Ans</span>
                                    </div>
                                    <div className="w-full bg-slate-200 dark:bg-white/10 h-1 rounded-full">
                                      <div className="bg-indigo-500 h-1 rounded-full" style={{ width: `${assessmentResult.mcqScore ?? 0}%` }}></div>
                                    </div>
                                  </div>

                                  <div className="p-3 bg-slate-100/50 dark:bg-slate-900/30 border border-slate-200/30 dark:border-white/5 rounded-xl space-y-1">
                                    <span className="text-[9px] uppercase font-bold text-gray-400 font-mono">Coding Quality</span>
                                    <div className="flex justify-between items-baseline">
                                      <span className="text-base font-black font-mono text-emerald-500">{assessmentResult.codingScore ?? 0}%</span>
                                      <span className="text-[8px] text-gray-400 font-mono">Syntax & Edge Cases</span>
                                    </div>
                                    <div className="w-full bg-slate-200 dark:bg-white/10 h-1 rounded-full">
                                      <div className="bg-emerald-500 h-1 rounded-full" style={{ width: `${assessmentResult.codingScore ?? 0}%` }}></div>
                                    </div>
                                  </div>

                                  <div className="p-3 bg-slate-100/50 dark:bg-slate-900/30 border border-slate-200/30 dark:border-white/5 rounded-xl space-y-1">
                                    <span className="text-[9px] uppercase font-bold text-gray-400 font-mono">Scenario/Descriptive</span>
                                    <div className="flex justify-between items-baseline">
                                      <span className="text-base font-black font-mono text-amber-500">{assessmentResult.scenarioScore ?? 0}%</span>
                                      <span className="text-[8px] text-gray-400 font-mono">Accuracy & Context</span>
                                    </div>
                                    <div className="w-full bg-slate-200 dark:bg-white/10 h-1 rounded-full">
                                      <div className="bg-amber-500 h-1 rounded-full" style={{ width: `${assessmentResult.scenarioScore ?? 0}%` }}></div>
                                    </div>
                                  </div>
                                </div>

                                {/* Tested Skill-wise performance */}
                                <div className="space-y-2">
                                  <span className="text-[9px] uppercase font-bold text-indigo-400 tracking-wider block font-sans">
                                    Skill-Wise Tested Performance
                                  </span>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white dark:bg-slate-900/40 p-3.5 border border-slate-100 dark:border-white/5 rounded-xl">
                                    {assessmentResult.skillScores && assessmentResult.skillScores.length > 0 ? (
                                      assessmentResult.skillScores.map((sk: any, idx: number) => (
                                        <div key={idx} className="space-y-1">
                                          <div className="flex justify-between text-[11px]">
                                            <span className="font-semibold text-gray-700 dark:text-slate-300">{sk.skill}</span>
                                            <span className="font-mono font-bold text-indigo-400">{sk.score}%</span>
                                          </div>
                                          <div className="w-full bg-slate-100 dark:bg-white/5 h-1.5 rounded-full">
                                            <div 
                                              className={`h-1.5 rounded-full ${
                                                sk.score >= 80 ? 'bg-emerald-500' :
                                                sk.score >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                                              }`}
                                              style={{ width: `${sk.score}%` }}
                                            ></div>
                                          </div>
                                        </div>
                                      ))
                                    ) : (
                                      <p className="text-xs text-gray-400 italic font-normal col-span-2">No skill score breakdown detected.</p>
                                    )}
                                  </div>
                                </div>

                                {/* Resume Claim cross-verification list */}
                                <div className="space-y-2">
                                  <span className="text-[9px] uppercase font-bold text-indigo-400 tracking-wider block font-sans">
                                    Resume Claims Cross-Verification Matrix
                                  </span>
                                  <div className="border border-slate-100 dark:border-white/5 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-white/5">
                                    {assessmentResult.resumeComparison && assessmentResult.resumeComparison.length > 0 ? (
                                      assessmentResult.resumeComparison.map((comp: any, idx: number) => (
                                        <div key={idx} className="p-3 flex items-center justify-between text-xs bg-white dark:bg-slate-900/30">
                                          <div>
                                            <span className="font-bold text-gray-900 dark:text-white block">{comp.skill}</span>
                                            <span className="text-[9px] text-gray-400 font-normal">
                                              {comp.claimedInResume ? 'Claimed in Resume Exp' : 'Not explicitly found on Resume'}
                                            </span>
                                          </div>
                                          <div className="flex items-center gap-3">
                                            <span className="font-mono font-black text-gray-900 dark:text-white">{comp.assessmentScore}%</span>
                                            <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wide border ${
                                              comp.status === 'Verified' 
                                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                                                : comp.status === 'Inconsistent'
                                                ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                                : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                                            }`}>
                                              {comp.status}
                                            </span>
                                          </div>
                                        </div>
                                      ))
                                    ) : (
                                      <p className="text-xs text-gray-400 italic p-3 text-center">No resume claims cross-reference available.</p>
                                    )}
                                  </div>
                                </div>

                                {/* Strengths and weaknesses lists */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                  <div className="p-3.5 bg-emerald-500/5 border border-emerald-500/10 rounded-xl space-y-1.5">
                                    <span className="text-[9px] uppercase font-bold text-emerald-500 tracking-wider block">Tested Strengths</span>
                                    <ul className="text-xs text-gray-600 dark:text-slate-300 space-y-1 list-disc list-inside">
                                      {assessmentResult.strengths && assessmentResult.strengths.length > 0 ? (
                                        assessmentResult.strengths.map((str: string, idx: number) => <li key={idx} className="font-normal">{str}</li>)
                                      ) : (
                                        <li className="italic text-gray-400 font-normal">No major strengths recorded</li>
                                      )}
                                    </ul>
                                  </div>

                                  <div className="p-3.5 bg-rose-500/5 border border-rose-500/10 rounded-xl space-y-1.5">
                                    <span className="text-[9px] uppercase font-bold text-rose-500 tracking-wider block">Tested Gaps & Weaknesses</span>
                                    <ul className="text-xs text-gray-600 dark:text-slate-300 space-y-1 list-disc list-inside">
                                      {assessmentResult.weaknesses && assessmentResult.weaknesses.length > 0 ? (
                                        assessmentResult.weaknesses.map((wk: string, idx: number) => <li key={idx} className="font-normal">{wk}</li>)
                                      ) : (
                                        <li className="italic text-gray-400 font-normal">No major gaps detected</li>
                                      )}
                                    </ul>
                                  </div>
                                </div>

                                {/* AI Recommendation & Custom Recruiter notes persistence form */}
                                <div className="p-4 bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-white/5 rounded-xl space-y-3">
                                  <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider block">
                                    System Evaluation Panel: Decision & Comments
                                  </span>
                                  
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className="space-y-1.5">
                                      <label className="text-[10px] font-bold text-gray-500 dark:text-slate-400 block">Technical Next Step</label>
                                      <select
                                        value={aiRecommendationText}
                                        onChange={(e) => setAiRecommendationText(e.target.value)}
                                        className="w-full text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-3 py-2 font-semibold text-gray-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                      >
                                        <option value="Highly Recommended">Highly Recommended (Top Tier Competency Verified)</option>
                                        <option value="Recommended">Recommended (Technical claims verified)</option>
                                        <option value="Needs Manual Verification">Needs Manual Review (Minor competency gaps)</option>
                                        <option value="Do Not Proceed">Do Not Proceed (Major claims inconsistent with test)</option>
                                      </select>
                                    </div>

                                    <div className="space-y-1.5">
                                      <label className="text-[10px] font-bold text-gray-500 dark:text-slate-400 block font-mono">Workflow Status</label>
                                      <select
                                        value={appStatus}
                                        onChange={(e) => setAppStatus(e.target.value)}
                                        className="w-full text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-3 py-2 font-semibold text-gray-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                      >
                                        <option value="Applied">Applied (Initial Intake)</option>
                                        <option value="Under Review">Under Review (Portfolio Audit)</option>
                                        <option value="Assessment Pending">Assessment Pending (Technical Proctor)</option>
                                        <option value="Interview Scheduled">Interview Scheduled (Verified Live Panel)</option>
                                        <option value="Rejected">Rejected</option>
                                        <option value="Selected">Selected (Job Offer Extracted)</option>
                                      </select>
                                    </div>

                                    <div className="space-y-1.5">
                                      <label className="text-[10px] font-bold text-gray-500 dark:text-slate-400 block font-mono">Review Metric</label>
                                      <select
                                        value={recReviewStatus}
                                        onChange={(e) => setRecReviewStatus(e.target.value)}
                                        className="w-full text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-3 py-2 font-semibold text-gray-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                      >
                                        <option value="Awaiting Review">Awaiting Review</option>
                                        <option value="Under Active Review">Under Active Review</option>
                                        <option value="Technical Review Completed">Technical Review Completed</option>
                                        <option value="Discrepancy Found">Discrepancy Found</option>
                                      </select>
                                    </div>
                                  </div>

                                  <div className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-500 dark:text-slate-400 block">Custom Review Comments</label>
                                    <textarea
                                      value={recruiterCommentsText}
                                      onChange={(e) => setRecruiterCommentsText(e.target.value)}
                                      placeholder="Write custom candidate screening comments, panel instructions, or tech review suggestions..."
                                      rows={3}
                                      className="w-full text-xs bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl p-3 text-gray-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed font-normal"
                                    />
                                  </div>

                                  <div className="flex justify-end pt-1">
                                    <button
                                      onClick={handleSaveRecruiterComments}
                                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-indigo-500/10 cursor-pointer"
                                    >
                                      Save Evaluation Notes
                                    </button>
                                  </div>
                                </div>

                                {/* Security proctor logs */}
                                {assessmentResult.violationsLog && assessmentResult.violationsLog.length > 0 && (
                                  <div className="p-3.5 bg-rose-500/5 border border-rose-500/10 rounded-xl space-y-2">
                                    <span className="text-[9px] uppercase font-bold text-rose-500 flex items-center gap-1">
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                      Detailed Proctor Security Violation Log
                                    </span>
                                    <div className="divide-y divide-rose-500/10 max-h-24 overflow-y-auto pr-1">
                                      {assessmentResult.violationsLog.map((log: any, idx: number) => (
                                        <div key={idx} className="py-1.5 flex items-center justify-between text-[11px] font-mono">
                                          <div className="space-y-0.5">
                                            <span className="font-bold text-rose-400 capitalize">{log.type.replace('_', ' ')}</span>
                                            <span className="text-gray-400 text-[10px] block font-sans font-normal">{log.details}</span>
                                          </div>
                                          <span className="text-[10px] text-gray-400">{log.timestamp}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Redirect button to view complete breakdown */}
                                <div className="text-center pt-2">
                                  <button
                                    onClick={() => navigate(`/resume-assessment/${xrayResumeId}`)}
                                    className="px-4 py-2.5 rounded-xl border border-indigo-500/20 hover:bg-indigo-500/5 text-indigo-500 dark:text-indigo-400 text-xs font-bold transition-all cursor-pointer w-full text-center"
                                  >
                                    View Full Graded Question Breakdown
                                  </button>
                                </div>

                                {/* AI Interview Questions section */}
                                <div className="border-t border-slate-200/50 dark:border-white/5 pt-6 mt-6 space-y-4">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      <Sparkles className="w-5 h-5 text-indigo-500 animate-pulse" />
                                      <div>
                                        <h5 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider font-sans">
                                          Follow-up Interview Generator
                                        </h5>
                                        <p className="text-[10px] text-gray-400">Targeted human-in-the-loop diagnostic probe guidelines</p>
                                      </div>
                                    </div>
                                    {!interviewQuestions && (
                                      <button
                                        onClick={handleGenerateInterviewQuestions}
                                        disabled={isGeneratingInterviewQuestions}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-400 text-white rounded-xl text-[10px] font-bold transition-all shadow-md shadow-indigo-500/10 cursor-pointer"
                                      >
                                        {isGeneratingInterviewQuestions ? (
                                          <>
                                            <RefreshCw className="w-3 h-3 animate-spin" /> Generating...
                                          </>
                                        ) : (
                                          <>
                                            <Sparkles className="w-3 h-3" /> Generate Interview Questions
                                          </>
                                        )}
                                      </button>
                                    )}
                                  </div>

                                  {interviewQuestions ? (
                                    <div className="space-y-4">
                                      <div className="flex items-center justify-between text-[10px] bg-slate-50 dark:bg-slate-900/30 p-2 rounded-lg text-gray-500">
                                        <span>Generated on {new Date(interviewQuestions.generatedAt).toLocaleDateString()}</span>
                                        <button
                                          onClick={handleGenerateInterviewQuestions}
                                          disabled={isGeneratingInterviewQuestions}
                                          className="text-indigo-400 hover:text-indigo-300 font-bold transition-colors flex items-center gap-1 cursor-pointer bg-transparent border-none"
                                        >
                                          {isGeneratingInterviewQuestions ? (
                                            <>
                                              <RefreshCw className="w-3 h-3 animate-spin" /> Re-generating...
                                            </>
                                          ) : (
                                            <>
                                              <RefreshCw className="w-3 h-3" /> Re-generate Questions
                                            </>
                                        )}
                                        </button>
                                      </div>

                                      <div className="space-y-3">
                                        {interviewQuestions.questions.map((q, idx) => (
                                          <div
                                            key={q.id || idx}
                                            className="border border-slate-100 dark:border-white/5 rounded-xl bg-white dark:bg-slate-900/30 overflow-hidden transition-all hover:border-indigo-500/10"
                                          >
                                            <div
                                              onClick={() => setExpandedQuestionId(expandedQuestionId === q.id ? null : q.id)}
                                              className="p-3.5 flex items-start justify-between gap-3 cursor-pointer select-none hover:bg-slate-50/50 dark:hover:bg-white/5"
                                            >
                                              <div className="space-y-1.5">
                                                <div className="flex flex-wrap items-center gap-2">
                                                  <span className="text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/20 text-indigo-500 border border-indigo-100 dark:border-indigo-500/10">
                                                    {q.skill}
                                                  </span>
                                                  <span className={`text-[8px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded ${
                                                    q.type === 'weakness_deepdive' ? 'bg-rose-500/10 text-rose-500' :
                                                    q.type === 'strength_validation' ? 'bg-emerald-500/10 text-emerald-500' :
                                                    q.type === 'resume_claims' ? 'bg-amber-500/10 text-amber-500' :
                                                    'bg-blue-500/10 text-blue-500'
                                                  }`}>
                                                    {q.type.replace('_', ' ')}
                                                  </span>
                                                  <span className={`text-[8px] font-mono ${
                                                    q.difficulty === 'Advanced' ? 'text-rose-400' :
                                                    q.difficulty === 'Intermediate' ? 'text-amber-400' : 'text-emerald-400'
                                                  }`}>
                                                    {q.difficulty}
                                                  </span>
                                                </div>
                                                <p className="text-xs font-semibold text-gray-800 dark:text-slate-100 leading-relaxed font-sans">
                                                  {q.questionText}
                                                </p>
                                              </div>
                                              <span className="text-xs text-gray-400 font-mono font-bold mt-1 text-right shrink-0">
                                                {expandedQuestionId === q.id ? 'Collapse' : 'Reveal Answers'}
                                              </span>
                                            </div>

                                            {expandedQuestionId === q.id && (
                                              <div className="px-3.5 pb-4 border-t border-slate-100 dark:border-white/5 bg-slate-50/50 dark:bg-slate-900/10 pt-3 space-y-3">
                                                <div className="space-y-1.5">
                                                  <span className="text-[9px] uppercase font-black text-indigo-400 font-mono block">
                                                    Key Points Candidate Should Mention
                                                  </span>
                                                  <ul className="text-xs text-gray-600 dark:text-slate-300 space-y-1 list-disc list-inside pl-1 font-normal">
                                                    {q.expectedFocusPoints.map((pt, pIdx) => (
                                                      <li key={pIdx}>{pt}</li>
                                                    ))}
                                                  </ul>
                                                </div>

                                                <div className="space-y-1.5">
                                                  <span className="text-[9px] uppercase font-black text-indigo-400 font-mono block">
                                                    Ideal Response Benchmark
                                                  </span>
                                                  <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-950 p-3 border border-slate-100 dark:border-white/5 rounded-xl italic font-normal">
                                                    "{q.idealAnswer}"
                                                  </p>
                                                </div>
                                              </div>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  ) : isGeneratingInterviewQuestions ? (
                                    <div className="p-8 text-center space-y-3 bg-slate-50 dark:bg-slate-900/20 rounded-xl border border-dashed border-slate-200 dark:border-white/10">
                                      <RefreshCw className="w-6 h-6 text-indigo-500 animate-spin mx-auto" />
                                      <div className="space-y-1">
                                        <p className="text-xs font-bold text-gray-900 dark:text-white">Generating Customized Interview Questions...</p>
                                        <p className="text-[10px] text-gray-400 max-w-sm mx-auto">
                                          Synthesizing candidate resume profile against assessment performance, weak dimensions, and verification gaps to produce tailor-made probes.
                                        </p>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="p-6 text-center space-y-2 bg-slate-50 dark:bg-slate-900/20 rounded-xl border border-dashed border-slate-200 dark:border-white/10">
                                      <p className="text-xs text-gray-500 dark:text-slate-400 leading-normal font-normal">
                                        No targeted interview questions generated yet. Click to complement the assessment with customized screening probes.
                                      </p>
                                      <button
                                        onClick={handleGenerateInterviewQuestions}
                                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-all shadow-md shadow-indigo-500/10 rounded-xl cursor-pointer"
                                      >
                                        Generate Dynamic Probes
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <div className="text-center py-6 space-y-3">
                                <p className="text-xs text-gray-500 dark:text-slate-400 leading-normal font-normal">
                                  Candidate has not completed their secure personalized Technical Assessment yet.
                                </p>
                                <button
                                  onClick={() => showToast("Assessment invitation sent successfully!")}
                                  className="px-4 py-2 rounded-xl border border-indigo-500/20 hover:bg-indigo-500/5 text-indigo-500 text-xs font-bold transition-all cursor-pointer"
                                >
                                  Invite Candidate to Secure Assessment
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                      {/* Unified Verification Summary Section */}
                      {(() => {
                        const candAnalyses = db.getResumeAnalyses(selectedAnalysis.candidateId);
                        const resumeDoc = candAnalyses.length > 0 ? candAnalyses[0] : null;
                        const xrayResumeId = resumeDoc ? resumeDoc.id : selectedAnalysis.id;
                        const assessmentResult = xrayResumeId ? db.getAssessmentResult(xrayResumeId) : null;
                        
                        if (assessmentResult && resumeDoc) {
                          return (
                            <div className="mb-6">
                              <UnifiedVerificationSummary 
                                resumeDoc={resumeDoc} 
                                assessmentResult={assessmentResult} 
                                isRecruiter={true} 
                              />
                            </div>
                          );
                        }
                        return null;
                      })()}

                      {/* Fit Prose Explanation */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                        <div className="p-4 bg-indigo-500/5 dark:bg-indigo-500/5 border border-indigo-500/10 rounded-xl">
                          <h5 className="text-[10px] uppercase font-bold text-indigo-500 tracking-wider mb-2">Strengths Highlighted</h5>
                          <ul className="text-xs text-gray-600 dark:text-slate-300 space-y-1.5 list-disc list-inside">
                            {selectedAnalysis.fitExplanation.strengths.map((str, idx) => (
                              <li key={idx}>{str}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="p-4 bg-amber-500/5 border border-amber-500/10 rounded-xl">
                          <h5 className="text-[10px] uppercase font-bold text-amber-500 tracking-wider mb-2">Gaps Identified</h5>
                          <ul className="text-xs text-gray-600 dark:text-slate-300 space-y-1.5 list-disc list-inside">
                            {selectedAnalysis.fitExplanation.gaps.map((gap, idx) => (
                              <li key={idx}>{gap}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Evidence summary */}
                      <div className="mb-6 p-4 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-white/5">
                        <h5 className="text-[10px] uppercase font-bold text-gray-400 tracking-wider mb-2">Evidence Synthesis Summary</h5>
                        <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed italic">
                          "{selectedAnalysis.fitExplanation.evidenceSummary}"
                        </p>
                      </div>

                      {/* Verified skills breakdown with sources */}
                      <div className="mb-6">
                        <h5 className="text-[10px] uppercase font-bold text-indigo-500 tracking-wider mb-3">Extracted Source Evidence Excerpts</h5>
                        <div className="space-y-3">
                          {selectedAnalysis.verifiedSkills.map((vs, idx) => (
                            <div key={idx} className="p-3 bg-white dark:bg-slate-900 border border-slate-200/50 dark:border-white/5 rounded-xl flex justify-between items-start gap-4">
                              <div>
                                <span className="text-[11px] font-semibold text-gray-900 dark:text-white">{vs.skill}</span>
                                <p className="text-[10px] text-gray-500 mt-1 leading-relaxed">{vs.evidenceExcerpt}</p>
                              </div>
                              <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                                vs.confidence === 'High'
                                  ? 'bg-indigo-500/10 text-indigo-500'
                                  : 'bg-amber-500/10 text-amber-500'
                              }`}>
                                {vs.confidence} Confidence
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Red flags if any */}
                      {selectedAnalysis.redFlags.length > 0 && (
                        <div className="border border-rose-500/20 bg-rose-500/5 rounded-xl p-4">
                          <div className="flex items-center space-x-1 text-rose-500 mb-2">
                            <AlertTriangle className="w-4 h-4" />
                            <h5 className="text-[10px] font-bold uppercase tracking-wider">Risk / Compliance Warnings</h5>
                          </div>
                          <div className="space-y-2">
                            {selectedAnalysis.redFlags.map((flag, idx) => (
                              <div key={idx} className="text-xs">
                                <strong className="text-rose-600 dark:text-rose-400">{flag.issue}: </strong>
                                <span className="text-gray-500 dark:text-slate-400">{flag.description}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    // Intelligent Recruiter Analytics view!
                    renderAnalyticsView()
                  )}

                </GlassCard>
              ) : (
                <GlassCard className="p-8 text-center text-gray-500 text-xs border-slate-200 dark:border-white/5">
                  <Info className="w-8 h-8 mx-auto mb-2 text-slate-400" />
                  Select a candidate from the left panel to display deep explainable credential matching analytics.
                </GlassCard>
              )}
            </div>
          </div>
        )}

        {/* Tab content: Manage Jobs */}
        {activeTab === 'jobs' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-base text-gray-900 dark:text-white font-sans">Active Postings</h3>
              <button
                onClick={() => setActiveTab('post-job')}
                className="flex items-center space-x-1 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer transition-colors shadow-lg shadow-indigo-500/10"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Draft New Job</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {jobs.map((job) => (
                <GlassCard key={job.id} className="p-6 border-slate-200 dark:border-white/5">
                  <div className="flex justify-between items-start pb-3 border-b border-slate-100 dark:border-white/5">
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

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/5 flex items-center justify-between text-[11px] text-gray-400">
                    <span>Applicants scanned: <strong className="text-gray-900 dark:text-white font-mono">{job.applicantsCount}</strong></span>
                    <span>Salary: {job.salaryRange}</span>
                  </div>
                </GlassCard>
              ))}
            </div>
          </div>
        )}

        {/* Tab content: Post Job */}
        {activeTab === 'post-job' && (
          <div className="max-w-2xl mx-auto">
            {successMsg && (
              <div className="mb-6 p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" /> {successMsg}
              </div>
            )}

            <GlassCard className="p-6 border-slate-200 dark:border-white/5">
              <h3 className="font-bold text-sm text-gray-900 dark:text-white mb-6 font-sans">Create New Job Position</h3>
              
              <form onSubmit={handlePostJob} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Job Title</label>
                    <input
                      type="text"
                      required
                      value={jobTitle}
                      onChange={e => setJobTitle(e.target.value)}
                      placeholder="e.g. Lead AI Application Engineer"
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Department</label>
                    <select
                      value={department}
                      onChange={e => setDepartment(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white dark:bg-slate-900 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                    >
                      <option>Engineering</option>
                      <option>Product</option>
                      <option>Infrastructure</option>
                      <option>Security</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Location</label>
                    <input
                      type="text"
                      value={location}
                      onChange={e => setLocation(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Job Type</label>
                    <select
                      value={jobType}
                      onChange={e => setJobType(e.target.value as any)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white dark:bg-slate-900 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                    >
                      <option>Full-time</option>
                      <option>Part-time</option>
                      <option>Contract</option>
                      <option>Remote</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Salary Range</label>
                    <input
                      type="text"
                      value={salaryRange}
                      onChange={e => setSalaryRange(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Job Description</label>
                  <textarea
                    rows={4}
                    required
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Provide a comprehensive summary of role tasks and organizational environment..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                  ></textarea>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">Requirements (One bullet per line)</label>
                  <textarea
                    rows={4}
                    value={requirementsText}
                    onChange={e => setRequirementsText(e.target.value)}
                    placeholder="TypeScript & React (3+ years)&#10;Experience deploying vector search indices&#10;Autonomous project lead outputs"
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white"
                  ></textarea>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shadow-lg shadow-indigo-500/10"
                >
                  Publish Role & Scrape Active Match Candidates
                </button>
              </form>
            </GlassCard>
          </div>
        )}

      </div>
    </div>
  );
}
