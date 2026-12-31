import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  detectExplainDialect,
  MAX_EXPLAIN_BYTES,
  parseExplain,
} from '../src/lib/core/explain-parser';

describe('parseExplain — PostgreSQL', () => {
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
    expect(root.dialect).toBe('postgresql');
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
    expect(result.data.dialect).toBe('postgresql');
    expect(result.data.nodeType).toBe('Seq Scan');
    expect(result.data.relation).toBe('users');
    expect(result.data.children).toEqual([]);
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

describe('parseExplain — SQL Server (.sqlplan XML)', () => {
  it('parses src/samples/sqlserver-slow-plan.sqlplan recursively into PlanNode', () => {
    const samplePath = resolve(
      process.cwd(),
      'src/samples/sqlserver-slow-plan.sqlplan'
    );
    const raw = readFileSync(samplePath, 'utf8');

    const result = parseExplain(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const root = result.data;
    expect(root.dialect).toBe('sqlserver');
    expect(root.nodeType).toBe('Hash Match');
    expect(root.actualTimeMs).toBe(842);
    expect(root.estRows).toBe(140);
    expect(root.actualRows).toBe(2480);
    expect(root.bufferHits).toBe(4340);
    expect(root.diskReads).toBe(645);
    expect(root.children).toHaveLength(2);

    const scan = root.children[0];
    expect(scan.nodeType).toBe('Clustered Index Scan');
    expect(scan.relation).toBe('Orders');
    expect(scan.rowsRemoved).toBe(182920);
    expect(scan.actualTimeMs).toBe(780);

    const seek = root.children[1];
    expect(seek.nodeType).toBe('Index Seek');
    expect(seek.relation).toBe('Customers');
    expect(seek.rowsRemoved).toBeUndefined();
  });

  it('handles UTF-8 BOM, multi-thread runtime counters, and Estimated Plans cleanly', () => {
    const multiThreadXml = `\uFEFF<?xml version="1.0" encoding="utf-16"?>
      <ShowPlanXML xmlns="http://schemas.microsoft.com/sqlserver/2004/07/showplan">
        <QueryPlan>
          <RelOp PhysicalOp="Table Scan" LogicalOp="Table Scan" EstimateRows="100" EstimatedTotalSubtreeCost="1.25">
            <RunTimeInformation>
              <RunTimeCountersPerThread Thread="1" ActualRows="40" ActualRowsRead="500" ActualElapsedms="120" ActualLogicalReads="50" ActualPhysicalReads="10" ActualReadAheads="5" />
              <RunTimeCountersPerThread Thread="2" ActualRows="60" ActualRowsRead="700" ActualElapsedms="180" ActualLogicalReads="70" ActualPhysicalReads="15" ActualReadAheads="0" />
            </RunTimeInformation>
            <TableScan>
              <Object Schema="[sales]" Table="[Invoices]" />
            </TableScan>
          </RelOp>
        </QueryPlan>
      </ShowPlanXML>`;

    const runtimeResult = parseExplain(multiThreadXml);
    expect(runtimeResult.ok).toBe(true);
    if (!runtimeResult.ok) return;
    expect(runtimeResult.data).toMatchObject({
      dialect: 'sqlserver',
      nodeType: 'Table Scan',
      relation: 'sales.Invoices',
      actualRows: 100,
      actualTimeMs: 180,
      rowsRemoved: 1100,
      bufferHits: 120,
      diskReads: 30,
    });

    const estimatedXml = `<ShowPlanXML>
      <QueryPlan>
        <RelOp PhysicalOp="Index Seek" EstimateRows="42" EstimatedTotalSubtreeCost="0.032">
          <IndexScan><Object Schema="[dbo]" Table="[Users]" /></IndexScan>
        </RelOp>
      </QueryPlan>
    </ShowPlanXML>`;

    const estimatedResult = parseExplain(estimatedXml);
    expect(estimatedResult.ok).toBe(true);
    if (!estimatedResult.ok) return;
    expect(estimatedResult.data.estRows).toBe(42);
    expect(estimatedResult.data.actualRows).toBe(42);
    expect(estimatedResult.data.actualTimeMs).toBe(0.032);
  });

  it('rejects malformed XML, DOCTYPE declarations, and XML without RelOp', () => {
    expect(parseExplain('<ShowPlanXML><RelOp PhysicalOp="Scan">')).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_SCHEMA' }),
    });

    expect(
      parseExplain('<ShowPlanXML><RelOp PhysicalOp="Scan"></Other></ShowPlanXML>')
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_SCHEMA' }),
    });

    expect(
      parseExplain('<!DOCTYPE foo [<!ENTITY xxe "bad">]><ShowPlanXML />')
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_SCHEMA' }),
    });

    expect(parseExplain('<ShowPlanXML><BatchSequence /></ShowPlanXML>')).toEqual(
      {
        ok: false,
        error: expect.objectContaining({ code: 'INVALID_SCHEMA' }),
      }
    );
  });
});

describe('parseExplain — MySQL / MariaDB (EXPLAIN FORMAT=JSON)', () => {
  it('parses src/samples/mysql-slow-explain.json into a normalized PlanNode tree', () => {
    const samplePath = resolve(
      process.cwd(),
      'src/samples/mysql-slow-explain.json'
    );
    const raw = readFileSync(samplePath, 'utf8');

    const result = parseExplain(raw);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const root = result.data;
    expect(root.dialect).toBe('mysql');
    expect(root.nodeType).toBe('Sort (Filesort)');
    expect(root.actualTimeMs).toBe(17340.5);
    expect(root.children).toHaveLength(1);

    const nestedLoop = root.children[0];
    expect(nestedLoop.nodeType).toBe('Nested Loop');
    expect(nestedLoop.children).toHaveLength(2);

    const ordersScan = nestedLoop.children[0];
    expect(ordersScan.nodeType).toBe('Full Table Scan (ALL)');
    expect(ordersScan.relation).toBe('orders');
    expect(ordersScan.actualTimeMs).toBe(16440.25);
    expect(ordersScan.rowsRemoved).toBeGreaterThan(150_000);

    const customerLookup = nestedLoop.children[1];
    expect(customerLookup.nodeType).toBe('Index Lookup (eq_ref)');
    expect(customerLookup.relation).toBe('customers');
    expect(customerLookup.estRows).toBe(1);
    expect(customerLookup.actualRows).toBe(1);
  });

  it('parses MariaDB ANALYZE FORMAT=JSON with actual runtime rows and timings', () => {
    const mariaJson = {
      query_block: {
        select_id: 1,
        r_total_time_ms: 420.5,
        table: {
          table_name: 'events',
          access_type: 'ALL',
          rows: 100,
          r_rows: 15000,
          r_filtered: 20,
          r_total_time_ms: 410.2,
        },
      },
    };

    const result = parseExplain(mariaJson);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toMatchObject({
      dialect: 'mysql',
      nodeType: 'Full Table Scan (ALL)',
      relation: 'events',
      estRows: 100,
      actualRows: 15000,
      rowsRemoved: 12000,
      actualTimeMs: 420.5,
    });
  });

  it('rejects empty MySQL query_block', () => {
    expect(parseExplain({ query_block: { select_id: 1 } })).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_SCHEMA' }),
    });
  });
});

describe('parseExplain — common validation & dialect detection', () => {
  it('rejects empty string, empty array, invalid JSON, oversized input, and invalid schema', () => {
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

    expect(parseExplain({ hello: 'world' })).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_SCHEMA' }),
    });

    expect(parseExplain([{ Plan: { 'Actual Rows': 10 } }])).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_SCHEMA' }),
    });
  });

  it('infers dialect cleanly for both new and legacy snapshots', () => {
    expect(
      detectExplainDialect({
        id: 'p-1',
        nodeType: 'Hash Match',
        actualTimeMs: 10,
        estRows: 1,
        actualRows: 1,
        bufferHits: 0,
        diskReads: 0,
        children: [],
      })
    ).toBe('sqlserver');

    expect(
      detectExplainDialect({
        id: 'p-2',
        nodeType: 'Sort (Filesort)',
        actualTimeMs: 10,
        estRows: 1,
        actualRows: 1,
        bufferHits: 0,
        diskReads: 0,
        children: [],
      })
    ).toBe('mysql');

    expect(
      detectExplainDialect({
        id: 'p-3',
        nodeType: 'Hash Join',
        actualTimeMs: 10,
        estRows: 1,
        actualRows: 1,
        bufferHits: 0,
        diskReads: 0,
        children: [],
      })
    ).toBe('postgresql');
  });
});
