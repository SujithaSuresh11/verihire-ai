import React from 'react';
import { Shield, Check, AlertTriangle, Sparkles, Award } from 'lucide-react';

interface AIDecisionPanelProps {
  hiringRecommendation: string;
  verificationScore: number;
  overallRisk: string;
  averageConfidence: number;
  strengths: string[];
  weaknesses: string[];
  aiExplanation: string;
  scoreLabel: string;
  scoreColor: string;
  scoreBg: string;
  scoreBorder: string;
  recBadgeClass: string;
  recDescription: string;
  recAction: string;
}

export default function AIDecisionPanel({
  hiringRecommendation,
  verificationScore,
  overallRisk,
  averageConfidence,
  strengths,
  weaknesses,
  aiExplanation,
  scoreLabel,
  scoreColor,
  scoreBg,
  scoreBorder,
  recBadgeClass,
  recDescription,
  recAction
}: AIDecisionPanelProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 bg-slate-900/30 p-6 rounded-2xl border border-white/5" id="ai-decision-panel">
      
      {/* Dynamic Overall Metrics Left Column */}
      <div className="md:col-span-5 flex flex-col justify-between border-b md:border-b-0 md:border-r border-white/5 pb-6 md:pb-0 md:pr-6 space-y-4">
        <div>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
            SYSTEM AUDIT METRIC SUMMARY
          </span>
          <div className="grid grid-cols-2 gap-3">
            {/* Verification score dial */}
            <div className={`p-3 rounded-xl border ${scoreBg} ${scoreBorder} text-center flex flex-col justify-center`}>
              <span className="text-[10px] text-gray-400 block mb-1">Credibility Score</span>
              <span className={`text-2xl font-black font-mono ${scoreColor}`}>{verificationScore}%</span>
              <span className={`text-[10px] font-bold mt-0.5 uppercase tracking-wide ${scoreColor}`}>{scoreLabel}</span>
            </div>

            {/* Risk Level badge */}
            <div className={`p-3 rounded-xl border text-center flex flex-col justify-center bg-slate-900/40 border-white/5`}>
              <span className="text-[10px] text-gray-400 block mb-1">Overall Risk</span>
              <span className={`text-xs font-black font-mono uppercase tracking-wide flex items-center justify-center gap-1 mt-1 ${
                overallRisk === 'High Risk' ? 'text-rose-500' : overallRisk === 'Medium Risk' ? 'text-amber-500' : 'text-emerald-500'
              }`}>
                <Shield className="w-3.5 h-3.5" />
                <span>{overallRisk}</span>
              </span>
            </div>

            {/* Avg Confidence dial */}
            <div className="p-3 bg-slate-900/40 rounded-xl border border-white/5 text-center col-span-2">
              <span className="text-[10px] text-gray-400 block">Average Claim Confidence</span>
              <div className="flex items-center justify-center gap-2 mt-1.5">
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden max-w-[120px]">
                  <div className="h-full bg-indigo-500" style={{ width: `${averageConfidence}%` }}></div>
                </div>
                <span className="text-sm font-black font-mono text-indigo-400">{averageConfidence}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Dynamic Strengths & Concerns summary */}
        <div className="space-y-2 pt-2 border-t border-white/5">
          <div className="flex items-start gap-2">
            <Check className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
            <div className="text-xs">
              <strong className="text-emerald-400 font-bold block text-[9px] uppercase tracking-wider">Top Audited Strength:</strong>
              <span className="text-gray-300">{strengths[0] || 'Verified Academic & Core Professional History'}</span>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-500 mt-0.5 flex-shrink-0" />
            <div className="text-xs">
              <strong className="text-rose-400 font-bold block text-[9px] uppercase tracking-wider">Primary Verification Concern:</strong>
              <span className="text-gray-300">{weaknesses[0] || 'Unverified subsidiary milestones or portfolio credentials'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Recommendation & Explainability Paragraph Right Column */}
      <div className="md:col-span-7 flex flex-col justify-between space-y-4">
        <div>
          <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-2">
            EXPLAINABLE MATCH & RECOMMENDATION ENGINE
          </span>
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <span className={`px-3.5 py-1 rounded-full text-xs font-black tracking-wide uppercase border ${recBadgeClass}`}>
              {hiringRecommendation}
            </span>
            <span className="text-[10px] text-gray-400 font-mono bg-white/5 px-2.5 py-1 rounded border border-white/5">
              Suggested compliance action: <strong className="text-white">{recAction}</strong>
            </span>
          </div>
        </div>

        {/* Explanatory Block */}
        <div className="bg-slate-900/60 border border-white/5 rounded-xl p-4 space-y-2.5">
          <h5 className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>How was this recommendation determined?</span>
          </h5>
          <p className="text-xs text-gray-300 leading-relaxed font-normal">
            {aiExplanation}
          </p>
        </div>

        <div className="text-[10px] text-gray-400 flex items-center gap-2 leading-relaxed">
          <Shield className="w-4 h-4 text-indigo-400 flex-shrink-0" />
          <span>VeriHire decision weighting calculates claim verifications (60%), match scores (20%), timeline cohesion (10%), and category risks (10%).</span>
        </div>
      </div>

    </div>
  );
}
