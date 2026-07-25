export type UserRole = 'candidate' | 'recruiter' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
  avatarUrl?: string;
  status: 'active' | 'suspended';
}

export interface CandidateProfile {
  uid: string;
  fullName: string;
  headline: string;
  skills: string[];
  experienceYears: number;
  education: string;
  location: string;
  website?: string;
  github?: string;
  verifiedSkills: {
    skill: string;
    score: number; // 0-100
    evidence: string; // The proof parsed/verified by AI
    status: 'verified' | 'unverified' | 'disputed';
  }[];
  appliedJobs: {
    id: string;
    title: string;
    company: string;
    appliedDate: string;
    status: 'Applied' | 'Under Review' | 'Assessment Pending' | 'Interview Scheduled' | 'Rejected' | 'Selected' | 'applied' | 'screening' | 'verified_interview' | 'offered' | 'rejected' | string;
    aiScore: number;
    resumeMatch?: number;
    recruiterReviewStatus?: string;
    explanation: string;
  }[];
}

export interface RecruiterProfile {
  uid: string;
  companyName: string;
  companyWebsite: string;
  companyLogo?: string;
  activeJobsCount: number;
  companySize: string;
}

export interface JobListing {
  id: string;
  title: string;
  department: string;
  location: string;
  type: 'Full-time' | 'Part-time' | 'Contract' | 'Remote';
  description: string;
  requirements: string[];
  salaryRange: string;
  postedDate: string;
  applicantsCount: number;
}

export interface ResumeAnalysis {
  id: string;
  candidateId: string;
  candidateName: string;
  jobId: string;
  jobTitle: string;
  matchScore: number; // 0-100
  analyzedAt: string;
  fitExplanation: {
    strengths: string[];
    gaps: string[];
    evidenceSummary: string;
  };
  matchBreakdown: {
    technicalSkills: number; // 0-100
    experienceRelevance: number; // 0-100
    culturalAlignment: number; // 0-100
  };
  verifiedSkills: {
    skill: string;
    evidenceExcerpt: string;
    confidence: 'High' | 'Medium' | 'Low';
  }[];
  redFlags: {
    issue: string;
    severity: 'high' | 'medium' | 'low';
    description: string;
  }[];
}

export interface SystemReport {
  id: string;
  title: string;
  generatedAt: string;
  category: 'efficiency' | 'bias_audit' | 'matching_accuracy';
  metrics: {
    totalInterviewsVerified: number;
    avgTimeSavingsHours: number;
    biasCoefficient: number; // 0-1 (closer to 0 is perfectly unbiased)
    matchAccuracyRate: number; // percentage
  };
  summary: string;
}

export interface ParsedResume {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  linkedin: string;
  github: string;
  portfolio: string;
  technicalSkills: string[];
  softSkills: string[];
  education: {
    collegeName: string;
    degree: string;
    cgpa: string;
    graduationYear: string;
  }[];
  experience: {
    companyName: string;
    jobRole: string;
    duration?: string;
  }[];
  projects: string[];
  certifications: string[];
  internships: string[];
  achievements: string[];
  languages: string[];
  rawText?: string;
}

export interface ResumeAnalysisDoc {
  id: string;
  userId: string;
  uploadDate: string;
  resumeStatus: 'parsing' | 'completed' | 'failed';
  fileName: string;
  fileSize: string;
  fileType: string;
  parsedInfo: ParsedResume;
}

export interface ResumeXRayClaim {
  id: string;
  resumeId: string;
  claim: string;
  category: 'personal' | 'education_degree' | 'education_college' | 'education_cgpa' | 'experience_company' | 'experience_role' | 'project' | 'technical_skill' | 'soft_skill' | 'certification' | 'internship' | 'achievement' | 'language';
  status: 'VERIFIED' | 'NEEDS VERIFICATION' | 'INCONSISTENCY DETECTED' | 'REJECTED';
  confidence: number; // 0-100 %
  evidence: string[];
  missingEvidence: string[];
  reason: string;
  riskLevel: 'Low' | 'Medium' | 'High';
  suggestedQuestions: string[];
  recruiterNotes: string;
  improvementSuggestions: string[];
  timestamp: string;
}

export interface AIHiringScoreComponent {
  name: string;
  weight: number;
  score: number;
  confidence: number;
  explanation: string;
  strengths: string[];
  weaknesses: string[];
}

export interface AIHiringScoreResult {
  overallScore: number;
  recommendation: 'Outstanding Candidate' | 'Highly Recommended' | 'Recommended' | 'Proceed with Interview' | 'Needs Additional Verification' | 'High Hiring Risk';
  components: AIHiringScoreComponent[];
  majorStrengths: string[];
  majorWeaknesses: string[];
  topVerifiedSkills: string[];
  riskFactors: string[];
  authenticityScore: number;
}

export interface TechnicalAssessmentQuestion {
  id: string;
  type: 'mcq' | 'coding' | 'scenario';
  questionText: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  options?: string[];
  correctOptionIndex?: number;
  solution?: string;
  placeholder?: string;
}

export interface TechnicalAssessment {
  assessmentId: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  focusSkills: string[];
  questions: TechnicalAssessmentQuestion[];
}

export interface AssessmentResult {
  assessmentId: string;
  resumeId: string;
  completedDate: string;
  overallScore: number;
  evaluation: string;
  userAnswers: Record<string, string | number>;
  questionGrades: {
    questionId: string;
    score: number;
    feedback: string;
  }[];
  violationsCount?: number;
  violationsLog?: {
    type: 'tab_switch' | 'fullscreen_exit' | 'copy_attempt' | 'window_blur';
    timestamp: string;
    details: string;
  }[];
  integrityScore?: number;
  durationSeconds?: number;

  // New evaluation metrics
  strengths?: string[];
  weaknesses?: string[];
  suggestedLearningAreas?: string[];
  mcqScore?: number;
  codingScore?: number;
  scenarioScore?: number;
  skillScores?: {
    skill: string;
    score: number;
  }[];
  resumeComparison?: {
    skill: string;
    claimedInResume: boolean;
    assessmentScore: number;
    status: 'Verified' | 'Needs Review' | 'Inconsistent';
  }[];
  aiRecommendation?: string;
  recruiterComments?: string;
  explainableReport?: string;
}

export interface InterviewQuestion {
  id: string;
  skill: string;
  type: 'weakness_deepdive' | 'strength_validation' | 'resume_claims' | 'scenario_outage' | 'other';
  questionText: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  expectedFocusPoints: string[];
  idealAnswer: string;
}

export interface InterviewQuestionsResult {
  candidateId: string;
  resumeId: string;
  generatedAt: string;
  questions: InterviewQuestion[];
}


