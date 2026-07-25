import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User, Briefcase, ShieldAlert, LogIn, Key, Loader2, Sparkles } from 'lucide-react';
import { auth } from '../firebase';
import { UserRole } from '../types';
import GlassCard from '../components/GlassCard';

export default function Login() {
  const [role, setRole] = useState<UserRole>('candidate');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleQuickLogin = (demoEmail: string, demoRole: UserRole) => {
    setRole(demoRole);
    setEmail(demoEmail);
    setPassword('password123');
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('Email address is required');
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const user = await auth.signIn(email, role);
      if (user.role === 'admin') {
        navigate('/admin');
      } else if (user.role === 'recruiter') {
        navigate('/recruiter');
      } else {
        navigate('/candidate');
      }
    } catch (err: any) {
      setError(err.message || 'An authentication error occurred. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const roles = [
    { type: 'candidate' as UserRole, label: 'Candidate', icon: <User className="w-4 h-4" />, desc: 'Showcase verified evidence' },
    { type: 'recruiter' as UserRole, label: 'Recruiter', icon: <Briefcase className="w-4 h-4" />, desc: 'Review explainable matches' },
    { type: 'admin' as UserRole, label: 'Admin', icon: <ShieldAlert className="w-4 h-4" />, desc: 'Configure global system parameters' }
  ];

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-white dark:bg-slate-950 py-12 transition-colors duration-300">
      <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-lg z-10">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center space-x-2.5 mb-4">
            <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
              <div className="w-4 h-4 border-2 border-white rounded-sm transform rotate-45"></div>
            </div>
            <span className="font-sans font-bold text-2xl tracking-tight text-gray-900 dark:text-white">
              VeriHire <span className="text-indigo-500">AI</span>
            </span>
          </Link>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white font-sans">
            Access Evaluation Portal
          </h2>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
            Choose your corresponding role and verify credentials.
          </p>
        </div>

        <GlassCard className="p-6 border-slate-200 dark:border-white/5 shadow-2xl">
          {/* Roles selector */}
          <div className="grid grid-cols-3 gap-2 mb-6">
            {roles.map((item) => (
              <button
                key={item.type}
                type="button"
                onClick={() => {
                  setRole(item.type);
                  setError(null);
                  setEmail('');
                }}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all cursor-pointer ${
                  role === item.type
                    ? 'bg-indigo-500/10 dark:bg-indigo-500/5 border-indigo-500/50 text-indigo-600 dark:text-indigo-400 font-medium shadow-sm shadow-indigo-500/5'
                    : 'bg-transparent border-slate-200 dark:border-white/5 text-gray-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                {item.icon}
                <span className="text-xs font-semibold mt-1">{item.label}</span>
              </button>
            ))}
          </div>

          {/* Quick Demo logins */}
          <div className="p-3.5 bg-slate-50 dark:bg-slate-850/40 rounded-xl border border-slate-200/50 dark:border-white/5 mb-6">
            <div className="flex items-center space-x-1.5 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500 animate-pulse" />
              <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider font-mono">
                Quick Demo Login Credentials
              </span>
            </div>
            <div className="flex flex-col gap-1.5">
              {role === 'candidate' && (
                <button
                  type="button"
                  onClick={() => handleQuickLogin('candidate@verihire.ai', 'candidate')}
                  className="flex justify-between items-center text-[11px] text-gray-600 dark:text-slate-300 hover:text-indigo-500 hover:bg-white dark:hover:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-dashed border-slate-200 dark:border-white/10 cursor-pointer text-left"
                >
                  <span>Sophia Martinez (Cand)</span>
                  <span className="font-mono text-slate-400">Click to autofill</span>
                </button>
              )}
              {role === 'recruiter' && (
                <button
                  type="button"
                  onClick={() => handleQuickLogin('recruiter@verihire.ai', 'recruiter')}
                  className="flex justify-between items-center text-[11px] text-gray-600 dark:text-slate-300 hover:text-indigo-500 hover:bg-white dark:hover:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-dashed border-slate-200 dark:border-white/10 cursor-pointer text-left"
                >
                  <span>Marcus Sterling (Rec)</span>
                  <span className="font-mono text-slate-400">Click to autofill</span>
                </button>
              )}
              {role === 'admin' && (
                <button
                  type="button"
                  onClick={() => handleQuickLogin('admin@verihire.ai', 'admin')}
                  className="flex justify-between items-center text-[11px] text-gray-600 dark:text-slate-300 hover:text-indigo-500 hover:bg-white dark:hover:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-dashed border-slate-200 dark:border-white/10 cursor-pointer text-left"
                >
                  <span>VeriHire Operations (Admin)</span>
                  <span className="font-mono text-slate-400">Click to autofill</span>
                </button>
              )}
            </div>
          </div>

          {/* Error display */}
          {error && (
            <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                Authorized Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="sophia@verihire.ai"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400">
                  Secure Password
                </label>
                <Link
                  to="/forgot-password"
                  className="text-[11px] text-indigo-500 hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 shadow-lg shadow-indigo-500/15 cursor-pointer transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing In...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Sign In</span>
                </>
              )}
            </button>
          </form>

          {role !== 'admin' && (
            <div className="mt-5 text-center">
              <p className="text-xs text-gray-500 dark:text-slate-400">
                Don't have an account?{' '}
                <Link to="/signup" className="text-indigo-500 font-medium hover:underline">
                  Sign Up
                </Link>
              </p>
            </div>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
