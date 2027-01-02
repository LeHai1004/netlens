export type FindingSeverity = 'info' | 'warning' | 'critical';

export type FindingRuleId =
  | 'N_PLUS_ONE_SQL'
  | 'DUPLICATE_CALL'
  | 'HEAVY_PAYLOAD'
  | 'SLOW_SERVER'
  | 'SEQ_SCAN_HEAVY'
  | 'ROW_EST_MISMATCH';

export interface SqlSpan {
  template: string; // vd: "SELECT name FROM customers WHERE id = $1"
  durationMs: number;
  count: number;
}

export interface TraceSpan {
  id: string;
  method: string;
  route: string; // path đã cắt query nhạy cảm
  status: number;
  startMs: number;
  durationMs: number;
  payloadBytes: number;
  timings: {
    dnsMs: number;
    connectMs: number;
    ttfbMs: number;
    downloadMs: number;
  };
  headers: Record<string, string>;
  sqlSpans: SqlSpan[]; // rỗng [] nếu chỉ đọc từ .har
}

export type SqlExplainDialect = 'postgresql' | 'sqlserver' | 'mysql' | 'sqlite';

export interface PlanNode {
  id: string;
  nodeType: string;
  relation?: string;
  dialect?: SqlExplainDialect;
  isEstimated?: boolean;
  actualTimeMs: number;
  estRows: number;
  actualRows: number;
  rowsRemoved?: number;
  bufferHits: number;
  diskReads: number;
  children: PlanNode[];
}

export interface Finding {
  id: string;
  ruleId: FindingRuleId;
  severity: FindingSeverity;
  target: string;
  summary: string;
  metrics: Record<string, number>;
  sampleSql?: string;
}

export interface RedactionRules {
  jwtBearer: boolean;
  cookies: boolean;
  apiKeys: boolean;
  emailsPhones: boolean;
  queryParams: boolean;
}

export interface RedactionDiffItem {
  spanId: string;
  field: string;
  rule: keyof RedactionRules;
  before: string;
  after: string;
}

export interface RedactionResult {
  sanitized: TraceSpan[];
  redactedCount: number;
  diffPreview: RedactionDiffItem[];
}

export interface ParseError {
  code: 'INVALID_JSON' | 'INVALID_SCHEMA' | 'EMPTY_INPUT' | 'TOO_LARGE';
  message: string;
}

export interface CompactAISummary {
  kind: 'har' | 'explain';
  dialect?: SqlExplainDialect;
  totalDurationMs: number;
  requestCount: number;
  findings: Array<{
    ruleId: FindingRuleId;
    severity: FindingSeverity;
    target: string;
    summary: string;
    metrics: Record<string, number>;
    sampleSql?: string;
  }>;
}

export type AsyncResult<T, E = string> =
  | { ok: true; data: T }
  | { ok: false; error: E };
