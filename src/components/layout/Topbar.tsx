'use client';

import { Activity, GitFork, Globe2, ShieldCheck } from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import type { Dictionary, Locale } from '@/lib/i18n';

interface TopbarProps {
  locale: Locale;
  onToggleLocale: () => void;
  dict: Dictionary;
}

export function Topbar({ locale, onToggleLocale, dict }: TopbarProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg border border-blue-400/30 bg-[#132448] text-blue-300 shadow-[0_0_18px_#3b82f626]">
            <ShieldCheck className="size-4" />
          </span>
          <span className="text-lg font-bold tracking-tight text-zinc-100">
            NetLens
          </span>
          <Badge tone="neutral" className="hidden sm:inline-flex">
            {dict.localBadge}
          </Badge>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge tone="emerald" className="hidden md:inline-flex">
            {dict.privacyPill}
          </Badge>

          <button
            type="button"
            onClick={onToggleLocale}
            aria-label="Toggle language EN/VI"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-2.5 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-600 hover:bg-zinc-800"
          >
            <Globe2 className="size-3.5 text-blue-400" />
            <span>{locale === 'en' ? 'EN' : 'VI'}</span>
          </button>
        </div>
      </div>

      <nav
        aria-label="Analyzer views"
        className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 pb-2 sm:px-6"
      >
        <button
          type="button"
          role="tab"
          aria-selected="true"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-200"
        >
          <ShieldCheck className="size-3.5" />
          {dict.tabs.import}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected="false"
          disabled
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-transparent px-3 py-1.5 text-xs font-medium text-zinc-500"
        >
          <Activity className="size-3.5" />
          {dict.tabs.waterfall}
          <Badge tone="neutral" className="text-[10px]">
            {dict.tabs.comingSoon}
          </Badge>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected="false"
          disabled
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-transparent px-3 py-1.5 text-xs font-medium text-zinc-500"
        >
          <GitFork className="size-3.5" />
          {dict.tabs.sql}
          <Badge tone="neutral" className="text-[10px]">
            {dict.tabs.comingSoon}
          </Badge>
        </button>
      </nav>
    </header>
  );
}
