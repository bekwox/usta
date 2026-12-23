import React from 'react';

export type StatusTone =
  | 'neutral'
  | 'info'
  | 'success'
  | 'warning'
  | 'danger'
  | 'accent';

const TONE_CLASS: Record<StatusTone, string> = {
  neutral: 'text-slate-600 dark:text-slate-300 border-slate-300/70 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800/40',
  info: 'text-cyan-700 dark:text-cyan-300 border-cyan-500/30 bg-cyan-500/10',
  success: 'text-emerald-700 dark:text-emerald-300 border-emerald-500/30 bg-emerald-500/10',
  warning: 'text-amber-700 dark:text-amber-300 border-amber-500/30 bg-amber-500/10',
  danger: 'text-red-700 dark:text-red-300 border-red-500/30 bg-red-500/10',
  accent: 'text-[#9A7119] dark:text-[#E5C267] border-[#D4A843]/40 bg-[#D4A843]/12',
};

interface StatusBadgeProps {
  label: string;
  tone?: StatusTone;
  className?: string;
}

export function StatusBadge({
  label,
  tone = 'neutral',
  className = '',
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium whitespace-nowrap ${TONE_CLASS[tone]} ${className}`}
    >
      {label}
    </span>
  );
}
