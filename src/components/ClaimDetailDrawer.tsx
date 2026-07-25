import React, { useState, useEffect } from 'react';
import { X, ShieldCheck, AlertTriangle, HelpCircle, XCircle, Info, Sparkles, BookOpen, AlertCircle, Save } from 'lucide-react';
import { ResumeXRayClaim } from '../types';

interface ClaimDetailDrawerProps {
  claim: ResumeXRayClaim | null;
  onClose: () => void;
  onSaveNotes: (claimId: string, notes: string) => void;
}

export default function ClaimDetailDrawer({ claim, onClose, onSaveNotes }: ClaimDetailDrawerProps) {
  const [notesText, setNotesText] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (claim) {
      setNotesText(claim.recruiterNotes || '');
      setSaveSuccess(false);
    }
  }, [claim?.id]);

  if (!claim) return null;

  // Determine status indicators (Never rely on color alone)
  let statusBg = 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
  let statusIcon = <ShieldCheck className="w-4 h-4" />;
  let statusLabel = 'Verified';

  if (claim.status === 'NEEDS VERIFICATION') {
    statusBg = 'bg-amber-500/10 text-amber-500 border-amber-500/20';
    statusIcon = <HelpCircle className="w-4 h-4" />;
    statusLabel = 'Needs Review';
  } else if (claim.status === 'INCONSISTENCY DETECTED') {
    statusBg = 'bg-violet-500/10 text-violet-500 border-violet-500/20';
    statusIcon = <AlertTriangle className="w-4 h-4" />;
    statusLabel = 'Timeline Possible Mismatch';
  } else if (claim.status === 'REJECTED') {
    statusBg = 'bg-rose-500/10 text-rose-500 border-rose-500/20';
    statusIcon = <XCircle className="w-4 h-4" />;
    statusLabel = 'Rejected / False Claim';
  } else if (claim.category === 'personal' || claim.category === 'language' || claim.confidence === 0) {
    statusBg = 'bg-blue-500/10 text-blue-500 border-blue-500/20';
    statusIcon = <Info className="w-4 h-4" />;
    statusLabel = 'Informational / Low Risk';
  }

  // Dynamic candidate improvement suggestions based on claim status and category
  const getImprovementSuggestions = (): string[] => {
    if (claim.status === 'VERIFIED') {
      return [
        'Profile is fully verified. No candidate action required.',
        'Consider keeping this milestone prominent on digital profiles (e.g. LinkedIn).'
      ];
    }
    
    const suggestions = [];
    if (claim.category.startsWith('education')) {
      suggestions.push('Provide scanned copy of official academic registrar diploma or transcripts.');
      suggestions.push('Add contact email for registrar verification office.');
    } else if (claim.category.startsWith('experience') || claim.category === 'internship') {
      suggestions.push('Provide official letter of recommendation or experience certificate from HR.');
      suggestions.push('Provide manager work email address or peer references who can confirm duration.');
    } else if (claim.category === 'project') {
      suggestions.push('Include public URL to working deployment or GitHub source code repository.');
      suggestions.push('Add readme document clearly outlining personal contributions to the repository.');
    } else if (claim.category === 'certification') {
      suggestions.push('Provide verifiable public credential ID and validation authority URL.');
    } else {
      suggestions.push('Provide supporting documentation (contracts, paystubs, or supervisor reviews) to clear verification exception.');
    }
    
    suggestions.push('Prepare brief summary of core duties for the upcoming recruiter screening.');
    return suggestions;
  };

  const improvementSuggestions = getImprovementSuggestions();

  const handleSave = () => {
    onSaveNotes(claim.id, notesText);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-950/80 backdrop-blur-sm p-0 md:p-4 animate-fadeIn" id="claim-detail-drawer">
      {/* Click outside backdrop to close */}
      <div className="absolute inset-0 cursor-default" onClick={onClose}></div>

      {/* Slide-over Drawer card */}
      <div className="relative w-full max-w-2xl h-full md:h-[90vh] bg-slate-950 border-t md:border border-white/10 rounded-none md:rounded-2xl overflow-hidden shadow-2xl flex flex-col transition-all duration-300">
        
        {/* Drawer header */}
        <div className="p-4 border-b border-white/5 flex items-center justify-between bg-slate-900">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded">
              {claim.category.replace(/_/g, ' ')}
            </span>
            <h5 className="text-sm font-bold text-white font-sans flex items-center gap-1">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span>AI Claim Inspector</span>
            </h5>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg bg-slate-800 text-gray-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body splits into two panels or grids */}
        <div className="p-5 overflow-y-auto space-y-6 flex-1 text-xs leading-relaxed text-gray-300">
          
          {/* Top panel: Claim Text Banner */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-white/5 space-y-2">
            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest block">AUDITED RESUME CLAIM TEXT</span>
            <p className="text-sm font-semibold text-white leading-relaxed font-sans">
              "{claim.claim}"
            </p>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-3 gap-3">
            {/* Status indicator with badge and label */}
            <div className={`p-2.5 rounded-xl border flex flex-col justify-center items-center text-center ${statusBg}`}>
              <span className="text-[9px] text-gray-400 font-bold uppercase block mb-1">Status</span>
              <div className="flex items-center gap-1 text-[11px] font-black uppercase">
                {statusIcon}
                <span>{statusLabel}</span>
              </div>
            </div>

            {/* Confidence progress */}
            <div className="p-2.5 rounded-xl border border-white/5 bg-slate-900/30 flex flex-col justify-center items-center text-center">
              <span className="text-[9px] text-gray-400 font-bold uppercase block mb-1">AI Confidence</span>
              <span className="text-sm font-black font-mono text-indigo-400">{claim.confidence}%</span>
            </div>

            {/* Risk Indicator badge */}
            <div className="p-2.5 rounded-xl border border-white/5 bg-slate-900/30 flex flex-col justify-center items-center text-center">
              <span className="text-[9px] text-gray-400 font-bold uppercase block mb-1">Risk Rating</span>
              <span className={`text-[11px] font-black uppercase tracking-wide flex items-center gap-1 ${
                claim.riskLevel === 'High' ? 'text-rose-500' : claim.riskLevel === 'Medium' ? 'text-amber-500' : 'text-emerald-500'
              }`}>
                <AlertCircle className="w-3.5 h-3.5" />
                <span>{claim.riskLevel} Risk</span>
              </span>
            </div>
          </div>

          {/* 2-Column Details Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Left side details */}
            <div className="space-y-4">
              {/* Evidence excerpts */}
              <div className="space-y-1.5">
                <span className="text-[9px] font-black uppercase text-gray-400 tracking-wider flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Public Source Evidence</span>
                </span>
                <div className="p-3.5 rounded-xl bg-slate-950/70 border border-white/5 font-mono text-[10.5px] leading-relaxed text-white max-h-[160px] overflow-y-auto">
                  {claim.evidence && claim.evidence.length > 0 ? (
                    claim.evidence.map((ev, idx) => (
                      <p key={idx} className={idx > 0 ? 'mt-2 border-t border-white/5 pt-2' : ''}>• {ev}</p>
                    ))
                  ) : (
                    <p className="text-gray-500 italic">No public source code metadata or registry excerpt indexed for this claim.</p>
                  )}
                </div>
              </div>

              {/* Missing Gaps */}
              <div className="space-y-1.5">
                <span className="text-[9px] font-black uppercase text-amber-500 tracking-wider flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  <span>Missing Verification Proof</span>
                </span>
                <div className="p-3 rounded-xl bg-amber-500/5 border border-amber-500/10 min-h-[70px]">
                  {claim.missingEvidence && claim.missingEvidence.length > 0 ? (
                    <ul className="list-disc pl-4 space-y-1 text-amber-400/90 font-medium">
                      {claim.missingEvidence.map((me, idx) => (
                        <li key={idx}>{me}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-gray-500 italic">No secondary verification missing gaps detected.</p>
                  )}
                </div>
              </div>
            </div>

            {/* Right side details */}
            <div className="space-y-4">
              {/* AI assessment recommendation reason */}
              <div className="space-y-1.5">
                <span className="text-[9px] font-black uppercase text-indigo-400 tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>AI Compliance Next Step</span>
                </span>
                <div className="p-3.5 bg-indigo-950/20 border border-indigo-500/15 rounded-xl leading-relaxed text-gray-300 font-normal min-h-[90px]">
                  {claim.reason || 'Digital credential registry records fully align with this career milestone. Proceed with regular vetting process.'}
                </div>
              </div>

              {/* Candidate Improvement Steps */}
              <div className="space-y-1.5">
                <span className="text-[9px] font-black uppercase text-emerald-400 tracking-wider flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Candidate Action Items</span>
                </span>
                <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/10 min-h-[70px]">
                  <ul className="list-disc pl-4 space-y-1 text-emerald-400/90 font-medium">
                    {improvementSuggestions.map((sug, idx) => (
                      <li key={idx}>{sug}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Suggested Verification Interview Questions */}
          {claim.suggestedQuestions && claim.suggestedQuestions.length > 0 && (
            <div className="space-y-2.5 p-4 bg-slate-900/30 border border-white/5 rounded-xl">
              <span className="text-[9px] font-black uppercase text-indigo-400 tracking-wider block">Suggested Screening Questions</span>
              <ul className="space-y-2 pl-1">
                {claim.suggestedQuestions.map((q, idx) => (
                  <li key={idx} className="flex gap-2 text-gray-300 font-normal">
                    <span className="text-indigo-400 font-black font-mono">Q{idx + 1}:</span>
                    <span className="leading-relaxed">{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Interactive Compliance Notes text editor */}
          <div className="space-y-2 p-4 bg-slate-900/50 rounded-xl border border-white/5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-indigo-400 block">Workspace Compliance Auditing Notes</label>
              {saveSuccess && (
                <span className="text-[10px] text-emerald-500 font-bold flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Note saved successfully!
                </span>
              )}
            </div>
            <textarea
              rows={3}
              value={notesText}
              onChange={(e) => setNotesText(e.target.value)}
              placeholder="Add verification notes, background checks records, screening feedback, or interview feedback here..."
              className="w-full p-3 text-xs rounded-xl border border-white/10 bg-slate-950 text-white placeholder-gray-600 focus:ring-1 focus:ring-indigo-500 outline-none"
            />
            <div className="flex justify-end pt-1">
              <button
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save Notes</span>
              </button>
            </div>
          </div>

        </div>

        {/* Drawer footer */}
        <div className="p-4 border-t border-white/5 bg-slate-900/50 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors"
          >
            Close Inspector
          </button>
        </div>

      </div>
    </div>
  );
}
