import { ReactNode, Key } from 'react';
import { motion } from 'motion/react';

interface GlassCardProps {
  id?: string;
  key?: Key | any;
  children: ReactNode;
  className?: string;
  hoverable?: boolean;
  glow?: boolean;
  glowColor?: 'emerald' | 'indigo' | 'zinc';
  onClick?: () => void;
}

export default function GlassCard({
  id,
  children,
  className = '',
  hoverable = false,
  glow = false,
  glowColor = 'emerald',
  onClick
}: GlassCardProps) {
  const glowStyles = {
    emerald: 'after:bg-emerald-500/10 dark:after:bg-emerald-500/5',
    indigo: 'after:bg-indigo-500/10 dark:after:bg-indigo-500/5',
    zinc: 'after:bg-zinc-500/10 dark:after:bg-zinc-500/5'
  };

  const baseClasses = `
    relative overflow-hidden rounded-2xl
    bg-white/75 dark:bg-slate-900/40
    backdrop-blur-xl
    border border-slate-200/50 dark:border-white/5
    shadow-sm dark:shadow-2xl/10
    transition-all duration-300
    ${glow ? `after:absolute after:inset-0 after:z-[-1] after:blur-3xl ${glowStyles[glowColor]}` : ''}
    ${onClick ? 'cursor-pointer' : ''}
    ${className}
  `;

  if (hoverable) {
    return (
      <motion.div
        id={id}
        whileHover={{ y: -4, scale: 1.01 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onClick={onClick}
        className={`${baseClasses} hover:shadow-md hover:border-slate-300/80 dark:hover:border-white/10 hover:bg-white/85 dark:hover:bg-slate-900/60`}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <div id={id} onClick={onClick} className={baseClasses}>
      {children}
    </div>
  );
}
