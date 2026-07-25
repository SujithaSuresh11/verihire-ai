import { useState, useEffect, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldAlert, Users, FileText, CheckCircle, BarChart3, Shield,
  RefreshCw, Sliders, AlertCircle, ToggleLeft, ToggleRight, Trash2, Settings
} from 'lucide-react';
import { auth, db } from '../firebase';
import { UserProfile, SystemReport } from '../types';
import GlassCard from '../components/GlassCard';

export default function AdminDashboard() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [reports, setReports] = useState<SystemReport[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'reports' | 'model-tuning'>('users');

  // Sliders model weights
  const [techWeight, setTechWeight] = useState(40);
  const [expWeight, setExpWeight] = useState(35);
  const [cultureWeight, setCultureWeight] = useState(25);
  const [tuningSuccess, setTuningSuccess] = useState(false);
  const [tuningError, setTuningError] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<string | null>(null);

  const navigate = useNavigate();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      if (!currentUser) {
        navigate('/login');
        return;
      }
      if (currentUser.role !== 'admin') {
        navigate(`/${currentUser.role}`);
        return;
      }
      setUser(currentUser);
    });

    setUsers(db.getUsers());
    setReports(db.getReports());

    return () => unsubscribe();
  }, [navigate]);

  const handleToggleStatus = async (uid: string) => {
    const updatedUsers = await db.toggleUserStatus(uid);
    setUsers(updatedUsers);
  };

  const handleConfirmDelete = async () => {
    if (userToDelete) {
      const updatedUsers = await db.deleteUser(userToDelete);
      setUsers(updatedUsers);
      setUserToDelete(null);
    }
  };

  const handleSaveWeights = (e: FormEvent) => {
    e.preventDefault();
    if (techWeight + expWeight + cultureWeight !== 100) {
      setTuningError('Error: Global weights sum must equal exactly 100%.');
      return;
    }
    setTuningError(null);
    setTuningSuccess(true);
    setTimeout(() => setTuningSuccess(false), 3000);
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center dark:bg-slate-950 bg-white text-gray-500">
        <RefreshCw className="w-6 h-6 animate-spin mr-2 text-indigo-500" /> Authenticating admin credential traces...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-gray-800 dark:text-slate-100 py-8 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Admin Header Banner */}
        <GlassCard className="p-6 mb-8 border-slate-200 dark:border-white/5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl"></div>
          <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
            <div className="flex flex-col md:flex-row items-center gap-4 text-center md:text-left">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-indigo-400 text-white flex items-center justify-center shadow-lg">
                <ShieldAlert className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900 dark:text-white font-sans">Admin Operations Console</h1>
                <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">Operator: <strong className="text-gray-700 dark:text-slate-200">{user.displayName}</strong></p>
                <div className="flex items-center justify-center md:justify-start gap-4 mt-2 text-[11px] text-indigo-500 font-semibold tracking-wider uppercase">
                  <span>★ Global System Controller</span>
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-1 px-3 py-1 bg-indigo-500/10 text-indigo-500 border border-indigo-500/20 text-[10px] font-bold rounded-full uppercase tracking-widest">
              <span>ROOT ACCESS LEVEL</span>
            </div>
          </div>
        </GlassCard>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-white/5 mb-8 gap-6">
          {[
            { id: 'users', label: 'User Directory Control', icon: <Users className="w-4 h-4" /> },
            { id: 'reports', label: 'Anti-Bias & Compliance Audits', icon: <FileText className="w-4 h-4" /> },
            { id: 'model-tuning', label: 'Fine-Tune Model Weights', icon: <Sliders className="w-4 h-4" /> }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as any);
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

        {/* Tab content: User Directory */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-xs text-gray-400 uppercase tracking-widest">Active System Accounts</h3>
              <span className="text-xs font-mono text-gray-400">{users.length} registered profiles</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/5 text-[11px] font-semibold text-gray-400 uppercase tracking-widest">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/5 text-xs">
                  {users.map((u) => (
                    <tr key={u.uid} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-4 font-semibold text-gray-900 dark:text-white font-sans">
                        {u.displayName}
                      </td>
                      <td className="py-3 px-4 text-gray-500 dark:text-slate-400 font-mono">
                        {u.email}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider ${
                          u.role === 'admin'
                            ? 'bg-rose-500/10 text-rose-500'
                            : u.role === 'recruiter'
                            ? 'bg-indigo-500/10 text-indigo-500'
                            : 'bg-indigo-500/10 text-indigo-500'
                        }`}>
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.status === 'active'
                            ? 'bg-indigo-500/10 text-indigo-500'
                            : 'bg-rose-500/10 text-rose-500'
                        }`}>
                          {u.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right flex items-center justify-end gap-2">
                        {u.role !== 'admin' && (
                          <>
                            <button
                              onClick={() => handleToggleStatus(u.uid)}
                              title={u.status === 'active' ? 'Suspend User' : 'Activate User'}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/5 text-gray-500 dark:text-slate-400 hover:text-indigo-500 hover:border-indigo-500/20 cursor-pointer transition-colors"
                            >
                              {u.status === 'active' ? <ToggleRight className="w-4 h-4 text-indigo-500" /> : <ToggleLeft className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => setUserToDelete(u.uid)}
                              title="Delete Account"
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-white/5 text-rose-400 hover:text-rose-600 hover:border-rose-500/20 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        {u.role === 'admin' && (
                          <span className="text-[10px] text-gray-400 italic">No Actions</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab content: Compliance Audits */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <h3 className="font-bold text-xs text-gray-400 uppercase tracking-widest">Global Audit & Verification Logs</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {reports.map((rep) => (
                <GlassCard key={rep.id} className="p-6 border-slate-200 dark:border-white/5">
                  <div className="flex justify-between items-start border-b border-slate-100 dark:border-white/5 pb-3 mb-4">
                    <div>
                      <span className="text-[9px] uppercase font-bold text-indigo-500 tracking-wider bg-indigo-500/10 px-2.5 py-1 rounded-full">
                        {rep.category.replace('_', ' ')}
                      </span>
                      <h4 className="font-bold text-sm text-gray-900 dark:text-white mt-2.5 font-sans">{rep.title}</h4>
                      <p className="text-[10px] text-gray-400">Generated: {new Date(rep.generatedAt).toLocaleDateString()}</p>
                    </div>
                  </div>

                  <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed mb-6 italic">
                    "{rep.summary}"
                  </p>

                  <div className="grid grid-cols-2 gap-4 border-t border-slate-100 dark:border-white/5 pt-4">
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-mono">Bias Coefficient</p>
                      <p className="text-lg font-black text-indigo-500 mt-0.5 font-mono">{rep.metrics.biasCoefficient}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-gray-400 uppercase tracking-widest font-mono">Accuracy Rate</p>
                      <p className="text-lg font-black text-indigo-500 mt-0.5 font-mono">{rep.metrics.matchAccuracyRate}%</p>
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          </div>
        )}

        {/* Tab content: Model Fine Tuning */}
        {activeTab === 'model-tuning' && (
          <div className="max-w-xl mx-auto">
            {tuningSuccess && (
              <div className="mb-6 p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-2">
                <CheckCircle className="w-4 h-4" /> Global evaluation weights re-calibrated successfully. All matching coefficients updated!
              </div>
            )}

            <GlassCard className="p-6 border-slate-200 dark:border-white/5">
              <div className="flex items-center space-x-1.5 mb-2">
                <Settings className="w-4 h-4 text-indigo-500" />
                <h3 className="font-bold text-sm text-gray-900 dark:text-white font-sans">Explainable Matching Tuning</h3>
              </div>
              <p className="text-xs text-gray-500 dark:text-slate-400 mb-6 leading-relaxed">
                Re-balance how VeriHire AI calculates matching percentages across candidates. The total cumulative weight must equal exactly <strong className="text-gray-900 dark:text-white">100%</strong>.
              </p>

              <form onSubmit={handleSaveWeights} className="space-y-6">
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs font-semibold text-gray-700 dark:text-slate-300">Technical Skills Coefficient</span>
                    <span className="text-xs font-mono font-bold text-indigo-500">{techWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="80"
                    value={techWeight}
                    onChange={e => setTechWeight(parseInt(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs font-semibold text-gray-700 dark:text-slate-300">Experience Relevance Coefficient</span>
                    <span className="text-xs font-mono font-bold text-indigo-500">{expWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="80"
                    value={expWeight}
                    onChange={e => setExpWeight(parseInt(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs font-semibold text-gray-700 dark:text-slate-300">Cultural Alignment Coefficient</span>
                    <span className="text-xs font-mono font-bold text-indigo-500">{cultureWeight}%</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="80"
                    value={cultureWeight}
                    onChange={e => setCultureWeight(parseInt(e.target.value))}
                    className="w-full accent-indigo-500"
                  />
                </div>

                <div className="p-3.5 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-white/5 rounded-xl flex justify-between items-center">
                  <span className="text-xs font-semibold text-gray-600 dark:text-slate-400">Total Summed Weights</span>
                  <span className={`text-sm font-black font-mono ${
                    techWeight + expWeight + cultureWeight === 100
                      ? 'text-indigo-500'
                      : 'text-rose-500'
                  }`}>
                    {techWeight + expWeight + cultureWeight}%
                  </span>
                </div>

                {techWeight + expWeight + cultureWeight !== 100 && (
                  <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs rounded-xl flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" /> Sum must equal 100% (currently {techWeight + expWeight + cultureWeight}%)
                  </div>
                )}

                <button
                  type="submit"
                  disabled={techWeight + expWeight + cultureWeight !== 100}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/40 transition-colors cursor-pointer shadow-lg shadow-indigo-500/10"
                >
                  Confirm Re-calibration weights
                </button>
              </form>
            </GlassCard>
          </div>
        )}

        {/* Delete Account Confirmation Modal */}
        {userToDelete && (() => {
          const uObj = users.find(u => u.uid === userToDelete);
          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
              <GlassCard className="p-6 max-w-md w-full border-slate-200 dark:border-white/10 shadow-2xl space-y-4">
                <div className="flex items-center space-x-3 text-rose-500">
                  <AlertCircle className="w-6 h-6" />
                  <h3 className="font-bold text-base text-gray-900 dark:text-white font-sans">Delete System Account?</h3>
                </div>
                <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">
                  Are you absolutely sure you want to completely delete the account for <strong className="text-gray-950 dark:text-white">{uObj?.displayName}</strong> ({uObj?.email})? This action will remove all metadata traces and cannot be undone.
                </p>
                <div className="flex justify-end gap-3 pt-2">
                  <button
                    onClick={() => setUserToDelete(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-gray-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmDelete}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-semibold cursor-pointer transition-colors shadow-lg shadow-rose-500/10"
                  >
                    Confirm Delete
                  </button>
                </div>
              </GlassCard>
            </div>
          );
        })()}

      </div>
    </div>
  );
}
