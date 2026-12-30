'use client';

import { type ReactNode, useMemo, useState } from 'react';
import { Activity, ArrowRight } from 'lucide-react';

import { RULES_CONFIG } from '@/lib/core/rules';
import type { Finding, TraceSpan } from '@/lib/core/types';
import type { Dictionary } from '@/lib/i18n';

import {
  computeWaterfallMetrics,
  getFindingsForSpan,
  getSpanHealth,
  type WaterfallFilter,
} from './helpers';
import { KpiCards } from './KpiCards';
import { SpanInspector } from './SpanInspector';
import { type EnrichedSpan, WaterfallList } from './WaterfallList';

interface WaterfallViewProps {
  spans: TraceSpan[];
  findings: Finding[];
  onGoToImport?: () => void;
  aiSlot?: ReactNode;
  dict: Dictionary;
}

function matchesFilter(item: EnrichedSpan, filter: WaterfallFilter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'issues':
      return item.health !== 'good';
    case 'slow':
      return (
        item.span.timings.ttfbMs > RULES_CONFIG.slowServerTtfbMs ||
        item.findings.some((f) => f.ruleId === 'SLOW_SERVER')
      );
    case 'duplicate':
      return item.findings.some((f) => f.ruleId === 'DUPLICATE_CALL');
    case 'heavy':
      return (
        item.span.payloadBytes > RULES_CONFIG.heavyPayloadBytes ||
        item.findings.some((f) => f.ruleId === 'HEAVY_PAYLOAD')
      );
    case 'good':
      return item.health === 'good';
  }
}

export function WaterfallView({
  spans,
  findings,
  onGoToImport,
  aiSlot,
  dict,
}: WaterfallViewProps) {
  const [filter, setFilter] = useState<WaterfallFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    spans[0]?.id ?? null
  );

  const { enriched, metrics, filterCounts } = useMemo(() => {
    const findingsMap = new Map<string, Finding[]>();
    const list: EnrichedSpan[] = spans.map((span) => {
      const spanFindings = getFindingsForSpan(span, findings);
      findingsMap.set(span.id, spanFindings);
      return {
        span,
        findings: spanFindings,
        health: getSpanHealth(span, spanFindings),
      };
    });

    const computedMetrics = computeWaterfallMetrics(spans, findingsMap);
    const counts: Record<WaterfallFilter, number> = {
      all: list.length,
      issues: list.filter((item) => matchesFilter(item, 'issues')).length,
      slow: list.filter((item) => matchesFilter(item, 'slow')).length,
      duplicate: list.filter((item) => matchesFilter(item, 'duplicate')).length,
      heavy: list.filter((item) => matchesFilter(item, 'heavy')).length,
      good: list.filter((item) => matchesFilter(item, 'good')).length,
    };

    return { enriched: list, metrics: computedMetrics, filterCounts: counts };
  }, [findings, spans]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((item) => {
      if (!matchesFilter(item, filter)) return false;
      if (!q) return true;
      return `${item.span.method} ${item.span.route}`.toLowerCase().includes(q);
    });
  }, [enriched, filter, search]);

  if (spans.length === 0) {
    return (
      <section className="grid min-h-72 place-items-center rounded-xl border border-line bg-panel p-8 text-center">
        <div className="max-w-md space-y-3">
          <div className="mx-auto grid size-12 place-items-center rounded-xl border border-blue-500/30 bg-blue-500/10 text-blue-300">
            <Activity className="size-6" />
          </div>
          <h2 className="text-base font-semibold text-zinc-100">
            {dict.waterfall.emptyTitle}
          </h2>
          <p className="text-xs text-muted">{dict.waterfall.emptyBody}</p>
          {onGoToImport && (
            <button
              type="button"
              onClick={onGoToImport}
              className="inline-flex items-center gap-2 rounded-lg border border-blue-500/35 bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500"
            >
              {dict.waterfall.openImport}
              <ArrowRight className="size-3.5" />
            </button>
          )}
        </div>
      </section>
    );
  }

  const activeSelected =
    filteredItems.find((item) => item.span.id === selectedId) ??
    filteredItems[0] ??
    null;

  return (
    <div className="space-y-5">
      <KpiCards
        metrics={metrics}
        requestCount={spans.length}
        findingCount={findings.length}
        dict={dict}
      />

      {aiSlot}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <WaterfallList
          items={filteredItems}
          totalCount={spans.length}
          minStartMs={metrics.minStartMs}
          totalLoadMs={metrics.totalLoadMs}
          selectedId={activeSelected?.span.id ?? null}
          filter={filter}
          filterCounts={filterCounts}
          search={search}
          onSelect={setSelectedId}
          onFilterChange={setFilter}
          onSearchChange={setSearch}
          dict={dict}
        />

        <SpanInspector selected={activeSelected} dict={dict} />
      </div>
    </div>
  );
}
