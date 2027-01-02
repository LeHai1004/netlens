import type { Finding, FindingSeverity, PlanNode, TraceSpan } from './types';

export const RULES_CONFIG = {
  nPlusOneMinCount: 5,
  nPlusOneCriticalCount: 20,
  nPlusOneMinDurationMs: 100,
  nPlusOneCriticalSpanDurationMs: 300,
  duplicateMinCount: 3,
  duplicateWindowMs: 2000,
  heavyPayloadBytes: 300 * 1024,
  slowServerTtfbMs: 500,
  seqScanMinTimeRatio: 0.3,
  seqScanMinRowsRemoved: 1000,
  seqScanWarnTimeRatio: 0.5,
  seqScanWarnMinRowsRemoved: 100,
  rowEstMismatchFactor: 10,
} as const;

const SEVERITY_RANK: Record<FindingSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

export function extractPathname(route: string): string {
  const withoutHash = route.split('#')[0] ?? route;
  const pathname = withoutHash.split('?')[0] ?? withoutHash;
  return pathname || '/';
}

const TRIVIAL_SQL_PATTERN =
  /^(?:begin(?:\s+(?:deferred|immediate|exclusive))?(?:\s+transaction)?|start\s+transaction|commit(?:\s+transaction)?|rollback(?:\s+transaction)?(?:\s+to(?:\s+savepoint)?\s+[\w"`.]+)?|savepoint\s+[\w"`.]+|release(?:\s+savepoint)?\s+[\w"`.]+|set\s+(?:local\s+)?(?:transaction|names|time\s+zone|search_path)\b.*|pragma\b.*|select\s+\?(?:\s+as\s+[\w"`]+)?|deallocate\b.*)$/i;

function isTrivialControlSql(normalizedSql: string): boolean {
  return TRIVIAL_SQL_PATTERN.test(normalizedSql);
}

export function normalizeSqlTemplate(sql: string): string {
  return sql
    .trim()
    .replace(/;+\s*$/, '')
    .replace(/'(?:''|[^'])*'/g, '?')
    .replace(/\$\d+\b/g, '?')
    .replace(/(^|[^\w@])@[a-zA-Z_]\w*/g, '$1?')
    .replace(/(^|[^\w:]):[a-zA-Z_]\w*/g, '$1?')
    .replace(/\b\d+(?:\.\d+)?\b/g, '?')
    .replace(/\s+/g, ' ')
    .replace(/\bIN\s*\(\s*\?(?:\s*,\s*\?)+\s*\)/gi, 'IN (?)');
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
      if (!normalized || isTrivialControlSql(normalized)) {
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
      if (stats.count >= RULES_CONFIG.nPlusOneMinCount) {
        const isCritical =
          stats.totalDurationMs >= RULES_CONFIG.nPlusOneMinDurationMs ||
          stats.count >= RULES_CONFIG.nPlusOneCriticalCount ||
          span.durationMs >= RULES_CONFIG.nPlusOneCriticalSpanDurationMs;
        const severity: FindingSeverity = isCritical ? 'critical' : 'warning';
        const roundedSqlMs = Math.round(stats.totalDurationMs);
        const roundedSpanMs = Math.round(span.durationMs);

        let summary: string;
        if (roundedSqlMs > 0) {
          summary = isCritical
            ? `Repeated SQL query executed ${stats.count} times (${roundedSqlMs}ms SQL total, ${roundedSpanMs}ms request) in a single request.`
            : `Potential N+1 SQL: query repeated ${stats.count} times (${roundedSqlMs}ms SQL on local DB) — will scale O(N) as data grows.`;
        } else {
          summary = isCritical
            ? `Repeated SQL query executed ${stats.count} times in a single request (SQL timing 0ms/unmeasured, request took ${roundedSpanMs}ms).`
            : `Potential N+1 SQL: query repeated ${stats.count} times in a single request (SQL timing 0ms/unmeasured on local DB) — will scale O(N) in production.`;
        }

        matchIndex += 1;
        const target = `${span.method.toUpperCase()} ${extractPathname(span.route)}`;
        findings.push({
          id: `n-plus-one-${span.id}-${matchIndex}`,
          ruleId: 'N_PLUS_ONE_SQL',
          severity,
          target,
          summary,
          metrics: {
            count: stats.count,
            totalDurationMs: roundedSqlMs,
            spanDurationMs: roundedSpanMs,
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

function getRowMismatchRatio(estRows: number, actualRows: number): number | null {
  if (estRows === 0 && actualRows === 0) {
    return null;
  }
  if (estRows === 0) {
    return actualRows >= RULES_CONFIG.rowEstMismatchFactor ? actualRows : null;
  }
  if (actualRows === 0) {
    return estRows >= RULES_CONFIG.rowEstMismatchFactor ? estRows : null;
  }
  return Math.max(actualRows / estRows, estRows / actualRows);
}

const FULL_TABLE_SCAN_TYPES = new Set([
  'seq scan',
  'parallel seq scan',
  'table scan',
  'clustered index scan',
  'full table scan (all)',
  'full index scan (index)',
  'full table scan (sqlite)',
  'automatic index scan',
]);

function isFullTableScanNode(nodeType: string): boolean {
  return FULL_TABLE_SCAN_TYPES.has(nodeType.trim().toLowerCase());
}

function detectExplainBottlenecks(plan: PlanNode): Finding[] {
  const findings: Finding[] = [];
  const rootTimeMs = plan.actualTimeMs;

  const visit = (node: PlanNode) => {
    const target = node.relation
      ? `${node.nodeType} on ${node.relation}`
      : node.nodeType;
    const rowsRemoved = node.rowsRemoved ?? 0;

    const isSqlitePlan = node.dialect === 'sqlite' || plan.dialect === 'sqlite';

    if (isFullTableScanNode(node.nodeType) && isSqlitePlan && rootTimeMs === 0) {
      const isAutoIndex = node.nodeType.trim().toLowerCase() === 'automatic index scan';
      const rel = node.relation ?? 'table';
      findings.push({
        id: `seq-scan-${node.id}`,
        ruleId: 'SEQ_SCAN_HEAVY',
        severity: 'warning',
        target,
        summary: isAutoIndex
          ? `SQLite builds a transient AUTOMATIC INDEX on ${rel} at runtime — add a permanent index on the join/filter column.`
          : `SQLite full table scan (SCAN ${rel}) without an index — add an index on filter/join columns to avoid O(N) scans as data grows.`,
        metrics: {
          actualTimeMs: 0,
          totalTimeMs: 0,
          sharePct: 0,
          rowsRemoved: 0,
          isSqlitePlan: 1,
        },
      });
    } else if (isFullTableScanNode(node.nodeType) && rootTimeMs > 0) {
      const timeRatio = node.actualTimeMs / rootTimeMs;
      const isCriticalSeqScan =
        timeRatio >= RULES_CONFIG.seqScanMinTimeRatio &&
        rowsRemoved > RULES_CONFIG.seqScanMinRowsRemoved;
      const isWarningSeqScan =
        !isCriticalSeqScan &&
        timeRatio >= RULES_CONFIG.seqScanWarnTimeRatio &&
        rowsRemoved >= RULES_CONFIG.seqScanWarnMinRowsRemoved;

      if (isCriticalSeqScan || isWarningSeqScan) {
        const sharePct = Math.round(timeRatio * 100);
        const isEstimated = Boolean(node.isEstimated || plan.isEstimated);
        const timingPhrase = isEstimated
          ? `estimated cost ${Math.round(node.actualTimeMs)} (${sharePct}% of total)`
          : `${Math.round(node.actualTimeMs)}ms (${sharePct}% of total)`;
        findings.push({
          id: `seq-scan-${node.id}`,
          ruleId: 'SEQ_SCAN_HEAVY',
          severity: isCriticalSeqScan ? 'critical' : 'warning',
          target,
          summary: isCriticalSeqScan
            ? `Full table scan (${node.nodeType}) took ${timingPhrase} and filtered out ${rowsRemoved.toLocaleString('en-US')} rows.`
            : `Full table scan (${node.nodeType}) on a small table took ${timingPhrase} and filtered out ${rowsRemoved.toLocaleString('en-US')} rows — consider indexing before the table grows.`,
          metrics: {
            actualTimeMs: Math.round(node.actualTimeMs),
            totalTimeMs: Math.round(rootTimeMs),
            sharePct,
            rowsRemoved,
          },
        });
      }
    }

    const ratio = getRowMismatchRatio(node.estRows, node.actualRows);
    if (ratio !== null && ratio >= RULES_CONFIG.rowEstMismatchFactor) {
      const roundedRatio = Math.round(ratio * 10) / 10;
      findings.push({
        id: `row-mismatch-${node.id}`,
        ruleId: 'ROW_EST_MISMATCH',
        severity: 'warning',
        target,
        summary: `Planner row estimate is off by ${roundedRatio}x (estimated ${node.estRows} vs actual ${node.actualRows}).`,
        metrics: {
          estRows: node.estRows,
          actualRows: node.actualRows,
          mismatchFactor: roundedRatio,
        },
      });
    }

    for (const child of node.children) {
      visit(child);
    }
  };

  visit(plan);
  return findings;
}

export function runRules(spans: TraceSpan[], plan?: PlanNode): Finding[] {
  if (spans.length === 0 && !plan) {
    return [];
  }

  const findings: Finding[] = [
    ...detectNPlusOne(spans),
    ...detectDuplicateCalls(spans),
    ...detectHeavyPayloadAndSlowServer(spans),
    ...(plan ? detectExplainBottlenecks(plan) : []),
  ];

  findings.sort(
    (a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]
  );

  return findings;
}
