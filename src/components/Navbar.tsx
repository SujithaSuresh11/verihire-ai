import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Menu, X, Shield, LogOut, User, LayoutDashboard, Database } from 'lucide-react';
import { auth } from '../firebase';
import { UserProfile } from '../types';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((currentUser) => {
      setUser(currentUser);
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    try {
      await auth.signOut();
      navigate('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const getDashboardPath = (role: string) => {
    if (role === 'admin') return '/admin';
    if (role === 'recruiter') return '/recruiter';
    return '/candidate';
  };

  const isActive = (path: string) => {
    return location.pathname === path;
  };

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    setIsOpen(false);
    const hash = path.split('#')[1];
    if (location.pathname === '/' || !hash) {
      if (hash) {
        e.preventDefault();
        const targetId = hash;
        const element = document.getElementById(targetId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth' });
        }
      } else {
        if (location.pathname === '/') {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }
    }
  };

  const navLinks = [
    { name: 'Home', path: '/' },
    { name: 'Features', path: '/#features' },
    { name: 'About', path: '/#about' },
    { name: 'Contact', path: '/#contact' },
  ];

  return (
    <nav className="sticky top-0 z-50 bg-white/70 dark:bg-slate-950/70 backdrop-blur-md border-b border-slate-200/50 dark:border-white/10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex-shrink-0 flex items-center">
            <Link to="/" className="flex items-center space-x-2.5">
              <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20">
                <div className="w-4 h-4 border-2 border-white rounded-sm transform rotate-45"></div>
              </div>
              <span className="font-sans font-bold text-xl tracking-tight bg-gradient-to-r from-gray-900 to-gray-700 dark:from-white dark:to-zinc-300 bg-clip-text text-transparent">
                VeriHire <span className="text-indigo-500">AI</span>
              </span>
            </Link>
          </div>

          {/* Desktop Navigation Links (Center with proper spacing) */}
          <div className="hidden md:flex flex-1 justify-center px-4">
            <div className="flex space-x-8">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  to={link.path}
                  onClick={(e) => handleNavClick(e, link.path)}
                  className={`text-sm font-medium transition-colors hover:text-indigo-500 cursor-pointer ${
                    isActive(link.path)
                      ? 'text-indigo-500'
                      : 'text-gray-600 dark:text-slate-350'
                  }`}
                >
                  {link.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Desktop Actions & Theme Toggle (Right) */}
          <div className="hidden md:flex items-center space-x-4">
            <ThemeToggle />

            {user ? (
              <div className="flex items-center space-x-3">
                <Link
                  to={getDashboardPath(user.role)}
                  className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 font-medium text-xs hover:bg-indigo-500/20 transition-all border border-indigo-500/20 cursor-pointer"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span className="capitalize">{user.role} Portal</span>
                </Link>

                <div className="relative group">
                  <button className="flex items-center space-x-1 focus:outline-none cursor-pointer">
                    <img
                      className="h-8 w-8 rounded-full border border-slate-200 dark:border-white/10 object-cover"
                      src={user.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`}
                      alt={user.displayName}
                    />
                  </button>
                  <div className="absolute right-0 mt-2 w-48 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 py-1 z-50">
                    <div className="px-4 py-2 border-b border-slate-100 dark:border-white/5">
                      <p className="text-sm font-medium text-gray-900 dark:text-slate-100 truncate">
                        {user.displayName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-slate-400 truncate">
                        {user.email}
                      </p>
                    </div>
                    <Link
                      to={getDashboardPath(user.role)}
                      className="flex items-center px-4 py-2 text-sm text-gray-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <User className="mr-2 w-4 h-4 text-slate-400" />
                      Dashboard
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="w-full flex items-center text-left px-4 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-slate-50 dark:hover:bg-rose-500/10 cursor-pointer"
                    >
                      <LogOut className="mr-2 w-4 h-4 text-rose-400" />
                      Sign Out
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center space-x-3">
                <Link
                  to="/login"
                  className="text-sm font-medium text-gray-600 dark:text-slate-350 hover:text-indigo-500 transition-colors cursor-pointer"
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  className="px-5 py-2 rounded-full text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 shadow-lg shadow-indigo-500/20 hover:shadow-indigo-500/30 transition-all cursor-pointer"
                >
                  Join Platform
                </Link>
              </div>
            )}
          </div>

          {/* Mobile menu button */}
          <div className="flex md:hidden items-center space-x-3">
            <ThemeToggle />
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="p-2 rounded-xl text-gray-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus:outline-none cursor-pointer"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isOpen && (
        <div className="md:hidden border-t border-slate-100 dark:border-white/10 bg-white/95 dark:bg-slate-950/95 backdrop-blur-lg">
          <div className="px-2 pt-2 pb-3 space-y-1 sm:px-3">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                to={link.path}
                onClick={(e) => handleNavClick(e, link.path)}
                className="block px-3 py-2.5 rounded-xl text-base font-medium text-gray-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80 cursor-pointer"
              >
                {link.name}
              </Link>
            ))}

            <div className="pt-4 pb-2 border-t border-slate-100 dark:border-white/10 px-3">
              {user ? (
                <div className="space-y-2">
                  <div className="flex items-center space-x-3 py-2">
                    <img
                      className="h-9 w-9 rounded-full object-cover border border-slate-200 dark:border-white/10"
                      src={user.avatarUrl || `https://api.dicebear.com/7.x/adventurer/svg?seed=${user.uid}`}
                      alt={user.displayName}
                    />
                    <div>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                        {user.displayName}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-slate-400 truncate">
                        {user.email}
                      </p>
                    </div>
                  </div>
                  <Link
                    to={getDashboardPath(user.role)}
                    onClick={() => setIsOpen(false)}
                    className="flex w-full items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 transition-all border border-indigo-500/20 cursor-pointer"
                  >
                    <LayoutDashboard className="w-4 h-4 mr-1.5" />
                    Enter {user.role.toUpperCase()} Portal
                  </Link>
                  <button
                    onClick={() => {
                      setIsOpen(false);
                      handleLogout();
                    }}
                    className="flex w-full items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium text-rose-600 bg-rose-500/10 hover:bg-rose-500/20 transition-all cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 mr-1.5" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/login"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 dark:text-slate-300 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-slate-800/50 cursor-pointer"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 cursor-pointer"
                  >
                    Get Started
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
