import React from 'react';
import { AlertCircle, CheckCircle2, Clock, HardDrive } from 'lucide-react';
import type { IntegrationConnectionState } from '../../models/ecosystem';
import { StatusBadge, type StatusTone } from './StatusBadge';

interface IntegrationStatusBannerProps {
  title: string;
  description: string;
  state: IntegrationConnectionState;
  stateLabel: string;
  hint?: string;
  className?: string;
}

const STATE_CONFIG: Record<
  IntegrationConnectionState,
  { tone: StatusTone; icon: React.ComponentType<{ className?: string }> }
> = {
  connected: { tone: 'success', icon: CheckCircle2 },
  local_fallback: { tone: 'warning', icon: HardDrive },
  not_configured: { tone: 'warning', icon: AlertCircle },
  planned: { tone: 'neutral', icon: Clock },
};

export function IntegrationStatusBanner({
  title,
  description,
  state,
  stateLabel,
  hint,
  className = '',
}: IntegrationStatusBannerProps) {
  const cfg = STATE_CONFIG[state];
  const Icon = cfg.icon;

  return (
    <div
      className={`rounded-xl border border-slate-200/80 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#091121]/70 p-3.5 flex items-start justify-between gap-3 ${className}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5" />
        <div className="min-w-0 space-y-0.5">
          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
            {description}
          </p>
          {hint && (
            <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 break-words">
              {hint}
            </p>
          )}
        </div>
      </div>
      <StatusBadge label={stateLabel} tone={cfg.tone} className="shrink-0" />
    </div>
  );
}
