import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Sparkles, ChevronLeft, ArrowLeft, ArrowRight, Shield, RefreshCw, 
  CheckCircle2, AlertCircle, Play, Code, BookOpen, Clock, 
  HelpCircle, ChevronDown, ChevronUp, Star, Award, Check, AlertTriangle, Send, Download
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth } from '../firebase';
import { UserProfile, TechnicalAssessment, AssessmentResult, ResumeAnalysisDoc } from '../types';
import GlassCard from '../components/GlassCard';
import { downloadAssessmentReportPDF } from '../utils/pdfGenerator';

export default function ResumeAssessment() {
  const { resumeId } = useParams<{ resumeId: string }>();
  const navigate = useNavigate();

  const assessmentEnded = useRef(false);
  const cleanupListenersRef = useRef<(() => void) | null>(null);
  const timerIntervalRef = useRef<any>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [analysisDoc, setAnalysisDoc] = useState<ResumeAnalysisDoc | null>(null);
  const [assessment, setAssessment] = useState<TechnicalAssessment | null>(null);
  const [result, setResult] = useState<AssessmentResult | null>(null);

  // Workflow states
  const [state, setState] = useState<'landing' | 'loading' | 'active' | 'grading' | 'result'>('landing');
  const [loadingStep, setLoadingStep] = useState<string>('Analyzing resume experience...');
  
  // Interactive testing states
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [timeLeft, setTimeLeft] = useState<number>(2400); // 40 minutes timer
  const [timerActive, setTimerActive] = useState<boolean>(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState<boolean>(false);

  // Secure Mode States
  const [violations, setViolations] = useState<{ type: string; timestamp: string; details: string }[]>([]);
  const [showWarningModal, setShowWarningModal] = useState<boolean>(false);
  const [latestViolationType, setLatestViolationType] = useState<string>('');
  const [startTime, setStartTime] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(true);
  const [hasEnteredFullscreen, setHasEnteredFullscreen] = useState<boolean>(false);

  // Grade/Feedback states
  const [expandedSolutions, setExpandedSolutions] = useState<Record<string, boolean>>({});

  // Auth & Data loading
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      if (!currentUser) {
        navigate('/login');
        return;
      }
      setUser(currentUser);
    });

    if (!resumeId) return;

    // Load analysis doc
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

    if (matchedDoc) {
      setAnalysisDoc(matchedDoc);
      // Check if they already have a generated assessment & previous result
      const existingAssessment = db.getTechnicalAssessment(resumeId);
      if (existingAssessment) {
        setAssessment(existingAssessment);
      }
      const existingResult = db.getAssessmentResult(resumeId);
      if (existingResult) {
        setResult(existingResult);
        setState('result');
      }
    } else {
      navigate('/candidate');
    }

    return () => unsubscribe();
  }, [resumeId, navigate]);

  // Timer loop
  useEffect(() => {
    if (assessmentEnded.current) return;
    let timer: any = null;
    if (timerActive && timeLeft > 0) {
      timer = setInterval(() => {
        if (assessmentEnded.current) {
          clearInterval(timer);
          return;
        }
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            setTimerActive(false);
            // Auto submit when time runs out
            handleSubmitAssessment(true);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      timerIntervalRef.current = timer;
    }
    return () => {
      if (timer) clearInterval(timer);
      timerIntervalRef.current = null;
    };
  }, [timerActive, timeLeft]);

  // Secure Mode Listeners (Only active during test)
  useEffect(() => {
    if (state !== 'active') {
      // Exit fullscreen if we finish or exit
      if (state === 'result' || state === 'landing' || state === 'grading') {
        const docEl = document as any;
        if (docEl.fullscreenElement || docEl.webkitFullscreenElement || docEl.mozFullScreenElement || docEl.msFullscreenElement) {
          const exitFs = docEl.exitFullscreen || docEl.webkitExitFullscreen || docEl.mozCancelFullScreen || docEl.msExitFullscreen;
          if (exitFs) {
            exitFs.call(docEl).catch((err: any) => console.log(err));
          }
        }
      }
      return;
    }

    const triggerViolationLocal = (type: 'tab_switch' | 'fullscreen_exit' | 'copy_attempt' | 'window_blur', details: string) => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      const timestamp = new Date().toLocaleTimeString();
      const newViolation = { type, timestamp, details };
      
      setViolations(prev => {
        // Prevent double event log triggers
        const last = prev[prev.length - 1];
        if (last && last.type === type) {
          return prev;
        }
        
        const updated = [...prev, newViolation];
        setLatestViolationType(type);
        
        if (updated.length === 1) {
          setShowWarningModal(true);
        } else if (updated.length >= 3) {
          setShowWarningModal(false);
          // Force auto submit instantly
          handleSubmitAssessment(true, updated);
        }
        
        return updated;
      });
    };

    // 1. Fullscreen Change Handler
    const handleFullscreenChange = () => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      const hasFullscreen = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      setIsFullscreen(hasFullscreen);
      if (!hasFullscreen && hasEnteredFullscreen) {
        triggerViolationLocal('fullscreen_exit', 'Exited secure full-screen mode');
      }
    };

    // 2. Tab Switch & Minimize Handler
    const handleVisibilityChange = () => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      if (document.hidden) {
        triggerViolationLocal('tab_switch', 'Switched tabs or minimized browser window');
      }
    };

    // 3. Window Blur / Focus Loss Handler
    const handleBlur = () => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      triggerViolationLocal('window_blur', 'Lost focus - potential window split or interaction with another application');
    };

    // 3b. Window Focus Handler
    const handleFocus = () => {
      if (assessmentEnded.current) return;
    };

    // 4. Copy Attempt Handler
    const handleCopy = (e: ClipboardEvent) => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      e.preventDefault();
      triggerViolationLocal('copy_attempt', 'Attempted to copy assessment contents');
    };

    // 4b. Cut Attempt Handler
    const handleCut = (e: ClipboardEvent) => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      e.preventDefault();
      triggerViolationLocal('copy_attempt', 'Attempted to cut assessment contents');
    };

    // 4c. Paste Attempt Handler
    const handlePaste = (e: ClipboardEvent) => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      e.preventDefault();
      triggerViolationLocal('copy_attempt', 'Attempted to paste external content');
    };

    // 5. Context Menu (Disable Right Click)
    const handleContextMenu = (e: MouseEvent) => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      e.preventDefault();
    };

    // 6. KeyDown Handler
    const handleKeyDown = (e: KeyboardEvent) => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'i' || e.key === 'J' || e.key === 'j' || e.key === 'C' || e.key === 'c'))) {
        e.preventDefault();
        triggerViolationLocal('copy_attempt', 'Attempted to open Developer Tools');
      }
    };

    // 7. Resize Handler
    const handleResize = () => {
      if (assessmentEnded.current) return;
    };

    // 8. BeforeUnload Handler
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (assessmentEnded.current) return;
      if (state !== 'active') return;
      e.preventDefault();
      e.returnValue = 'Are you sure you want to exit the secure assessment? Your progress will be lost.';
      return e.returnValue;
    };

    // Register listeners
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('cut', handleCut);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', handleResize);
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Initial sync
    setIsFullscreen(!!document.fullscreenElement);

    const cleanup = () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('cut', handleCut);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };

    cleanupListenersRef.current = cleanup;

    return () => {
      cleanup();
      cleanupListenersRef.current = null;
    };
  }, [state, hasEnteredFullscreen]);

  const triggerViolation = (type: 'tab_switch' | 'fullscreen_exit' | 'copy_attempt' | 'window_blur', details: string) => {
    if (assessmentEnded.current) return;
    if (state !== 'active') return;
    const timestamp = new Date().toLocaleTimeString();
    const newViolation = { type, timestamp, details };
    
    setViolations(prev => {
      const last = prev[prev.length - 1];
      if (last && last.type === type) {
        return prev;
      }
      
      const updated = [...prev, newViolation];
      setLatestViolationType(type);
      
      if (updated.length === 1) {
        setShowWarningModal(true);
      } else if (updated.length >= 3) {
        setShowWarningModal(false);
        handleSubmitAssessment(true, updated);
      }
      
      return updated;
    });
  };

  // Generate Personalized Assessment via Server-Side endpoint
  const handleGenerateAssessment = async () => {
    if (!analysisDoc) return;
    setState('loading');
    setLoadingStep('Reviewing career history and titles...');

    try {
      // Simulate real step updates for visual polish
      const steps = [
        'Analyzing professional experience and projects...',
        'Detecting programming languages and tech stack...',
        'Adapting question difficulty to role tenure...',
        'Compiling customized coding and architecture challenges...',
        'Assembling tailored system scenarios...'
      ];

      let stepIdx = 0;
      const stepTimer = setInterval(() => {
        if (stepIdx < steps.length) {
          setLoadingStep(steps[stepIdx]);
          stepIdx++;
        } else {
          clearInterval(stepTimer);
        }
      }, 1500);

      const response = await fetch('/api/gemini/generate-assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resumeText: analysisDoc.parsedInfo?.rawText || '',
          candidateProfile: analysisDoc.parsedInfo
        })
      });

      clearInterval(stepTimer);

      if (!response.ok) {
        throw new Error('Failed to generate assessment from server.');
      }

      const generated: TechnicalAssessment = await response.json();
      setAssessment(generated);
      db.saveTechnicalAssessment(resumeId!, generated);
      setState('landing'); // Show landing with "Start" option now that it is generated
    } catch (err: any) {
      console.error(err);
      setState('landing');
      alert('Failed to generate personalized assessment: ' + err.message);
    }
  };

  const handleStartTest = async () => {
    if (!assessment) return;

    // Ensure randomized questions order and options
    let randomizedQuestions = [...assessment.questions].sort(() => Math.random() - 0.5);
    
    randomizedQuestions = randomizedQuestions.map(q => {
      if (q.type === 'mcq' && q.options && q.options.length > 0 && typeof q.correctOptionIndex === 'number') {
        const correctText = q.options[q.correctOptionIndex];
        const shuffledOptions = [...q.options].sort(() => Math.random() - 0.5);
        const newCorrectIdx = shuffledOptions.indexOf(correctText);
        return {
          ...q,
          options: shuffledOptions,
          correctOptionIndex: newCorrectIdx >= 0 ? newCorrectIdx : q.correctOptionIndex
        };
      }
      return q;
    });

    const randomizedAssessment: TechnicalAssessment = {
      ...assessment,
      questions: randomizedQuestions
    };

    setAssessment(randomizedAssessment);
    db.saveTechnicalAssessment(resumeId!, randomizedAssessment);

    // Request fullscreen
    try {
      const docEl = document.documentElement as any;
      if (docEl.requestFullscreen) {
        await docEl.requestFullscreen();
      } else if (docEl.webkitRequestFullscreen) {
        await docEl.webkitRequestFullscreen();
      } else if (docEl.msRequestFullscreen) {
        await docEl.msRequestFullscreen();
      }
      setHasEnteredFullscreen(true);
      setIsFullscreen(true);
    } catch (err) {
      console.error("Failed to enter fullscreen:", err);
      alert("This is a highly secured assessment. To prevent cheating, browser full-screen authorization is required.");
      return;
    }

    setState('active');
    setTimerActive(true);
    setStartTime(Date.now());
    setViolations([]);
  };

  const handleAnswerSelect = (questionId: string, value: string | number) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  const handleSubmitAssessment = async (autoSubmit: boolean = false, forceViolations?: any[]) => {
    if (!assessment) return;
    
    // 3. Immediately inside handleSubmitAssessment():
    assessmentEnded.current = true;
    
    // 1 & 6. Completely terminate proctor session and clear any active timer intervals
    setTimerActive(false);
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    
    // 2. Before any asynchronous grading starts, removeEventListener for EVERY registered listener
    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
      cleanupListenersRef.current = null;
    }

    setShowConfirmSubmit(false);
    setShowWarningModal(false);
    setHasEnteredFullscreen(false);
    setIsFullscreen(true);
    setState('grading');

    // 7. Ensure fullscreen exit happens AFTER listeners are removed.
    try {
      const docEl = document as any;
      if (docEl.fullscreenElement || docEl.webkitFullscreenElement || docEl.mozFullScreenElement || docEl.msFullscreenElement) {
        const exitFs = docEl.exitFullscreen || docEl.webkitExitFullscreen || docEl.mozCancelFullScreen || docEl.msExitFullscreen;
        if (exitFs) {
          exitFs.call(docEl).catch((err: any) => console.log("Failed to exit fullscreen on submit:", err));
        }
      }
    } catch (fsErr) {
      console.error("Error exiting fullscreen:", fsErr);
    }

    const finalViolations = forceViolations || violations;
    const durationSec = startTime ? Math.floor((Date.now() - startTime) / 1000) : 0;
    const computedIntegrityScore = Math.max(0, 100 - (finalViolations.length * 35));

    try {
      const response = await fetch('/api/gemini/evaluate-assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: assessment.questions,
          userAnswers: answers,
          candidateProfile: analysisDoc?.parsedInfo
        })
      });

      if (!response.ok) {
        throw new Error('Failed to evaluate answers.');
      }

      const evaluationData = await response.json();
      
      const newResult: AssessmentResult = {
        assessmentId: assessment.assessmentId,
        resumeId: resumeId!,
        completedDate: new Date().toISOString(),
        overallScore: evaluationData.overallScore,
        evaluation: evaluationData.evaluation,
        userAnswers: answers,
        questionGrades: evaluationData.questionGrades,
        violationsCount: finalViolations.length,
        violationsLog: finalViolations as any,
        integrityScore: computedIntegrityScore,
        durationSeconds: durationSec,
        strengths: evaluationData.strengths || [],
        weaknesses: evaluationData.weaknesses || [],
        suggestedLearningAreas: evaluationData.suggestedLearningAreas || [],
        mcqScore: evaluationData.mcqScore ?? 0,
        codingScore: evaluationData.codingScore ?? 0,
        scenarioScore: evaluationData.scenarioScore ?? 0,
        skillScores: evaluationData.skillScores || [],
        resumeComparison: evaluationData.resumeComparison || [],
        aiRecommendation: evaluationData.aiRecommendation || 'Proceed with normal review',
        recruiterComments: evaluationData.recruiterComments || '',
        explainableReport: evaluationData.explainableReport || ''
      };

      // Dynamic Claims & confidence updates
      try {
        const currentClaims = db.getResumeXRays(resumeId!);
        if (currentClaims && currentClaims.length > 0 && evaluationData.resumeComparison) {
          const updatedClaims = currentClaims.map(c => {
            if (c.category === 'technical_skill') {
              // Find a matching skill comparison from our AI grader
              const matchingComp = evaluationData.resumeComparison.find((comp: any) =>
                c.claim.toLowerCase().includes(comp.skill.toLowerCase()) ||
                comp.skill.toLowerCase().includes(c.claim.toLowerCase().replace('technical skill:', '').trim())
              );
              
              if (matchingComp) {
                const score = matchingComp.assessmentScore;
                let newStatus = c.status;
                let newConfidence = c.confidence;
                let risk = c.riskLevel;
                let extraReason = '';

                if (score >= 80) {
                  newStatus = 'VERIFIED';
                  newConfidence = Math.min(100, Math.max(90, c.confidence + 15));
                  risk = 'Low';
                  extraReason = `[Technical Assessment: High Competency Verified with score of ${score}%]`;
                } else if (score < 60) {
                  newStatus = 'INCONSISTENCY DETECTED';
                  newConfidence = Math.max(10, Math.min(45, c.confidence - 30));
                  risk = 'High';
                  extraReason = `[Technical Assessment: Failed validation with poor score of ${score}%. Gaps identified in core topics]`;
                } else {
                  newStatus = 'NEEDS VERIFICATION';
                  newConfidence = Math.min(75, Math.max(50, c.confidence - 10));
                  risk = 'Medium';
                  extraReason = `[Technical Assessment: Moderate performance of ${score}%. Subject to standard technical interview questions]`;
                }

                return {
                  ...c,
                  status: newStatus as any,
                  confidence: newConfidence,
                  riskLevel: risk as any,
                  reason: c.reason ? `${c.reason} | ${extraReason}` : extraReason,
                  recruiterNotes: `${c.recruiterNotes ? c.recruiterNotes + '\n' : ''}[Assessment Update] Tested skill score: ${score}%. Status adjusted to ${newStatus}.`
                };
              }
            }
            return c;
          });
          db.saveResumeXRays(resumeId!, updatedClaims);
        }
      } catch (claimErr) {
        console.error("Failed to update claims dynamically based on assessment scores:", claimErr);
      }

      db.saveAssessmentResult(resumeId!, newResult);
      setResult(newResult);
      setState('result');
    } catch (err: any) {
      console.error(err);
      setState('active');
      setTimerActive(true);
      alert('An error occurred during grading: ' + err.message);
    }
  };

  const toggleSolution = (qId: string) => {
    setExpandedSolutions(prev => ({
      ...prev,
      [qId]: !prev[qId]
    }));
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Helper to determine status style of question indicator
  const getQuestionNavStyle = (idx: number) => {
    const q = assessment?.questions[idx];
    if (!q) return '';
    const isCurrent = idx === currentQuestionIdx;
    const isAnswered = answers[q.id] !== undefined && answers[q.id] !== '';

    if (isCurrent) {
      return 'bg-indigo-600 text-white ring-2 ring-indigo-500/30';
    }
    if (isAnswered) {
      return 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/30 font-bold';
    }
    return 'bg-slate-100 dark:bg-slate-900 text-gray-500 dark:text-slate-400 border border-slate-200 dark:border-white/5';
  };

  // Automatically adapt labels based on experience
  const getExperienceTenureLabel = () => {
    if (!analysisDoc) return 'Fresher';
    const yrs = analysisDoc.parsedInfo?.experienceYears || 0;
    if (yrs >= 4) return 'Experienced Developer';
    if (yrs >= 1.5) return 'Internship & Projects';
    return 'Fresher / Entry Level';
  };

  const getAdaptedDifficulty = () => {
    if (!analysisDoc) return 'Beginner';
    const yrs = analysisDoc.parsedInfo?.experienceYears || 0;
    if (yrs >= 4) return 'Advanced';
    if (yrs >= 1.5) return 'Intermediate';
    return 'Beginner';
  };

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-gray-800 dark:text-slate-100 py-8 transition-colors duration-300 font-sans">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={() => navigate(`/resume-xray/${resumeId}`)}
            className="group flex items-center space-x-2 text-xs font-bold text-gray-500 dark:text-slate-400 hover:text-indigo-500 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
            <span>Back to Resume X-Ray Audit</span>
          </button>

          <span className="text-[10px] uppercase font-mono tracking-wider bg-indigo-500/10 text-indigo-500 px-3 py-1 rounded-full font-bold">
            ⚡ ASSESSMENT ENGINE
          </span>
        </div>

        {/* 1. LANDING / READY STATE */}
        {state === 'landing' && (
          <div className="max-w-4xl mx-auto">
            <GlassCard className="p-8 border-slate-200 dark:border-white/5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-indigo-500/10 to-emerald-500/10 rounded-full blur-3xl -mr-16 -mt-16"></div>
              
              <div className="relative space-y-6">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white">
                    <Sparkles className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-indigo-500 block">
                      Fully Personalized Evaluation
                    </span>
                    <h1 className="text-2xl md:text-3xl font-black text-gray-900 dark:text-white tracking-tight">
                      Secure Technical Assessment
                    </h1>
                  </div>
                </div>

                <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed max-w-3xl">
                  Unlike standardized pre-employment tests with fixed, easily-cheatable questions, 
                  VeriHire analyzes your uploaded resume text and adaptively crafts a completely custom, 
                  10-question evaluation tailored specifically to your declared languages, tech stack, and experience tier.
                </p>

                {/* Profiling stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 dark:bg-slate-900/40 p-5 rounded-2xl border border-slate-100 dark:border-white/5">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-gray-400 block mb-1">Adaptive Target Level</span>
                    <span className="text-xs font-bold text-indigo-500 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" /> {getExperienceTenureLabel()}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-gray-400 block mb-1">Calculated Difficulty</span>
                    <span className="text-xs font-bold text-emerald-500 flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5" /> {getAdaptedDifficulty()} Questions
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-gray-400 block mb-1">Detected Skills Scope</span>
                    <span className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate block">
                      {analysisDoc?.parsedInfo?.skills?.slice(0, 4).join(', ') || 'General Stack'}...
                    </span>
                  </div>
                </div>

                {assessment ? (
                  <div className="space-y-4 pt-4 border-t border-slate-100 dark:border-white/5">
                    <div className="p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-xl flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                      <div>
                        <h4 className="text-xs font-bold text-gray-900 dark:text-white">Personalized Assessment Compiled</h4>
                        <p className="text-[11px] text-gray-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          Your custom exam is pre-built and ready. You will have 40 minutes to complete 10 specialized technical questions (MCQs, coding challenges, and system scenario evaluations).
                        </p>
                      </div>
                    </div>

                    {/* Secure Assessment Guidelines Card */}
                    <div className="p-5 bg-indigo-50/10 dark:bg-indigo-950/5 border border-indigo-500/10 rounded-2xl space-y-3">
                      <div className="flex items-center gap-2 text-indigo-500">
                        <Shield className="w-4 h-4 text-indigo-500" />
                        <h4 className="text-xs font-black uppercase tracking-wider">Secure Assessment Mode Guidelines</h4>
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-slate-400 leading-normal font-normal">
                        To maintain credential integrity, this assessment utilizes proctor-mimic tracking:
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] text-gray-600 dark:text-slate-300">
                        <div className="flex items-center gap-1.5 font-normal">
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Strict Full-Screen Enforcement</span>
                        </div>
                        <div className="flex items-center gap-1.5 font-normal">
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Tab-Switching & Minimize Detection</span>
                        </div>
                        <div className="flex items-center gap-1.5 font-normal">
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Focus-Loss & Split-Screen Alert</span>
                        </div>
                        <div className="flex items-center gap-1.5 font-normal">
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Copy, Cut & Paste Disabled</span>
                        </div>
                      </div>
                      <p className="text-[10px] text-amber-500 dark:text-amber-400 font-bold leading-normal">
                        * Note: You are allowed exactly 1 warning. Upon triggering a 3rd security violation, your test will be automatically finalized and submitted as is. Right-click is disabled throughout the assessment.
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        onClick={handleStartTest}
                        className="flex-1 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-lg shadow-indigo-500/10 cursor-pointer"
                      >
                        <Play className="w-4 h-4" />
                        <span>Launch Assessment</span>
                      </button>

                      <button
                        onClick={handleGenerateAssessment}
                        className="py-3.5 px-6 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-slate-800 text-gray-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center space-x-1.5 transition-all cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Regenerate Fresh Assessment</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-4">
                    <button
                      onClick={handleGenerateAssessment}
                      className="w-full py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs flex items-center justify-center space-x-2.5 transition-all shadow-lg shadow-indigo-500/25 cursor-pointer animate-bounce"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Compile My Personalized Technical Assessment</span>
                    </button>
                    <p className="text-[10px] text-gray-400 text-center mt-2.5">
                      VeriHire dynamically analyzes your resume to customize exactly 10 matching questions. Takes ~10 seconds.
                    </p>
                  </div>
                )}
              </div>
            </GlassCard>
          </div>
        )}

        {/* 2. LOADING STATE (EXAM GENERATION PROGRESS) */}
        {state === 'loading' && (
          <div className="max-w-xl mx-auto py-12 text-center">
            <GlassCard className="p-8 border-slate-200 dark:border-white/5 flex flex-col items-center space-y-6">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-indigo-500/20 border-t-indigo-600 animate-spin"></div>
                <Sparkles className="w-6 h-6 text-indigo-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
              </div>

              <div className="space-y-2">
                <h3 className="font-bold text-base text-gray-900 dark:text-white font-sans">
                  Generating Custom Assessment
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed italic">
                  "{loadingStep}"
                </p>
              </div>

              <div className="w-full bg-slate-100 dark:bg-slate-900 h-1.5 rounded-full overflow-hidden">
                <div className="bg-indigo-500 h-full animate-[loading-bar_10s_infinite_linear]"></div>
              </div>
            </GlassCard>
          </div>
        )}

        {/* 3. ACTIVE TEST STATE */}
        {state === 'active' && assessment && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            
            {/* Left Column: Progress checklist sidebar */}
            <div className="space-y-4">
              <GlassCard className="p-5 border-slate-200 dark:border-white/5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Time Remaining</span>
                  <div className="flex items-center text-xs font-bold text-indigo-500 bg-indigo-500/10 px-2.5 py-1 rounded-lg">
                    <Clock className="w-3.5 h-3.5 mr-1" /> {formatTime(timeLeft)}
                  </div>
                </div>

                <div className="h-px bg-slate-100 dark:bg-white/5"></div>

                <div>
                  <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-3">
                    Question Checklist
                  </span>
                  
                  <div className="grid grid-cols-5 gap-2">
                    {assessment.questions.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setCurrentQuestionIdx(idx)}
                        className={`h-9 w-full rounded-xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer ${getQuestionNavStyle(idx)}`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-px bg-slate-100 dark:bg-white/5"></div>

                <button
                  onClick={() => setShowConfirmSubmit(true)}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center space-x-1.5 cursor-pointer transition-colors shadow-lg shadow-emerald-500/15"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit Assessment</span>
                </button>
              </GlassCard>
            </div>

            {/* Right Column: Question Stage */}
            <div className="lg:col-span-3">
              <GlassCard className="p-6 md:p-8 border-slate-200 dark:border-white/5 space-y-6">
                
                {/* Question Info Header */}
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-4">
                  <div className="space-y-1">
                    <span className="text-[9px] uppercase tracking-wider font-bold text-indigo-500 block">
                      Question {currentQuestionIdx + 1} of 10
                    </span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 dark:bg-slate-900 text-gray-600 dark:text-slate-400 border border-slate-200/50 dark:border-white/5 uppercase font-mono">
                      {assessment.questions[currentQuestionIdx].type === 'mcq' ? 'Multiple Choice (MCQ)' : 
                       assessment.questions[currentQuestionIdx].type === 'coding' ? 'Applied Code Task' : 'Systems Scenario Prompt'}
                    </span>
                  </div>

                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 uppercase font-mono">
                    {assessment.questions[currentQuestionIdx].difficulty}
                  </span>
                </div>

                {/* Question Body Text */}
                <div className="space-y-4">
                  <h2 className="text-sm md:text-base font-bold text-gray-900 dark:text-white leading-relaxed">
                    {assessment.questions[currentQuestionIdx].questionText}
                  </h2>

                  {/* MCQ INPUTS */}
                  {assessment.questions[currentQuestionIdx].type === 'mcq' && (
                    <div className="space-y-3 pt-2">
                      {assessment.questions[currentQuestionIdx].options?.map((opt, oIdx) => {
                        const qId = assessment.questions[currentQuestionIdx].id;
                        const isSelected = answers[qId] === oIdx;
                        return (
                          <button
                            key={oIdx}
                            onClick={() => handleAnswerSelect(qId, oIdx)}
                            className={`w-full p-4 rounded-xl text-left text-xs transition-all flex items-center justify-between border cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-600/10 border-indigo-500 text-indigo-500 font-bold shadow-sm'
                                : 'bg-slate-50/50 dark:bg-slate-900/30 border-slate-100 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-slate-900 text-gray-700 dark:text-slate-300'
                            }`}
                          >
                            <span>{opt}</span>
                            <div className={`w-4 h-4 rounded-full border flex items-center justify-center flex-shrink-0 ml-2 ${
                              isSelected ? 'border-indigo-500 bg-indigo-500 text-white' : 'border-slate-300 dark:border-slate-700'
                            }`}>
                              {isSelected && <Check className="w-2.5 h-2.5" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* CODING / SCENARIO INPUTS */}
                  {assessment.questions[currentQuestionIdx].type !== 'mcq' && (
                    <div className="space-y-2 pt-2">
                      <textarea
                        value={(answers[assessment.questions[currentQuestionIdx].id] as string) || ''}
                        onChange={e => handleAnswerSelect(assessment.questions[currentQuestionIdx].id, e.target.value)}
                        placeholder={assessment.questions[currentQuestionIdx].placeholder || "Type your detailed technical solution here..."}
                        className="w-full h-64 p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-slate-900/40 text-xs font-mono focus:ring-2 focus:ring-indigo-500 text-gray-900 dark:text-white leading-relaxed"
                        onCopy={(e) => {
                          e.preventDefault();
                          triggerViolation('copy_attempt', 'Attempted to copy technical solution text from input box');
                        }}
                        onPaste={(e) => {
                          e.preventDefault();
                          triggerViolation('copy_attempt', 'Attempted to paste external code or text into input box');
                        }}
                        onCut={(e) => {
                          e.preventDefault();
                          triggerViolation('copy_attempt', 'Attempted to cut text from input box');
                        }}
                      />
                      <p className="text-[10px] text-gray-400 italic">
                        * Provide clean syntax or architectural reasoning. Our grading engine checks code soundness, completeness, and edge case handling. Copying and pasting is strictly monitored and disabled.
                      </p>
                    </div>
                  )}
                </div>

                {/* Question Stage Navigation buttons */}
                <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-white/5">
                  <button
                    onClick={() => setCurrentQuestionIdx(prev => Math.max(0, prev - 1))}
                    disabled={currentQuestionIdx === 0}
                    className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-white/5 hover:bg-slate-50 dark:hover:bg-slate-900 disabled:opacity-50 text-gray-600 dark:text-slate-400 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>

                  <button
                    onClick={() => setCurrentQuestionIdx(prev => Math.min(assessment.questions.length - 1, prev + 1))}
                    disabled={currentQuestionIdx === assessment.questions.length - 1}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 flex items-center gap-1 cursor-pointer transition-all shadow-md shadow-indigo-500/10"
                  >
                    <span>Next Question</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </GlassCard>
            </div>
          </div>
        )}

        {/* 4. GRADING SKELETON LOADER */}
        {state === 'grading' && (
          <div className="max-w-xl mx-auto py-12 text-center">
            <GlassCard className="p-8 border-slate-200 dark:border-white/5 flex flex-col items-center space-y-6">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-emerald-500/20 border-t-emerald-600 animate-spin"></div>
                <Award className="w-6 h-6 text-emerald-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
              </div>

              <div className="space-y-2">
                <h3 className="font-bold text-base text-gray-900 dark:text-white font-sans">
                  Automated Scoring & Grading Active
                </h3>
                <p className="text-xs text-gray-500 dark:text-slate-400 max-w-sm mx-auto leading-relaxed">
                  Evaluating syntax accuracy, technical consistency, and scenario-based decisions. This takes ~5-10 seconds.
                </p>
              </div>

              <div className="w-full bg-slate-100 dark:bg-slate-900 h-1.5 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full animate-[loading-bar_8s_infinite_linear]"></div>
              </div>
            </GlassCard>
          </div>
        )}

        {/* 5. DETAILED REPORT & GRADES PANEL */}
        {state === 'result' && result && assessment && (
          <div className="space-y-8">
            
            {/* Header / Score banner */}
            <GlassCard className="p-8 border-slate-200 dark:border-white/5 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-emerald-500/10 to-indigo-500/10 rounded-full blur-3xl -mr-12 -mt-12"></div>
              
              <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-indigo-500" />
                    <span className="text-xs font-bold uppercase tracking-widest text-indigo-500 font-sans">
                      Assessment Grade Report
                    </span>
                  </div>
                  <h1 className="text-2xl font-black text-gray-900 dark:text-white font-sans tracking-tight">
                    Custom Assessment Complete
                  </h1>
                  <p className="text-xs text-gray-500 dark:text-slate-400 max-w-2xl leading-relaxed">
                    Personalized grading complete. Your answers, coding syntax soundness, and scenarios have been evaluated. 
                    This report has been logged and is immediately visible to recruiters vetting your profile.
                  </p>
                  <div className="pt-3">
                    <button
                      onClick={() => downloadAssessmentReportPDF(analysisDoc?.parsedInfo?.fullName || user?.displayName || "Candidate", result)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-sm"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download Assessment Report</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="px-5 py-4 bg-slate-900 text-white rounded-2xl border border-white/5 flex flex-col justify-between items-center text-center">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400 font-bold">Overall Grade</span>
                    <span className={`text-2xl font-black font-mono mt-1 ${
                      result.overallScore >= 80 ? 'text-emerald-400' :
                      result.overallScore >= 60 ? 'text-amber-400' : 'text-rose-400'
                    }`}>{result.overallScore}%</span>
                  </div>

                  <div className="px-5 py-4 bg-slate-900 text-white rounded-2xl border border-white/5 flex flex-col justify-between items-center text-center">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400 font-bold">Integrity Score</span>
                    <span className={`text-2xl font-black font-mono mt-1 ${
                      (result.integrityScore ?? 100) >= 80 ? 'text-emerald-400' :
                      (result.integrityScore ?? 100) >= 60 ? 'text-amber-400' : 'text-rose-400'
                    }`}>{result.integrityScore ?? 100}%</span>
                  </div>

                  <div className="px-5 py-4 bg-slate-900 text-white rounded-2xl border border-white/5 flex flex-col justify-between items-center text-center">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-slate-400 font-bold">Duration</span>
                    <span className="text-base font-black font-mono mt-1 text-indigo-400">
                      {Math.floor((result.durationSeconds ?? 0) / 60)}m {(result.durationSeconds ?? 0) % 60}s
                    </span>
                  </div>
                </div>
              </div>

              {/* Textual Feedback Summary */}
              <div className="mt-6 pt-6 border-t border-slate-200/50 dark:border-white/5">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 mb-2">
                  Evaluator Summary Feedback
                </h4>
                <p className="text-xs text-gray-700 dark:text-slate-300 leading-relaxed font-normal bg-indigo-950/10 dark:bg-indigo-950/20 border border-indigo-500/15 p-4 rounded-xl italic">
                  "{result.evaluation}"
                </p>
              </div>

              {/* Security Integrity Proctor Logs */}
              {result.violationsLog && result.violationsLog.length > 0 && (
                <div className="mt-6 pt-6 border-t border-slate-200/50 dark:border-white/5 space-y-3">
                  <div className="flex items-center gap-2 text-rose-500">
                    <AlertCircle className="w-4 h-4 text-rose-500 animate-pulse" />
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-rose-500 font-sans">
                      Proctor Violation Log (Security Enforcement Report)
                    </h4>
                  </div>
                  <div className="bg-rose-500/5 border border-rose-500/10 rounded-xl p-4 space-y-2">
                    <p className="text-[11px] text-gray-500 dark:text-slate-400 leading-normal font-normal">
                      VeriHire Security Proctor recorded the following event(s) during your assessment session:
                    </p>
                    <div className="divide-y divide-rose-500/10">
                      {result.violationsLog.map((log: any, idx: number) => (
                        <div key={idx} className="py-2 flex items-start justify-between gap-4 text-[11px]">
                          <div className="space-y-0.5">
                            <span className="font-bold text-rose-500 uppercase tracking-wide font-mono">
                              {log.type.replace('_', ' ')}
                            </span>
                            <p className="text-gray-600 dark:text-slate-300 font-normal">{log.details}</p>
                          </div>
                          <span className="text-[10px] font-mono text-gray-400 flex-shrink-0">{log.timestamp}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </GlassCard>

            {/* RICH ASSESSMENT EVALUATION REPORT CARD */}
            <GlassCard className="p-6 border-slate-200 dark:border-white/5 space-y-6">
              <div className="flex items-center gap-2 border-b border-slate-100 dark:border-white/5 pb-4">
                <Sparkles className="w-5 h-5 text-indigo-500 animate-pulse" />
                <div>
                  <h3 className="font-bold text-sm text-gray-900 dark:text-white font-sans">
                    Automated Diagnostic Report Card
                  </h3>
                  <p className="text-[10px] text-gray-400">Granular skill diagnostics and cross-reference evaluation</p>
                </div>
              </div>

              {/* Dynamic Assessment Scores Breakdown */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-white/5 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-gray-400 font-mono">MCQ Core Score</span>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-black font-mono text-indigo-500">{result.mcqScore ?? 0}%</span>
                    <span className="text-[9px] text-gray-400">Scale 0-100</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-white/10 h-1.5 rounded-full mt-2">
                    <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${result.mcqScore ?? 0}%` }}></div>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-white/5 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-gray-400 font-mono">Coding Syntax Score</span>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-black font-mono text-emerald-500">{result.codingScore ?? 0}%</span>
                    <span className="text-[9px] text-gray-400">Scale 0-100</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-white/10 h-1.5 rounded-full mt-2">
                    <div className="bg-emerald-500 h-1.5 rounded-full" style={{ width: `${result.codingScore ?? 0}%` }}></div>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-white/5 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-gray-400 font-mono">Scenario/Descriptive Score</span>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-black font-mono text-amber-500">{result.scenarioScore ?? 0}%</span>
                    <span className="text-[9px] text-gray-400">Scale 0-100</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-white/10 h-1.5 rounded-full mt-2">
                    <div className="bg-amber-500 h-1.5 rounded-full" style={{ width: `${result.scenarioScore ?? 0}%` }}></div>
                  </div>
                </div>
              </div>

              {/* Skill-wise Score & Resume vs Test Comparison */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-white/5">
                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                    Skill-Wise Diagnostics
                  </h4>
                  <div className="space-y-3">
                    {result.skillScores && result.skillScores.length > 0 ? (
                      result.skillScores.map((sk: any, idx: number) => (
                        <div key={idx} className="space-y-1">
                          <div className="flex justify-between items-center text-xs">
                            <span className="font-semibold text-gray-700 dark:text-slate-300">{sk.skill}</span>
                            <span className="font-mono font-bold text-gray-900 dark:text-white">{sk.score}%</span>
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
                      <p className="text-xs text-gray-400 italic font-sans font-normal">No skill-specific scoring detected.</p>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
                    Resume Claims Validation
                  </h4>
                  <div className="border border-slate-100 dark:border-white/5 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-white/5">
                    {result.resumeComparison && result.resumeComparison.length > 0 ? (
                      result.resumeComparison.map((comp: any, idx: number) => (
                        <div key={idx} className="p-3 flex items-center justify-between text-xs bg-slate-50/50 dark:bg-slate-900/20">
                          <div>
                            <span className="font-semibold text-gray-800 dark:text-slate-200 block">{comp.skill}</span>
                            <span className="text-[10px] text-gray-400 block">
                              {comp.claimedInResume ? 'Claimed on Resume' : 'Not explicitly claimed'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-bold text-gray-900 dark:text-white">{comp.assessmentScore}%</span>
                            <span className={`text-[9px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wide border ${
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
              </div>

              {/* Strengths, Weaknesses, Suggested Learning Areas */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100 dark:border-white/5">
                <div className="p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-xl space-y-2">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Core Strengths
                  </h4>
                  <ul className="text-xs text-gray-600 dark:text-slate-300 space-y-1.5 list-disc list-inside">
                    {result.strengths && result.strengths.length > 0 ? (
                      result.strengths.map((str: string, idx: number) => <li key={idx} className="leading-relaxed font-sans font-normal">{str}</li>)
                    ) : (
                      <li className="italic text-gray-400 font-sans font-normal">N/A</li>
                    )}
                  </ul>
                </div>

                <div className="p-4 bg-rose-500/5 border border-rose-500/10 rounded-xl space-y-2">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-rose-500 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Weaknesses & Gaps
                  </h4>
                  <ul className="text-xs text-gray-600 dark:text-slate-300 space-y-1.5 list-disc list-inside">
                    {result.weaknesses && result.weaknesses.length > 0 ? (
                      result.weaknesses.map((wk: string, idx: number) => <li key={idx} className="leading-relaxed font-sans font-normal">{wk}</li>)
                    ) : (
                      <li className="italic text-gray-400 font-sans font-normal">N/A</li>
                    )}
                  </ul>
                </div>

                <div className="p-4 bg-indigo-500/5 border border-indigo-500/10 rounded-xl space-y-2">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 animate-pulse" /> Suggested Study
                  </h4>
                  <ul className="text-xs text-gray-600 dark:text-slate-300 space-y-1.5 list-disc list-inside">
                    {result.suggestedLearningAreas && result.suggestedLearningAreas.length > 0 ? (
                      result.suggestedLearningAreas.map((area: string, idx: number) => <li key={idx} className="leading-relaxed font-sans font-normal">{area}</li>)
                    ) : (
                      <li className="italic text-gray-400 font-sans font-normal">N/A</li>
                    )}
                  </ul>
                </div>
              </div>
            </GlassCard>

            {/* Questions Grading list */}
            <div className="space-y-4">
              <h3 className="font-black text-base text-gray-900 dark:text-white font-sans flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-500" />
                <span>Detailed Question Breakdown</span>
              </h3>

              {assessment.questions.map((q, qIdx) => {
                const grade = result.questionGrades?.find(g => g.questionId === q.id);
                const userAnswer = result.userAnswers[q.id];
                const isExpanded = !!expandedSolutions[q.id];
                
                return (
                  <GlassCard key={q.id} className="p-5 border-slate-200 dark:border-white/5 space-y-4">
                    
                    {/* Item Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-white/5">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-gray-400 font-mono">Q{qIdx + 1}</span>
                        <span className="text-[9px] px-2 py-0.5 rounded font-bold uppercase bg-slate-50 dark:bg-slate-900 text-gray-500 dark:text-slate-400 border border-slate-200/50 dark:border-white/5 font-mono">
                          {q.type}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-right">
                        <span className="text-[10px] font-semibold text-gray-400">Score:</span>
                        <span className={`text-xs font-mono font-black ${
                          (grade?.score || 0) >= 8 ? 'text-emerald-500' :
                          (grade?.score || 0) >= 5 ? 'text-amber-500' : 'text-rose-500'
                        }`}>{grade?.score || 0} / 10</span>
                      </div>
                    </div>

                    {/* Question text */}
                    <div>
                      <h4 className="text-xs md:text-sm font-bold text-gray-900 dark:text-white leading-relaxed">
                        {q.questionText}
                      </h4>
                    </div>

                    {/* Candidate Answer */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-900/40 rounded-xl border border-slate-100 dark:border-white/5 space-y-1.5">
                      <span className="text-[9px] uppercase font-bold text-gray-400 tracking-wider block">Candidate Answer</span>
                      <p className="text-xs text-gray-700 dark:text-slate-300 font-mono whitespace-pre-wrap leading-relaxed">
                        {q.type === 'mcq' 
                          ? `Selected: ${q.options?.[userAnswer as number] || 'None'}`
                          : (userAnswer as string) || '(No response recorded)'}
                      </p>
                    </div>

                    {/* Interactive Solution Accordion */}
                    <div className="pt-2">
                      <button
                        onClick={() => toggleSolution(q.id)}
                        className="text-[11px] font-bold text-indigo-500 flex items-center gap-1 cursor-pointer hover:text-indigo-400"
                      >
                        {isExpanded ? (
                          <>
                            <ChevronUp className="w-4 h-4" />
                            <span>Hide Grading Insights & Model Solution</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-4 h-4" />
                            <span>View Grading Insights & Model Solution</span>
                          </>
                        )}
                      </button>

                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="mt-3 p-4 bg-indigo-950/10 dark:bg-indigo-950/20 border border-indigo-500/10 rounded-xl space-y-3">
                              
                              {/* Grade feedback explanation */}
                              {grade?.feedback && (
                                <div className="space-y-1">
                                  <span className="text-[9px] uppercase tracking-wider font-bold text-indigo-400 block">Grading Insight</span>
                                  <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed font-normal">
                                    {grade.feedback}
                                  </p>
                                </div>
                              )}

                              {/* Model solution code or text */}
                              {q.solution && (
                                <div className="space-y-1.5 pt-1.5 border-t border-indigo-500/10">
                                  <span className="text-[9px] uppercase tracking-wider font-bold text-emerald-400 block">Model Technical Solution</span>
                                  <pre className="text-[11px] font-mono bg-slate-950 text-emerald-400 p-3 rounded-lg border border-white/5 overflow-x-auto leading-relaxed">
                                    {q.solution}
                                  </pre>
                                </div>
                              )}

                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                  </GlassCard>
                );
              })}
            </div>

          </div>
        )}

      </div>

      {/* CONFIRM SUBMIT DIALOG MODAL */}
      {showConfirmSubmit && !assessmentEnded.current && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
          <GlassCard className="p-6 max-w-md w-full border-slate-200 dark:border-white/10 relative">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 animate-bounce" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-gray-900 dark:text-white font-sans">
                    Submit Technical Assessment?
                  </h3>
                  <p className="text-xs text-gray-400">This action is permanent.</p>
                </div>
              </div>

              <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed leading-normal font-normal">
                You have answered {Object.keys(answers).length} out of 10 questions. Once submitted, the VeriHire Grading Core will evaluate your code soundness and record your score permanently on your profile.
              </p>

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => setShowConfirmSubmit(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-white/5 text-xs text-gray-600 dark:text-slate-300 font-bold cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                >
                  Keep Working
                </button>
                <button
                  onClick={() => handleSubmitAssessment(false)}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  Finalize & Submit
                </button>
              </div>
            </div>
          </GlassCard>
        </div>
      )}

      {/* SECURITY EXAMINER WARNING DIALOG MODAL */}
      {showWarningModal && !assessmentEnded.current && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
          <GlassCard className="p-6 max-w-md w-full border-rose-500/30 relative">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
                  <AlertCircle className="w-5 h-5 animate-pulse text-rose-500" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-rose-500 font-sans uppercase">
                    Security Violation Alert
                  </h3>
                  <p className="text-xs text-gray-400">1st Warning (First Violation)</p>
                </div>
              </div>

              <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed font-normal">
                You have triggered a security violation: <strong className="text-rose-500">{latestViolationType === 'fullscreen_exit' ? 'Exited Full Screen' : latestViolationType === 'tab_switch' ? 'Switched Tabs' : latestViolationType === 'window_blur' ? 'Lost Window Focus' : 'Attempted Copy/Paste/Cut'}</strong>.
              </p>
              
              <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed font-normal">
                VeriHire secure exam rules mandate that you must remain in full-screen mode on this tab. <strong>Any further violations (3 total) will cause your assessment to be immediately auto-submitted as is.</strong>
              </p>

              <button
                onClick={async () => {
                  setShowWarningModal(false);
                  // Re-request full screen
                  try {
                    const docEl = document.documentElement as any;
                    if (docEl.requestFullscreen) {
                      await docEl.requestFullscreen();
                    } else if (docEl.webkitRequestFullscreen) {
                      await docEl.webkitRequestFullscreen();
                    } else if (docEl.msRequestFullscreen) {
                      await docEl.msRequestFullscreen();
                    }
                  } catch (err) {
                    console.error(err);
                  }
                }}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                I Acknowledge & Return to Test
              </button>
            </div>
          </GlassCard>
        </div>
      )}

      {/* FULL-SCREEN REQUIRED PERSISTENT OVERLAY */}
      {state === 'active' && !isFullscreen && !showWarningModal && !assessmentEnded.current && (
        <div className="fixed inset-0 bg-slate-950/95 backdrop-blur-sm z-[90] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md space-y-4">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-8 h-8 text-amber-500 animate-bounce" />
            </div>
            <h3 className="text-base font-bold text-white uppercase font-sans">Full Screen Enforced</h3>
            <p className="text-xs text-slate-300 leading-relaxed font-normal">
              This is a secured technical assessment. To resume answering your questions and unlock access to the exam, please return to full-screen mode immediately.
            </p>
            <button
              onClick={async () => {
                try {
                  const docEl = document.documentElement as any;
                  if (docEl.requestFullscreen) {
                    await docEl.requestFullscreen();
                  } else if (docEl.webkitRequestFullscreen) {
                    await docEl.webkitRequestFullscreen();
                  } else if (docEl.msRequestFullscreen) {
                    await docEl.msRequestFullscreen();
                  }
                } catch (e) {
                  console.error(e);
                }
              }}
              className="px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl cursor-pointer transition-all shadow-lg shadow-indigo-500/15"
            >
              Re-enter Full Screen Mode
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
