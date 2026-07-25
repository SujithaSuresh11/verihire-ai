import { useState, FormEvent, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Shield, CheckCircle, BarChart3, Users, Sparkles, Send,
  HelpCircle, Eye, ChevronDown, Award, Search, Compass, Cpu,
  Upload, Github, Clock, FileText
} from 'lucide-react';
import GlassCard from '../components/GlassCard';

export default function LandingPage() {
  const [contactForm, setContactForm] = useState({ name: '', email: '', company: '', message: '' });
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [activeFaq, setActiveFaq] = useState<number | null>(null);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash) {
      const targetId = hash.replace('#', '');
      const element = document.getElementById(targetId);
      if (element) {
        const timer = setTimeout(() => {
          element.scrollIntoView({ behavior: 'smooth' });
        }, 150);
        return () => clearTimeout(timer);
      }
    }
  }, []);

  const handleContactSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!contactForm.name || !contactForm.email || !contactForm.message) return;
    setFormSubmitted(true);
    setTimeout(() => {
      setContactForm({ name: '', email: '', company: '', message: '' });
      setFormSubmitted(false);
    }, 4000);
  };

  const faqs = [
    {
      q: "What does 'Evidence-Based' recruitment mean?",
      a: "VeriHire AI bypasses standard self-written resume lists. We analyze raw evidence, such as verified open-source repository contributions, actual microservice performance traces, and technical project logs. This means candidate claims are verified mathematically before an interview even begins."
    },
    {
      q: "How does the AI provide explainable match scores?",
      a: "Unlike 'black box' AI tools that output a simple match score, VeriHire AI details exactly why a candidate matched. It breaks down the evaluation into Technical Skills, Experience Relevance, and Cultural Alignment, and maps specific snippets of project evidence to justify each score percentage."
    },
    {
      q: "Is there built-in bias mitigation?",
      a: "Yes. VeriHire AI strips geographic locations, universities, names, genders, and age-related identifiers. The matching algorithm scores candidates purely on verified engineering outputs, establishing a fair, fully auditable hiring process."
    },
    {
      q: "Do I have to upload resumes?",
      a: "VeriHire AI focuses on code repository traces and direct skill auditing. While standard parsing is possible, we encourage candidates to connect their portfolios directly to let our algorithms construct transparent evidence matrices."
    }
  ];

  const features = [
    {
      icon: <Award className="w-6 h-6 text-emerald-500" />,
      title: "Evidence Extraction",
      desc: "Automatically extracts project evidence from verified contributions, checking commits, complexity, and styling logs."
    },
    {
      icon: <Cpu className="w-6 h-6 text-indigo-500" />,
      title: "Explainable AI Match",
      desc: "Provides clear prose justifications and score breakdowns instead of a single black-box matching percentage."
    },
    {
      icon: <Shield className="w-6 h-6 text-teal-500" />,
      title: "Bias-Mitigated Audit",
      desc: "Evaluates skills purely on technical evidence, stripping pedigree markers and candidate background demographics."
    },
    {
      icon: <BarChart3 className="w-6 h-6 text-amber-500" />,
      title: "Real-Time Skill Matrices",
      desc: "Generates beautiful visual confidence breakdowns across specialized stacks like React, Node, and Vector DBs."
    }
  ];

  return (
    <div className="bg-white dark:bg-slate-950 text-gray-800 dark:text-zinc-100 min-h-screen transition-colors duration-300">
      {/* Hero Section */}
      <section id="home" className="relative pt-12 pb-20 md:py-32 overflow-hidden bg-gradient-to-b from-indigo-50/20 via-transparent to-transparent dark:from-indigo-950/10 dark:via-transparent dark:to-transparent">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-[600px] pointer-events-none opacity-30 dark:opacity-20">
          <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/15 rounded-full blur-3xl"></div>
          <div className="absolute top-1/3 right-1/4 w-80 h-80 bg-cyan-500/15 rounded-full blur-3xl"></div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20 mb-6 text-xs font-semibold uppercase tracking-wider"
          >
            <Sparkles className="w-4.5 h-4.5 text-indigo-500" />
            <span>Evidence-Based Hiring v2.4</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-4xl sm:text-6xl font-extrabold tracking-tight text-gray-900 dark:text-white max-w-4xl mx-auto font-sans leading-[1.1]"
          >
            The Future of <br />
            <span className="bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent italic">
              Explainable AI
            </span>{' '}
            Hiring.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="mt-6 text-lg sm:text-xl text-gray-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed"
          >
            Eliminate hiring bias with VeriHire. Our AI explains every decision with hard evidence, giving your recruiters the transparency they need to build elite teams.
          </motion.p>

          {/* Quick Stats Banner inside glass */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="mt-10 max-w-4xl mx-auto"
          >
            <GlassCard className="grid grid-cols-2 md:grid-cols-4 gap-6 p-6">
              <div className="text-center">
                <p className="text-2xl sm:text-3xl font-extrabold text-emerald-500">97.4%</p>
                <p className="text-xs text-gray-500 dark:text-slate-400 uppercase tracking-widest mt-1 font-mono">Match Accuracy</p>
              </div>
              <div className="text-center border-l border-slate-200/50 dark:border-white/10">
                <p className="text-2xl sm:text-3xl font-extrabold text-indigo-500 dark:text-indigo-400">42 hrs</p>
                <p className="text-xs text-gray-500 dark:text-slate-400 uppercase tracking-widest mt-1 font-mono">Saved Per Role</p>
              </div>
              <div className="text-center border-l border-slate-200/50 dark:border-white/10">
                <p className="text-2xl sm:text-3xl font-extrabold text-cyan-500 dark:text-cyan-400">0.01</p>
                <p className="text-xs text-gray-500 dark:text-slate-400 uppercase tracking-widest mt-1 font-mono">Bias Coefficient</p>
              </div>
              <div className="text-center border-l border-slate-200/50 dark:border-white/10">
                <p className="text-2xl sm:text-3xl font-extrabold text-violet-500 dark:text-violet-400">2.8k+</p>
                <p className="text-xs text-gray-500 dark:text-slate-400 uppercase tracking-widest mt-1 font-mono">Audits Complete</p>
              </div>
            </GlassCard>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
            className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Link
              to="/signup"
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl text-base font-semibold text-white bg-indigo-600 hover:bg-indigo-500 shadow-xl shadow-indigo-500/20 hover:shadow-indigo-500/30 transition-all text-center cursor-pointer"
            >
              Sign Up As Candidate
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto px-8 py-3.5 rounded-2xl text-base font-semibold text-gray-800 dark:text-slate-200 bg-white/50 dark:bg-slate-900/60 border border-slate-200 dark:border-white/10 hover:bg-white dark:hover:bg-slate-900 transition-all text-center cursor-pointer"
            >
              Recruiter Demo Login
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Features Grid Section */}
      <section id="features" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-100 dark:border-white/5">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-indigo-500">
            Engine Capabilities
          </h2>
          <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
            SaaS Features Guided by Unbiased Math
          </p>
          <p className="mt-4 text-gray-500 dark:text-slate-400">
            VeriHire AI transforms engineering recruitment. Explore how our custom models check evidence logs and protect candidate pools against unconscious hiring bias.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {features.map((feat, idx) => (
            <GlassCard key={idx} hoverable className="p-6 flex flex-col justify-between">
              <div>
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-white/5 rounded-xl w-fit">
                  {feat.icon}
                </div>
                <h3 className="mt-5 text-lg font-bold text-gray-900 dark:text-white">
                  {feat.title}
                </h3>
                <p className="mt-2.5 text-xs text-gray-500 dark:text-slate-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Why Choose Section (Aesthetic Box Row) */}
      <section id="about" className="py-20 bg-slate-50/50 dark:bg-slate-900/10 border-t border-b border-slate-100 dark:border-white/5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-widest text-indigo-500">
                The Science of VeriHire AI
              </h2>
              <h3 className="mt-2 text-3xl font-bold text-gray-900 dark:text-white sm:text-4xl">
                Bypassing the Traditional Resume Inflation Loop
              </h3>
              <p className="mt-4 text-sm text-gray-500 dark:text-slate-400 leading-relaxed">
                Standard resumes are stuffed with keywords, boilerplate descriptions, and inflated years of experience. Standard AI screeners filter strictly for matching keywords, creating a race to the bottom where candidates configure code with LLMs just to bypass software filters.
              </p>
              <div className="mt-6 space-y-4">
                <div className="flex items-start">
                  <div className="flex-shrink-0 pt-0.5">
                    <CheckCircle className="w-5 h-5 text-indigo-500" />
                  </div>
                  <p className="ml-3 text-xs text-gray-600 dark:text-slate-300">
                    <strong className="font-semibold text-gray-900 dark:text-white">True Code Evidence Mapping:</strong> We scan repository commits to determine how much original complexity the candidate actually authored vs template forks.
                  </p>
                </div>
                <div className="flex items-start">
                  <div className="flex-shrink-0 pt-0.5">
                    <CheckCircle className="w-5 h-5 text-indigo-500" />
                  </div>
                  <p className="ml-3 text-xs text-gray-600 dark:text-slate-300">
                    <strong className="font-semibold text-gray-900 dark:text-white">Prose Justifications:</strong> Our models print the direct reasoning behind scores, helping recruiters understand candidates who didn't attend Ivy League schools.
                  </p>
                </div>
                <div className="flex items-start">
                  <div className="flex-shrink-0 pt-0.5">
                    <CheckCircle className="w-5 h-5 text-indigo-500" />
                  </div>
                  <p className="ml-3 text-xs text-gray-600 dark:text-slate-300">
                    <strong className="font-semibold text-gray-900 dark:text-white">Immutable Record Logging:</strong> Once evaluated, candidate skill milestones are logged securely to prevent duplicate auditing and resume adjustments.
                  </p>
                </div>
              </div>
            </div>

            {/* Simulated Interactive Mockup of Match Score */}
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/10 to-cyan-500/10 rounded-3xl blur-2xl transform rotate-3"></div>
              <GlassCard className="p-6 relative border-indigo-500/30">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-4">
                  <div>
                    <h4 className="font-bold text-sm text-gray-900 dark:text-white">Sophia Martinez</h4>
                    <p className="text-[11px] text-gray-400 dark:text-slate-500">Senior AI Integration Specialist</p>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-500 font-bold text-xs flex items-center space-x-1">
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Evidence Audited</span>
                  </div>
                </div>

                <div className="mt-5 space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-gray-500">Technical Skills Verification</span>
                      <span className="text-indigo-500 font-mono">97%</span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div className="bg-indigo-500 h-full rounded-full" style={{ width: '97%' }}></div>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-100 dark:border-white/5">
                    <p className="text-[10px] uppercase tracking-widest text-indigo-500 font-bold mb-1">
                      AI EVIDENCE EXTRACTED
                    </p>
                    <p className="text-xs text-gray-600 dark:text-slate-300 italic">
                      "Autonomously designed and deployed a RAG engine with 4k active queries. VeriHire audit confirmed 18 original production commits mapping correct vector database index structures."
                    </p>
                  </div>
                </div>
              </GlassCard>
            </div>
          </div>
        </div>
      </section>

      {/* The Main Workflow Section */}
      <section id="workflow" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-100 dark:border-white/5">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-indigo-500">
            System Workflow
          </h2>
          <p className="mt-2 text-3xl font-bold text-gray-900 dark:text-white sm:text-4xl">
            Verifiable Hiring Loop
          </p>
          <p className="mt-4 text-sm text-gray-500 dark:text-slate-400">
            Follow the complete candidate journey from initial submission to the final cryptographic verification check.
          </p>
        </div>

        <div className="relative">
          {/* Connecting Line for Timeline */}
          <div className="absolute left-1/2 top-0 bottom-0 w-0.5 bg-gradient-to-b from-indigo-500 via-cyan-400 to-indigo-500 -translate-x-1/2 hidden lg:block opacity-30"></div>

          <div className="space-y-12">
            {[
              {
                step: "01",
                title: "Resume Upload",
                desc: "Candidates upload their standard PDF resumes securely into the VeriHire ecosystem. The raw document acts as the initial reference model.",
                icon: <Upload className="w-5 h-5 text-indigo-500" />,
                align: "left",
              },
              {
                step: "02",
                title: "Resume Analysis",
                desc: "The Resume X-Ray parser dissects candidate profiles. It extracts structured skills, employment history, and education claims, listing them with initial evidence tags.",
                icon: <FileText className="w-5 h-5 text-cyan-500" />,
                align: "right",
              },
              {
                step: "03",
                title: "GitHub Verification (Optional)",
                desc: "Connect public code repositories to verify claims automatically. The analyzer scans commits, complexity, and coding styles to corroborate actual hands-on capability.",
                icon: <Github className="w-5 h-5 text-emerald-500" />,
                align: "left",
              },
              {
                step: "04",
                title: "Career Timeline Analysis",
                desc: "Generates an interactive, beautiful visual timeline that instantly runs sanity checks for overlapping milestones, concurrent employment, and date consistency.",
                icon: <Clock className="w-5 h-5 text-amber-500" />,
                align: "right",
              },
              {
                step: "05",
                title: "Secure Technical Assessment",
                desc: "A client-side interactive sandbox tracks candidate solutions. Integrity indicators monitor blur events, focus, and clipboard activity to score overall audit fidelity.",
                icon: <Shield className="w-5 h-5 text-rose-500" />,
                align: "left",
              },
              {
                step: "06",
                title: "Recruiter Dashboard",
                desc: "Recruiters view structured candidate cards, search by exact technical skills, compare overall scores, and deep-dive into detailed verification evidence.",
                icon: <BarChart3 className="w-5 h-5 text-violet-500" />,
                align: "right",
              },
              {
                step: "07",
                title: "Hiring Recommendation",
                desc: "Our automated recommendation engine evaluates claims, assessment integrity, and matching scores to output logical next-step decisions (e.g. Proceed to Offer, Schedule Round 2).",
                icon: <Sparkles className="w-5 h-5 text-teal-500" />,
                align: "left",
              }
            ].map((item, idx) => (
              <div key={idx} className={`flex flex-col lg:flex-row items-center justify-between gap-8 relative ${item.align === 'right' ? 'lg:flex-row-reverse' : ''}`}>
                {/* Visual Timeline Dot */}
                <div className="absolute left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-white dark:bg-slate-900 border border-indigo-500/30 flex items-center justify-center font-bold text-xs text-indigo-500 shadow-lg shadow-indigo-500/10 hidden lg:flex z-10">
                  {item.step}
                </div>

                <div className="w-full lg:w-[42%]">
                  <GlassCard hoverable className="p-6 border-slate-200/60 dark:border-white/5">
                    <div className="flex items-center space-x-3.5 mb-4">
                      <div className="p-2 bg-slate-50 dark:bg-slate-800 rounded-lg">
                        {item.icon}
                      </div>
                      <h3 className="font-bold text-base text-gray-900 dark:text-white font-sans">
                        {item.title}
                      </h3>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">
                      {item.desc}
                    </p>
                  </GlassCard>
                </div>
                {/* Empty element for symmetric desktop alignment */}
                <div className="hidden lg:block lg:w-[42%]"></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Accordion FAQ */}
      <section className="py-20 bg-slate-50/40 dark:bg-slate-900/10 border-t border-b border-slate-100 dark:border-white/5">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-12">
            <HelpCircle className="w-8 h-8 text-indigo-500 mx-auto mb-2" />
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => (
              <GlassCard
                key={idx}
                className="p-5 cursor-pointer border border-slate-200/60 dark:border-white/5"
                onClick={() => setActiveFaq(activeFaq === idx ? null : idx)}
              >
                <div className="flex justify-between items-center">
                  <h4 className="text-sm font-semibold text-gray-900 dark:text-slate-200">
                    {faq.q}
                  </h4>
                  <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${activeFaq === idx ? 'rotate-180' : ''}`} />
                </div>
                {activeFaq === idx && (
                  <p className="mt-3.5 text-xs text-gray-500 dark:text-slate-400 leading-relaxed border-t border-slate-100 dark:border-white/5 pt-3">
                    {faq.a}
                  </p>
                )}
              </GlassCard>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20 max-w-4xl mx-auto px-4 sm:px-6">
        <GlassCard className="p-8 border-indigo-500/20 shadow-xl relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl"></div>
          <div className="text-center mb-8 relative z-10">
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Speak with a Compliance Expert
            </h2>
            <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
              Interested in onboarding VeriHire AI? Drop us an inquiry below.
            </p>
          </div>

          {formSubmitted ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="p-6 bg-indigo-500/10 border border-indigo-500/20 rounded-2xl text-center text-indigo-600 dark:text-indigo-400"
            >
              <CheckCircle className="w-12 h-12 mx-auto mb-3" />
              <p className="font-bold text-sm">Inquiry Dispatched Successfully!</p>
              <p className="text-xs mt-1 text-indigo-500/80">
                A VeriHire AI representative will audit your credentials and reach out within 2 hours.
              </p>
            </motion.div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-4 relative z-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                    Your Name
                  </label>
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={e => setContactForm({ ...contactForm, name: e.target.value })}
                    placeholder="Sophia Martinez"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={e => setContactForm({ ...contactForm, email: e.target.value })}
                    placeholder="sophia@verihire.ai"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                  Company / Organization
                </label>
                <input
                  type="text"
                  value={contactForm.company}
                  onChange={e => setContactForm({ ...contactForm, company: e.target.value })}
                  placeholder="Optional"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-slate-400 mb-1">
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  value={contactForm.message}
                  onChange={e => setContactForm({ ...contactForm, message: e.target.value })}
                  placeholder="Tell us about your technical hiring bottlenecks..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/5 bg-white/50 dark:bg-slate-900/50 text-xs text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                ></textarea>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 shadow-lg shadow-indigo-500/15 cursor-pointer transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>Submit Inquiry</span>
              </button>
            </form>
          )}
        </GlassCard>
      </section>
    </div>
  );
}
