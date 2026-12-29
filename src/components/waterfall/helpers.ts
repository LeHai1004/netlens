import { RULES_CONFIG } from '@/lib/core/rules';
import type { Finding, TraceSpan } from '@/lib/core/types';

export type SpanHealth = 'good' | 'warning' | 'critical';

export type WaterfallFilter =
  | 'all'
  | 'issues'
  | 'slow'
  | 'duplicate'
  | 'heavy'
  | 'good';

export interface WaterfallMetrics {
  minStartMs: number;
  totalLoadMs: number;
  errorStatusCount: number;
  totalPayloadBytes: number;
  heavyPayloadCount: number;
  affectedSpanCount: number;
}

function extractPathname(route: string): string {
  const withoutHash = route.split('#')[0] ?? route;
  const pathname = withoutHash.split('?')[0] ?? withoutHash;
  return pathname || '/';
}

export function getSpanTarget(span: TraceSpan): string {
  return `${span.method.toUpperCase()} ${extractPathname(span.route)}`;
}

export function getFindingsForSpan(
  span: TraceSpan,
  findings: Finding[]
): Finding[] {
  const target = getSpanTarget(span);
  return findings.filter((finding) => {
    if (finding.ruleId === 'DUPLICATE_CALL') {
      return finding.target === target;
    }
    if (
      finding.id === `heavy-payload-${span.id}` ||
      finding.id === `slow-server-${span.id}` ||
      finding.id.startsWith(`n-plus-one-${span.id}-`)
    ) {
      return true;
    }
    return false;
  });
}

export function getSpanHealth(
  span: TraceSpan,
  spanFindings: Finding[]
): SpanHealth {
  if (
    span.status >= 500 ||
    spanFindings.some((finding) => finding.severity === 'critical')
  ) {
    return 'critical';
  }
  if (
    span.status >= 400 ||
    spanFindings.some((finding) => finding.severity === 'warning')
  ) {
    return 'warning';
  }
  return 'good';
}

export function computeWaterfallMetrics(
  spans: TraceSpan[],
  findingsBySpan: Map<string, Finding[]>
): WaterfallMetrics {
  if (spans.length === 0) {
    return {
      minStartMs: 0,
      totalLoadMs: 0,
      errorStatusCount: 0,
      totalPayloadBytes: 0,
      heavyPayloadCount: 0,
      affectedSpanCount: 0,
    };
  }

  let minStartMs = Number.POSITIVE_INFINITY;
  let maxEndMs = 0;
  let errorStatusCount = 0;
  let totalPayloadBytes = 0;
  let heavyPayloadCount = 0;
  let affectedSpanCount = 0;

  for (const span of spans) {
    const start = Math.max(0, span.startMs);
    const end = start + Math.max(0, span.durationMs);
    if (start < minStartMs) minStartMs = start;
    if (end > maxEndMs) maxEndMs = end;
    if (span.status >= 400) errorStatusCount += 1;
    totalPayloadBytes += Math.max(0, span.payloadBytes);
    if (span.payloadBytes > RULES_CONFIG.heavyPayloadBytes) {
      heavyPayloadCount += 1;
    }
    if ((findingsBySpan.get(span.id)?.length ?? 0) > 0) {
      affectedSpanCount += 1;
    }
  }

  return {
    minStartMs: Number.isFinite(minStartMs) ? minStartMs : 0,
    totalLoadMs: Math.max(0, maxEndMs - (Number.isFinite(minStartMs) ? minStartMs : 0)),
    errorStatusCount,
    totalPayloadBytes,
    heavyPayloadCount,
    affectedSpanCount,
  };
}

export function formatDuration(ms: number): string {
  const safe = Math.max(0, ms);
  if (safe >= 1000) {
    return `${(safe / 1000).toFixed(2)}s`;
  }
  return `${Math.round(safe)}ms`;
}

export function formatBytes(bytes: number): string {
  const safe = Math.max(0, bytes);
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toFixed(2)} MB`;
  }
  if (safe >= 1024) {
    return `${(safe / 1024).toFixed(1)} KB`;
  }
  return `${Math.round(safe)} B`;
}
