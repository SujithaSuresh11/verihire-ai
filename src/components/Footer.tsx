import { Link } from 'react-router-dom';
import { Shield, Github, Linkedin, Twitter } from 'lucide-react';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-gray-50 dark:bg-slate-950 border-t border-slate-200/50 dark:border-white/10 pt-16 pb-8 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-12">
          {/* Brand Col */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center space-x-2">
              <div className="w-7 h-7 bg-indigo-500 rounded-lg flex items-center justify-center text-white">
                <div className="w-3.5 h-3.5 border border-white rounded-sm transform rotate-45"></div>
              </div>
              <span className="font-sans font-bold text-lg tracking-tight text-gray-900 dark:text-white">
                VeriHire <span className="text-indigo-500">AI</span>
              </span>
            </Link>
            <p className="text-xs text-gray-500 dark:text-slate-400 leading-relaxed">
              Evidence-Based Explainable AI Hiring Platform. Eliminating resume noise, verifying genuine code contributions, and building objective, unbiased hiring pathways.
            </p>
            <div className="flex space-x-3.5 pt-2">
              <a href="#" className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-white/5 text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 hover:border-indigo-500/30 transition-colors">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="#" className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-white/5 text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 hover:border-indigo-500/30 transition-colors">
                <Linkedin className="w-4 h-4" />
              </a>
              <a href="#" className="p-2 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-white/5 text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 hover:border-indigo-500/30 transition-colors">
                <Github className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Nav Col 1 */}
          <div>
            <h3 className="text-xs font-semibold text-gray-900 dark:text-slate-200 uppercase tracking-widest mb-4">
              Platform & Tech
            </h3>
            <ul className="space-y-2.5">
              <li>
                <Link to="/#features" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  Evidence Verification
                </Link>
              </li>
              <li>
                <Link to="/#features" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  Explainable AI Engines
                </Link>
              </li>
              <li>
                <Link to="/#about" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  Bias Mitigation Audits
                </Link>
              </li>
            </ul>
          </div>

          {/* Nav Col 2 */}
          <div>
            <h3 className="text-xs font-semibold text-gray-900 dark:text-slate-200 uppercase tracking-widest mb-4">
              Resources & Security
            </h3>
            <ul className="space-y-2.5">
              <li>
                <a href="#" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  System Architecture Whitepaper
                </a>
              </li>
              <li>
                <a href="#" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  Compliance and GDPR Audits
                </a>
              </li>
              <li>
                <a href="#" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  SaaS Status Center
                </a>
              </li>
              <li>
                <a href="#" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  Developer Documentation
                </a>
              </li>
            </ul>
          </div>

          {/* Nav Col 3 */}
          <div>
            <h3 className="text-xs font-semibold text-gray-900 dark:text-slate-200 uppercase tracking-widest mb-4">
              Enterprise Legal
            </h3>
            <ul className="space-y-2.5">
              <li>
                <a href="#" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="#" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  Terms of Use
                </a>
              </li>
              <li>
                <a href="#" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  SOC2 Compliance Logs
                </a>
              </li>
              <li>
                <a href="#" className="text-xs text-gray-500 dark:text-slate-400 hover:text-indigo-500 dark:hover:text-indigo-400 transition-colors">
                  Contact Support Line
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Area */}
        <div className="border-t border-slate-200/50 dark:border-white/10 pt-8 mt-4 flex flex-col sm:flex-row items-center justify-between">
          <p className="text-xs text-gray-400 dark:text-slate-500">
            &copy; {currentYear} VeriHire AI Inc. All rights reserved. Made under compliance for evidence audits.
          </p>
          <div className="flex items-center space-x-1.5 mt-4 sm:mt-0">
            <span className="text-emerald-400 flex items-center text-xs">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full mr-1.5 shadow-[0_0_6px_#10b981] animate-pulse"></span>
              ALL SYSTEMS OPERATIONAL
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
