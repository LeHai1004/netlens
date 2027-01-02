import { DEFAULT_REDACTION_RULES, redactTrace } from '@/lib/core/redactor';
import {
  RULES_CONFIG,
  extractPathname,
  normalizeSqlTemplate,
  runRules,
} from '@/lib/core/rules';
import type { Finding, SqlSpan, TraceSpan } from '@/lib/core/types';
import { getSpanHealth } from '@/components/waterfall/helpers';
import type { EnrichedSpan } from '@/components/waterfall/WaterfallList';

export const COLLECTOR_BASE_URL = 'http://127.0.0.1:3001';
export const COLLECTOR_RELEASES_URL =
  'https://github.com/LeHai1004/netlens/releases/latest';
export const COLLECTOR_EXE_DOWNLOAD_URL =
  'https://github.com/LeHai1004/netlens/releases/latest/download/netlens-collector-win-x64.exe';
export const COLLECTOR_CJS_DOWNLOAD_URL =
  'https://github.com/LeHai1004/netlens/releases/latest/download/netlens-collector.cjs';
export const COLLECTOR_MAX_BUFFER = 200;
export const POLL_INTERVAL_MS = 1500;
export const POLL_TIMEOUT_MS = 1300;

export interface LiveStreamEvent {
  seq: number;
  id: string;
  receivedAt: string;
  span: TraceSpan;
  sqlCount: number;
  redactedCount: number;
  findings: Finding[];
  hasNPlusOne: boolean;
}

export interface CollectorEventsResponse {
  events: LiveStreamEvent[];
  count: number;
  totalBuffered: number;
  latestSeq: number;
  maxBuffer: number;
  updatedAt: string;
}

export interface SimulatedIngestPayload {
  method: string;
  route: string;
  status: number;
  durationMs: number;
  ttfbMs: number;
  payloadBytes: number;
  headers: Record<string, string>;
  sqlLogs: Array<{ sql: string; durationMs: number; count?: number }>;
}

const FORBIDDEN_DEMO_HEADERS = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-auth-token',
]);

export function isLocalHttpOrigin(protocol: string, hostname: string): boolean {
  if (protocol !== 'http:') {
    return false;
  }
  const normalized = hostname.trim().toLowerCase();
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '[::1]' ||
    normalized === '::1'
  );
}

/**
 * Chromium/Edge/Firefox allow secure HTTPS pages (e.g. https://netlens-three.vercel.app)
 * as well as local HTTP loopback pages to reach http://127.0.0.1:3001 when the
 * Local Agent responds with exact-origin CORS + Access-Control-Allow-Private-Network.
 */
export function canPollLocalCollector(
  protocol: string,
  hostname: string
): boolean {
  if (isLocalHttpOrigin(protocol, hostname)) {
    return true;
  }
  return protocol === 'https:' && hostname.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isValidSqlSpan(value: unknown): value is SqlSpan {
  return (
    isRecord(value) &&
    typeof value.template === 'string' &&
    isFiniteNumber(value.durationMs) &&
    isFiniteNumber(value.count)
  );
}

function isValidLiveEvent(value: unknown): value is LiveStreamEvent {
  if (!isRecord(value)) return false;
  if (
    !isFiniteNumber(value.seq) ||
    typeof value.id !== 'string' ||
    typeof value.receivedAt !== 'string' ||
    !isFiniteNumber(value.sqlCount) ||
    !isFiniteNumber(value.redactedCount) ||
    typeof value.hasNPlusOne !== 'boolean' ||
    !Array.isArray(value.findings) ||
    !isRecord(value.span)
  ) {
    return false;
  }

  const span = value.span;
  if (
    typeof span.id !== 'string' ||
    typeof span.method !== 'string' ||
    typeof span.route !== 'string' ||
    !isFiniteNumber(span.status) ||
    !isFiniteNumber(span.startMs) ||
    !isFiniteNumber(span.durationMs) ||
    !isFiniteNumber(span.payloadBytes) ||
    !isRecord(span.timings) ||
    !isRecord(span.headers) ||
    !Array.isArray(span.sqlSpans)
  ) {
    return false;
  }

  const timings = span.timings;
  if (
    !isFiniteNumber(timings.dnsMs) ||
    !isFiniteNumber(timings.connectMs) ||
    !isFiniteNumber(timings.ttfbMs) ||
    !isFiniteNumber(timings.downloadMs)
  ) {
    return false;
  }

  return span.sqlSpans.every(isValidSqlSpan);
}

export function parseCollectorEventsPayload(
  raw: unknown
): CollectorEventsResponse | null {
  if (!isRecord(raw) || !Array.isArray(raw.events)) {
    return null;
  }
  if (
    typeof raw.count !== 'number' ||
    typeof raw.totalBuffered !== 'number' ||
    typeof raw.latestSeq !== 'number' ||
    typeof raw.maxBuffer !== 'number'
  ) {
    return null;
  }

  const events = raw.events.filter(isValidLiveEvent);
  return {
    events,
    count: events.length,
    totalBuffered: raw.totalBuffered,
    latestSeq: raw.latestSeq,
    maxBuffer: raw.maxBuffer,
    updatedAt:
      typeof raw.updatedAt === 'string'
        ? raw.updatedAt
        : new Date().toISOString(),
  };
}

export function buildSimulatedPayload(index: number): SimulatedIngestPayload {
  const step = Math.abs(index) % 5;

  if (step === 0) {
    return {
      method: 'GET',
      route: '/orders?token=demo_live_secret_9f8a&page=1',
      status: 200,
      durationMs: 1240,
      ttfbMs: 1185,
      payloadBytes: 28_400,
      headers: {
        Authorization:
          'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJkZW1vIn0.sig123',
        Cookie: 'session_id=local_demo_sid',
        'x-customer-email': 'minh.nguyen@company.vn',
        'content-type': 'application/json',
      },
      sqlLogs: Array.from({ length: 12 }, (_, idx) => ({
        sql: `SELECT name, tier FROM customers WHERE id = ${idx + 101}`,
        durationMs: 22,
      })),
    };
  }

  if (step === 1) {
    return {
      method: 'GET',
      route: '/api/products/export?format=json',
      status: 200,
      durationMs: 390,
      ttfbMs: 120,
      payloadBytes: 428_000,
      headers: {
        'content-type': 'application/json',
        'cache-control': 'no-cache',
      },
      sqlLogs: [
        {
          sql: 'SELECT id, sku, title, price FROM products ORDER BY updated_at DESC LIMIT 500',
          durationMs: 64,
        },
      ],
    };
  }

  if (step === 2) {
    return {
      method: 'POST',
      route: '/api/checkout',
      status: 500,
      durationMs: 684,
      ttfbMs: 660,
      payloadBytes: 1_240,
      headers: {
        'content-type': 'application/json',
        'x-trace-source': 'checkout-worker',
      },
      sqlLogs: [
        {
          sql: 'BEGIN',
          durationMs: 2,
        },
        {
          sql: "SELECT stock FROM inventory WHERE sku = 'SKU-8841' FOR UPDATE",
          durationMs: 520,
        },
      ],
    };
  }

  if (step === 3) {
    return {
      method: 'GET',
      route: '/api/profile',
      status: 200,
      durationMs: 42,
      ttfbMs: 34,
      payloadBytes: 1_850,
      headers: {
        'content-type': 'application/json',
      },
      sqlLogs: [
        {
          sql: 'SELECT id, display_name FROM users WHERE id = 7',
          durationMs: 8,
        },
      ],
    };
  }

  return {
    method: 'POST',
    route: '/api/analytics/track',
    status: 200,
    durationMs: 58,
    ttfbMs: 46,
    payloadBytes: 640,
    headers: {
      'content-type': 'application/json',
    },
    sqlLogs: [],
  };
}

export function createLocalDemoEvent(
  payload: SimulatedIngestPayload,
  seq: number,
  existingEvents: LiveStreamEvent[],
  nowMs = Date.now()
): LiveStreamEvent {
  const id = `demo-${seq}`;
  const safeHeaders: Record<string, string> = {};
  let strippedCount = 0;

  for (const [k, v] of Object.entries(payload.headers)) {
    const lower = k.trim().toLowerCase();
    if (FORBIDDEN_DEMO_HEADERS.has(lower)) {
      strippedCount += 1;
      continue;
    }
    safeHeaders[lower] = v;
  }

  const rawSqlSpans: SqlSpan[] = payload.sqlLogs.map((item) => ({
    template: item.sql,
    durationMs: item.durationMs,
    count: item.count ?? 1,
  }));

  const candidateSpan: TraceSpan = {
    id,
    method: payload.method.toUpperCase(),
    route: payload.route,
    status: payload.status,
    startMs: nowMs,
    durationMs: payload.durationMs,
    payloadBytes: payload.payloadBytes,
    timings: {
      dnsMs: 0,
      connectMs: 0,
      ttfbMs: payload.ttfbMs,
      downloadMs: Math.max(0, payload.durationMs - payload.ttfbMs),
    },
    headers: safeHeaders,
    sqlSpans: rawSqlSpans,
  };

  const redaction = redactTrace([candidateSpan], DEFAULT_REDACTION_RULES);
  const redactedSpan = redaction.sanitized[0];
  const normalizedSpan: TraceSpan = {
    ...redactedSpan,
    sqlSpans: redactedSpan.sqlSpans.map((item) => ({
      ...item,
      template: normalizeSqlTemplate(item.template),
    })),
  };

  const directFindings = runRules([normalizedSpan]).filter(
    (f) => f.ruleId !== 'DUPLICATE_CALL'
  );

  const routeKey = `${normalizedSpan.method} ${extractPathname(normalizedSpan.route)}`;
  const windowSpans: TraceSpan[] = existingEvents
    .map((item) => item.span)
    .filter((existing) => {
      const key = `${existing.method} ${extractPathname(existing.route)}`;
      return (
        key === routeKey &&
        Math.abs(normalizedSpan.startMs - existing.startMs) <=
          RULES_CONFIG.duplicateWindowMs
      );
    })
    .map((s) => ({
      ...s,
      payloadBytes: 0,
      timings: { dnsMs: 0, connectMs: 0, ttfbMs: 0, downloadMs: 0 },
      headers: {},
      sqlSpans: [],
    }));
  windowSpans.push({
    ...normalizedSpan,
    payloadBytes: 0,
    timings: { dnsMs: 0, connectMs: 0, ttfbMs: 0, downloadMs: 0 },
    headers: {},
    sqlSpans: [],
  });

  const duplicateFindings = runRules(windowSpans)
    .filter((f) => f.ruleId === 'DUPLICATE_CALL')
    .map((f, idx) => ({
      ...f,
      id: idx === 0 ? `duplicate-call-${id}` : `duplicate-call-${id}-${idx + 1}`,
    }));

  const findings = [...directFindings, ...duplicateFindings];
  const sqlCount = normalizedSpan.sqlSpans.reduce((sum, s) => sum + s.count, 0);

  return {
    seq,
    id,
    receivedAt: new Date(nowMs).toISOString(),
    span: normalizedSpan,
    sqlCount,
    redactedCount: strippedCount + redaction.redactedCount,
    findings,
    hasNPlusOne: findings.some((f) => f.ruleId === 'N_PLUS_ONE_SQL'),
  };
}

const DEMO_BASE_TIMESTAMP_MS = Date.UTC(2026, 0, 1, 9, 0, 0);

export function createInitialDemoEvents(
  nowMs = DEMO_BASE_TIMESTAMP_MS
): LiveStreamEvent[] {
  const first = createLocalDemoEvent(
    buildSimulatedPayload(3),
    1,
    [],
    nowMs - 14_000
  );
  const second = createLocalDemoEvent(
    buildSimulatedPayload(1),
    2,
    [first],
    nowMs - 8_000
  );
  const third = createLocalDemoEvent(
    buildSimulatedPayload(0),
    3,
    [first, second],
    nowMs - 2_000
  );
  return [third, second, first];
}

export function toEnrichedSpan(event: LiveStreamEvent): EnrichedSpan {
  return {
    span: event.span,
    findings: event.findings,
    health: getSpanHealth(event.span, event.findings),
  };
}

export function formatEventTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return date.toLocaleTimeString('en-GB', { hour12: false });
}
