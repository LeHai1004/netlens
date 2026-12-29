'use client';

import { ArrowDownUp, CircleAlert, Clock3, HardDrive } from 'lucide-react';

import type { Dictionary } from '@/lib/i18n';

import { formatBytes, formatDuration, type WaterfallMetrics } from './helpers';

interface KpiCardsProps {
  metrics: WaterfallMetrics;
  requestCount: number;
  findingCount: number;
  dict: Dictionary;
}

export function KpiCards({
  metrics,
  requestCount,
  findingCount,
  dict,
}: KpiCardsProps) {
  const cards = [
    {
      label: dict.waterfall.kpi.totalLoadTime,
      value: formatDuration(metrics.totalLoadMs),
      hint: dict.waterfall.kpi.totalLoadHint,
      icon: Clock3,
      accent: 'text-blue-300',
      valueClass: 'text-zinc-100',
    },
    {
      label: dict.waterfall.kpi.requests,
      value: String(requestCount),
      hint: dict.waterfall.kpi.requestsHint(metrics.errorStatusCount),
      icon: ArrowDownUp,
      accent: 'text-blue-300',
      valueClass: 'text-zinc-100',
    },
    {
      label: dict.waterfall.kpi.bottlenecks,
      value: String(findingCount),
      hint: dict.waterfall.kpi.bottlenecksHint(metrics.affectedSpanCount),
      icon: CircleAlert,
      accent: findingCount > 0 ? 'text-amber-300' : 'text-emerald-300',
      valueClass: findingCount > 0 ? 'text-amber-300' : 'text-emerald-300',
    },
    {
      label: dict.waterfall.kpi.totalPayload,
      value: formatBytes(metrics.totalPayloadBytes),
      hint: dict.waterfall.kpi.totalPayloadHint(metrics.heavyPayloadCount),
      icon: HardDrive,
      accent: metrics.heavyPayloadCount > 0 ? 'text-amber-300' : 'text-blue-300',
      valueClass: 'text-zinc-100',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-line bg-panel p-4"
          >
            <p className="flex items-center gap-2 text-xs text-muted">
              <Icon className={`size-4 shrink-0 ${card.accent}`} />
              <span className="truncate">{card.label}</span>
            </p>
            <p
              className={`mt-2 font-mono text-xl font-semibold tracking-tight ${card.valueClass}`}
            >
              {card.value}
            </p>
            <p className="mt-1 text-xs text-muted">{card.hint}</p>
          </div>
        );
      })}
    </div>
  );
}
