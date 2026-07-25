import { useState, FormEvent } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User, Briefcase, UserPlus, Loader2 } from 'lucide-react';
import { auth } from '../firebase';
import GlassCard from '../components/GlassCard';

export default function Signup() {
  const [role, setRole] = useState<'candidate' | 'recruiter'>('candidate');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [companyOrHeadline, setCompanyOrHeadline] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password) {
      setError('Please provide all required fields.');
      return;
    }
    setError(null);
    setLoading(true);

    try {
      const newUser = await auth.signUp(email, name, role);
      // Let's also update the specific sub-profile metadata
      if (role === 'candidate') {
        // Save metadata
        localStorage.setItem(`vh_candidate_profile_${newUser.uid}`, JSON.stringify({
          uid: newUser.uid,
          fullName: name,
          headline: companyOrHeadline || 'Full-Stack Software Engineer',
          skills: ['React', 'TypeScript'],
          experienceYears: 3,
          education: 'Self-Taught / Academic Degree',
          location: 'US (Remote)',
          verifiedSkills: [],
          appliedJobs: []
        }));
        navigate('/candidate');
      } else {
        localStorage.setItem(`vh_recruiter_profile_${newUser.uid}`, JSON.stringify({
          uid: newUser.uid,
          companyName: companyOrHeadline || 'Enterprise AI Corp',
          companyWebsite: 'https://enterprise.ai',
          activeJobsCount: 0,
          companySize: '11 - 50 Employees'
        }));
        navigate('/recruiter');
      }
    } catch (err: any) {
      setError(err.message || 'Signup failed. Please try with alternative credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-white dark:bg-slate-950 py-12 transition-colors duration-300">
      <div className="absolute top-1/4 right-1/4 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 left-1/4 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>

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
            Register Verified Profile
          </h2>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
            Setup credentials and let AI verify your genuine code evidence.
          </p>
        </div>

        <GlassCard className="p-6 border-slate-200 dark:border-white/5 shadow-2xl">
          {/* Role Choice */}
          <div className="flex rounded-xl bg-slate-100 dark:bg-slate-900/60 p-1 mb-6 border border-slate-200/50 dark:border-white/5">
            <button
              type="button"
              onClick={() => {
                setRole('candidate');
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                role === 'candidate'
                  ? 'bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-900 dark:hover:text-slate-100'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Join as Candidate</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('recruiter');
                setError(null);
              }}
              className={`flex-1 flex items-center justify-center space-x-2 py-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                role === 'recruiter'
                  ? 'bg-white dark:bg-slate-800 text-gray-900 dark:text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-900 dark:hover:text-slate-100'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>Join as Recruiter</span>
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-600 dark:text-rose-400">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                Full Legal Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Sophia Martinez"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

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
              <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                {role === 'candidate' ? 'Professional Headline / Specialty' : 'Company Name'}
              </label>
              <input
                type="text"
                value={companyOrHeadline}
                onChange={e => setCompanyOrHeadline(e.target.value)}
                placeholder={role === 'candidate' ? 'e.g. Senior Full-Stack React Engineer' : 'e.g. Synthetix Solutions'}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                Choose Secure Password
              </label>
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
                  <span>Provisioning Audited Profiles...</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>Create VeriHire Account</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-5 text-center">
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Already have an account?{' '}
              <Link to="/login" className="text-indigo-500 font-medium hover:underline">
                Sign In
              </Link>
            </p>
          </div>
        </GlassCard>
      </div>
    </div>
  );
}
