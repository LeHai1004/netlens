import type { ReactNode } from 'react';

export type BadgeTone =
  | 'neutral'
  | 'emerald'
  | 'amber'
  | 'red'
  | 'blue'
  | 'violet';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-line bg-white/[0.04] text-zinc-300',
  emerald: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
  amber: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
  red: 'border-red-500/25 bg-red-500/10 text-red-300',
  blue: 'border-blue-500/25 bg-blue-500/10 text-blue-300',
  violet: 'border-violet-400/30 bg-violet-500/10 text-violet-300',
};

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

export function Badge({
  tone = 'neutral',
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
