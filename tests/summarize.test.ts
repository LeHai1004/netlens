import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseExplain } from '../src/lib/core/explain-parser';
import { parseHar } from '../src/lib/core/har-parser';
import { redactTrace } from '../src/lib/core/redactor';
import { runRules } from '../src/lib/core/rules';
import {
  SUMMARIZE_CONFIG,
  estimateTokenCount,
  summarizeForAI,
} from '../src/lib/core/summarize';
import type { Finding } from '../src/lib/core/types';

function makeFinding(overrides: Partial<Finding> & { id: string }): Finding {
  return {
    ruleId: 'SLOW_SERVER',
    severity: 'warning',
    target: 'GET /api/orders',
    summary: 'Slow server response',
    metrics: { ttfbMs: 620 },
    ...overrides,
  };
}

describe('summarizeForAI', () => {
  it('ranks findings by severity (critical > warning > info), caps at 5, and does not mutate input', () => {
    const input: Finding[] = [
      makeFinding({ id: 'f1', severity: 'info', target: 'info-1' }),
      makeFinding({ id: 'f2', severity: 'warning', target: 'warn-1' }),
      makeFinding({ id: 'f3', severity: 'critical', target: 'crit-1' }),
      makeFinding({ id: 'f4', severity: 'warning', target: 'warn-2' }),
      makeFinding({ id: 'f5', severity: 'critical', target: 'crit-2' }),
      makeFinding({ id: 'f6', severity: 'warning', target: 'warn-3' }),
      makeFinding({ id: 'f7', severity: 'info', target: 'info-2' }),
    ];
    const snapshotIds = input.map((item) => item.id);

    const summary = summarizeForAI({
      kind: 'har',
      findings: input,
      totalDurationMs: 1234.567,
      requestCount: 7.9,
    });

    expect(input.map((item) => item.id)).toEqual(snapshotIds);
    expect(summary.totalDurationMs).toBe(1234.6);
    expect(summary.requestCount).toBe(7);
    expect(summary.findings).toHaveLength(SUMMARIZE_CONFIG.MAX_FINDINGS);
    expect(summary.findings.map((f) => f.target)).toEqual([
      'crit-1',
      'crit-2',
      'warn-1',
      'warn-2',
      'warn-3',
    ]);
    expect('id' in summary.findings[0]).toBe(false);
  });

  it('truncates oversized target, summary, sampleSql and filters invalid/extra metrics', () => {
    const finding = makeFinding({
      id: 'f-long',
      ruleId: 'N_PLUS_ONE_SQL',
      severity: 'critical',
      target: 'GET /api/' + 'a'.repeat(200),
      summary: 'Repeated   query   ' + 'b'.repeat(250),
      sampleSql: 'SELECT   *   FROM   orders WHERE id = ? ' + 'c'.repeat(250),
      metrics: {
        m1: 1.2345,
        m2: Number.NaN,
        m3: Number.POSITIVE_INFINITY,
        m4: 4,
        m5: 5,
        m6: 6,
        m7: 7,
        m8: 8,
        m9: 9,
      },
    });

    const summary = summarizeForAI({
      kind: 'har',
      findings: [finding],
      totalDurationMs: -10,
      requestCount: -3,
    });

    expect(summary.totalDurationMs).toBe(0);
    expect(summary.requestCount).toBe(0);
    const first = summary.findings[0];
    expect(first.target.length).toBeLessThanOrEqual(
      SUMMARIZE_CONFIG.MAX_TARGET_CHARS
    );
    expect(first.summary.length).toBeLessThanOrEqual(
      SUMMARIZE_CONFIG.MAX_SUMMARY_CHARS
    );
    expect(first.sampleSql?.length).toBeLessThanOrEqual(
      SUMMARIZE_CONFIG.MAX_SAMPLE_SQL_CHARS
    );
    expect(Object.keys(first.metrics)).toEqual([
      'm1',
      'm4',
      'm5',
      'm6',
      'm7',
      'm8',
    ]);
    expect(first.metrics.m1).toBe(1.23);
  });

  it('omits empty or whitespace-only sampleSql and handles empty findings', () => {
    const empty = summarizeForAI({
      kind: 'explain',
      findings: [],
      totalDurationMs: 42,
      requestCount: 1,
    });
    expect(empty.findings).toEqual([]);

    const withBlankSql = summarizeForAI({
      kind: 'explain',
      findings: [makeFinding({ id: 'f1', sampleSql: '   ' })],
      totalDurationMs: 42,
      requestCount: 1,
    });
    expect('sampleSql' in withBlankSql.findings[0]).toBe(false);
  });

  it('compresses sample slow-ecommerce.har findings under 300 tokens and 2 KB', () => {
    const rawHar = JSON.parse(
      readFileSync(
        join(process.cwd(), 'public/samples/slow-ecommerce.har'),
        'utf8'
      )
    );
    const parsed = parseHar(rawHar);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const redacted = redactTrace(parsed.data, {
      jwtBearer: true,
      cookies: true,
      apiKeys: true,
      emailsPhones: true,
      queryParams: true,
    });
    const findings = runRules(redacted.sanitized);
    const totalDurationMs = redacted.sanitized.reduce(
      (max, span) => Math.max(max, span.startMs + span.durationMs),
      0
    );

    const summary = summarizeForAI({
      kind: 'har',
      findings,
      totalDurationMs,
      requestCount: redacted.sanitized.length,
    });

    const jsonBytes = new TextEncoder().encode(JSON.stringify(summary)).length;
    const tokens = estimateTokenCount(summary);

    expect(summary.kind).toBe('har');
    expect(summary.findings.length).toBeGreaterThan(0);
    expect(jsonBytes).toBeLessThan(2048);
    expect(tokens).toBeLessThan(300);
  });

  it('compresses sample slow-query-explain.json findings under 300 tokens and 2 KB', () => {
    const rawExplain = JSON.parse(
      readFileSync(
        join(process.cwd(), 'public/samples/slow-query-explain.json'),
        'utf8'
      )
    );
    const parsed = parseExplain(rawExplain);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const findings = runRules([], parsed.data);
    const summary = summarizeForAI({
      kind: 'explain',
      findings,
      totalDurationMs: parsed.data.actualTimeMs,
      requestCount: 1,
    });

    const jsonBytes = new TextEncoder().encode(JSON.stringify(summary)).length;
    const tokens = estimateTokenCount(summary);

    expect(summary.kind).toBe('explain');
    expect(summary.findings.length).toBeGreaterThan(0);
    expect(summary.findings[0].severity).toBe('critical');
    expect(jsonBytes).toBeLessThan(2048);
    expect(tokens).toBeLessThan(300);
  });
});
