'use client';

import { useEffect, useState } from 'react';
import { Check, Clipboard } from 'lucide-react';

interface CopyButtonProps {
  value: string;
  label: string;
  copiedLabel: string;
  unavailableLabel: string;
  className?: string;
}

export function CopyButton({
  value,
  label,
  copiedLabel,
  unavailableLabel,
  className = '',
}: CopyButtonProps) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const timer = window.setTimeout(() => setState('idle'), 1800);
    return () => window.clearTimeout(timer);
  }, [state]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState('ok');
    } catch {
      setState('fail');
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-line bg-[#16161a] px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800 ${className}`}
    >
      {state === 'ok' ? <Check className="size-3.5 text-emerald-400" /> : <Clipboard className="size-3.5" />}
      <span aria-live="polite">
        {state === 'ok'
          ? copiedLabel
          : state === 'fail'
            ? unavailableLabel
            : label}
      </span>
    </button>
  );
}
