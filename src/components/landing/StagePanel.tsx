'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  GitFork,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';

import { CopyButton } from '@/components/ui/CopyButton';
import type { ChapterId, LandingCopy } from './landing-copy';

type PreviewDialect = 'postgresql' | 'sqlserver' | 'mysql' | 'sqlite';

const GITHUB_URL = 'https://github.com/LeHai1004/netlens';

const CHAPTER_ORDER: readonly ChapterId[] = [
  'hero',
  'privacy',
  'waterfall',
  'sql',
  'start',
];

const REDACTION_ROWS = [
  {
    field: 'authorization',
    raw: 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
    redacted: '<REDACTED_JWT>',
    ruleKey: 'jwt' as const,
  },
  {
    field: 'cookie',
    raw: 'session_id=demo_sess_987654; csrf=112233',
    redacted: '<REDACTED_COOKIE>',
    ruleKey: 'cookie' as const,
  },
  {
    field: 'route',
    raw: '/orders?page=1&token=demo_tok_abc123',
    redacted: '/orders?page=1&token=<REDACTED_QUERY>',
    ruleKey: 'query' as const,
  },
  {
    field: 'x-api-key',
    raw: 'sk_live_demo_000000000000000000',
    redacted: '<REDACTED_API_KEY>',
    ruleKey: 'apiKey' as const,
  },
] as const;

const WATERFALL_ROWS = [
  {
    method: 'GET',
    route: '/orders?page=1&token=<REDACTED_QUERY>',
    duration: '1,240 ms',
    offsetPct: 0,
    widthPct: 86,
    tone: 'critical' as const,
    flagKey: 'nPlusOne' as const,
  },
  {
    method: 'GET',
    route: '/api/products/export?format=json',
    duration: '490 ms',
    offsetPct: 18,
    widthPct: 42,
    tone: 'warning' as const,
    flagKey: 'heavyPayload' as const,
  },
  {
    method: 'POST',
    route: '/api/analytics (x3)',
    duration: '85 ms',
    offsetPct: 46,
    widthPct: 20,
    tone: 'warning' as const,
    flagKey: 'duplicate' as const,
  },
  {
    method: 'GET',
    route: '/api/health',
    duration: '42 ms',
    offsetPct: 12,
    widthPct: 10,
    tone: 'good' as const,
    flagKey: 'healthy' as const,
  },
] as const;

const SQL_DIALECTS: Record<
  PreviewDialect,
  {
    label: string;
    root: string;
    scanNode: string;
    indexNode: string;
    metric: string;
    cmd: string;
  }
> = {
  postgresql: {
    label: 'PostgreSQL',
    root: 'Hash Join',
    scanNode: 'Seq Scan on orders',
    indexNode: 'Index Scan on users',
    metric: '1,090.4 ms · 48,200 rows',
    cmd: 'EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT ...;',
  },
  sqlserver: {
    label: 'SQL Server',
    root: 'Hash Match (Inner Join)',
    scanNode: 'Clustered Index Scan on dbo.Orders',
    indexNode: 'Index Seek on dbo.Users',
    metric: '842.0 ms · 52,140 rows read',
    cmd: 'SET STATISTICS XML ON; SELECT ...;',
  },
  mysql: {
    label: 'MySQL',
    root: 'Nested Loop',
    scanNode: 'Full Table Scan (ALL) on orders',
    indexNode: 'Index Lookup (eq_ref) on users',
    metric: 'cost 4,820.5 · 48,200 rows',
    cmd: 'EXPLAIN FORMAT=JSON SELECT ...;',
  },
  sqlite: {
    label: 'SQLite',
    root: 'QUERY PLAN',
    scanNode: 'Full Table Scan (SQLite) on tasks',
    indexNode: 'Index Search on projects',
    metric: 'Strategy plan · Full scan flagged',
    cmd: 'EXPLAIN QUERY PLAN SELECT ...;',
  },
};

const LIVE_STACKS = [
  'ASP.NET Core + EF Core',
  'Next.js',
  'Express',
  'FastAPI',
  'Flask',
  'Spring Boot',
] as const;

const COLLECTOR_CMD =
  'git clone https://github.com/LeHai1004/netlens.git && cd netlens && npm install && npm run collector';

const CARD_SURFACE_CLASS =
  'relative h-fit w-full rounded-3xl border border-white/12 bg-[#0b0e17]/88 p-5 shadow-[0_24px_80px_-12px_rgba(0,0,0,0.75)] backdrop-blur-md sm:p-6 [transform:translateZ(0)]';

function TopSpecularHighlight() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-7 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
    />
  );
}

interface StagePanelProps {
  activeChapter: ChapterId;
  copy: LandingCopy['stage'];
  singleMode?: boolean;
}

export function StagePanel({
  activeChapter,
  copy,
  singleMode = false,
}: StagePanelProps) {
  const [showRaw, setShowRaw] = useState(false);
  const [dialect, setDialect] = useState<PreviewDialect>('postgresql');

  const activeSql = SQL_DIALECTS[dialect];
  const activeIdx = CHAPTER_ORDER.indexOf(activeChapter);

  const isChapterActive = (id: ChapterId) =>
    singleMode || activeChapter === id;

  const getLayerClass = (id: ChapterId) => {
    if (singleMode) {
      return activeChapter === id ? 'relative my-3 h-fit w-full' : 'hidden';
    }
    const idx = CHAPTER_ORDER.indexOf(id);
    if (idx === activeIdx) {
      return 'nl-stage-layer relative z-10 col-start-1 row-start-1 my-auto h-fit w-full pointer-events-auto opacity-100 translate-y-0 scale-100';
    }
    if (idx < activeIdx) {
      return 'nl-stage-layer relative col-start-1 row-start-1 my-auto h-fit w-full pointer-events-none opacity-0 -translate-y-8 scale-[0.98]';
    }
    return 'nl-stage-layer relative col-start-1 row-start-1 my-auto h-fit w-full pointer-events-none opacity-0 translate-y-8 scale-[0.96]';
  };

  const getBadgeStateClass = (id: ChapterId, offset: 'top' | 'bottom') => {
    if (singleMode) {
      return 'opacity-100 translate-y-0 scale-100';
    }
    const idx = CHAPTER_ORDER.indexOf(id);
    if (idx === activeIdx) {
      return 'opacity-100 translate-y-0 scale-100';
    }
    if (idx < activeIdx) {
      return 'opacity-0 -translate-y-4 scale-95';
    }
    return offset === 'top'
      ? 'opacity-0 translate-y-4 scale-95'
      : 'opacity-0 translate-y-5 scale-95';
  };

  const heroActive = isChapterActive('hero');
  const privacyActive = isChapterActive('privacy');
  const waterfallActive = isChapterActive('waterfall');
  const sqlActive = isChapterActive('sql');
  const startActive = isChapterActive('start');

  return (
    <div className="relative flex w-full items-center justify-center py-4">
      <div className={singleMode ? 'w-full' : 'relative grid w-full items-center'}>
        {/* Chapter 0: Hero Overview Floating Card */}
        <div
          aria-hidden={!heroActive}
          className={getLayerClass('hero')}
        >
          {/* Floating accent badge: top-right */}
          <div
            style={{ transitionDelay: heroActive ? '90ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -top-3.5 right-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-[#091512]/95 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300 shadow-[0_12px_30px_rgba(0,0,0,0.65)] ${getBadgeStateClass('hero', 'top')}`}
          >
            <span className="size-1.5 rounded-full bg-emerald-400" />
            <span>{copy.hero.badge}</span>
          </div>

          {/* Floating accent badge: bottom-left */}
          <div
            style={{ transitionDelay: heroActive ? '140ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -bottom-3.5 left-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-[#0b1322]/95 px-3 py-1 font-mono text-[11px] font-medium text-sky-200 shadow-[0_12px_30px_rgba(0,0,0,0.65)] sm:-left-3 ${getBadgeStateClass('hero', 'bottom')}`}
          >
            <Lock className="size-3 text-emerald-400" aria-hidden="true" />
            <span>
              {copy.hero.metrics[0].label}: {copy.hero.metrics[0].value}
            </span>
          </div>

          <div className={CARD_SURFACE_CLASS}>
            <TopSpecularHighlight />

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
              <span className="font-mono text-xs text-zinc-200">
                {copy.hero.panelTitle}
              </span>
              <span className="font-mono text-[11px] text-zinc-400">
                Local-First
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              {copy.hero.metrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-2xl border border-white/8 bg-white/[0.03] p-3.5"
                >
                  <p className="text-[11px] text-zinc-400">{metric.label}</p>
                  <p
                    className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                      metric.tone === 'emerald'
                        ? 'text-emerald-300'
                        : metric.tone === 'blue'
                          ? 'text-sky-300'
                          : metric.tone === 'amber'
                            ? 'text-amber-300'
                            : 'text-red-300'
                    }`}
                  >
                    {metric.value}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-white/8 bg-black/40 p-3.5 font-mono text-xs">
              <div className="flex items-center justify-between gap-2 text-zinc-300">
                <span className="truncate">
                  GET /orders?token=&lt;REDACTED_QUERY&gt;
                </span>
                <span className="shrink-0 text-red-300">1,240ms · N+1</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className={`nl-waterfall-bar h-full w-[86%] rounded-full bg-red-400 ${
                    heroActive ? 'is-active' : ''
                  }`}
                />
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 text-zinc-400">
                <span className="truncate">Seq Scan on orders (PostgreSQL)</span>
                <span className="shrink-0 text-amber-300">
                  Est 120 vs 48,200
                </span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <span className="text-zinc-400">{copy.hero.previewLabel}</span>
              <Link
                href="/app"
                tabIndex={!heroActive ? -1 : 0}
                className="inline-flex items-center gap-1.5 font-medium text-sky-300 transition-colors hover:text-sky-200"
              >
                <span>{copy.hero.openSampleCta}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Chapter 1: Privacy Redaction Floating Card (with staggered row reveal) */}
        <div
          aria-hidden={!privacyActive}
          className={getLayerClass('privacy')}
        >
          {/* Floating accent badge: top-left */}
          <div
            style={{ transitionDelay: privacyActive ? '90ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -top-3.5 left-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-[#091512]/95 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300 shadow-[0_12px_30px_rgba(0,0,0,0.65)] sm:-left-3 ${getBadgeStateClass('privacy', 'top')}`}
          >
            <Lock className="size-3 text-emerald-400" aria-hidden="true" />
            <span>{copy.privacy.devtoolsProof}</span>
          </div>

          {/* Floating accent badge: bottom-right */}
          <div
            style={{ transitionDelay: privacyActive ? '140ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -bottom-3.5 right-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-[#0b1322]/95 px-3 py-1 font-mono text-[11px] font-medium text-sky-200 shadow-[0_12px_30px_rgba(0,0,0,0.65)] sm:-right-2 ${getBadgeStateClass('privacy', 'bottom')}`}
          >
            <ShieldCheck className="size-3 text-sky-300" aria-hidden="true" />
            <span>
              {copy.hero.metrics[1].label}: {copy.hero.metrics[1].value}
            </span>
          </div>

          <div className={CARD_SURFACE_CLASS}>
            <TopSpecularHighlight />

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5 pt-1">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <ShieldCheck
                  className="size-4 text-emerald-400"
                  aria-hidden="true"
                />
                {copy.privacy.panelTitle}
              </span>

              <div className="inline-flex rounded-full border border-white/10 bg-black/45 p-0.5 text-xs">
                <button
                  type="button"
                  aria-pressed={showRaw}
                  tabIndex={!privacyActive ? -1 : 0}
                  onClick={() => setShowRaw(true)}
                  className={`rounded-full px-3 py-1 font-medium transition-colors ${
                    showRaw
                      ? 'bg-red-500/20 text-red-200'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {copy.privacy.toggleRaw}
                </button>
                <button
                  type="button"
                  aria-pressed={!showRaw}
                  tabIndex={!privacyActive ? -1 : 0}
                  onClick={() => setShowRaw(false)}
                  className={`rounded-full px-3 py-1 font-medium transition-colors ${
                    !showRaw
                      ? 'bg-emerald-500/20 text-emerald-200'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {copy.privacy.toggleRedacted}
                </button>
              </div>
            </div>

            <div className="mt-4 divide-y divide-white/8 overflow-hidden rounded-2xl border border-white/8 bg-black/40 font-mono text-xs">
              {REDACTION_ROWS.map((row, idx) => (
                <div
                  key={row.field}
                  style={{
                    transitionDelay: privacyActive ? `${idx * 60}ms` : '0ms',
                  }}
                  className={`nl-stagger-row flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${
                    privacyActive ? 'is-active' : ''
                  }`}
                >
                  <span className="shrink-0 text-zinc-400">{row.field}</span>
                  <span
                    className={`min-w-0 truncate transition-colors duration-200 ${
                      showRaw ? 'text-red-300' : 'text-emerald-300'
                    }`}
                  >
                    {showRaw ? row.raw : row.redacted}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2 pb-0.5 text-xs">
              <a
                href={`${GITHUB_URL}/blob/main/src/lib/core/redactor.ts`}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={!privacyActive ? -1 : 0}
                className="inline-flex items-center gap-1 font-medium text-sky-300 transition-colors hover:text-sky-200"
              >
                <span>{copy.privacy.auditLink}</span>
                <ExternalLink className="size-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        {/* Chapter 2: HTTP Waterfall & 99.6% Compression Floating Card */}
        <div
          aria-hidden={!waterfallActive}
          className={getLayerClass('waterfall')}
        >
          {/* Floating accent badge: top-right */}
          <div
            style={{ transitionDelay: waterfallActive ? '90ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -top-3.5 right-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-[#091512]/95 px-3 py-1 font-mono text-[11px] font-semibold text-emerald-300 shadow-[0_12px_30px_rgba(0,0,0,0.65)] sm:-right-2 ${getBadgeStateClass('waterfall', 'top')}`}
          >
            <Sparkles className="size-3 text-emerald-400" aria-hidden="true" />
            <span>{copy.waterfall.reductionBadge}</span>
          </div>

          {/* Floating accent badge: bottom-left */}
          <div
            style={{ transitionDelay: waterfallActive ? '140ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -bottom-3.5 left-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-red-400/35 bg-[#1b0e13]/95 px-3 py-1 font-mono text-[11px] font-medium text-red-200 shadow-[0_12px_30px_rgba(0,0,0,0.65)] sm:-left-3 ${getBadgeStateClass('waterfall', 'bottom')}`}
          >
            <ShieldAlert className="size-3 text-red-400" aria-hidden="true" />
            <span>{copy.waterfall.flags.nPlusOne}</span>
          </div>

          <div className={CARD_SURFACE_CLASS}>
            <TopSpecularHighlight />

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <Activity className="size-4 text-sky-400" aria-hidden="true" />
                {copy.waterfall.panelTitle}
              </span>
              <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                {copy.waterfall.stat}
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {WATERFALL_ROWS.map((row, idx) => (
                <div
                  key={row.route}
                  className="rounded-xl border border-white/8 bg-black/40 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-xs">
                    <span className="min-w-0 truncate text-zinc-200">
                      <span className="mr-1.5 text-[11px] font-semibold text-sky-300">
                        {row.method}
                      </span>
                      {row.route}
                    </span>
                    <span
                      className={`shrink-0 text-[11px] ${
                        row.tone === 'critical'
                          ? 'text-red-300'
                          : row.tone === 'warning'
                            ? 'text-amber-300'
                            : 'text-emerald-300'
                      }`}
                    >
                      {copy.waterfall.flags[row.flagKey]}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                      <span
                        style={{
                          left: `${row.offsetPct}%`,
                          width: `${row.widthPct}%`,
                          transitionDelay: waterfallActive
                            ? `${80 + idx * 65}ms`
                            : '0ms',
                        }}
                        className={`nl-waterfall-bar absolute inset-y-0 origin-left rounded-full ${
                          waterfallActive ? 'is-active' : ''
                        } ${
                          row.tone === 'critical'
                            ? 'bg-red-400'
                            : row.tone === 'warning'
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                        }`}
                      />
                    </div>
                    <span className="w-16 text-right font-mono text-[11px] text-zinc-300 tabular-nums">
                      {row.duration}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-zinc-300">
                  {copy.waterfall.compressionLabel}
                </span>
                <span className="font-mono text-[11px] font-semibold text-emerald-300">
                  {copy.waterfall.reductionBadge}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className="text-zinc-400">{copy.waterfall.rawTokens}</span>
                <span className="text-emerald-300">
                  {copy.waterfall.compactTokens}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Chapter 3: Interactive 4-DB SQL Tree Floating Card */}
        <div
          aria-hidden={!sqlActive}
          className={getLayerClass('sql')}
        >
          {/* Floating accent badge: top-left */}
          <div
            style={{ transitionDelay: sqlActive ? '90ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -top-3.5 left-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-red-400/35 bg-[#1b0e13]/95 px-3 py-1 font-mono text-[11px] font-medium text-red-200 shadow-[0_12px_30px_rgba(0,0,0,0.65)] sm:-left-3 ${getBadgeStateClass('sql', 'top')}`}
          >
            <ShieldAlert className="size-3 text-red-400" aria-hidden="true" />
            <span>{copy.sql.bottleneckTag}</span>
          </div>

          {/* Floating accent badge: bottom-left */}
          <div
            style={{ transitionDelay: sqlActive ? '140ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -bottom-3.5 left-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-[#091512]/95 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300 shadow-[0_12px_30px_rgba(0,0,0,0.65)] sm:-left-3 ${getBadgeStateClass('sql', 'bottom')}`}
          >
            <CheckCircle2
              className="size-3 text-emerald-400"
              aria-hidden="true"
            />
            <span>4 SQL Engines · {copy.sql.indexedTag}</span>
          </div>

          <div className={CARD_SURFACE_CLASS}>
            <TopSpecularHighlight />

            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5 pt-1">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <GitFork className="size-4 text-sky-400" aria-hidden="true" />
                {copy.sql.panelTitle}
              </span>

              <div className="flex flex-wrap items-center gap-1">
                {(
                  ['postgresql', 'sqlserver', 'mysql', 'sqlite'] as const
                ).map((id) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={dialect === id}
                    tabIndex={!sqlActive ? -1 : 0}
                    onClick={() => setDialect(id)}
                    className={`rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors ${
                      dialect === id
                        ? 'border-sky-400/50 bg-sky-400/15 text-sky-200'
                        : 'border-white/10 bg-black/40 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {SQL_DIALECTS[id].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex flex-col items-center rounded-2xl border border-white/8 bg-black/40 px-4 py-4">
              <div className="w-full max-w-[240px] rounded-xl border border-sky-400/35 bg-[#121c30] px-3.5 py-2 text-center font-mono text-xs font-semibold text-zinc-100">
                {activeSql.root}
              </div>

              <svg
                viewBox="0 0 320 26"
                className="h-6 w-full max-w-sm"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M 160 0 V 12 H 74 V 26"
                  stroke="#f87171"
                  strokeWidth="1.8"
                />
                <path
                  d="M 160 12 H 246 V 26"
                  stroke="#526585"
                  strokeWidth="1.5"
                />
              </svg>

              <div className="grid w-full gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-red-400/50 bg-[#1c1216] p-3">
                  <span className="inline-flex rounded-full bg-red-500/20 px-2 py-0.5 font-mono text-[10px] font-medium text-red-200">
                    {copy.sql.bottleneckTag}
                  </span>
                  <p className="mt-1.5 font-mono text-xs font-semibold text-zinc-100">
                    {activeSql.scanNode}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-red-200/85 tabular-nums">
                    {activeSql.metric}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-400/40 bg-[#0f1b17] p-3">
                  <span className="inline-flex rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-200">
                    {copy.sql.indexedTag}
                  </span>
                  <p className="mt-1.5 font-mono text-xs font-semibold text-zinc-100">
                    {activeSql.indexNode}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-emerald-200/85 tabular-nums">
                    {copy.sql.mismatchNote}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3.5 py-2.5">
              <code className="min-w-0 truncate font-mono text-[11px] text-zinc-300">
                {activeSql.cmd}
              </code>
              <CopyButton
                value={activeSql.cmd}
                label={copy.sql.copyCmdLabel}
                copiedLabel={copy.sql.copiedLabel}
                unavailableLabel={copy.sql.copyUnavailable}
              />
            </div>

            <div className="mt-3 flex justify-end pb-0.5">
              <Link
                href="/app?tab=sql"
                tabIndex={!sqlActive ? -1 : 0}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 transition-colors hover:text-sky-200"
              >
                <span>{copy.sql.openSqlCta}</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Chapter 4: Get Started / Web App + Local Collector Floating Card */}
        <div
          aria-hidden={!startActive}
          className={getLayerClass('start')}
        >
          {/* Floating accent badge: top-right */}
          <div
            style={{ transitionDelay: startActive ? '90ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -top-3.5 right-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-[#091512]/95 px-3 py-1 font-mono text-[11px] font-medium text-emerald-300 shadow-[0_12px_30px_rgba(0,0,0,0.65)] sm:-right-2 ${getBadgeStateClass('start', 'top')}`}
          >
            <Radio className="size-3 text-emerald-400" aria-hidden="true" />
            <span>127.0.0.1:3001</span>
          </div>

          {/* Floating accent badge: bottom-left */}
          <div
            style={{ transitionDelay: startActive ? '140ms' : '0ms' }}
            className={`nl-float-badge pointer-events-none absolute -bottom-3.5 left-5 z-20 inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-[#0b1322]/95 px-3 py-1 font-mono text-[11px] font-medium text-sky-200 shadow-[0_12px_30px_rgba(0,0,0,0.65)] sm:-left-3 ${getBadgeStateClass('start', 'bottom')}`}
          >
            <CheckCircle2 className="size-3 text-sky-300" aria-hidden="true" />
            <span>Zero-Auth · MIT</span>
          </div>

          <div className={CARD_SURFACE_CLASS}>
            <TopSpecularHighlight />

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3.5">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-100">
                <Terminal
                  className="size-4 text-emerald-400"
                  aria-hidden="true"
                />
                {copy.start.panelTitle}
              </span>
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="max-w-sm space-y-1">
                    <p className="text-sm font-semibold text-zinc-50">
                      {copy.start.webTitle}
                    </p>
                    <p className="text-xs leading-relaxed text-zinc-300">
                      {copy.start.webDesc}
                    </p>
                  </div>
                  <Link
                    href="/app"
                    tabIndex={!startActive ? -1 : 0}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
                  >
                    <span>{copy.start.webCta}</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="rounded-2xl border border-white/10 bg-black/40 p-4">
                <p className="text-sm font-semibold text-zinc-100">
                  {copy.start.localTitle}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  {copy.start.localDesc}
                </p>

                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/60 px-3 py-2 font-mono text-[11px]">
                  <code className="min-w-0 truncate text-emerald-300">
                    $ npm run collector
                  </code>
                  <CopyButton
                    value={COLLECTOR_CMD}
                    label={copy.start.copyLabel}
                    copiedLabel={copy.start.copiedLabel}
                    unavailableLabel={copy.start.copyUnavailable}
                  />
                </div>

                <div className="mt-3 space-y-1.5">
                  <p className="text-[11px] text-zinc-400">
                    {copy.start.stacksLabel}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {LIVE_STACKS.map((stack) => (
                      <span
                        key={stack}
                        className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] text-zinc-200"
                      >
                        {stack}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3 pt-1">
                  <Link
                    href="/app?mode=live"
                    tabIndex={!startActive ? -1 : 0}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-300 transition-colors hover:text-sky-200"
                  >
                    <span>{copy.start.liveCta}</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
