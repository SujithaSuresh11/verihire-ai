import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Key, ArrowLeft, Send, CheckCircle } from 'lucide-react';
import { auth } from '../firebase';
import GlassCard from '../components/GlassCard';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    setError(null);
    setStatus(null);

    try {
      const message = await auth.sendPasswordReset(email);
      setStatus(message);
    } catch (err: any) {
      setError(err.message || 'No account registered with this email address.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-white dark:bg-slate-950 py-12 transition-colors duration-300">
      <div className="absolute top-1/4 right-1/4 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 left-1/4 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-md z-10">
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
            Recover Security Password
          </h2>
          <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
            Provide your registered email to receive recovery instructions.
          </p>
        </div>

        <GlassCard className="p-6 border-slate-200 dark:border-white/5 shadow-2xl">
          {status ? (
            <div className="space-y-4 text-center">
              <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl text-indigo-600 dark:text-indigo-400 flex flex-col items-center justify-center">
                <CheckCircle className="w-10 h-10 mb-2" />
                <p className="text-xs font-semibold">{status}</p>
              </div>
              <Link
                to="/login"
                className="inline-flex items-center space-x-1.5 text-xs text-indigo-500 hover:underline pt-2 font-medium"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Authentication Screen</span>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-600 dark:text-rose-400">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                  Your Registered Email Address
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

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/50 text-white rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 cursor-pointer transition-colors shadow-lg shadow-indigo-500/10"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{loading ? 'Dispatching Reset Link...' : 'Dispatch Reset Instructions'}</span>
              </button>

              <div className="text-center pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center space-x-1 text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Sign In</span>
                </Link>
              </div>
            </form>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
