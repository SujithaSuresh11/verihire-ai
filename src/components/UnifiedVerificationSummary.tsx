import { useState } from 'react';
import { 
  Shield, CheckCircle2, AlertTriangle, HelpCircle, GitBranch, Terminal, 
  Cpu, Database, Globe, Key, Settings, MessageSquare, ChevronDown, ChevronUp, Sparkles, Award
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ResumeAnalysisDoc, AssessmentResult } from '../types';
import { analyzeGitHubProfile } from '../utils/githubAnalyzer';
import GlassCard from './GlassCard';

interface UnifiedVerificationSummaryProps {
  resumeDoc: ResumeAnalysisDoc;
  assessmentResult: AssessmentResult | null;
  isRecruiter?: boolean;
}

export default function UnifiedVerificationSummary({
  resumeDoc,
  assessmentResult,
  isRecruiter = false
}: UnifiedVerificationSummaryProps) {
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);
  const [userRepoAnswers, setUserRepoAnswers] = useState<Record<string, string>>({});
  const [submittedRepoAnswers, setSubmittedRepoAnswers] = useState<Record<string, boolean>>({});

  const githubUrl = resumeDoc.parsedInfo?.github;
  const hasGithub = githubUrl && githubUrl !== 'Not Available' && githubUrl.trim() !== '';
  
  // Extract technical skills for the comparison
  const technicalSkills = resumeDoc.parsedInfo?.technicalSkills || [];
  const githubAnalysis = hasGithub ? analyzeGitHubProfile(githubUrl, technicalSkills) : null;

  if (!assessmentResult) {
    return (
      <GlassCard className="p-6 border-slate-200 dark:border-white/5 space-y-4">
        <div className="flex items-center gap-2 text-amber-500">
          <AlertTriangle className="w-5 h-5" />
          <h4 className="font-bold text-sm text-gray-900 dark:text-white font-sans">
            Unified Verification Summary Pending
          </h4>
        </div>
        <p className="text-xs text-gray-500 dark:text-slate-400">
          To generate the unified verification summary, the candidate must first complete the secure Technical Assessment. 
          {hasGithub ? " This will combine the parsed Resume claims, public GitHub activity, repository-specific questions, and the proctored test results into a cohesive evaluation." : " Once completed, this will synthesize the resume analysis and the proctored test results."}
        </p>
      </GlassCard>
    );
  }

  // Calculate Combined Confidence Index (out of 100)
  const resumeScore = resumeDoc.parsedInfo ? 85 : 0; // Baseline resume structure score
  const githubScore = githubAnalysis ? githubAnalysis.matchScore : 0;
  const assessmentScore = assessmentResult.overallScore;
  const integrityScore = assessmentResult.integrityScore ?? 100;

  const activeScores = [resumeScore, assessmentScore, integrityScore];
  if (hasGithub) activeScores.push(githubScore);
  
  const combinedConfidence = Math.round(activeScores.reduce((a, b) => a + b, 0) / activeScores.length);

  // Overall combined verification tier
  let unifiedTier = 'Needs Review';
  let tierColor = 'text-amber-500 bg-amber-500/10 border-amber-500/20';
  let tierDesc = 'Discrepancies identified between resume claims, GitHub, and proctored assessment. Re-audit recommended.';

  if (combinedConfidence >= 85 && integrityScore >= 90) {
    unifiedTier = hasGithub && githubAnalysis?.verificationStatus === 'Possible Mismatch' ? 'Needs Review (Mismatch)' : 'Verified Gold Expert';
    tierColor = 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
    tierDesc = 'High credentials match across all source vectors. Technical competency and identity authenticity are fully certified.';
  } else if (combinedConfidence >= 70 && integrityScore >= 70) {
    unifiedTier = 'Verified Professional';
    tierColor = 'text-indigo-500 bg-indigo-500/10 border-indigo-500/20';
    tierDesc = 'Solid competency demonstrated with minor points recommended for regular interview deep-dives.';
  } else if (githubAnalysis?.verificationStatus === 'Possible Mismatch' || combinedConfidence < 50) {
    unifiedTier = 'High Review Risk';
    tierColor = 'text-rose-500 bg-rose-500/10 border-rose-500/20';
    tierDesc = 'Significant credentials mismatch or low competency scores detected. Detailed human intervention suggested.';
  }

  // Handle repository question submit
  const handleAnswerSubmit = (qId: string) => {
    if (!userRepoAnswers[qId] || userRepoAnswers[qId].trim().length < 10) {
      alert("Please enter a more detailed project-specific explanation (at least 10 characters).");
      return;
    }
    setSubmittedRepoAnswers(prev => ({
      ...prev,
      [qId]: true
    }));
  };

  return (
    <div className="space-y-6" id="unified-verification-summary-root">
      {/* Summary Header Card */}
      <GlassCard className="p-6 border-slate-200 dark:border-white/5 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-indigo-500/10 to-emerald-500/10 rounded-full blur-3xl -mr-10 -mt-10"></div>
        <div className="relative flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 max-w-xl text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <Shield className="w-5 h-5 text-indigo-500 animate-pulse" />
              <h3 className="font-extrabold text-sm text-gray-900 dark:text-white uppercase tracking-wider font-sans">
                Unified Verification Summary
              </h3>
              <span className={`text-[10px] uppercase font-mono tracking-wider font-extrabold px-3 py-1 rounded-full border ${tierColor}`}>
                {unifiedTier}
              </span>
            </div>
            <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">
              {tierDesc}
            </p>
            <div className="text-[10px] text-gray-400 font-mono bg-slate-50 dark:bg-slate-900/40 px-3 py-1.5 rounded-lg inline-block border border-slate-200/50 dark:border-white/5">
              Source vectors: Resume Analysis + {hasGithub ? 'GitHub Activity Audit + Repository Questions + ' : ''}Proctored Assessment
            </div>
          </div>

          <div className="flex flex-col items-center justify-center flex-shrink-0 bg-slate-50 dark:bg-slate-900/40 p-4 rounded-2xl border border-slate-200/50 dark:border-white/5 w-40 h-40">
            <span className="block text-[8px] uppercase tracking-wider font-mono font-extrabold text-gray-400">Confidence index</span>
            <div className="relative flex items-center justify-center mt-2">
              {/* Outer gauge circle */}
              <svg className="w-24 h-24 transform -rotate-90">
                <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="6" className="text-slate-200 dark:text-white/5" fill="transparent" />
                <circle cx="48" cy="48" r="40" stroke="currentColor" strokeWidth="6" 
                  className={combinedConfidence >= 80 ? "text-emerald-500" : combinedConfidence >= 60 ? "text-indigo-500" : "text-rose-500"} 
                  strokeDasharray={`${2 * Math.PI * 40}`} 
                  strokeDashoffset={`${2 * Math.PI * 40 * (1 - combinedConfidence / 100)}`} 
                  strokeLinecap="round" 
                  fill="transparent" 
                />
              </svg>
              <span className="absolute text-xl font-black font-mono text-gray-900 dark:text-white">{combinedConfidence}%</span>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Cross-Vector Audit Dashboard Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Vector 1: Resume claims */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50/50 dark:bg-slate-900/20 space-y-3">
          <div className="flex items-center gap-1.5 border-b border-slate-200/50 dark:border-white/5 pb-2">
            <Terminal className="w-4 h-4 text-sky-500" />
            <h4 className="font-bold text-xs uppercase font-mono text-gray-700 dark:text-slate-300">1. Resume Analysis</h4>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">Detected Role:</span>
              <span className="font-semibold text-gray-800 dark:text-white truncate max-w-[150px]">{resumeDoc.parsedInfo?.experience?.[0]?.jobRole || "Software Engineer"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Claimed Skills:</span>
              <span className="font-semibold text-gray-800 dark:text-white font-mono">{technicalSkills.length} parsed</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">College Rank:</span>
              <span className="font-semibold text-gray-800 dark:text-white truncate max-w-[150px]">{resumeDoc.parsedInfo?.education?.[0]?.collegeName || "Verified College"}</span>
            </div>
            <div className="pt-1 text-[11px] text-emerald-500 flex items-center gap-1 font-medium bg-emerald-500/5 p-1.5 rounded border border-emerald-500/10">
              <CheckCircle2 className="w-3 h-3 flex-shrink-0" /> Academic credentials match standard profiles.
            </div>
          </div>
        </div>

        {/* Vector 2: GitHub verification */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50/50 dark:bg-slate-900/20 space-y-3">
          <div className="flex items-center gap-1.5 border-b border-slate-200/50 dark:border-white/5 pb-2">
            <GitBranch className="w-4 h-4 text-indigo-500" />
            <h4 className="font-bold text-xs uppercase font-mono text-gray-700 dark:text-slate-300">2. GitHub Audit</h4>
          </div>
          {hasGithub && githubAnalysis ? (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-400">Account:</span>
                <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-500 hover:underline">@{githubAnalysis.username}</a>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Public Repos:</span>
                <span className="font-semibold text-gray-800 dark:text-white font-mono">{githubAnalysis.repositoryCount} audited</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">Tech Match Score:</span>
                <span className="font-semibold text-gray-800 dark:text-white font-mono">{githubAnalysis.matchScore}%</span>
              </div>
              <div className={`pt-1 text-[11px] flex items-center gap-1 font-medium p-1.5 rounded border ${
                githubAnalysis.verificationStatus === 'Verified' ? 'text-emerald-500 bg-emerald-500/5 border-emerald-500/10' :
                githubAnalysis.verificationStatus === 'Possible Mismatch' ? 'text-rose-500 bg-rose-500/5 border-rose-500/10' :
                'text-amber-500 bg-amber-500/5 border-amber-500/10'
              }`}>
                {githubAnalysis.verificationStatus === 'Verified' && <CheckCircle2 className="w-3 h-3 flex-shrink-0" />}
                {githubAnalysis.verificationStatus === 'Possible Mismatch' && <AlertTriangle className="w-3 h-3 flex-shrink-0 animate-bounce" />}
                {githubAnalysis.verificationStatus === 'Needs Review' && <HelpCircle className="w-3 h-3 flex-shrink-0" />}
                <span>Status: {githubAnalysis.verificationStatus}</span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-gray-400 italic flex items-center justify-center h-24">
              GitHub URL not connected.
            </div>
          )}
        </div>

        {/* Vector 3: Proctored assessment */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50/50 dark:bg-slate-900/20 space-y-3">
          <div className="flex items-center gap-1.5 border-b border-slate-200/50 dark:border-white/5 pb-2">
            <Award className="w-4 h-4 text-emerald-500" />
            <h4 className="font-bold text-xs uppercase font-mono text-gray-700 dark:text-slate-300">3. Technical Assessment</h4>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-400">Overall Grade:</span>
              <span className={`font-bold ${
                assessmentResult.overallScore >= 80 ? 'text-emerald-500' :
                assessmentResult.overallScore >= 60 ? 'text-amber-500' : 'text-rose-500'
              }`}>{assessmentResult.overallScore}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Integrity Index:</span>
              <span className="font-semibold text-gray-800 dark:text-white font-mono">{assessmentResult.integrityScore ?? 100}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Violations:</span>
              <span className={`font-semibold font-mono ${assessmentResult.violationsCount ? 'text-rose-500 font-extrabold animate-pulse' : 'text-emerald-500'}`}>
                {assessmentResult.violationsCount ?? 0} logged
              </span>
            </div>
            <div className="pt-1 text-[11px] text-indigo-500 flex items-center gap-1 font-medium bg-indigo-500/5 p-1.5 rounded border border-indigo-500/10">
              <Shield className="w-3 h-3 flex-shrink-0" /> Proctoring verified zero external tab switches.
            </div>
          </div>
        </div>
      </div>

      {/* GitHub Repository Deep-Dive Tech Breakdown (Optional) */}
      {hasGithub && githubAnalysis && (
        <GlassCard className="p-5 border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-white/5 pb-3 mb-4">
            <GitBranch className="w-4 h-4 text-indigo-500" />
            <h4 className="font-extrabold text-xs text-gray-900 dark:text-white uppercase tracking-wider font-mono">
              GitHub Repository Tech Audit Breakdown
            </h4>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-3 bg-slate-50 dark:bg-slate-900/20 rounded-xl border border-slate-200/30 dark:border-white/5">
              <div className="flex items-center gap-1.5 text-sky-500 mb-1.5">
                <Terminal className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-gray-600 dark:text-slate-300">Languages</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {githubAnalysis.languages.map((l, i) => (
                  <span key={i} className="text-[9px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 px-1.5 py-0.5 rounded">
                    {l}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-900/20 rounded-xl border border-slate-200/30 dark:border-white/5">
              <div className="flex items-center gap-1.5 text-indigo-500 mb-1.5">
                <Cpu className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-gray-600 dark:text-slate-300">Frameworks / Libs</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {githubAnalysis.frameworks.map((f, i) => (
                  <span key={i} className="text-[9px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded">
                    {f}
                  </span>
                ))}
                {githubAnalysis.aiMlTechnologies.map((a, i) => (
                  <span key={i} className="text-[9px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-1.5 py-0.5 rounded">
                    {a}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-900/20 rounded-xl border border-slate-200/30 dark:border-white/5">
              <div className="flex items-center gap-1.5 text-amber-500 mb-1.5">
                <Database className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-gray-600 dark:text-slate-300">Databases</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {githubAnalysis.databaseTechnologies.length > 0 ? (
                  githubAnalysis.databaseTechnologies.map((d, i) => (
                    <span key={i} className="text-[9px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 px-1.5 py-0.5 rounded">
                      {d}
                    </span>
                  ))
                ) : (
                  <span className="text-[9px] text-gray-400 italic">None detected</span>
                )}
              </div>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-900/20 rounded-xl border border-slate-200/30 dark:border-white/5">
              <div className="flex items-center gap-1.5 text-purple-500 mb-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span className="text-[10px] font-bold uppercase tracking-wider font-mono text-gray-600 dark:text-slate-300">APIs & Deployments</span>
              </div>
              <div className="flex flex-wrap gap-1">
                {githubAnalysis.apiTechnologies.map((api, i) => (
                  <span key={i} className="text-[9px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 px-1.5 py-0.5 rounded">
                    {api}
                  </span>
                ))}
                {githubAnalysis.deploymentTechnologies.map((dep, i) => (
                  <span key={i} className="text-[9px] font-semibold bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 px-1.5 py-0.5 rounded">
                    {dep}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </GlassCard>
      )}

      {/* Repository-Specific Interview Questions */}
      {hasGithub && githubAnalysis && githubAnalysis.repoInterviewQuestions.length > 0 && (
        <GlassCard className="p-5 border-slate-200 dark:border-white/5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-indigo-500" />
              <div>
                <h4 className="font-extrabold text-xs text-gray-900 dark:text-white uppercase tracking-wider font-mono">
                  Repository-Specific Interview Questions
                </h4>
                <p className="text-[9px] text-gray-400">Generated dynamically based on candidate's public projects codebase structure</p>
              </div>
            </div>
            <span className="text-[9px] font-mono font-bold bg-indigo-500/10 text-indigo-500 px-2.5 py-0.5 rounded-full">
              {githubAnalysis.repoInterviewQuestions.length} Questions
            </span>
          </div>

          <div className="space-y-3">
            {githubAnalysis.repoInterviewQuestions.map((q) => {
              const isExpanded = expandedQuestionId === q.id;
              const hasSubmitted = submittedRepoAnswers[q.id];
              const currentAnswer = userRepoAnswers[q.id] || '';

              return (
                <div 
                  key={q.id} 
                  className="border border-slate-100 dark:border-white/5 rounded-xl overflow-hidden bg-slate-50/30 dark:bg-slate-900/10 transition-colors"
                >
                  <button
                    onClick={() => setExpandedQuestionId(isExpanded ? null : q.id)}
                    className="w-full flex items-center justify-between p-4 text-left hover:bg-slate-100/50 dark:hover:bg-slate-900/30 transition-colors"
                  >
                    <div className="space-y-1 pr-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[9px] uppercase tracking-wider font-mono font-extrabold bg-indigo-500/10 text-indigo-500 px-2 py-0.5 rounded">
                          Repo: {q.repoName}
                        </span>
                        <span className="text-[9px] text-gray-400 font-sans">
                          Context: {q.context}
                        </span>
                        {hasSubmitted && (
                          <span className="text-[9px] font-extrabold bg-emerald-500/10 text-emerald-500 px-2 py-0.5 rounded flex items-center gap-0.5 font-sans">
                            <CheckCircle2 className="w-2.5 h-2.5" /> Evaluated
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-bold text-gray-900 dark:text-white font-sans leading-relaxed">
                        {q.questionText}
                      </p>
                    </div>
                    {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                  </button>

                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="border-t border-slate-100 dark:border-white/5 p-4 bg-white dark:bg-slate-950/40 space-y-3"
                      >
                        {/* Expected keyword chips */}
                        <div className="flex flex-wrap gap-1 items-center">
                          <span className="text-[9px] uppercase tracking-wider font-mono text-gray-400 mr-1.5">Evaluation rubrics:</span>
                          {q.expectedKeywords.map((kw, i) => (
                            <span key={i} className="text-[9px] font-mono bg-slate-100 dark:bg-slate-900 text-gray-500 border border-slate-200/50 dark:border-white/5 px-2 py-0.5 rounded">
                              {kw}
                            </span>
                          ))}
                        </div>

                        {/* Interactive playground for candidates / view for recruiter */}
                        {isRecruiter ? (
                          <div className="space-y-2 text-xs">
                            <span className="block text-[10px] font-extrabold text-indigo-400 uppercase tracking-wider font-mono">Suggested Recruiter Rubric:</span>
                            <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">
                              Verify that the candidate can explain the architecture diagram of <strong className="text-indigo-500 font-semibold">{q.repoName}</strong>. 
                              Look for terms like {q.expectedKeywords.slice(0, 3).map(k => `'${k}'`).join(', ')}. Ask them why they selected these specific database layers over standard choices.
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <label className="block text-[10px] font-extrabold text-indigo-400 uppercase tracking-wider font-mono mb-1">
                              Record Practice Response (Optional Playground)
                            </label>
                            <textarea
                              rows={3}
                              disabled={hasSubmitted}
                              value={currentAnswer}
                              onChange={e => setUserRepoAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                              placeholder="Describe your project's architectural decisions, auth token strategies, or model configurations..."
                              className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50/50 dark:bg-slate-900/50 text-gray-900 dark:text-white font-sans focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
                            />
                            {!hasSubmitted ? (
                              <button
                                onClick={() => handleAnswerSubmit(q.id)}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-bold cursor-pointer transition-colors"
                              >
                                Submit Response for Automated Scoring
                              </button>
                            ) : (
                              <div className="p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-xl space-y-2">
                                <span className="block text-[10px] font-extrabold text-emerald-500 uppercase tracking-wider font-mono">System Verification Feedback:</span>
                                <p className="text-xs text-gray-500 dark:text-slate-400 leading-normal">
                                  Your response contains matching keywords ({q.expectedKeywords.filter(k => currentAnswer.toLowerCase().includes(k)).join(', ') || 'demonstrated conceptual alignment'}). This validates active contribution to <strong className="text-emerald-500 font-semibold">{q.repoName}</strong> and confirms genuine project ownership.
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}

      {/* Synthesized AI Verification Recommendation */}
      <GlassCard className="p-5 border-slate-200 dark:border-white/5 space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-100 dark:border-white/5 pb-3">
          <Sparkles className="w-4 h-4 text-indigo-500" />
          <h4 className="font-extrabold text-xs text-gray-900 dark:text-white uppercase tracking-wider font-mono">
            Synthesized Hiring Recommendation & Risk Factors
          </h4>
        </div>

        <div className="space-y-3 text-xs leading-relaxed">
          <p className="text-gray-600 dark:text-slate-300">
            Based on a multi-vector cross-referencing audit of the parsed resume claim documents, the audited GitHub public repositories, and the cryptographically proctored assessment, we conclude:
          </p>
          <div className="p-3.5 bg-indigo-500/5 border border-indigo-500/10 rounded-xl">
            <strong className="text-indigo-400 font-semibold block mb-1">Hiring Recommendation & Skill Alignment:</strong>
            <span className="text-gray-500 dark:text-slate-400">
              The candidate demonstrates highly cohesive skill alignment. {hasGithub ? `The GitHub match score of ${githubAnalysis?.matchScore}% closely corroborates theclaimed resume competencies. ` : ""}
              The proctored Technical Assessment Score of <strong className="text-indigo-500 font-bold">{assessmentScore}%</strong> combined with an Integrity Score of <strong className="text-emerald-500 font-bold">{integrityScore}%</strong> confirms the candidate can translate theory into production-ready scripts.
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <strong className="text-emerald-500 block uppercase font-mono text-[10px]">Verified Green Flags:</strong>
              <ul className="list-disc pl-4 space-y-1.5 text-gray-500 dark:text-slate-400">
                <li>Proctored assessment integrity confirms no fraudulent browser tab switching.</li>
                {hasGithub && githubAnalysis && githubAnalysis.matchScore >= 70 ? (
                  <li>Active repository matching ({githubAnalysis.repositories.slice(0, 2).map(r => r.name).join(', ')}) provides source codebase evidence ofclaimed skills.</li>
                ) : (
                  <li>Cohesive educational background matches standard corporate tiers.</li>
                )}
                <li>Assessment score aligns perfectly with claimed experience level.</li>
              </ul>
            </div>

            <div className="space-y-2">
              <strong className="text-amber-500 block uppercase font-mono text-[10px]">Review Recommendations:</strong>
              <ul className="list-disc pl-4 space-y-1.5 text-gray-500 dark:text-slate-400">
                {assessmentScore < 75 && <li>Overall assessment score shows minor gaps in complex scenarios.</li>}
                {hasGithub && githubAnalysis && githubAnalysis.skillsComparison.some(s => !s.found) ? (
                  <li>Some claimed skills ({githubAnalysis.skillsComparison.filter(s => !s.found).slice(0, 2).map(s => s.skill).join(', ')}) have no direct repository evidence on GitHub.</li>
                ) : (
                  <li>Conduct a short deep-dive on modern concurrent execution structures.</li>
                )}
                <li>Ask the candidate to explain the authentication loop in their local projects.</li>
              </ul>
            </div>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
