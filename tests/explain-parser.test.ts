import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  MAX_EXPLAIN_BYTES,
  parseExplain,
} from '../src/lib/core/explain-parser';

describe('parseExplain', () => {
  it('parses src/samples/slow-query-explain.json recursively into a PlanNode tree', () => {
    const samplePath = resolve(
      process.cwd(),
      'src/samples/slow-query-explain.json'
    );
    const raw = readFileSync(samplePath, 'utf8');

    const result = parseExplain(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const root = result.data;
    expect(root.nodeType).toBe('Hash Join');
    expect(root.actualTimeMs).toBe(842.6);
    expect(root.estRows).toBe(120);
    expect(root.actualRows).toBe(2480);
    expect(root.bufferHits).toBe(312);
    expect(root.diskReads).toBe(4195);
    expect(root.children).toHaveLength(2);

    const seqScan = root.children[0];
    expect(seqScan.nodeType).toBe('Seq Scan');
    expect(seqScan.relation).toBe('orders');
    expect(seqScan.rowsRemoved).toBe(184320);

    const hashNode = root.children[1];
    expect(hashNode.nodeType).toBe('Hash');
    expect(hashNode.children).toHaveLength(1);
    expect(hashNode.children[0].nodeType).toBe('Index Scan');
    expect(hashNode.children[0].relation).toBe('customers');
  });

  it('accepts a single { Plan: { ... } } object as well as array form', () => {
    const result = parseExplain({
      Plan: {
        'Node Type': 'Seq Scan',
        'Relation Name': 'users',
        'Actual Total Time': 12.5,
        'Plan Rows': 10,
        'Actual Rows': 12,
        'Shared Hit Blocks': 4,
        'Shared Read Blocks': 1,
      },
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.nodeType).toBe('Seq Scan');
    expect(result.data.relation).toBe('users');
    expect(result.data.children).toEqual([]);
  });

  it('rejects empty string, empty array, invalid JSON, and oversized input', () => {
    expect(parseExplain('   ')).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'EMPTY_INPUT' }),
    });

    expect(parseExplain([])).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'EMPTY_INPUT' }),
    });

    expect(parseExplain('{not-json')).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_JSON' }),
    });

    const oversized = 'x'.repeat(MAX_EXPLAIN_BYTES + 1);
    expect(parseExplain(oversized)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'TOO_LARGE' }),
    });
  });

  it('rejects invalid schema missing Plan or Node Type', () => {
    expect(parseExplain({ hello: 'world' })).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_SCHEMA' }),
    });

    expect(parseExplain([{ Plan: { 'Actual Rows': 10 } }])).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_SCHEMA' }),
    });
  });

  it('sanitizes negative or missing numeric metrics to 0', () => {
    const result = parseExplain([
      {
        Plan: {
          'Node Type': 'Index Scan',
          'Actual Total Time': -5,
          'Plan Rows': 'bad',
        },
      },
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.actualTimeMs).toBe(0);
    expect(result.data.estRows).toBe(0);
    expect(result.data.actualRows).toBe(0);
    expect(result.data.bufferHits).toBe(0);
    expect(result.data.diskReads).toBe(0);
  });
});
