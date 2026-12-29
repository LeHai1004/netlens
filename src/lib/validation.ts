import { z } from 'zod';

export const ANALYZE_MAX_BYTES = 8 * 1024;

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

export type AnalyzeLocale = z.infer<typeof analyzeLocaleSchema>;
export type AnalyzeRequest = z.infer<typeof analyzeRequestSchema>;
export type AIDiagnosis = z.infer<typeof aiDiagnosisSchema>;
