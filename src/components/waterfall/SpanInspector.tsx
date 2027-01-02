'use client';

import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Database,
  Terminal,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { FindingCard } from '@/components/ui/FindingCard';
import type { Dictionary } from '@/lib/i18n';

import { formatBytes, formatDuration } from './helpers';
import type { EnrichedSpan } from './WaterfallList';

interface SpanInspectorProps {
  selected: EnrichedSpan | null;
  dict: Dictionary;
  onClose?: () => void;
}

const TIMING_SEGMENTS = [
  { key: 'dnsMs', label: 'DNS', color: 'bg-violet-400' },
  { key: 'connectMs', label: 'Connect', color: 'bg-sky-400' },
  { key: 'ttfbMs', label: 'TTFB', color: 'bg-blue-500' },
  { key: 'downloadMs', label: 'Download', color: 'bg-teal-400' },
] as const;

export function SpanInspector({ selected, dict, onClose }: SpanInspectorProps) {
  const [showHeaders, setShowHeaders] = useState(false);

  if (!selected) {
    return (
      <aside className="grid min-h-60 place-items-center rounded-xl border border-line bg-panel p-6 text-center text-xs text-muted">
        {dict.waterfall.inspector.empty}
      </aside>
    );
  }

  const { span, findings, health } = selected;
  const timingTotal =
    span.timings.dnsMs +
    span.timings.connectMs +
    span.timings.ttfbMs +
    span.timings.downloadMs;
  const headerEntries = Object.entries(span.headers);

  return (
    <aside className="min-w-0 self-start overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Terminal className="size-4 text-blue-300" />
          {dict.waterfall.inspector.title}
        </h2>
        <div className="flex items-center gap-2">
          <Badge
            tone={
              health === 'critical'
                ? 'red'
                : health === 'warning'
                  ? 'amber'
                  : 'emerald'
            }
          >
            {dict.waterfall.health[health]}
          </Badge>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inspector"
              className="rounded-md p-1 text-zinc-400 transition-colors hover:bg-white/5 hover:text-zinc-100"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      <div className="space-y-4 p-4">
        <div className="flex flex-wrap items-start gap-2 font-mono text-xs">
          <Badge tone="blue">{span.method}</Badge>
          <span className="min-w-0 flex-1 break-all py-0.5 text-zinc-100">
            {span.route}
          </span>
          <Badge
            tone={
              span.status >= 500
                ? 'red'
                : span.status >= 400
                  ? 'amber'
                  : 'emerald'
            }
          >
            {span.status || '—'}
          </Badge>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-lg border border-line bg-canvas p-3 text-xs">
          <div>
            <p className="text-muted">{dict.waterfall.inspector.duration}</p>
            <p className="mt-1 font-mono font-semibold text-zinc-100">
              {formatDuration(span.durationMs)}
            </p>
          </div>
          <div>
            <p className="text-muted">{dict.waterfall.inspector.ttfb}</p>
            <p className="mt-1 font-mono font-semibold text-zinc-100">
              {formatDuration(span.timings.ttfbMs)}
            </p>
          </div>
          <div>
            <p className="text-muted">{dict.waterfall.inspector.payload}</p>
            <p className="mt-1 font-mono font-semibold text-zinc-100">
              {formatBytes(span.payloadBytes)}
            </p>
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-xs font-medium text-zinc-200">
            {dict.waterfall.inspector.timingHeading}
          </h3>
          {timingTotal > 0 ? (
            <>
              <div
                className="flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-zinc-800"
                aria-hidden="true"
              >
                {TIMING_SEGMENTS.map((seg) => {
                  const val = Math.max(0, span.timings[seg.key]);
                  if (val === 0) return null;
                  return (
                    <span
                      key={seg.key}
                      className={seg.color}
                      style={{
                        width: `${(val / timingTotal) * 100}%`,
                        minWidth: '3px',
                      }}
                    />
                  );
                })}
              </div>
              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                {TIMING_SEGMENTS.map((seg) => (
                  <span key={seg.key} className="flex items-center gap-1.5">
                    <span className={`size-2 rounded-full ${seg.color}`} />
                    {seg.label}{' '}
                    <span className="font-mono text-zinc-200">
                      {Math.round(span.timings[seg.key])}ms
                    </span>
                  </span>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs text-muted">
              {dict.waterfall.inspector.noTiming}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-medium text-zinc-200">
            {dict.waterfall.inspector.findingsHeading}
          </h3>
          {findings.length === 0 ? (
            span.status >= 500 ? (
              <p className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs leading-relaxed text-red-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-red-300" />
                <span>{dict.waterfall.inspector.httpServerError(span.status)}</span>
              </p>
            ) : span.status >= 400 ? (
              <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-300" />
                <span>{dict.waterfall.inspector.httpClientError(span.status)}</span>
              </p>
            ) : (
              <p className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                <Check className="size-4 shrink-0" />
                {dict.waterfall.inspector.noFindings}
              </p>
            )
          ) : (
            <div className="space-y-2">
              {findings.map((finding) => (
                <FindingCard key={finding.id} finding={finding} dict={dict} />
              ))}
            </div>
          )}
        </div>

        {span.sqlSpans.length > 0 && (
          <div className="space-y-2 border-t border-line pt-3">
            <h3 className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
              <Database className="size-3.5 text-blue-300" />
              {dict.waterfall.inspector.sqlHeading} ({span.sqlSpans.length})
            </h3>
            <div className="max-h-44 space-y-1.5 overflow-y-auto">
              {span.sqlSpans.slice(0, 20).map((sql, idx) => (
                <div
                  key={`${sql.template}-${idx}`}
                  className="flex items-start justify-between gap-2 rounded-lg border border-line bg-canvas px-2.5 py-2 font-mono text-[11px]"
                >
                  <code className="min-w-0 flex-1 break-all text-zinc-300">
                    {sql.template}
                  </code>
                  <span className="shrink-0 whitespace-nowrap text-muted">
                    {sql.count > 1 && (
                      <span className="mr-1.5 text-amber-300">
                        {dict.waterfall.inspector.sqlTimes(sql.count)}
                      </span>
                    )}
                    {Math.round(sql.durationMs)}ms
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="border-t border-line pt-3">
          <h3 className="text-xs font-medium text-zinc-200">
            {dict.waterfall.inspector.headersHeading}
          </h3>
          {headerEntries.length === 0 ? (
            <p className="mt-1 text-xs text-muted">
              {dict.waterfall.inspector.noHeaders}
            </p>
          ) : (
            <div className="mt-2">
              <button
                type="button"
                aria-expanded={showHeaders}
                onClick={() => setShowHeaders((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-2.5 py-1 text-xs text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
              >
                <ChevronDown
                  className={`size-3.5 transition-transform ${
                    showHeaders ? 'rotate-180' : ''
                  }`}
                />
                {showHeaders
                  ? dict.waterfall.inspector.hideHeaders
                  : dict.waterfall.inspector.showHeaders(headerEntries.length)}
              </button>

              {showHeaders && (
                <dl className="mt-2 max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-line bg-canvas p-2.5 font-mono text-[11px]">
                  {headerEntries.map(([name, value]) => (
                    <div key={name} className="break-all">
                      <dt className="inline text-blue-300">{name}: </dt>
                      <dd className="inline text-zinc-300">{value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
