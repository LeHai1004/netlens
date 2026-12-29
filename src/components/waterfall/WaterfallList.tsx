'use client';

import { Activity, Search } from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import type { Finding, TraceSpan } from '@/lib/core/types';
import type { Dictionary } from '@/lib/i18n';

import {
  formatDuration,
  type SpanHealth,
  type WaterfallFilter,
} from './helpers';

export interface EnrichedSpan {
  span: TraceSpan;
  findings: Finding[];
  health: SpanHealth;
}

interface WaterfallListProps {
  items: EnrichedSpan[];
  totalCount: number;
  minStartMs: number;
  totalLoadMs: number;
  selectedId: string | null;
  filter: WaterfallFilter;
  filterCounts: Record<WaterfallFilter, number>;
  search: string;
  onSelect: (id: string) => void;
  onFilterChange: (filter: WaterfallFilter) => void;
  onSearchChange: (value: string) => void;
  dict: Dictionary;
}

const FILTER_KEYS: WaterfallFilter[] = [
  'all',
  'issues',
  'slow',
  'duplicate',
  'heavy',
  'good',
];

const BAR_COLORS: Record<SpanHealth, string> = {
  good: 'bg-emerald-400',
  warning: 'bg-amber-400',
  critical: 'bg-red-400',
};

const HEALTH_TONE: Record<SpanHealth, 'emerald' | 'amber' | 'red'> = {
  good: 'emerald',
  warning: 'amber',
  critical: 'red',
};

export function WaterfallList({
  items,
  totalCount,
  minStartMs,
  totalLoadMs,
  selectedId,
  filter,
  filterCounts,
  search,
  onSelect,
  onFilterChange,
  onSearchChange,
  dict,
}: WaterfallListProps) {
  const timelineSpan = Math.max(1, totalLoadMs);

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4">
        <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-100">
          <Activity className="size-4 text-blue-300" />
          {dict.waterfall.listTitle}
        </h2>

        <label className="flex items-center gap-2 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs text-muted">
          <Search className="size-3.5 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={dict.waterfall.searchPlaceholder}
            aria-label={dict.waterfall.searchPlaceholder}
            className="w-44 bg-transparent text-zinc-100 outline-none placeholder:text-muted"
          />
        </label>
      </div>

      <div className="flex flex-wrap gap-1.5 px-4 py-3">
        {FILTER_KEYS.map((key) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => onFilterChange(key)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                active
                  ? 'border-blue-500/35 bg-blue-500/15 text-blue-200'
                  : 'border-transparent bg-canvas text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {dict.waterfall.filters[key]} ({filterCounts[key]})
            </button>
          );
        })}
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[620px]">
          <div className="grid grid-cols-[minmax(250px,1.2fr)_minmax(0,1fr)_82px] items-center border-y border-line bg-canvas px-4 py-2 text-xs text-muted">
            <span>{dict.waterfall.colRequest}</span>
            <div className="flex justify-between font-mono text-[11px]">
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => (
                <span key={ratio}>{Math.round(totalLoadMs * ratio)}ms</span>
              ))}
            </div>
            <span className="text-right">{dict.waterfall.colDuration}</span>
          </div>

          <div className="max-h-[540px] divide-y divide-line overflow-y-auto">
            {items.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted">
                {dict.waterfall.noMatches}
              </p>
            ) : (
              items.map(({ span, findings, health }) => {
                const isSelected = span.id === selectedId;
                const leftPct = Math.min(
                  99,
                  (Math.max(0, span.startMs - minStartMs) / timelineSpan) * 100
                );
                const widthPct = Math.max(
                  1,
                  Math.min(100 - leftPct, (span.durationMs / timelineSpan) * 100)
                );

                return (
                  <button
                    key={span.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onSelect(span.id)}
                    className={`grid w-full grid-cols-[minmax(250px,1.2fr)_minmax(0,1fr)_82px] items-center px-4 py-2.5 text-left transition-colors ${
                      isSelected ? 'bg-blue-500/10' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <p
                        className="truncate font-mono text-xs text-zinc-100"
                        title={`${span.method} ${span.route}`}
                      >
                        <span className="mr-1.5 font-semibold text-blue-300">
                          {span.method}
                        </span>
                        {span.route}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-mono text-[11px] ${
                            span.status >= 500
                              ? 'text-red-300'
                              : span.status >= 400
                                ? 'text-amber-300'
                                : 'text-emerald-300'
                          }`}
                        >
                          {span.status || '—'}
                        </span>
                        <Badge tone={HEALTH_TONE[health]} className="text-[10px]">
                          {dict.waterfall.health[health]}
                        </Badge>
                        {findings.slice(0, 2).map((finding) => (
                          <span
                            key={finding.id}
                            className="rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                          >
                            {finding.ruleId}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="relative h-8 bg-[linear-gradient(to_right,#27272a_1px,transparent_1px)] bg-[length:25%_100%]">
                      <span
                        className={`absolute top-1/2 h-2.5 min-w-1 -translate-y-1/2 rounded-sm ${BAR_COLORS[health]}`}
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                        }}
                      />
                    </div>

                    <span className="text-right font-mono text-xs text-zinc-200">
                      {formatDuration(span.durationMs)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      <p className="border-t border-line px-4 py-2.5 text-xs text-muted">
        {dict.waterfall.showing(items.length, totalCount)}
      </p>
    </section>
  );
}
