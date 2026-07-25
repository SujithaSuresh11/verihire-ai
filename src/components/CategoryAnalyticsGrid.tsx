import React from 'react';
import { Users, Award, Briefcase, FileText, CheckCircle, Sparkles, Shield, TrendingUp } from 'lucide-react';

interface CategoryDataPoint {
  label: string;
  total: number;
  verified: number;
  pending: number;
  rejected: number;
  avgConfidence: number;
  percentage: number;
}

interface CategoryAnalyticsGridProps {
  categoryData: CategoryDataPoint[];
}

export default function CategoryAnalyticsGrid({ categoryData }: CategoryAnalyticsGridProps) {
  const getCategoryIcon = (label: string) => {
    switch (label) {
      case 'Personal': return <Users className="w-4 h-4 text-sky-400" />;
      case 'Education': return <Award className="w-4 h-4 text-emerald-400" />;
      case 'Experience': return <Briefcase className="w-4 h-4 text-amber-400" />;
      case 'Projects': return <FileText className="w-4 h-4 text-indigo-400" />;
      case 'Technical Skills': return <CheckCircle className="w-4 h-4 text-teal-400" />;
      case 'Soft Skills': return <Sparkles className="w-4 h-4 text-violet-400" />;
      case 'Certifications': return <Shield className="w-4 h-4 text-pink-400" />;
      default: return <FileText className="w-4 h-4 text-gray-400" />;
    }
  };

  return (
    <div className="p-5 bg-slate-900/50 rounded-2xl border border-white/5 space-y-4" id="category-analytics-grid">
      <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
        <h5 className="text-[10px] uppercase font-bold text-white tracking-wider flex items-center gap-1.5">
          <TrendingUp className="w-4 h-4 text-indigo-400" />
          <span>Verification Category Analytics</span>
        </h5>
        <span className="text-[9px] text-gray-400">Claims categorized by career segment</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {categoryData.map((cat, idx) => (
          <div key={idx} className="p-3 bg-slate-900/40 rounded-xl border border-white/5 space-y-3 flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-1.5">
                {getCategoryIcon(cat.label)}
                <span className="text-xs font-bold text-white">{cat.label}</span>
              </div>
              <span className="text-[9px] font-mono text-gray-400">Confidence: {cat.avgConfidence}%</span>
            </div>

            {/* Verification Counts */}
            <div className="grid grid-cols-3 gap-1 bg-black/20 p-1.5 rounded-lg border border-white/5 text-center text-[9px] font-mono font-bold">
              <div>
                <span className="text-emerald-500 block">Verified</span>
                <span className="text-white text-xs">{cat.verified}</span>
              </div>
              <div>
                <span className="text-amber-500 block">Pending</span>
                <span className="text-white text-xs">{cat.pending}</span>
              </div>
              <div>
                <span className="text-rose-500 block">Rejected</span>
                <span className="text-white text-xs">{cat.rejected}</span>
              </div>
            </div>

            {/* Progress bar */}
            <div className="space-y-1">
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-indigo-500 h-full transition-all duration-300" style={{ width: `${cat.percentage}%` }}></div>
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
  );
}
