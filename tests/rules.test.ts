import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { parseExplain } from '../src/lib/core/explain-parser';
import { parseHar } from '../src/lib/core/har-parser';
import {
  DEFAULT_REDACTION_RULES,
  redactTrace,
} from '../src/lib/core/redactor';
import {
  normalizeSqlTemplate,
  RULES_CONFIG,
  runRules,
} from '../src/lib/core/rules';
import type { PlanNode, TraceSpan } from '../src/lib/core/types';

function makeSpan(overrides: Partial<TraceSpan> = {}): TraceSpan {
  return {
    id: 'span-1',
    method: 'GET',
    route: '/api/items',
    status: 200,
    startMs: 0,
    durationMs: 100,
    payloadBytes: 1024,
    timings: { dnsMs: 5, connectMs: 10, ttfbMs: 70, downloadMs: 15 },
    headers: {},
    sqlSpans: [],
    ...overrides,
  };
}

describe('normalizeSqlTemplate', () => {
  it('normalizes numbers, quoted strings, multi-DB params, trailing semicolons, IN lists, and whitespace', () => {
    expect(
      normalizeSqlTemplate(
        "SELECT  name  FROM customers WHERE id = 42 AND status = 'active';"
      )
    ).toBe('SELECT name FROM customers WHERE id = ? AND status = ?');

    expect(
      normalizeSqlTemplate('SELECT name FROM customers WHERE id = $1')
    ).toBe('SELECT name FROM customers WHERE id = ?');

    expect(
      normalizeSqlTemplate(
        'SELECT * FROM verifications WHERE card_id = @p0 AND org_id = :org_id AND status::text = \'ok\' AND id IN (1, 2, 3)'
      )
    ).toBe(
      'SELECT * FROM verifications WHERE card_id = ? AND org_id = ? AND status::text = ? AND id IN (?)'
    );
  });
});

describe('runRules', () => {
  it('returns empty array for empty input and never mutates input spans', () => {
    expect(runRules([])).toEqual([]);

    const spans = [
      makeSpan({ id: 's-2', startMs: 500, route: '/api/ping' }),
      makeSpan({ id: 's-1', startMs: 100, route: '/api/ping' }),
      makeSpan({ id: 's-3', startMs: 900, route: '/api/ping' }),
    ];
    const snapshotBefore = JSON.stringify(spans);

    const findings = runRules(spans);

    expect(JSON.stringify(spans)).toBe(snapshotBefore);
    expect(findings).toHaveLength(1);
    expect(findings[0].ruleId).toBe('DUPLICATE_CALL');
  });

  it('detects N_PLUS_ONE_SQL across local 0ms/fast DB (warning) and slow/heavy requests (critical), ignoring trivial SQL', () => {
    const belowCount = makeSpan({
      id: 'span-4x',
      route: '/orders',
      sqlSpans: [
        { template: 'SELECT * FROM customers WHERE id = 1', durationMs: 30, count: 1 },
        { template: 'SELECT * FROM customers WHERE id = 2', durationMs: 30, count: 1 },
        { template: 'SELECT * FROM customers WHERE id = 3', durationMs: 30, count: 1 },
        { template: 'SELECT * FROM customers WHERE id = 4', durationMs: 30, count: 1 },
      ],
    });
    expect(runRules([belowCount])).toEqual([]);

    // Trivial transaction/control SQL should never false-positive even when repeated >= 5 times
    const trivialControl = makeSpan({
      id: 'span-tx',
      route: '/batch',
      durationMs: 400,
      sqlSpans: [
        { template: 'BEGIN', durationMs: 1, count: 6 },
        { template: 'COMMIT', durationMs: 1, count: 6 },
        { template: 'PRAGMA foreign_keys = ON', durationMs: 1, count: 5 },
        { template: 'SELECT 1', durationMs: 1, count: 5 },
      ],
    });
    expect(runRules([trivialControl])).toEqual([]);

    // Fast local SQLite / 0ms logger with count >= 5 and fast request (< 300ms) -> warning
    const localZeroMsWarning = makeSpan({
      id: 'span-local-0ms',
      route: '/api/projects/p1/metrics',
      durationMs: 22,
      sqlSpans: Array.from({ length: 7 }, () => ({
        template: 'select "id" from "verifications" where "verifications"."card_id" = ?',
        durationMs: 0,
        count: 1,
      })),
    });
    const warnFindings = runRules([localZeroMsWarning]);
    expect(warnFindings).toHaveLength(1);
    expect(warnFindings[0]).toMatchObject({
      ruleId: 'N_PLUS_ONE_SQL',
      severity: 'warning',
      target: 'GET /api/projects/p1/metrics',
      sampleSql: 'select "id" from "verifications" where "verifications"."card_id" = ?',
      metrics: {
        count: 7,
        totalDurationMs: 0,
        spanDurationMs: 22,
      },
    });

    // Unmeasured 0ms SQL but slow HTTP request (>= 300ms) or heavy repeat (>= 20) -> critical
    const slowRequestZeroMsSql = makeSpan({
      id: 'span-slow-0ms',
      route: '/api/projects/p1/metrics',
      durationMs: 395,
      sqlSpans: Array.from({ length: 14 }, () => ({
        template: 'select "id" from "verifications" where "verifications"."card_id" = ?',
        durationMs: 0,
        count: 1,
      })),
    });
    expect(runRules([slowRequestZeroMsSql])).toEqual([
      expect.objectContaining({
        ruleId: 'N_PLUS_ONE_SQL',
        severity: 'critical',
        metrics: { count: 14, totalDurationMs: 0, spanDurationMs: 395 },
      }),
    ]);

    const heavyRepeatZeroMsSql = makeSpan({
      id: 'span-20x-0ms',
      route: '/api/feed',
      durationMs: 45,
      sqlSpans: [
        { template: 'SELECT * FROM likes WHERE post_id = @p0', durationMs: 0, count: 20 },
      ],
    });
    expect(runRules([heavyRepeatZeroMsSql])).toEqual([
      expect.objectContaining({
        ruleId: 'N_PLUS_ONE_SQL',
        severity: 'critical',
        sampleSql: 'SELECT * FROM likes WHERE post_id = ?',
        metrics: { count: 20, totalDurationMs: 0, spanDurationMs: 45 },
      }),
    ]);

    const exactHit = makeSpan({
      id: 'span-5x',
      route: '/orders?page=1',
      durationMs: 250,
      sqlSpans: [
        { template: 'SELECT name FROM customers WHERE id = 1', durationMs: 20, count: 1 },
        { template: 'SELECT name FROM customers WHERE id = 2', durationMs: 20, count: 1 },
        { template: 'SELECT name FROM customers WHERE id = 3', durationMs: 20, count: 1 },
        { template: 'SELECT name FROM customers WHERE id = 4', durationMs: 20, count: 1 },
        { template: 'SELECT name FROM customers WHERE id = 5', durationMs: 20, count: 1 },
      ],
    });

    const findings = runRules([exactHit]);
    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({
      ruleId: 'N_PLUS_ONE_SQL',
      severity: 'critical',
      target: 'GET /orders',
      sampleSql: 'SELECT name FROM customers WHERE id = ?',
      metrics: {
        count: 5,
        totalDurationMs: 100,
        spanDurationMs: 250,
      },
    });
  });

  it('detects DUPLICATE_CALL by method + pathname within 2,000ms window and ignores spread-out calls', () => {
    const withinWindow = [
      makeSpan({ id: 's1', method: 'POST', route: '/api/analytics?t=1', startMs: 100 }),
      makeSpan({ id: 's2', method: 'POST', route: '/api/analytics?t=2', startMs: 900 }),
      makeSpan({ id: 's3', method: 'POST', route: '/api/analytics?t=3', startMs: 2100 }),
    ];
    const hit = runRules(withinWindow);
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({
      ruleId: 'DUPLICATE_CALL',
      severity: 'warning',
      target: 'POST /api/analytics',
      metrics: {
        count: 3,
        windowMs: 2000,
      },
    });

    const outsideWindow = [
      makeSpan({ id: 's1', method: 'POST', route: '/api/analytics', startMs: 0 }),
      makeSpan({ id: 's2', method: 'POST', route: '/api/analytics', startMs: 1500 }),
      makeSpan({ id: 's3', method: 'POST', route: '/api/analytics', startMs: 3600 }),
    ];
    expect(runRules(outsideWindow)).toEqual([]);

    const differentMethods = [
      makeSpan({ id: 's1', method: 'GET', route: '/api/analytics', startMs: 0 }),
      makeSpan({ id: 's2', method: 'POST', route: '/api/analytics', startMs: 100 }),
      makeSpan({ id: 's3', method: 'PUT', route: '/api/analytics', startMs: 200 }),
    ];
    expect(runRules(differentMethods)).toEqual([]);
  });

  it('checks exact boundary thresholds for HEAVY_PAYLOAD (> 300 KB) and SLOW_SERVER (> 500ms)', () => {
    const atBoundary = makeSpan({
      payloadBytes: RULES_CONFIG.heavyPayloadBytes,
      timings: { dnsMs: 0, connectMs: 0, ttfbMs: RULES_CONFIG.slowServerTtfbMs, downloadMs: 0 },
    });
    expect(runRules([atBoundary])).toEqual([]);

    const aboveBoundary = makeSpan({
      id: 'span-over',
      route: '/api/export?format=json',
      payloadBytes: RULES_CONFIG.heavyPayloadBytes + 1,
      timings: { dnsMs: 0, connectMs: 0, ttfbMs: RULES_CONFIG.slowServerTtfbMs + 1, downloadMs: 0 },
    });
    const findings = runRules([aboveBoundary]);
    expect(findings.map((f) => f.ruleId)).toEqual(['HEAVY_PAYLOAD', 'SLOW_SERVER']);
    expect(findings.every((f) => f.severity === 'warning')).toBe(true);
  });

  it('sorts critical findings ahead of warning findings', () => {
    const span = makeSpan({
      id: 'span-mixed',
      route: '/orders',
      durationMs: 1200,
      timings: { dnsMs: 5, connectMs: 10, ttfbMs: 900, downloadMs: 20 },
      sqlSpans: [
        { template: 'SELECT name FROM customers WHERE id = $1', durationMs: 800, count: 50 },
      ],
    });

    const findings = runRules([span]);
    expect(findings.map((f) => f.ruleId)).toEqual([
      'N_PLUS_ONE_SQL',
      'SLOW_SERVER',
    ]);
    expect(findings[0].severity).toBe('critical');
    expect(findings[1].severity).toBe('warning');
  });

  it('detects all 3 seeded bottlenecks in public/samples/slow-ecommerce.har', () => {
    const samplePath = resolve(process.cwd(), 'public/samples/slow-ecommerce.har');
    const rawHar = readFileSync(samplePath, 'utf8');
    const parsed = parseHar(rawHar);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const { sanitized } = redactTrace(parsed.data, DEFAULT_REDACTION_RULES);
    const findings = runRules(sanitized);

    expect(findings).toHaveLength(3);
    expect(findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          ruleId: 'SLOW_SERVER',
          severity: 'warning',
          target: 'GET /orders',
        }),
        expect.objectContaining({
          ruleId: 'DUPLICATE_CALL',
          severity: 'warning',
          target: 'POST /api/analytics',
        }),
        expect.objectContaining({
          ruleId: 'HEAVY_PAYLOAD',
          severity: 'warning',
          target: 'GET /api/products/export',
        }),
      ])
    );
  });

  it('detects SEQ_SCAN_HEAVY and ROW_EST_MISMATCH in public/samples/slow-query-explain.json', () => {
    const samplePath = resolve(
      process.cwd(),
      'public/samples/slow-query-explain.json'
    );
    const rawExplain = readFileSync(samplePath, 'utf8');
    const parsed = parseExplain(rawExplain);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const findings = runRules([], parsed.data);
    expect(findings[0]).toMatchObject({
      ruleId: 'SEQ_SCAN_HEAVY',
      severity: 'critical',
      target: 'Seq Scan on orders',
    });
    expect(findings.filter((f) => f.ruleId === 'ROW_EST_MISMATCH')).toHaveLength(
      2
    );
  });

  it('handles estRows = 0 and actualRows = 0 without dividing by zero', () => {
    const zeroEstHit: PlanNode = {
      id: 'p-1',
      nodeType: 'Seq Scan',
      relation: 'events',
      actualTimeMs: 50,
      estRows: 0,
      actualRows: 10,
      rowsRemoved: 0,
      bufferHits: 10,
      diskReads: 0,
      children: [],
    };
    expect(runRules([], zeroEstHit)).toEqual([
      expect.objectContaining({
        ruleId: 'ROW_EST_MISMATCH',
        severity: 'warning',
        target: 'Seq Scan on events',
        metrics: {
          estRows: 0,
          actualRows: 10,
          mismatchFactor: 10,
        },
      }),
    ]);

    const zeroBoth: PlanNode = {
      ...zeroEstHit,
      actualRows: 0,
    };
    expect(runRules([], zeroBoth)).toEqual([]);

    const zeroActualHit: PlanNode = {
      ...zeroEstHit,
      estRows: 25,
      actualRows: 0,
    };
    expect(runRules([], zeroActualHit)).toEqual([
      expect.objectContaining({
        ruleId: 'ROW_EST_MISMATCH',
        severity: 'warning',
        metrics: {
          estRows: 25,
          actualRows: 0,
          mismatchFactor: 25,
        },
      }),
    ]);
  });

  it('uses 2-tier SEQ_SCAN_HEAVY thresholds (ignores <100 rows, warns 100..1000 at >=50%, critical >1000 at >=30%)', () => {
    const tinyTable: PlanNode = {
      id: 'p-tiny',
      nodeType: 'Seq Scan',
      relation: 'settings',
      actualTimeMs: 10,
      estRows: 50,
      actualRows: 50,
      rowsRemoved: 45,
      bufferHits: 2,
      diskReads: 0,
      children: [],
    };
    expect(runRules([], tinyTable)).toEqual([]);

    const devSmallTable: PlanNode = {
      id: 'p-root',
      nodeType: 'Sort',
      actualTimeMs: 20,
      estRows: 20,
      actualRows: 20,
      bufferHits: 5,
      diskReads: 0,
      children: [
        {
          id: 'p-scan',
          nodeType: 'Seq Scan',
          relation: 'verifications',
          actualTimeMs: 12,
          estRows: 20,
          actualRows: 20,
          rowsRemoved: 180,
          bufferHits: 5,
          diskReads: 0,
          children: [],
        },
      ],
    };
    expect(runRules([], devSmallTable)).toEqual([
      expect.objectContaining({
        ruleId: 'SEQ_SCAN_HEAVY',
        severity: 'warning',
        target: 'Seq Scan on verifications',
        metrics: {
          actualTimeMs: 12,
          totalTimeMs: 20,
          sharePct: 60,
          rowsRemoved: 180,
        },
      }),
    ]);
  });

  it('detects SEQ_SCAN_HEAVY for Parallel Seq Scan nodes as well', () => {
    const parallelPlan: PlanNode = {
      id: 'p-root',
      nodeType: 'Gather',
      actualTimeMs: 900,
      estRows: 1000,
      actualRows: 1000,
      bufferHits: 100,
      diskReads: 0,
      children: [
        {
          id: 'p-scan',
          nodeType: 'Parallel Seq Scan',
          relation: 'orders',
          actualTimeMs: 700,
          estRows: 1000,
          actualRows: 1000,
          rowsRemoved: 50000,
          bufferHits: 50,
          diskReads: 20,
          children: [],
        },
      ],
    };

    expect(runRules([], parallelPlan)).toEqual([
      expect.objectContaining({
        ruleId: 'SEQ_SCAN_HEAVY',
        severity: 'critical',
        target: 'Parallel Seq Scan on orders',
      }),
    ]);
  });

  it('detects SEQ_SCAN_HEAVY and ROW_EST_MISMATCH in SQL Server .sqlplan sample', () => {
    const samplePath = resolve(
      process.cwd(),
      'public/samples/sqlserver-slow-plan.sqlplan'
    );
    const rawXml = readFileSync(samplePath, 'utf8');
    const parsed = parseExplain(rawXml);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const findings = runRules([], parsed.data);
    expect(findings[0]).toMatchObject({
      ruleId: 'SEQ_SCAN_HEAVY',
      severity: 'critical',
      target: 'Clustered Index Scan on Orders',
    });
    expect(findings.filter((f) => f.ruleId === 'ROW_EST_MISMATCH')).toHaveLength(
      2
    );
  });

  it('detects SEQ_SCAN_HEAVY in MySQL EXPLAIN FORMAT=JSON sample without false positives on eq_ref', () => {
    const samplePath = resolve(
      process.cwd(),
      'public/samples/mysql-slow-explain.json'
    );
    const rawJson = readFileSync(samplePath, 'utf8');
    const parsed = parseExplain(rawJson);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const findings = runRules([], parsed.data);
    expect(findings).toEqual([
      expect.objectContaining({
        ruleId: 'SEQ_SCAN_HEAVY',
        severity: 'critical',
        target: 'Full Table Scan (ALL) on orders',
      }),
    ]);
  });

  it('detects SEQ_SCAN_HEAVY warning in SQLite EXPLAIN QUERY PLAN sample without flagging indexed searches', () => {
    const samplePath = resolve(
      process.cwd(),
      'public/samples/sqlite-slow-plan.json'
    );
    const rawJson = readFileSync(samplePath, 'utf8');
    const parsed = parseExplain(rawJson);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const findings = runRules([], parsed.data);
    expect(findings).toEqual([
      expect.objectContaining({
        ruleId: 'SEQ_SCAN_HEAVY',
        severity: 'warning',
        target: 'Full Table Scan (SQLite) on tasks',
        metrics: expect.objectContaining({ isSqlitePlan: 1 }),
      }),
    ]);
  });
});
