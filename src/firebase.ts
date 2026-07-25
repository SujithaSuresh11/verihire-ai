import { UserProfile, CandidateProfile, RecruiterProfile, ResumeAnalysis, JobListing, SystemReport, ResumeAnalysisDoc, ResumeXRayClaim, TechnicalAssessment, AssessmentResult, InterviewQuestionsResult } from './types';

function buildProfileFromResume(uid: string, latestResume: any, existingProfile?: any): CandidateProfile {
  const parsed = latestResume.parsedInfo || {};
  
  // Format education
  let educationStr = 'Not Provided';
  if (parsed.education && parsed.education.length > 0) {
    const edu = parsed.education[0];
    const college = edu.collegeName && edu.collegeName !== 'Not Available' && edu.collegeName !== 'Not Provided' ? edu.collegeName : '';
    const degree = edu.degree && edu.degree !== 'Not Available' && edu.degree !== 'Not Provided' ? edu.degree : '';
    if (degree && college) {
      educationStr = `${degree} - ${college}`;
    } else if (degree) {
      educationStr = degree;
    } else if (college) {
      educationStr = college;
    }
  }

  // Experience years calculation
  let experienceYears = 0;
  if (parsed.experience && parsed.experience.length > 0) {
    experienceYears = parsed.experience.length * 2;
  }
  if (existingProfile && existingProfile.experienceYears) {
    experienceYears = existingProfile.experienceYears;
  }

  // Get job title (headline)
  let headline = 'Not Provided';
  if (parsed.experience && parsed.experience.length > 0) {
    const exp = parsed.experience[0];
    if (exp.jobRole && exp.jobRole !== 'Not Available' && exp.jobRole !== 'Not Provided') {
      headline = exp.jobRole;
    }
  }
  if (headline === 'Not Provided' && existingProfile?.headline) {
    headline = existingProfile.headline;
  }

  // Normalize fallback helper
  const cleanField = (val: any) => {
    if (!val || val === 'Not Available' || val === 'Not Provided' || val === 'undefined' || val === 'null' || val === 'Not Specified' || val === 'Anonymous Candidate') {
      return 'Not Provided';
    }
    return val;
  };

  const finalSkills = new Set<string>();
  if (parsed.technicalSkills && Array.isArray(parsed.technicalSkills)) {
    parsed.technicalSkills.forEach((s: string) => {
      const cleaned = cleanField(s);
      if (cleaned !== 'Not Provided') finalSkills.add(cleaned);
    });
  }
  if (existingProfile && Array.isArray(existingProfile.skills)) {
    existingProfile.skills.forEach((s: string) => {
      const cleaned = cleanField(s);
      if (cleaned !== 'Not Provided') finalSkills.add(cleaned);
    });
  }

  return {
    uid,
    fullName: cleanField(parsed.fullName) !== 'Not Provided' ? cleanField(parsed.fullName) : (existingProfile?.fullName || 'Not Provided'),
    headline: cleanField(headline),
    skills: Array.from(finalSkills),
    experienceYears: experienceYears || existingProfile?.experienceYears || 0,
    education: cleanField(educationStr),
    location: cleanField(parsed.address),
    website: cleanField(parsed.portfolio) !== 'Not Provided' ? cleanField(parsed.portfolio) : existingProfile?.website,
    github: cleanField(parsed.github) !== 'Not Provided' ? cleanField(parsed.github) : existingProfile?.github,
    verifiedSkills: existingProfile?.verifiedSkills || [],
    appliedJobs: existingProfile?.appliedJobs || [],
    // Add optional email and phone for completeness
    email: cleanField(parsed.email) !== 'Not Provided' ? cleanField(parsed.email) : existingProfile?.email,
    phone: cleanField(parsed.phone) !== 'Not Provided' ? cleanField(parsed.phone) : existingProfile?.phone,
  } as any;
}


// Pre-seeded Demo Data
const DEMO_USERS: UserProfile[] = [
  {
    uid: 'cand-1',
    email: 'candidate@verihire.ai',
    displayName: 'Sophia Martinez',
    role: 'candidate',
    createdAt: '2026-05-15T10:00:00Z',
    avatarUrl: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150',
    status: 'active'
  },
  {
    uid: 'rec-1',
    email: 'recruiter@verihire.ai',
    displayName: 'Marcus Sterling',
    role: 'recruiter',
    createdAt: '2026-05-10T09:00:00Z',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=150',
    status: 'active'
  },
  {
    uid: 'admin-1',
    email: 'admin@verihire.ai',
    displayName: 'VeriHire Operations',
    role: 'admin',
    createdAt: '2026-01-01T08:00:00Z',
    avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=150',
    status: 'active'
  }
];

const DEMO_CANDIDATE_PROFILE: CandidateProfile = {
  uid: 'cand-1',
  fullName: 'Sophia Martinez',
  headline: 'Senior Full-Stack & AI Integration Specialist',
  skills: ['TypeScript', 'React', 'Node.js', 'Python', 'Vector Databases', 'Tailwind CSS'],
  experienceYears: 6,
  education: 'M.S. in EECS - California Institute of Technology',
  location: 'San Francisco, CA (Hybrid / Remote)',
  website: 'https://sophiamartinez.dev',
  verifiedSkills: [
    {
      skill: 'TypeScript & React',
      score: 96,
      evidence: 'Verified via production-grade open-source SaaS codebases. Developed custom React fiber schedulers and reactive high-throughput dashboards.',
      status: 'verified'
    },
    {
      skill: 'Node.js Backend Architecture',
      score: 92,
      evidence: 'Architected microservices handling 50k+ daily active WebSocket connections. Core logic parsed with structured trace analysis.',
      status: 'verified'
    },
    {
      skill: 'Vector Database Integration',
      score: 88,
      evidence: 'Implemented RAG pipelines using pgvector and Pinecone to search unstructured technical document collections with custom embedding alignments.',
      status: 'verified'
    }
  ],
  appliedJobs: []
};

const DEMO_RECRUITER_PROFILE: RecruiterProfile = {
  uid: 'rec-1',
  companyName: 'Synthetix Solutions',
  companyWebsite: 'https://synthetix.ai',
  activeJobsCount: 4,
  companySize: '150 - 500 Employees'
};

const DEMO_JOBS: JobListing[] = [
  {
    id: 'job-1',
    title: 'Lead AI Application Engineer',
    department: 'Engineering',
    location: 'San Francisco, CA (Hybrid)',
    type: 'Full-time',
    description: 'We are seeking a Lead Engineer to spearhead our generative AI application pipelines. You will build user-facing systems backed by sophisticated multi-agent setups, indexing workflows, and lightning-fast user interfaces.',
    requirements: [
      '6+ years of experience with React, TypeScript, and modern Node.js backends.',
      'Hands-on experience deploying vector search, prompt routing systems, and RAG architectures.',
      'Strong product intuition and background in scalable SaaS engineering.'
    ],
    salaryRange: '$180,000 - $220,000 + Equity',
    postedDate: '2026-06-28',
    applicantsCount: 14
  },
  {
    id: 'job-2',
    title: 'Senior Frontend Architect',
    department: 'Product',
    location: 'Remote (US)',
    type: 'Full-time',
    description: 'Looking for a performance-focused designer-engineer to own our primary analytics workspace. Perfect for someone who is passionate about fluid animations, high-contrast layouts, and clean typography.',
    requirements: [
      '5+ years of pure frontend experience inside modern modular design ecosystems.',
      'Deep mastery of CSS layouts, SVG animations, and performance profiling.',
      'Exceptional communication and eye for detail.'
    ],
    salaryRange: '$160,000 - $195,000',
    postedDate: '2026-07-02',
    applicantsCount: 8
  },
  {
    id: 'job-3',
    title: 'Staff Security Engineer',
    department: 'Infrastructure',
    location: 'Austin, TX',
    type: 'Full-time',
    description: 'Protect our explainable evaluation platform. Design trust systems, secure enterprise integrations, and maintain SOC2 audits.',
    requirements: [
      '8+ years in platform security, vulnerability modeling, and OAuth authorization systems.',
      'Familiarity with cloud-native compliance audits and firestore rules.'
    ],
    salaryRange: '$200,000 - $250,000',
    postedDate: '2026-07-04',
    applicantsCount: 3
  }
];

const DEMO_ANALYSES: ResumeAnalysis[] = [
  {
    id: 'anal-2',
    candidateId: 'cand-2',
    candidateName: 'Derrick Henderson',
    jobId: 'job-1',
    jobTitle: 'Lead AI Application Engineer',
    matchScore: 68,
    analyzedAt: '2026-07-03T11:20:00Z',
    fitExplanation: {
      strengths: [
        'Robust general-purpose Backend Python experience spanning 8 years.',
        'Strong containerization and cloud security foundations.'
      ],
      gaps: [
        'Missing relevant modern frontend development (React/TypeScript).',
        'Has theoretical generative AI awareness but no record of live deployed vector search systems.'
      ],
      evidenceSummary: 'Candidate claims deep vector store capabilities but github and project logs reveal only standard SQL integrations with simple API requests.'
    },
    matchBreakdown: {
      technicalSkills: 59,
      experienceRelevance: 78,
      culturalAlignment: 72
    },
    verifiedSkills: [
      {
        skill: 'Python Backend Systems',
        evidenceExcerpt: 'Maintains 4 large Django codebases. Solid architectural patterns and unit testing suites.',
        confidence: 'High'
      },
      {
        skill: 'Generative AI Prompting',
        evidenceExcerpt: 'Limited to simple wrapper calls with no customized indexing, ranking, or embedding fine-tuning.',
        confidence: 'Low'
      }
    ],
    redFlags: [
      {
        issue: 'Skill Inflation Detected',
        severity: 'medium',
        description: 'Claimed to have built an autonomous AI system, but source code analysis reveals it was a pre-built SaaS integration using a default prompt template.'
      }
    ]
  }
];

const DEMO_REPORTS: SystemReport[] = [
  {
    id: 'rep-1',
    title: 'VeriHire AI Efficiency Audit - Q2 2026',
    generatedAt: '2026-07-01T00:00:00Z',
    category: 'efficiency',
    metrics: {
      totalInterviewsVerified: 1240,
      avgTimeSavingsHours: 42,
      biasCoefficient: 0.04,
      matchAccuracyRate: 97.4
    },
    summary: 'During Q2 2026, VeriHire AI has successfully removed resume noise for 1,240 verified candidate profiles. Recruiter panels saved an average of 42 engineering-screening hours per open position by skipping unverified code challenges. The matching accuracy rate remains near perfect at 97.4% based on final offer acceptances.'
  },
  {
    id: 'rep-2',
    title: 'Gender & Ethno-Cultural AI Bias Audit',
    generatedAt: '2026-06-15T00:00:00Z',
    category: 'bias_audit',
    metrics: {
      totalInterviewsVerified: 2890,
      avgTimeSavingsHours: 38,
      biasCoefficient: 0.01, // Near zero bias
      matchAccuracyRate: 96.8
    },
    summary: 'Our monthly unbiased evaluation analysis was performed over 2,890 evaluations. By stripping gendered identifiers, university marketing prestige, and geographical zip-codes from early matching stages, and focusing exclusively on verifiable code evidence logs and checked skills, the platform achieved a bias coefficient of 0.01. This represents a 98% improvement over standard resume-screening workflows.'
  }
];

// Persistent state class to act as Local Firebase Simulation
class FirebaseSimulation {
  private users: UserProfile[] = [];
  private candidateProfile: CandidateProfile | null = null;
  private recruiterProfile: RecruiterProfile | null = null;
  private jobs: JobListing[] = [];
  private analyses: ResumeAnalysis[] = [];
  private reports: SystemReport[] = [];
  private currentUser: UserProfile | null = null;
  private authListeners: ((user: UserProfile | null) => void)[] = [];

  constructor() {
    this.initializeStorage();
  }

  private initializeStorage() {
    // Ensure we clear out old auto-seeded applications for Sophia if we want to reset them
    let storedCand = localStorage.getItem('vh_candidate_profile');
    if (storedCand) {
      try {
        const parsed = JSON.parse(storedCand);
        if (parsed.appliedJobs && parsed.appliedJobs.some((j: any) => j.status === 'verified_interview' || j.status === 'screening')) {
          parsed.appliedJobs = [];
          localStorage.setItem('vh_candidate_profile', JSON.stringify(parsed));
          localStorage.setItem('vh_candidate_profile_cand-1', JSON.stringify(parsed));
          storedCand = JSON.stringify(parsed);
        }
      } catch (e) {
        // ignore
      }
    }
    let storedCand1Specific = localStorage.getItem('vh_candidate_profile_cand-1');
    if (storedCand1Specific) {
      try {
        const parsed = JSON.parse(storedCand1Specific);
        if (parsed.appliedJobs && parsed.appliedJobs.some((j: any) => j.status === 'verified_interview' || j.status === 'screening')) {
          parsed.appliedJobs = [];
          localStorage.setItem('vh_candidate_profile_cand-1', JSON.stringify(parsed));
        }
      } catch (e) {
        // ignore
      }
    }
    let storedAnalyses = localStorage.getItem('vh_analyses');
    if (storedAnalyses) {
      try {
        const parsed = JSON.parse(storedAnalyses);
        const filtered = parsed.filter((an: any) => an.candidateId !== 'cand-1');
        if (parsed.length !== filtered.length) {
          localStorage.setItem('vh_analyses', JSON.stringify(filtered));
          storedAnalyses = JSON.stringify(filtered);
        }
      } catch (e) {
        // ignore
      }
    }

    // Users
    const storedUsers = localStorage.getItem('vh_users');
    if (!storedUsers) {
      localStorage.setItem('vh_users', JSON.stringify(DEMO_USERS));
      this.users = [...DEMO_USERS];
    } else {
      this.users = JSON.parse(storedUsers);
    }

    // Candidate Profiles
    const loadedCandProfile = localStorage.getItem('vh_candidate_profile');
    if (!loadedCandProfile) {
      localStorage.setItem('vh_candidate_profile', JSON.stringify(DEMO_CANDIDATE_PROFILE));
      this.candidateProfile = { ...DEMO_CANDIDATE_PROFILE };
    } else {
      this.candidateProfile = JSON.parse(loadedCandProfile);
    }

    // Recruiter Profiles
    const storedRec = localStorage.getItem('vh_recruiter_profile');
    if (!storedRec) {
      localStorage.setItem('vh_recruiter_profile', JSON.stringify(DEMO_RECRUITER_PROFILE));
      this.recruiterProfile = { ...DEMO_RECRUITER_PROFILE };
    } else {
      this.recruiterProfile = JSON.parse(storedRec);
    }

    // Jobs
    const storedJobs = localStorage.getItem('vh_jobs');
    if (!storedJobs) {
      localStorage.setItem('vh_jobs', JSON.stringify(DEMO_JOBS));
      this.jobs = [...DEMO_JOBS];
    } else {
      this.jobs = JSON.parse(storedJobs);
    }

    // Analyses
    const loadedAnalysesList = localStorage.getItem('vh_analyses');
    if (!loadedAnalysesList) {
      localStorage.setItem('vh_analyses', JSON.stringify(DEMO_ANALYSES));
      this.analyses = [...DEMO_ANALYSES];
    } else {
      this.analyses = JSON.parse(loadedAnalysesList);
    }

    // Pre-seeded Candidate Uploaded Resumes (as ResumeAnalysisDoc lists)
    const storedCand1Resumes = localStorage.getItem('vh_resume_analyses_cand-1');
    if (!storedCand1Resumes) {
      const sophiaParsed: ResumeAnalysisDoc = {
        id: 'res-an-sophia',
        userId: 'cand-1',
        uploadDate: '2026-07-01T14:00:00Z',
        resumeStatus: 'completed',
        fileName: 'Sophia_Martinez_CV.pdf',
        fileSize: '1.24 MB',
        fileType: 'application/pdf',
        parsedInfo: {
          fullName: 'Sophia Martinez',
          email: 'candidate@verihire.ai',
          phone: '+1 (555) 342-9011',
          address: 'San Francisco, CA (Hybrid / Remote)',
          linkedin: 'https://linkedin.com/in/sophiamartinez-dev',
          github: 'https://github.com/sophiamartinez',
          portfolio: 'https://sophiamartinez.dev',
          technicalSkills: ['TypeScript', 'React', 'Node.js', 'Vector Embedding', 'RAG Pipelines'],
          softSkills: ['Team Leadership', 'Behavioral Mentorship', 'Agile Methodologies'],
          education: [
            {
              collegeName: 'California Institute of Technology',
              degree: 'M.S. in EECS',
              cgpa: '3.9/4.0',
              graduationYear: '2024'
            }
          ],
          experience: [
            {
              companyName: 'Synthetix Solutions',
              jobRole: 'Senior Lead AI Application Engineer'
            },
            {
              companyName: 'CoreStack Systems',
              jobRole: 'Senior Frontend Architect'
            }
          ],
          projects: [
            'Production RAG Pipeline with pgvector',
            'Custom React Fiber Reactive Scheduler'
          ],
          certifications: [
            'AWS Solutions Architect Professional',
            'Google Cloud Certified Professional Cloud Architect'
          ],
          internships: ['Machine Learning Engineering Intern'],
          achievements: ['First Place Hackathon Winner 2023'],
          languages: ['English', 'Spanish']
        }
      };
      localStorage.setItem('vh_resume_analyses_cand-1', JSON.stringify([sophiaParsed]));
    }

    const storedCand2Resumes = localStorage.getItem('vh_resume_analyses_cand-2');
    if (!storedCand2Resumes) {
      const derrickParsed: ResumeAnalysisDoc = {
        id: 'res-an-derrick',
        userId: 'cand-2',
        uploadDate: '2026-07-03T10:00:00Z',
        resumeStatus: 'completed',
        fileName: 'Derrick_Henderson_Resume.pdf',
        fileSize: '942 KB',
        fileType: 'application/pdf',
        parsedInfo: {
          fullName: 'Derrick Henderson',
          email: 'derrick@verihire.ai',
          phone: '+1 (555) 123-4567',
          address: 'Seattle, WA',
          linkedin: 'https://linkedin.com/in/derrick-henderson',
          github: 'https://github.com/derrickh',
          portfolio: 'https://derrickh.dev',
          technicalSkills: ['Go', 'Kubernetes', 'Docker', 'PostgreSQL'],
          softSkills: ['Collaboration', 'Problem Solving'],
          education: [
            {
              collegeName: 'University of Washington',
              degree: 'B.S. in Computer Science',
              cgpa: '3.6/4.0',
              graduationYear: '2022'
            }
          ],
          experience: [
            {
              companyName: 'CloudScale Technologies',
              jobRole: 'Systems Software Engineer'
            }
          ],
          projects: ['Distributed key-value store'],
          certifications: ['Certified Kubernetes Administrator'],
          internships: ['DevOps Intern'],
          achievements: ['Dean\'s List honors'],
          languages: ['English']
        }
      };
      localStorage.setItem('vh_resume_analyses_cand-2', JSON.stringify([derrickParsed]));
    }

    // Reports
    const storedReports = localStorage.getItem('vh_reports');
    if (!storedReports) {
      localStorage.setItem('vh_reports', JSON.stringify(DEMO_REPORTS));
      this.reports = [...DEMO_REPORTS];
    } else {
      this.reports = JSON.parse(storedReports);
    }

    // Active User
    const storedCurrentUser = localStorage.getItem('vh_current_user');
    if (storedCurrentUser) {
      this.currentUser = JSON.parse(storedCurrentUser);
    }
  }

  private saveToStorage(key: string, data: any) {
    localStorage.setItem(key, JSON.stringify(data));
  }

  // --- Auth Simulation ---
  public onAuthStateChanged(callback: (user: UserProfile | null) => void) {
    this.authListeners.push(callback);
    if (this.currentUser && this.currentUser.role === 'candidate') {
      const cand = this.getCandidateProfile(this.currentUser.uid);
      if (cand.fullName && cand.fullName !== 'Not Provided') {
        this.currentUser.displayName = cand.fullName;
      }
    }
    // Fire immediately with current state
    callback(this.currentUser);
    return () => {
      this.authListeners = this.authListeners.filter(cb => cb !== callback);
    };
  }

  private notifyAuthChange() {
    this.authListeners.forEach(cb => cb(this.currentUser));
  }

  public signIn(email: string, role: 'candidate' | 'recruiter' | 'admin'): Promise<UserProfile> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const user = this.users.find(u => u.email.toLowerCase() === email.toLowerCase() && u.role === role);
        if (user) {
          if (user.status === 'suspended') {
            reject(new Error('This account has been suspended by system administrators.'));
            return;
          }
          this.currentUser = user;
          this.saveToStorage('vh_current_user', user);
          this.notifyAuthChange();
          resolve(user);
        } else {
          // If no user found, auto-create or error. For convenient preview testing, we allow logging in as anyone!
          // But to be highly realistic, if it matches the domain but wrong credentials, let's allow it or provide default.
          const existingEmail = this.users.find(u => u.email.toLowerCase() === email.toLowerCase());
          if (existingEmail) {
            reject(new Error(`Invalid role selected for ${email}. Please choose the correct portal.`));
          } else {
            // For convenience, auto-create standard demo profile on-the-fly for unknown emails
            const newUid = 'uid-' + Math.random().toString(36).substr(2, 9);
            const newUser: UserProfile = {
              uid: newUid,
              email: email,
              displayName: email.split('@')[0].toUpperCase(),
              role: role,
              createdAt: new Date().toISOString(),
              avatarUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${email}`,
              status: 'active'
            };
            this.users.push(newUser);
            this.saveToStorage('vh_users', this.users);

            // Scaffold respective profile
            if (role === 'candidate') {
              const defaultCand: CandidateProfile = {
                uid: newUid,
                fullName: newUser.displayName,
                headline: 'Professional Candidate',
                skills: ['JavaScript', 'HTML', 'CSS'],
                experienceYears: 2,
                education: 'B.S. in Computer Science',
                location: 'Remote',
                verifiedSkills: [],
                appliedJobs: []
              };
              this.saveToStorage('vh_candidate_profile_' + newUid, defaultCand);
            } else if (role === 'recruiter') {
              const defaultRec: RecruiterProfile = {
                uid: newUid,
                companyName: 'New StartUp AI',
                companyWebsite: 'https://startup.ai',
                activeJobsCount: 0,
                companySize: '1 - 10 Employees'
              };
              this.saveToStorage('vh_recruiter_profile_' + newUid, defaultRec);
            }

            this.currentUser = newUser;
            this.saveToStorage('vh_current_user', newUser);
            this.notifyAuthChange();
            resolve(newUser);
          }
        }
      }, 600);
    });
  }

  public signUp(email: string, displayName: string, role: 'candidate' | 'recruiter'): Promise<UserProfile> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const emailExists = this.users.some(u => u.email.toLowerCase() === email.toLowerCase());
        if (emailExists) {
          reject(new Error('Email is already registered. Please login instead.'));
          return;
        }

        const newUid = 'uid-' + Math.random().toString(36).substr(2, 9);
        const newUser: UserProfile = {
          uid: newUid,
          email,
          displayName,
          role,
          createdAt: new Date().toISOString(),
          avatarUrl: `https://api.dicebear.com/7.x/adventurer/svg?seed=${newUid}`,
          status: 'active'
        };

        this.users.push(newUser);
        this.saveToStorage('vh_users', this.users);

        if (role === 'candidate') {
          const newCandProfile: CandidateProfile = {
            uid: newUid,
            fullName: displayName,
            headline: 'Software Engineer',
            skills: ['React', 'TypeScript', 'Node.js'],
            experienceYears: 3,
            education: 'Bachelor of Computer Science',
            location: 'Remote (US)',
            verifiedSkills: [
              {
                skill: 'React & Front-End Design',
                score: 85,
                evidence: 'System evaluated and verified skills using modern frontend assessment parameters.',
                status: 'verified'
              }
            ],
            appliedJobs: []
          };
          localStorage.setItem('vh_candidate_profile_' + newUid, JSON.stringify(newCandProfile));
          if (newUid === 'cand-1') {
            this.candidateProfile = newCandProfile;
            this.saveToStorage('vh_candidate_profile', newCandProfile);
          }
        } else if (role === 'recruiter') {
          const newRecProfile: RecruiterProfile = {
            uid: newUid,
            companyName: 'TechVanguard Inc',
            companyWebsite: 'https://techvanguard.dev',
            activeJobsCount: 1,
            companySize: '11 - 50 Employees'
          };
          localStorage.setItem('vh_recruiter_profile_' + newUid, JSON.stringify(newRecProfile));
          if (newUid === 'rec-1') {
            this.recruiterProfile = newRecProfile;
            this.saveToStorage('vh_recruiter_profile', newRecProfile);
          }
        }

        this.currentUser = newUser;
        this.saveToStorage('vh_current_user', newUser);
        this.notifyAuthChange();
        resolve(newUser);
      }, 700);
    });
  }

  public signOut(): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(() => {
        this.currentUser = null;
        localStorage.removeItem('vh_current_user');
        this.notifyAuthChange();
        resolve();
      }, 300);
    });
  }

  public sendPasswordReset(email: string): Promise<string> {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        const userExists = this.users.some(u => u.email.toLowerCase() === email.toLowerCase());
        if (userExists) {
          resolve(`A password reset link has been dispatched to ${email}. Please check your inbox.`);
        } else {
          reject(new Error('No account found with this email address.'));
        }
      }, 500);
    });
  }

  // --- Firestore Simulation ---
  public getCandidateProfile(uid: string): CandidateProfile {
    // 1. Load current cached or stored profile
    let profile: any = null;
    const specificProfile = localStorage.getItem('vh_candidate_profile_' + uid);
    if (specificProfile) {
      profile = JSON.parse(specificProfile);
    } else if (uid === 'cand-1' && this.candidateProfile) {
      profile = this.candidateProfile;
    } else {
      profile = {
        uid,
        fullName: 'Not Provided',
        headline: 'Not Provided',
        skills: [],
        experienceYears: 0,
        education: 'Not Provided',
        location: 'Not Provided',
        verifiedSkills: [],
        appliedJobs: []
      };
    }

    // 2. Fetch the latest resume analysis
    const analyses = this.getResumeAnalyses(uid);
    if (analyses && analyses.length > 0) {
      const latest = analyses[0];
      const mergedProfile = buildProfileFromResume(uid, latest, profile);
      // Persist the merged profile so everything stays perfectly in sync
      localStorage.setItem('vh_candidate_profile_' + uid, JSON.stringify(mergedProfile));
      if (uid === 'cand-1') {
        this.candidateProfile = mergedProfile;
        localStorage.setItem('vh_candidate_profile', JSON.stringify(mergedProfile));
      }
      return mergedProfile;
    }

    // Fallback normalizations for missing fields
    const cleanField = (val: any) => {
      if (!val || val === 'Not Available' || val === 'Not Provided' || val === 'undefined' || val === 'null' || val === 'Not Specified' || val === 'Anonymous Candidate') {
        return 'Not Provided';
      }
      return val;
    };

    profile.fullName = cleanField(profile.fullName);
    profile.headline = cleanField(profile.headline);
    profile.education = cleanField(profile.education);
    profile.location = cleanField(profile.location);
    if (profile.website) profile.website = cleanField(profile.website);
    if (profile.github) profile.github = cleanField(profile.github);
    if (profile.email) profile.email = cleanField(profile.email);
    if (profile.phone) profile.phone = cleanField(profile.phone);

    return profile;
  }

  public updateCandidateProfile(uid: string, profile: Partial<CandidateProfile>): Promise<CandidateProfile> {
    return new Promise((resolve) => {
      const current = this.getCandidateProfile(uid);
      const updated = { ...current, ...profile };
      localStorage.setItem('vh_candidate_profile_' + uid, JSON.stringify(updated));
      if (uid === 'cand-1') {
        this.candidateProfile = updated;
        this.saveToStorage('vh_candidate_profile', updated);
      }
      resolve(updated);
    });
  }

  public getRecruiterProfile(uid: string): RecruiterProfile {
    const specificProfile = localStorage.getItem('vh_recruiter_profile_' + uid);
    if (specificProfile) {
      return JSON.parse(specificProfile);
    }
    if (uid === 'rec-1' && this.recruiterProfile) {
      return this.recruiterProfile;
    }
    // Default fallback
    return {
      uid,
      companyName: 'Unnamed Partner',
      companyWebsite: '',
      activeJobsCount: 0,
      companySize: '1 - 10 Employees'
    };
  }

  public updateRecruiterProfile(uid: string, profile: Partial<RecruiterProfile>): Promise<RecruiterProfile> {
    return new Promise((resolve) => {
      const current = this.getRecruiterProfile(uid);
      const updated = { ...current, ...profile };
      localStorage.setItem('vh_recruiter_profile_' + uid, JSON.stringify(updated));
      if (uid === 'rec-1') {
        this.recruiterProfile = updated;
        this.saveToStorage('vh_recruiter_profile', updated);
      }
      resolve(updated);
    });
  }

  // Jobs Actions
  public getJobs(): JobListing[] {
    return this.jobs;
  }

  public addJob(job: Omit<JobListing, 'id' | 'postedDate' | 'applicantsCount'>): Promise<JobListing> {
    return new Promise((resolve) => {
      const newJob: JobListing = {
        ...job,
        id: 'job-' + Math.random().toString(36).substr(2, 9),
        postedDate: new Date().toISOString().split('T')[0],
        applicantsCount: 0
      };
      this.jobs.unshift(newJob);
      this.saveToStorage('vh_jobs', this.jobs);
      resolve(newJob);
    });
  }

  public applyForJob(candidateId: string, jobId: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const job = this.jobs.find(j => j.id === jobId);
      if (!job) {
        reject(new Error('Job listing not found'));
        return;
      }

      const cand = this.getCandidateProfile(candidateId);
      if (cand.appliedJobs.some(a => a.id === jobId)) {
        reject(new Error('You have already applied for this position.'));
        return;
      }

      // Generate a smart match evaluation automatically
      const mockScore = Math.floor(Math.random() * 20) + 76; // 76 to 96
      
      const getCompanyForJobName = (jid: string, jtitle: string): string => {
        if (jid === 'job-1') return 'Synthetix Solutions';
        if (jid === 'job-2') return 'CoreStack Systems';
        if (jid === 'job-3') return 'SafeGuard Systems';
        if (jtitle.includes('AI') || jtitle.includes('ML')) return 'Synthetix Solutions';
        if (jtitle.includes('Frontend') || jtitle.includes('UI')) return 'CoreStack Systems';
        if (jtitle.includes('Security') || jtitle.includes('Cryptographer')) return 'SafeGuard Systems';
        return 'TechVanguard Inc';
      };

      const jobMatch: CandidateProfile['appliedJobs'][0] = {
        id: jobId,
        title: job.title,
        company: getCompanyForJobName(jobId, job.title),
        appliedDate: new Date().toISOString(),
        status: 'Applied',
        aiScore: mockScore,
        resumeMatch: mockScore,
        recruiterReviewStatus: 'Awaiting Review',
        explanation: `VeriHire AI evaluated skills. Candidate matching index is ${mockScore}% due to verified technical skills matching ${job.requirements.length} out of ${job.requirements.length} parameters.`
      };

      cand.appliedJobs.unshift(jobMatch);
      this.updateCandidateProfile(candidateId, { appliedJobs: cand.appliedJobs });

      // Increment job applicant count
      job.applicantsCount += 1;
      this.saveToStorage('vh_jobs', this.jobs);

      // Create a ResumeAnalysis record
      const newAnalysis: ResumeAnalysis = {
        id: 'anal-' + Math.random().toString(36).substr(2, 9),
        candidateId,
        candidateName: cand.fullName,
        jobId,
        jobTitle: job.title,
        matchScore: mockScore,
        analyzedAt: new Date().toISOString(),
        fitExplanation: {
          strengths: ['Possesses direct core certifications', 'Verified historical contributions in repository analytics'],
          gaps: ['Potential minor adjustment period for specific company coding tools.'],
          evidenceSummary: 'Analyzed portfolio traces. Candidate has a high fidelity matching score backed by live project verification data.'
        },
        matchBreakdown: {
          technicalSkills: mockScore - 2,
          experienceRelevance: mockScore + 1,
          culturalAlignment: mockScore - 1
        },
        verifiedSkills: cand.verifiedSkills.map(vs => ({
          skill: vs.skill,
          evidenceExcerpt: vs.evidence,
          confidence: vs.score > 90 ? 'High' : 'Medium'
        })) as any,
        redFlags: []
      };

      this.analyses.unshift(newAnalysis);
      this.saveToStorage('vh_analyses', this.analyses);

      resolve();
    });
  }

  public updateApplicationStatus(candidateId: string, jobId: string, status: string, recruiterReviewStatus?: string): Promise<CandidateProfile> {
    return new Promise((resolve) => {
      const current = this.getCandidateProfile(candidateId);
      const updatedJobs = current.appliedJobs.map(app => {
        if (app.id === jobId) {
          const updatedApp = { ...app, status };
          if (recruiterReviewStatus !== undefined) {
            updatedApp.recruiterReviewStatus = recruiterReviewStatus;
          }
          return updatedApp;
        }
        return app;
      });
      
      const updatedProfile = { ...current, appliedJobs: updatedJobs };
      localStorage.setItem('vh_candidate_profile_' + candidateId, JSON.stringify(updatedProfile));
      if (candidateId === 'cand-1') {
        this.candidateProfile = updatedProfile;
        this.saveToStorage('vh_candidate_profile', updatedProfile);
      }
      resolve(updatedProfile);
    });
  }

  // Analyses & Auditing
  public getAnalyses(): ResumeAnalysis[] {
    return this.analyses.map(an => {
      const cand = this.getCandidateProfile(an.candidateId);
      return {
        ...an,
        candidateName: cand.fullName !== 'Not Provided' ? cand.fullName : an.candidateName
      };
    });
  }

  public getReports(): SystemReport[] {
    return this.reports;
  }

  // Admin User Control Actions
  public getUsers(): UserProfile[] {
    return this.users;
  }

  public toggleUserStatus(uid: string): Promise<UserProfile[]> {
    return new Promise((resolve) => {
      this.users = this.users.map(u => {
        if (u.uid === uid) {
          const nextStatus = u.status === 'active' ? 'suspended' : 'active';
          return { ...u, status: nextStatus };
        }
        return u;
      });
      this.saveToStorage('vh_users', this.users);
      resolve(this.users);
    });
  }

  public deleteUser(uid: string): Promise<UserProfile[]> {
    return new Promise((resolve) => {
      this.users = this.users.filter(u => u.uid !== uid);
      this.saveToStorage('vh_users', this.users);
      resolve(this.users);
    });
  }

  // --- Resume Analysis Database Actions ---
  public getResumeAnalyses(userId: string): ResumeAnalysisDoc[] {
    const key = `vh_resume_analyses_${userId}`;
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : [];
  }

  public saveResumeAnalysis(userId: string, doc: ResumeAnalysisDoc): Promise<ResumeAnalysisDoc> {
    return new Promise((resolve) => {
      const analyses = this.getResumeAnalyses(userId);
      const existingIdx = analyses.findIndex(a => a.id === doc.id);
      if (existingIdx >= 0) {
        analyses[existingIdx] = doc;
      } else {
        analyses.unshift(doc);
      }
      localStorage.setItem(`vh_resume_analyses_${userId}`, JSON.stringify(analyses));
      
      // Sync candidate profile and current user display name
      const updatedProfile = this.getCandidateProfile(userId);
      if (this.currentUser && this.currentUser.uid === userId && updatedProfile.fullName && updatedProfile.fullName !== 'Not Provided') {
        this.currentUser.displayName = updatedProfile.fullName;
        this.saveToStorage('vh_current_user', this.currentUser);
        this.notifyAuthChange();
      }
      
      resolve(doc);
    });
  }

  public deleteResumeAnalysis(userId: string, docId: string): Promise<void> {
    return new Promise((resolve) => {
      const analyses = this.getResumeAnalyses(userId);
      const filtered = analyses.filter(a => a.id !== docId);
      localStorage.setItem(`vh_resume_analyses_${userId}`, JSON.stringify(filtered));
      resolve();
    });
  }

  // --- Resume X-Ray Database Actions ---
  public getResumeXRays(resumeId: string): ResumeXRayClaim[] {
    const key = `vh_resume_xray_${resumeId}`;
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : [];
  }

  public saveResumeXRays(resumeId: string, claims: ResumeXRayClaim[]): Promise<ResumeXRayClaim[]> {
    return new Promise((resolve) => {
      localStorage.setItem(`vh_resume_xray_${resumeId}`, JSON.stringify(claims));
      resolve(claims);
    });
  }

  public deleteResumeXRays(resumeId: string): Promise<void> {
    return new Promise((resolve) => {
      localStorage.removeItem(`vh_resume_xray_${resumeId}`);
      resolve();
    });
  }

  // --- AI Technical Assessment Database Actions ---
  public getTechnicalAssessment(resumeId: string): TechnicalAssessment | null {
    const key = `vh_resume_assessment_${resumeId}`;
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : null;
  }

  public saveTechnicalAssessment(resumeId: string, assessment: TechnicalAssessment): Promise<TechnicalAssessment> {
    return new Promise((resolve) => {
      localStorage.setItem(`vh_resume_assessment_${resumeId}`, JSON.stringify(assessment));
      resolve(assessment);
    });
  }

  public getAssessmentResult(resumeId: string): AssessmentResult | null {
    const key = `vh_resume_assessment_result_${resumeId}`;
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : null;
  }

  public saveAssessmentResult(resumeId: string, result: AssessmentResult): Promise<AssessmentResult> {
    return new Promise((resolve) => {
      localStorage.setItem(`vh_resume_assessment_result_${resumeId}`, JSON.stringify(result));
      resolve(result);
    });
  }

  public getInterviewQuestions(resumeId: string): InterviewQuestionsResult | null {
    const key = `vh_resume_interview_questions_${resumeId}`;
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : null;
  }

  public saveInterviewQuestions(resumeId: string, questions: InterviewQuestionsResult): Promise<InterviewQuestionsResult> {
    return new Promise((resolve) => {
      localStorage.setItem(`vh_resume_interview_questions_${resumeId}`, JSON.stringify(questions));
      resolve(questions);
    });
  }
}

export const db = new FirebaseSimulation();
export const auth = {
  signIn: (email: string, role: 'candidate' | 'recruiter' | 'admin') => db.signIn(email, role),
  signUp: (email: string, name: string, role: 'candidate' | 'recruiter') => db.signUp(email, name, role),
  signOut: () => db.signOut(),
  onAuthStateChanged: (cb: (user: UserProfile | null) => void) => db.onAuthStateChanged(cb),
  sendPasswordReset: (email: string) => db.sendPasswordReset(email)
};
