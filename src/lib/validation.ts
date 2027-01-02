import { z } from 'zod';
import type { PlanNode } from './core/types';

export const ANALYZE_MAX_BYTES = 8 * 1024;
export const SNAPSHOT_MAX_BYTES = 512 * 1024;
export const DELETE_TOKEN_BODY_MAX_BYTES = 2 * 1024;
export const MAX_SNAPSHOT_PLAN_DEPTH = 64;
export const MAX_SNAPSHOT_PLAN_NODES = 2_000;
export const SNAPSHOT_ID_REGEX = /^[A-Za-z0-9_-]{10}$/;

export const findingSeveritySchema = z.enum(['info', 'warning', 'critical']);

export const findingRuleIdSchema = z.enum([
  'N_PLUS_ONE_SQL',
  'DUPLICATE_CALL',
  'HEAVY_PAYLOAD',
  'SLOW_SERVER',
  'SEQ_SCAN_HEAVY',
  'ROW_EST_MISMATCH',
]);

export const compactFindingSchema = z.object({
  ruleId: findingRuleIdSchema,
  severity: findingSeveritySchema,
  target: z.string().trim().min(1).max(200),
  summary: z.string().trim().min(1).max(300),
  metrics: z
    .record(z.string().min(1).max(64), z.number().finite())
    .refine((obj) => Object.keys(obj).length <= 12, {
      message: 'Too many metric keys',
    }),
  sampleSql: z.string().trim().max(400).optional(),
});

export const compactAISummarySchema = z.object({
  kind: z.enum(['har', 'explain']),
  dialect: z.enum(['postgresql', 'sqlserver', 'mysql', 'sqlite']).optional(),
  totalDurationMs: z.number().finite().min(0),
  requestCount: z.number().int().min(0).max(100_000),
  findings: z.array(compactFindingSchema).max(10),
});

export const analyzeLocaleSchema = z.enum(['en', 'vi']);

export const analyzeRequestSchema = z.object({
  summary: compactAISummarySchema,
  locale: analyzeLocaleSchema.default('en'),
});

export const aiDiagnosisSchema = z.object({
  rootCause: z.string().trim().min(1).max(1200),
  impact: z.string().trim().min(1).max(800),
  suggestedFix: z.string().trim().min(1).max(1500),
  codeSnippet: z.string().trim().max(2000).optional(),
});

const sqlSpanSchema = z.object({
  template: z.string().max(1000),
  durationMs: z.number().finite().min(0),
  count: z.number().int().min(0).max(100_000),
});

const traceSpanSchema = z.object({
  id: z.string().trim().min(1).max(128),
  method: z.string().trim().min(1).max(16),
  route: z.string().max(2048),
  status: z.number().int().min(0).max(999),
  startMs: z.number().finite().min(0),
  durationMs: z.number().finite().min(0),
  payloadBytes: z.number().finite().min(0),
  timings: z.object({
    dnsMs: z.number().finite().min(0),
    connectMs: z.number().finite().min(0),
    ttfbMs: z.number().finite().min(0),
    downloadMs: z.number().finite().min(0),
  }),
  headers: z.record(z.string().min(1).max(128), z.string().max(4096)),
  sqlSpans: z.array(sqlSpanSchema).max(200),
});

const planNodeSchema: z.ZodType<PlanNode> = z.lazy(() =>
  z.object({
    id: z.string().trim().min(1).max(128),
    nodeType: z.string().trim().min(1).max(128),
    relation: z.string().max(256).optional(),
    dialect: z.enum(['postgresql', 'sqlserver', 'mysql', 'sqlite']).optional(),
    isEstimated: z.boolean().optional(),
    actualTimeMs: z.number().finite().min(0),
    estRows: z.number().finite().min(0),
    actualRows: z.number().finite().min(0),
    rowsRemoved: z.number().finite().min(0).optional(),
    bufferHits: z.number().finite().min(0),
    diskReads: z.number().finite().min(0),
    children: z.array(planNodeSchema).max(64),
  })
);

function isRawPlanWithinLimits(
  raw: unknown,
  maxDepth: number,
  maxNodes: number
): boolean {
  const stack: Array<{ node: unknown; depth: number }> = [
    { node: raw, depth: 1 },
  ];
  let count = 0;

  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current.depth > maxDepth) {
      return false;
    }
    count += 1;
    if (count > maxNodes) {
      return false;
    }
    if (
      current.node &&
      typeof current.node === 'object' &&
      !Array.isArray(current.node)
    ) {
      const children = (current.node as { children?: unknown }).children;
      if (Array.isArray(children)) {
        if (count + stack.length + children.length > maxNodes) {
          return false;
        }
        for (const child of children) {
          stack.push({ node: child, depth: current.depth + 1 });
        }
      }
    }
  }
  return true;
}

const boundedPlanNodeSchema = z
  .unknown()
  .refine(
    (raw) =>
      isRawPlanWithinLimits(
        raw,
        MAX_SNAPSHOT_PLAN_DEPTH,
        MAX_SNAPSHOT_PLAN_NODES
      ),
    { message: 'Plan tree exceeds maximum depth or node count' }
  )
  .pipe(planNodeSchema);

export const snapshotSummaryStatsSchema = z.object({
  totalDurationMs: z.number().finite().min(0),
  requestCount: z.number().int().min(0).max(100_000),
  flaggedCount: z.number().int().min(0).max(100_000),
  redactedCount: z.number().int().min(0).max(1_000_000),
});

export const snapshotPayloadSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('har'),
    spans: z.array(traceSpanSchema).min(1).max(1000),
  }),
  z.object({
    kind: z.literal('explain'),
    plan: boundedPlanNodeSchema,
  }),
]);

export const createSnapshotRequestSchema = z
  .object({
    kind: z.enum(['har', 'explain']),
    title: z.string().trim().min(1).max(120),
    summaryStats: snapshotSummaryStatsSchema,
    payload: snapshotPayloadSchema,
    aiResult: aiDiagnosisSchema.nullable().optional(),
    ttlDays: z.number().int().min(1).max(30).optional(),
  })
  .refine((data) => data.kind === data.payload.kind, {
    message: 'Snapshot kind must match payload kind',
  });

export const deleteSnapshotBodySchema = z.object({
  deleteToken: z.string().trim().min(1).max(256),
});

export function isValidSnapshotId(id: string): boolean {
  return SNAPSHOT_ID_REGEX.test(id);
}

export type AnalyzeLocale = z.infer<typeof analyzeLocaleSchema>;
export type AIDiagnosis = z.infer<typeof aiDiagnosisSchema>;
export type SnapshotSummaryStats = z.infer<typeof snapshotSummaryStatsSchema>;
export type SnapshotPayload = z.infer<typeof snapshotPayloadSchema>;
