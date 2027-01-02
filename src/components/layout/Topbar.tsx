'use client';

import Link from 'next/link';
import {
  Activity,
  GitFork,
  Globe2,
  Share2,
  ShieldCheck,
} from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { NetLensLogo } from '@/components/ui/NetLensLogo';
import type { Dictionary, Locale } from '@/lib/i18n';

export type WorkspaceMode = 'public' | 'live';
export type AnalyzerTab = 'import' | 'waterfall' | 'sql';

interface TopbarProps {
  locale: Locale;
  onToggleLocale: () => void;
  mode: WorkspaceMode;
  onSelectMode: (mode: WorkspaceMode) => void;
  activeTab: AnalyzerTab;
  onSelectTab: (tab: AnalyzerTab) => void;
  requestCount?: number;
  hasSqlPlan?: boolean;
  canShare?: boolean;
  onOpenShare?: () => void;
  dict: Dictionary;
}

export function Topbar({
  locale,
  onToggleLocale,
  mode,
  onSelectMode,
  activeTab,
  onSelectTab,
  requestCount = 0,
  hasSqlPlan = false,
  canShare = false,
  onOpenShare,
  dict,
}: TopbarProps) {
  const tabClass = (isActive: boolean) =>
    `inline-flex shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
      isActive
        ? 'border-blue-500/30 bg-blue-500/10 text-blue-200'
        : 'border-transparent text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
    }`;

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
            title="NetLens Home"
          >
            <NetLensLogo className="size-8 shrink-0 drop-shadow-[0_0_12px_rgba(59,130,246,0.28)]" />
            <span className="text-lg font-bold tracking-tight text-zinc-100">
              NetLens
            </span>
          </Link>
          <Badge tone="neutral" className="hidden sm:inline-flex">
            {dict.localBadge}
          </Badge>
        </div>

        <div
          role="group"
          aria-label="Workspace mode"
          className="flex items-center rounded-lg border border-line bg-[#121216] p-0.5"
        >
          <button
            type="button"
            aria-pressed={mode === 'public'}
            onClick={() => onSelectMode('public')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              mode === 'public'
                ? 'bg-[#24242b] text-white shadow-sm'
                : 'text-muted hover:text-zinc-200'
            }`}
          >
            <Globe2
              className={`size-3.5 ${mode === 'public' ? 'text-blue-300' : ''}`}
            />
            {dict.modes.public}
          </button>
          <button
            type="button"
            aria-pressed={mode === 'live'}
            onClick={() => onSelectMode('live')}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
              mode === 'live'
                ? 'bg-[#24242b] text-white shadow-sm'
                : 'text-muted hover:text-zinc-200'
            }`}
          >
            <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d39995]" />
            {dict.modes.live}
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <Badge tone="emerald" className="hidden lg:inline-flex">
            {dict.privacyPill}
          </Badge>

          {mode === 'public' && canShare && onOpenShare && (
            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/35 bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-500"
            >
              <Share2 className="size-3.5" />
              <span>{dict.share.button}</span>
            </button>
          )}

          <a
            href="https://github.com/LeHai1004/netlens"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="NetLens GitHub repository"
            title="GitHub"
            className="inline-flex size-8 items-center justify-center rounded-lg border border-line bg-panel text-zinc-300 transition-colors hover:border-zinc-600 hover:bg-zinc-800 hover:text-white"
          >
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
              className="size-4"
            >
              <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
            </svg>
          </a>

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

      {mode === 'public' && (
        <nav
          aria-label="Analyzer views"
          role="tablist"
          className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-4 pb-2 sm:px-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'import'}
            onClick={() => onSelectTab('import')}
            className={tabClass(activeTab === 'import')}
          >
            <ShieldCheck className="size-3.5" />
            {dict.tabs.import}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'waterfall'}
            onClick={() => onSelectTab('waterfall')}
            className={tabClass(activeTab === 'waterfall')}
          >
            <Activity className="size-3.5" />
            {dict.tabs.waterfall}
            {requestCount > 0 && (
              <Badge tone="blue" className="text-[10px]">
                {requestCount}
              </Badge>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sql'}
            onClick={() => onSelectTab('sql')}
            className={tabClass(activeTab === 'sql')}
          >
            <GitFork className="size-3.5" />
            {dict.tabs.sql}
            {hasSqlPlan && (
              <Badge tone="emerald" className="text-[10px]">
                SQL
              </Badge>
            )}
          </button>
        </nav>
      )}
    </header>
  );
}
