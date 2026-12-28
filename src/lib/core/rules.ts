import type { Finding, FindingSeverity, PlanNode, TraceSpan } from './types';

export const RULES_CONFIG = {
  nPlusOneMinCount: 5,
  nPlusOneMinDurationMs: 100,
  duplicateMinCount: 3,
  duplicateWindowMs: 2000,
  heavyPayloadBytes: 300 * 1024,
  slowServerTtfbMs: 500,
} as const;

const SEVERITY_RANK: Record<FindingSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

function extractPathname(route: string): string {
  const withoutHash = route.split('#')[0] ?? route;
  const pathname = withoutHash.split('?')[0] ?? withoutHash;
  return pathname || '/';
}

export function normalizeSqlTemplate(sql: string): string {
  return sql
    .trim()
    .replace(/'(?:''|[^'])*'/g, '?')
    .replace(/\$\d+\b/g, '?')
    .replace(/\b\d+(?:\.\d+)?\b/g, '?')
    .replace(/\s+/g, ' ');
}

function detectNPlusOne(spans: TraceSpan[]): Finding[] {
  const findings: Finding[] = [];

  for (const span of spans) {
    if (span.sqlSpans.length === 0) {
      continue;
    }

    const grouped = new Map<
      string,
      { count: number; totalDurationMs: number }
    >();

    for (const sqlSpan of span.sqlSpans) {
      const normalized = normalizeSqlTemplate(sqlSpan.template);
      if (!normalized) {
        continue;
      }
      const prev = grouped.get(normalized) ?? { count: 0, totalDurationMs: 0 };
      const count = sqlSpan.count > 0 ? sqlSpan.count : 0;
      const durationMs = sqlSpan.durationMs > 0 ? sqlSpan.durationMs : 0;
      grouped.set(normalized, {
        count: prev.count + count,
        totalDurationMs: prev.totalDurationMs + durationMs,
      });
    }

    let matchIndex = 0;
    for (const [template, stats] of grouped.entries()) {
      if (
        stats.count >= RULES_CONFIG.nPlusOneMinCount &&
        stats.totalDurationMs >= RULES_CONFIG.nPlusOneMinDurationMs
      ) {
        matchIndex += 1;
        const target = `${span.method.toUpperCase()} ${extractPathname(span.route)}`;
        findings.push({
          id: `n-plus-one-${span.id}-${matchIndex}`,
          ruleId: 'N_PLUS_ONE_SQL',
          severity: 'critical',
          target,
          summary: `Repeated SQL query executed ${stats.count} times (${Math.round(stats.totalDurationMs)}ms total) in a single request.`,
          metrics: {
            count: stats.count,
            totalDurationMs: Math.round(stats.totalDurationMs),
            spanDurationMs: Math.round(span.durationMs),
          },
          sampleSql: template,
        });
      }
    }
  }

  return findings;
}

function detectDuplicateCalls(spans: TraceSpan[]): Finding[] {
  const findings: Finding[] = [];
  const groups = new Map<string, TraceSpan[]>();

  for (const span of spans) {
    const key = `${span.method.toUpperCase()} ${extractPathname(span.route)}`;
    const bucket = groups.get(key);
    if (bucket) {
      bucket.push(span);
    } else {
      groups.set(key, [span]);
    }
  }

  let groupIndex = 0;
  for (const [target, bucket] of groups.entries()) {
    if (bucket.length < RULES_CONFIG.duplicateMinCount) {
      continue;
    }

    const sorted = [...bucket].sort((a, b) => a.startMs - b.startMs);

    let left = 0;
    let bestCount = 0;
    let bestWindowSpanMs = 0;
    let bestTotalDurationMs = 0;

    for (let right = 0; right < sorted.length; right += 1) {
      while (
        sorted[right].startMs - sorted[left].startMs >
        RULES_CONFIG.duplicateWindowMs
      ) {
        left += 1;
      }

      const windowCount = right - left + 1;
      if (windowCount > bestCount) {
        bestCount = windowCount;
        bestWindowSpanMs = sorted[right].startMs - sorted[left].startMs;
        bestTotalDurationMs = sorted
          .slice(left, right + 1)
          .reduce((sum, item) => sum + item.durationMs, 0);
      }
    }

    if (bestCount >= RULES_CONFIG.duplicateMinCount) {
      groupIndex += 1;
      findings.push({
        id: `duplicate-call-${groupIndex}`,
        ruleId: 'DUPLICATE_CALL',
        severity: 'warning',
        target,
        summary: `Endpoint called ${bestCount} times within ${Math.round(bestWindowSpanMs)}ms (window: ${RULES_CONFIG.duplicateWindowMs}ms).`,
        metrics: {
          count: bestCount,
          windowMs: Math.round(bestWindowSpanMs),
          totalDurationMs: Math.round(bestTotalDurationMs),
        },
      });
    }
  }

  return findings;
}

function detectHeavyPayloadAndSlowServer(spans: TraceSpan[]): Finding[] {
  const findings: Finding[] = [];

  for (const span of spans) {
    const target = `${span.method.toUpperCase()} ${extractPathname(span.route)}`;

    if (span.payloadBytes > RULES_CONFIG.heavyPayloadBytes) {
      const kb = (span.payloadBytes / 1024).toFixed(1);
      findings.push({
        id: `heavy-payload-${span.id}`,
        ruleId: 'HEAVY_PAYLOAD',
        severity: 'warning',
        target,
        summary: `Large response payload of ${kb} KB exceeds ${RULES_CONFIG.heavyPayloadBytes / 1024} KB threshold.`,
        metrics: {
          payloadBytes: span.payloadBytes,
          thresholdBytes: RULES_CONFIG.heavyPayloadBytes,
        },
      });
    }

    if (span.timings.ttfbMs > RULES_CONFIG.slowServerTtfbMs) {
      findings.push({
        id: `slow-server-${span.id}`,
        ruleId: 'SLOW_SERVER',
        severity: 'warning',
        target,
        summary: `Slow server response: TTFB ${Math.round(span.timings.ttfbMs)}ms exceeds ${RULES_CONFIG.slowServerTtfbMs}ms threshold.`,
        metrics: {
          ttfbMs: Math.round(span.timings.ttfbMs),
          durationMs: Math.round(span.durationMs),
          thresholdMs: RULES_CONFIG.slowServerTtfbMs,
        },
      });
    }
  }

  return findings;
}

export function runRules(spans: TraceSpan[], _plan?: PlanNode): Finding[] {
  void _plan;

  if (spans.length === 0) {
    return [];
  }

  const findings: Finding[] = [
    ...detectNPlusOne(spans),
    ...detectDuplicateCalls(spans),
    ...detectHeavyPayloadAndSlowServer(spans),
  ];

  findings.sort(
    (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]
  );

  return findings;
}
