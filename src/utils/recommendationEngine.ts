import { ResumeXRayClaim, AssessmentResult } from '../types';

export interface DynamicRecommendation {
  status:
    | 'Highly Recommended'
    | 'Recommended'
    | 'Recommended with Training'
    | 'Needs Further Technical Interview'
    | 'Needs Skill Improvement'
    | 'High Hiring Risk'
    | 'Not Recommended';
  description: string;
  badgeClass: string;
  colorClass: string;
  bgClass: string;
}

export function calculateDynamicRecommendation(params: {
  claims: ResumeXRayClaim[];
  assessmentResult: AssessmentResult | null;
  githubAnalysis: any | null;
  resumeMatchScore: number;
}): DynamicRecommendation {
  const { claims, assessmentResult, githubAnalysis, resumeMatchScore } = params;

  // 1. Gather all inputs
  const totalClaims = claims.length;
  const verifiedClaims = claims.filter(c => c.status === 'VERIFIED').length;
  const rejectedClaims = claims.filter(c => c.status === 'REJECTED').length;
  const inconsistentClaims = claims.filter(c => c.status === 'INCONSISTENCY DETECTED').length;
  const evidenceCoverage = totalClaims > 0 ? Math.round((verifiedClaims / totalClaims) * 100) : 0;

  const hasAssessment = !!assessmentResult;
  const assessmentScore = assessmentResult ? assessmentResult.overallScore : null;
  const integrityScore = assessmentResult ? (assessmentResult.integrityScore ?? 100) : 100;
  const githubScore = githubAnalysis ? githubAnalysis.matchScore : null;

  // Analyze technical diagnostics (e.g., from skillScores or resumeComparison)
  const skillScores = assessmentResult?.skillScores || [];
  const lowSkills = skillScores.filter(s => s.score < 60).map(s => s.skill);
  const highSkills = skillScores.filter(s => s.score >= 80).map(s => s.skill);

  // 2. Decision Tree logic based on multi-vector criteria

  // Rule A: HIGH HIRING RISK
  if (
    integrityScore < 75 ||
    rejectedClaims > 0 ||
    inconsistentClaims >= 2 ||
    (evidenceCoverage < 25 && assessmentScore !== null && assessmentScore < 60)
  ) {
    let riskReason = 'The candidate\'s resume claims could not be sufficiently verified, ';
    if (rejectedClaims > 0) {
      riskReason += `due to ${rejectedClaims} rejected claim(s) detected during verification, `;
    } else if (inconsistentClaims >= 2) {
      riskReason += 'with multiple critical timeline inconsistencies and career overlaps detected, ';
    } else if (integrityScore < 75) {
      riskReason += `due to severe focus or window switching anomalies during assessment (Integrity index: ${integrityScore}%), `;
    }
    riskReason += 'and technical assessment performance was significantly below expectations.';

    return {
      status: 'High Hiring Risk',
      description: riskReason,
      badgeClass: 'bg-rose-500/10 text-rose-500 border border-rose-500/20',
      colorClass: 'text-rose-500',
      bgClass: 'bg-rose-500/10 border-rose-500/20',
    };
  }

  // Rule B: NOT RECOMMENDED
  if (
    (assessmentScore !== null && assessmentScore < 50) ||
    (resumeMatchScore < 40 && assessmentScore !== null && assessmentScore < 60)
  ) {
    return {
      status: 'Not Recommended',
      description: 'The candidate did not meet the minimum technical competency requirements based on the assessment and verification results.',
      badgeClass: 'bg-red-500/10 text-red-500 border border-red-500/20',
      colorClass: 'text-red-500',
      bgClass: 'bg-red-500/10 border-red-500/20',
    };
  }

  // Rule C: HIGHLY RECOMMENDED
  if (
    assessmentScore !== null &&
    assessmentScore >= 83 &&
    integrityScore >= 90 &&
    resumeMatchScore >= 75 &&
    evidenceCoverage >= 65 &&
    rejectedClaims === 0 &&
    inconsistentClaims === 0 &&
    (githubScore === null || githubScore >= 70)
  ) {
    let desc = 'The candidate demonstrated strong technical knowledge, verified resume claims, excellent assessment performance, and high integrity throughout the evaluation.';
    if (githubScore !== null) {
      desc += ` GitHub public repositories further corroborate professional competency with a match score of ${githubScore}%.`;
    }
    return {
      status: 'Highly Recommended',
      description: desc,
      badgeClass: 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/30',
      colorClass: 'text-emerald-500',
      bgClass: 'bg-emerald-500/10 border-emerald-500/20',
    };
  }

  // Rule D: RECOMMENDED
  if (
    assessmentScore !== null &&
    assessmentScore >= 73 &&
    integrityScore >= 85 &&
    resumeMatchScore >= 60 &&
    evidenceCoverage >= 45 &&
    rejectedClaims === 0 &&
    inconsistentClaims <= 1
  ) {
    return {
      status: 'Recommended',
      description: 'The candidate displays solid technical capabilities, highly verified resume claims, and reliable compliance. Recommended for direct recruitment review.',
      badgeClass: 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20',
      colorClass: 'text-emerald-500',
      bgClass: 'bg-emerald-500/10 border-emerald-500/20',
    };
  }

  // Rule E: RECOMMENDED WITH TRAINING
  if (
    assessmentScore !== null &&
    assessmentScore >= 62 &&
    assessmentScore < 75 &&
    integrityScore >= 80 &&
    rejectedClaims === 0
  ) {
    let focusSkillsMsg = '';
    if (lowSkills.length > 0) {
      focusSkillsMsg = ` Targeted development in ${lowSkills.slice(0, 2).join(' and ')} is advised.`;
    }
    return {
      status: 'Recommended with Training',
      description: `The candidate possesses good foundational knowledge but requires improvement in practical coding and system design before joining.${focusSkillsMsg}`,
      badgeClass: 'bg-amber-500/10 text-amber-500 border border-amber-500/20',
      colorClass: 'text-amber-500',
      bgClass: 'bg-amber-500/10 border-amber-500/20',
    };
  }

  // Rule F: NEEDS FURTHER TECHNICAL INTERVIEW
  if (
    (assessmentScore !== null && assessmentScore >= 52 && assessmentScore < 68) ||
    (githubScore !== null && githubScore < 45) ||
    (resumeMatchScore >= 75 && assessmentScore !== null && assessmentScore < 60)
  ) {
    return {
      status: 'Needs Further Technical Interview',
      description: 'The candidate\'s assessment shows mixed performance. Additional live technical evaluation is recommended before making a hiring decision.',
      badgeClass: 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/20',
      colorClass: 'text-indigo-500',
      bgClass: 'bg-indigo-500/10 border-indigo-500/20',
    };
  }

  // Rule G: NEEDS SKILL IMPROVEMENT
  if (assessmentScore !== null && assessmentScore < 60 && rejectedClaims === 0) {
    return {
      status: 'Needs Skill Improvement',
      description: 'The candidate does not currently meet the required technical proficiency standards. Core skill diagnostics show gaps in practical implementation, and further upskilling is needed for this role.',
      badgeClass: 'bg-orange-500/10 text-orange-500 border border-orange-500/20',
      colorClass: 'text-orange-500',
      bgClass: 'bg-orange-500/10 border-orange-500/20',
    };
  }

  // Fallback for candidates who haven't completed the assessment yet or are in an intermediate state
  if (rejectedClaims > 0 || inconsistentClaims >= 2) {
    return {
      status: 'High Hiring Risk',
      description: 'The candidate\'s resume claims could not be sufficiently verified due to critical career timeline overlaps or unverified high-risk milestones.',
      badgeClass: 'bg-rose-500/10 text-rose-500 border border-rose-500/20',
      colorClass: 'text-rose-500',
      bgClass: 'bg-rose-500/10 border-rose-500/20',
    };
  } else if (evidenceCoverage >= 60) {
    return {
      status: 'Recommended',
      description: 'The candidate has strong and credible resume background details. Recommended to proceed immediately to technical assessment.',
      badgeClass: 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20',
      colorClass: 'text-emerald-500',
      bgClass: 'bg-emerald-500/10 border-emerald-500/20',
    };
  } else {
    return {
      status: 'Needs Further Technical Interview',
      description: 'Initial resume has been parsed with mixed verification confidence. Conduct specialized coding assessment or further live interviewing to validate competencies.',
      badgeClass: 'bg-indigo-500/10 text-indigo-500 border border-indigo-500/20',
      colorClass: 'text-indigo-500',
      bgClass: 'bg-indigo-500/10 border-indigo-500/20',
    };
  }
}
