import type {
  CompactAISummary,
  Finding,
  FindingSeverity,
  SqlExplainDialect,
} from './types';

export const SUMMARIZE_CONFIG = {
  MAX_FINDINGS: 5,
  MAX_TARGET_CHARS: 120,
  MAX_SUMMARY_CHARS: 180,
  MAX_SAMPLE_SQL_CHARS: 200,
  MAX_METRICS_KEYS: 6,
} as const;

export interface SummarizeInput {
  kind: 'har' | 'explain';
  dialect?: SqlExplainDialect;
  findings: readonly Finding[];
  totalDurationMs: number;
  requestCount: number;
}

const SEVERITY_RANK: Record<FindingSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
};

function truncateText(value: string, maxChars: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxChars) {
    return normalized;
  }
  return `${normalized.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`;
}

function roundNumber(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function sanitizeMetrics(
  metrics: Record<string, number>
): Record<string, number> {
  const result: Record<string, number> = {};
  let count = 0;

  for (const [key, rawValue] of Object.entries(metrics)) {
    if (count >= SUMMARIZE_CONFIG.MAX_METRICS_KEYS) {
      break;
    }
    if (typeof rawValue === 'number' && Number.isFinite(rawValue)) {
      result[key] = roundNumber(rawValue, 2);
      count += 1;
    }
  }

  return result;
}

export function summarizeForAI(input: SummarizeInput): CompactAISummary {
  const safeTotalDurationMs =
    Number.isFinite(input.totalDurationMs) && input.totalDurationMs > 0
      ? roundNumber(input.totalDurationMs, 1)
      : 0;

  const safeRequestCount =
    Number.isFinite(input.requestCount) && input.requestCount > 0
      ? Math.floor(input.requestCount)
      : 0;

  const ranked = input.findings
    .map((finding, index) => ({ finding, index }))
    .sort((a, b) => {
      const rankDiff =
        SEVERITY_RANK[a.finding.severity] - SEVERITY_RANK[b.finding.severity];
      return rankDiff !== 0 ? rankDiff : a.index - b.index;
    })
    .slice(0, SUMMARIZE_CONFIG.MAX_FINDINGS)
    .map(({ finding }) => {
      const compactFinding: CompactAISummary['findings'][number] = {
        ruleId: finding.ruleId,
        severity: finding.severity,
        target: truncateText(finding.target, SUMMARIZE_CONFIG.MAX_TARGET_CHARS),
        summary: truncateText(
          finding.summary,
          SUMMARIZE_CONFIG.MAX_SUMMARY_CHARS
        ),
        metrics: sanitizeMetrics(finding.metrics),
      };

      if (finding.sampleSql && finding.sampleSql.trim().length > 0) {
        compactFinding.sampleSql = truncateText(
          finding.sampleSql,
          SUMMARIZE_CONFIG.MAX_SAMPLE_SQL_CHARS
        );
      }

      return compactFinding;
    });

  return {
    kind: input.kind,
    ...(input.dialect ? { dialect: input.dialect } : {}),
    totalDurationMs: safeTotalDurationMs,
    requestCount: safeRequestCount,
    findings: ranked,
  };
}

export function estimateTokenCount(summary: CompactAISummary): number {
  const json = JSON.stringify(summary);
  return Math.ceil(json.length / 4);
}
