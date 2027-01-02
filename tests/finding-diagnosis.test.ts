import { describe, expect, it } from 'vitest';

import type { Finding } from '../src/lib/core/types';
import {
  explainFinding,
  extractSqlContext,
} from '../src/lib/finding-diagnosis';

describe('extractSqlContext', () => {
  it('extracts table and WHERE filter column across SQLite, PostgreSQL, SQL Server, and MySQL', () => {
    expect(
      extractSqlContext(
        'select "id", "card_id" from "verifications" where "verifications"."card_id" = ? order by "verifications"."created_at" desc'
      )
    ).toEqual({
      table: 'verifications',
      filterColumn: 'card_id',
    });

    expect(
      extractSqlContext(
        'SELECT [Id], [Name] FROM [dbo].[Orders] WHERE [CustomerId] = ?'
      )
    ).toEqual({
      table: 'Orders',
      filterColumn: 'CustomerId',
    });

    expect(
      extractSqlContext('SELECT * FROM `line_items` WHERE `order_id` IN (?)')
    ).toEqual({
      table: 'line_items',
      filterColumn: 'order_id',
    });
  });
});

describe('explainFinding', () => {
  it('produces localized VI and EN explanations with table context and copyText for N_PLUS_ONE_SQL', () => {
    const finding: Finding = {
      id: 'n-1',
      ruleId: 'N_PLUS_ONE_SQL',
      severity: 'critical',
      target: 'GET /api/v1/projects/p1/metrics',
      summary: 'Repeated SQL query executed 14 times.',
      metrics: { count: 14, totalDurationMs: 0, spanDurationMs: 385 },
      sampleSql:
        'select "id" from "verifications" where "verifications"."card_id" = ?',
    };

    const vi = explainFinding(finding, 'vi');
    expect(vi.title).toContain('N+1');
    expect(vi.why).toContain('14 lần');
    expect(vi.why).toContain('"verifications"');
    expect(vi.why).toContain('"card_id"');
    expect(vi.approach).toContain('WHERE card_id IN (...)');
    expect(vi.copyText).toContain('[NetLens] N_PLUS_ONE_SQL (CRITICAL)');
    expect(vi.copyText).toContain('SQL: select "id" from "verifications"');

    const en = explainFinding(finding, 'en');
    expect(en.why).toContain('14 times');
    expect(en.why).toContain('"verifications"');
    expect(en.approach).toContain('WHERE card_id IN (...)');
  });

  it('covers all 6 RuleIds in both VI and EN without empty sections', () => {
    const samples: Finding[] = [
      {
        id: '1',
        ruleId: 'N_PLUS_ONE_SQL',
        severity: 'warning',
        target: 'GET /metrics',
        summary: 'summary',
        metrics: { count: 7, totalDurationMs: 0, spanDurationMs: 25 },
        sampleSql: 'SELECT * FROM items WHERE order_id = ?',
      },
      {
        id: '2',
        ruleId: 'DUPLICATE_CALL',
        severity: 'warning',
        target: 'GET /api/auth/me',
        summary: 'summary',
        metrics: { count: 8, windowMs: 1200, totalDurationMs: 160 },
      },
      {
        id: '3',
        ruleId: 'HEAVY_PAYLOAD',
        severity: 'warning',
        target: 'GET /export',
        summary: 'summary',
        metrics: { payloadBytes: 512000, thresholdBytes: 307200 },
      },
      {
        id: '4',
        ruleId: 'SLOW_SERVER',
        severity: 'warning',
        target: 'GET /orders',
        summary: 'summary',
        metrics: { ttfbMs: 850, durationMs: 920, thresholdMs: 500 },
      },
      {
        id: '5',
        ruleId: 'SEQ_SCAN_HEAVY',
        severity: 'warning',
        target: 'Seq Scan on verifications',
        summary: 'summary',
        metrics: { actualTimeMs: 12, totalTimeMs: 20, sharePct: 60, rowsRemoved: 180 },
      },
      {
        id: '6',
        ruleId: 'ROW_EST_MISMATCH',
        severity: 'warning',
        target: 'Hash Join',
        summary: 'summary',
        metrics: { estRows: 5, actualRows: 500, mismatchFactor: 100 },
      },
    ];

    for (const locale of ['vi', 'en'] as const) {
      for (const finding of samples) {
        const result = explainFinding(finding, locale);
        expect(result.title.length).toBeGreaterThan(3);
        expect(result.why.length).toBeGreaterThan(20);
        expect(result.impact.length).toBeGreaterThan(20);
        expect(result.approach.length).toBeGreaterThan(20);
        expect(result.copyText).toContain(finding.ruleId);
      }
    }
  });

  it('formats SQLite SEQ_SCAN_HEAVY findings honestly without claiming 0ms/0 rows', () => {
    const sqliteFinding: Finding = {
      id: 'seq-scan-plan-2',
      ruleId: 'SEQ_SCAN_HEAVY',
      severity: 'warning',
      target: 'Full Table Scan (SQLite) on tasks',
      summary: 'SQLite full table scan (SCAN tasks) without an index.',
      metrics: {
        actualTimeMs: 0,
        totalTimeMs: 0,
        sharePct: 0,
        rowsRemoved: 0,
        isSqlitePlan: 1,
      },
    };

    const vi = explainFinding(sqliteFinding, 'vi');
    expect(vi.title).toContain('SQLite');
    expect(vi.why).not.toContain('0%');
    expect(vi.approach).toContain('CREATE INDEX');

    const en = explainFinding(sqliteFinding, 'en');
    expect(en.title).toContain('SQLite');
    expect(en.why).not.toContain('0%');
    expect(en.approach).toContain('CREATE INDEX');
  });
});
