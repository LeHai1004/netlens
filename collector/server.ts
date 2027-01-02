import { randomBytes } from 'node:crypto';
import { realpathSync } from 'node:fs';
import http from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { z } from 'zod';
import {
  DEFAULT_REDACTION_RULES,
  isSensitiveApiKeyHeader,
  redactTrace,
} from '../src/lib/core/redactor.ts';
import {
  RULES_CONFIG,
  extractPathname,
  normalizeSqlTemplate,
  runRules,
} from '../src/lib/core/rules.ts';
import type { Finding, SqlSpan, TraceSpan } from '../src/lib/core/types.ts';

export const DEFAULT_COLLECTOR_HOST = '127.0.0.1';
export const DEFAULT_COLLECTOR_PORT = 3001;
export const MAX_BUFFER_SIZE = 200;
export const INGEST_MAX_BYTES = 64 * 1024; // 64 KB
export const MAX_TIMESTAMP_MS = 4_102_444_800_000; // 2100-01-01T00:00:00.000Z
export const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://[::1]:3000',
  'https://netlens-three.vercel.app',
] as const;

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1']);
const LOOPBACK_HOST_HEADERS = new Set(['127.0.0.1', 'localhost', '[::1]']);

const FORBIDDEN_HEADER_NAMES = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-auth-token',
]);

const ALLOWED_METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);

const SqlLogInputSchema = z
  .object({
    template: z.string().trim().min(1).max(2000).optional(),
    sql: z.string().trim().min(1).max(2000).optional(),
    durationMs: z.number().finite().min(0).max(3_600_000),
    count: z.number().int().min(1).max(10_000).optional(),
  })
  .refine(
    (item) => Boolean(item.template || item.sql),
    'Each sqlLogs entry must provide either "template" or "sql".'
  );

export const IngestPayloadSchema = z.object({
  method: z
    .string()
    .trim()
    .min(1)
    .max(16)
    .transform((v) => v.toUpperCase())
    .refine((v) => ALLOWED_METHODS.has(v), 'Unsupported HTTP method.'),
  route: z.string().trim().min(1).max(2048),
  status: z.number().int().min(100).max(599),
  durationMs: z.number().finite().min(0).max(3_600_000),
  payloadBytes: z.number().finite().min(0).max(500_000_000).optional(),
  ttfbMs: z.number().finite().min(0).max(3_600_000).optional(),
  timestamp: z
    .union([
      z.number().finite().min(0).max(MAX_TIMESTAMP_MS),
      z.string().trim().min(1).max(64),
    ])
    .optional(),
  headers: z
    .record(z.string().max(128), z.string().max(4096))
    .refine(
      (obj) => Object.keys(obj).length <= 50,
      'Too many headers (max 50).'
    )
    .optional(),
  sqlLogs: z.array(SqlLogInputSchema).max(200).optional(),
  sqlCount: z.number().int().min(0).max(100_000).optional(),
});

export type IngestPayload = z.infer<typeof IngestPayloadSchema>;

export interface LiveEvent {
  seq: number;
  id: string;
  receivedAt: string;
  span: TraceSpan;
  sqlCount: number;
  redactedCount: number;
  findings: Finding[];
  hasNPlusOne: boolean;
}

export interface CollectorOptions {
  host?: string;
  port?: number;
  maxBuffer?: number;
  allowedOrigins?: readonly string[];
  now?: () => number;
}

class PayloadTooLargeError extends Error {
  constructor() {
    super(`Payload exceeds ${INGEST_MAX_BYTES} bytes limit.`);
    this.name = 'PayloadTooLargeError';
  }
}

class InvalidJsonError extends Error {
  constructor() {
    super('Request body must be valid JSON.');
    this.name = 'InvalidJsonError';
  }
}

function resolveTimestampMs(
  raw: IngestPayload['timestamp'],
  fallbackMs: number
): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const rounded = Math.round(raw);
    if (rounded >= 0 && rounded <= MAX_TIMESTAMP_MS) {
      return rounded;
    }
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= MAX_TIMESTAMP_MS) {
      return parsed;
    }
  }
  return fallbackMs;
}

function formatUrlHost(host: string): string {
  return host.includes(':') && !host.startsWith('[') ? `[${host}]` : host;
}

function isAllowedHostHeader(
  rawHost: string,
  expectedPort: number
): boolean {
  const trimmed = rawHost.trim().toLowerCase();
  if (!trimmed) {
    return false;
  }

  let hostname: string;
  let portPart: string | undefined;

  if (trimmed.startsWith('[')) {
    const closeIdx = trimmed.indexOf(']');
    if (closeIdx < 0) {
      return false;
    }
    hostname = trimmed.slice(0, closeIdx + 1);
    const rest = trimmed.slice(closeIdx + 1);
    if (rest.length > 0) {
      if (!rest.startsWith(':')) {
        return false;
      }
      portPart = rest.slice(1);
    }
  } else {
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx >= 0) {
      hostname = trimmed.slice(0, colonIdx);
      portPart = trimmed.slice(colonIdx + 1);
    } else {
      hostname = trimmed;
    }
  }

  if (!LOOPBACK_HOST_HEADERS.has(hostname)) {
    return false;
  }

  if (portPart !== undefined) {
    if (!/^\d+$/.test(portPart)) {
      return false;
    }
    const parsedPort = Number(portPart);
    if (parsedPort < 1 || parsedPort > 65535) {
      return false;
    }
    if (expectedPort > 0 && parsedPort !== expectedPort) {
      return false;
    }
  }

  return true;
}

function stripForbiddenHeaders(headers?: Record<string, string>): {
  safeHeaders: Record<string, string>;
  strippedCount: number;
} {
  const safeHeaders: Record<string, string> = {};
  let strippedCount = 0;

  if (!headers) {
    return { safeHeaders, strippedCount };
  }

  for (const [key, value] of Object.entries(headers)) {
    const normalized = key.trim().toLowerCase();
    if (
      !normalized ||
      normalized === '__proto__' ||
      normalized === 'constructor' ||
      normalized === 'prototype'
    ) {
      continue;
    }
    if (
      FORBIDDEN_HEADER_NAMES.has(normalized) ||
      isSensitiveApiKeyHeader(normalized)
    ) {
      strippedCount += 1;
      continue;
    }
    safeHeaders[normalized] = value;
  }

  return { safeHeaders, strippedCount };
}

function toLightweightDuplicateSpan(span: TraceSpan): TraceSpan {
  return {
    ...span,
    payloadBytes: 0,
    timings: { dnsMs: 0, connectMs: 0, ttfbMs: 0, downloadMs: 0 },
    headers: {},
    sqlSpans: [],
  };
}

export class CollectorStore {
  private readonly maxBuffer: number;
  private readonly now: () => number;
  private readonly startedAtMs: number;
  private events: LiveEvent[] = [];
  private seq = 0;
  private updatedAtIso: string;

  constructor(options?: { maxBuffer?: number; now?: () => number }) {
    this.maxBuffer = Math.max(
      1,
      Math.floor(options?.maxBuffer ?? MAX_BUFFER_SIZE)
    );
    this.now = options?.now ?? (() => Date.now());
    this.startedAtMs = this.now();
    this.updatedAtIso = new Date(this.startedAtMs).toISOString();
  }

  ingest(input: IngestPayload): LiveEvent {
    const nowMs = this.now();
    const eventTimeMs = resolveTimestampMs(input.timestamp, nowMs);
    const receivedAt = new Date(eventTimeMs).toISOString();

    this.seq += 1;
    const seq = this.seq;
    const id = `live-${seq}-${randomBytes(3).toString('hex')}`;

    const { safeHeaders, strippedCount } = stripForbiddenHeaders(input.headers);

    const rawSqlSpans: SqlSpan[] = (input.sqlLogs ?? []).map((entry) => ({
      template: entry.template ?? entry.sql ?? '',
      durationMs: Math.round(entry.durationMs * 100) / 100,
      count: entry.count ?? 1,
    }));

    const durationMs = Math.round(input.durationMs * 100) / 100;
    const ttfbMs =
      input.ttfbMs !== undefined
        ? Math.min(durationMs, Math.round(input.ttfbMs * 100) / 100)
        : durationMs;
    const downloadMs = Math.max(
      0,
      Math.round((durationMs - ttfbMs) * 100) / 100
    );

    const candidateSpan: TraceSpan = {
      id,
      method: input.method,
      route: input.route,
      status: input.status,
      startMs: eventTimeMs,
      durationMs,
      payloadBytes: Math.round(input.payloadBytes ?? 0),
      timings: {
        dnsMs: 0,
        connectMs: 0,
        ttfbMs,
        downloadMs,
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

    const currentRouteKey = `${normalizedSpan.method} ${extractPathname(normalizedSpan.route)}`;
    const windowSpans: TraceSpan[] = [];
    for (const existing of this.events) {
      const span = existing.span;
      const key = `${span.method} ${extractPathname(span.route)}`;
      if (
        key === currentRouteKey &&
        Math.abs(normalizedSpan.startMs - span.startMs) <=
          RULES_CONFIG.duplicateWindowMs
      ) {
        windowSpans.push(toLightweightDuplicateSpan(span));
      }
    }
    windowSpans.push(toLightweightDuplicateSpan(normalizedSpan));

    const duplicateFindings = runRules(windowSpans)
      .filter((f) => f.ruleId === 'DUPLICATE_CALL')
      .map((finding, idx) => ({
        ...finding,
        id: idx === 0 ? `duplicate-call-${id}` : `duplicate-call-${id}-${idx + 1}`,
      }));

    const findings = [...directFindings, ...duplicateFindings];
    const hasNPlusOne = findings.some((f) => f.ruleId === 'N_PLUS_ONE_SQL');

    const computedSqlCount = normalizedSpan.sqlSpans.reduce(
      (sum, s) => sum + s.count,
      0
    );
    const sqlCount =
      computedSqlCount > 0 ? computedSqlCount : (input.sqlCount ?? 0);

    const liveEvent: LiveEvent = {
      seq,
      id,
      receivedAt,
      span: normalizedSpan,
      sqlCount,
      redactedCount: strippedCount + redaction.redactedCount,
      findings,
      hasNPlusOne,
    };

    this.events.push(liveEvent);
    if (this.events.length > this.maxBuffer) {
      this.events.splice(0, this.events.length - this.maxBuffer);
    }
    this.updatedAtIso = new Date(nowMs).toISOString();

    return liveEvent;
  }

  list(options?: { since?: number; limit?: number }): {
    events: LiveEvent[];
    count: number;
    totalBuffered: number;
    latestSeq: number;
    maxBuffer: number;
    updatedAt: string;
  } {
    const since = options?.since ?? 0;
    const limit = Math.min(
      this.maxBuffer,
      Math.max(1, options?.limit ?? this.maxBuffer)
    );

    const filtered =
      since > 0
        ? this.events.filter((item) => item.seq > since)
        : [...this.events];

    const newestFirst = filtered.reverse().slice(0, limit);

    return {
      events: newestFirst,
      count: newestFirst.length,
      totalBuffered: this.events.length,
      latestSeq: this.seq,
      maxBuffer: this.maxBuffer,
      updatedAt: this.updatedAtIso,
    };
  }

  clear(): { cleared: number; latestSeq: number } {
    const cleared = this.events.length;
    this.events = [];
    this.updatedAtIso = new Date(this.now()).toISOString();
    return { cleared, latestSeq: this.seq };
  }

  getStats(): {
    buffered: number;
    maxBuffer: number;
    latestSeq: number;
    uptimeSec: number;
  } {
    return {
      buffered: this.events.length,
      maxBuffer: this.maxBuffer,
      latestSeq: this.seq,
      uptimeSec: Math.max(0, Math.floor((this.now() - this.startedAtMs) / 1000)),
    };
  }
}

export function parseAllowedOrigins(envValue?: string): string[] {
  if (!envValue || !envValue.trim()) {
    return [...DEFAULT_ALLOWED_ORIGINS];
  }
  const parsed = envValue
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : [...DEFAULT_ALLOWED_ORIGINS];
}

function validateBindHost(host: string): string {
  const normalized = host.trim().toLowerCase();
  if (!LOOPBACK_HOSTS.has(normalized)) {
    throw new Error(
      `Refusing to bind NetLens Collector to non-loopback host "${host}". Use 127.0.0.1, localhost, or ::1.`
    );
  }
  return normalized;
}

function sendJson(
  res: ServerResponse,
  statusCode: number,
  body: unknown,
  extraHeaders?: Record<string, string>
): void {
  if (res.writableEnded || res.destroyed) {
    return;
  }
  const payload = JSON.stringify(body);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin',
    'Content-Length': Buffer.byteLength(payload, 'utf8'),
    ...extraHeaders,
  });
  res.end(payload);
}

function readJsonBodyWithLimit(
  req: IncomingMessage,
  maxBytes: number
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const contentLengthHeader = req.headers['content-length'];
    if (contentLengthHeader) {
      const declared = Number(contentLengthHeader);
      if (Number.isFinite(declared) && declared > maxBytes) {
        req.pause();
        reject(new PayloadTooLargeError());
        return;
      }
    }

    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const finishError = (err: Error) => {
      if (settled) return;
      settled = true;
      chunks.length = 0;
      reject(err);
    };

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf =
        typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        req.pause();
        finishError(new PayloadTooLargeError());
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (totalBytes === 0) {
        chunks.length = 0;
        reject(new InvalidJsonError());
        return;
      }
      const rawText = Buffer.concat(chunks).toString('utf8');
      chunks.length = 0;
      try {
        resolve(JSON.parse(rawText));
      } catch {
        reject(new InvalidJsonError());
      }
    });

    req.on('aborted', () => {
      finishError(new Error('Request aborted by client.'));
    });

    req.on('error', (err) => {
      finishError(err instanceof Error ? err : new Error('Stream read error.'));
    });
  });
}

function parseNonNegativeIntParam(
  raw: string | null,
  name: string
): { ok: true; value?: number } | { ok: false; error: string } {
  if (raw === null || raw === '') {
    return { ok: true, value: undefined };
  }
  if (!/^\d+$/.test(raw)) {
    return {
      ok: false,
      error: `Query parameter "${name}" must be a non-negative integer.`,
    };
  }
  const num = Number(raw);
  if (!Number.isSafeInteger(num)) {
    return { ok: false, error: `Query parameter "${name}" is out of range.` };
  }
  return { ok: true, value: num };
}

export type CollectorRequestHandler = (
  req: IncomingMessage,
  res: ServerResponse
) => Promise<void>;

export function createCollectorServer(options?: CollectorOptions): {
  server: Server;
  handler: CollectorRequestHandler;
  store: CollectorStore;
  host: string;
  port: number;
  allowedOrigins: Set<string>;
} {
  const host = validateBindHost(options?.host ?? DEFAULT_COLLECTOR_HOST);
  const urlHost = formatUrlHost(host);
  const port = options?.port ?? DEFAULT_COLLECTOR_PORT;
  const maxBuffer = Math.max(
    1,
    Math.floor(options?.maxBuffer ?? MAX_BUFFER_SIZE)
  );
  const allowedOrigins = new Set(
    options?.allowedOrigins ?? DEFAULT_ALLOWED_ORIGINS
  );
  const store = new CollectorStore({ maxBuffer, now: options?.now });

  const handler: CollectorRequestHandler = async (req, res) => {
    try {
      const hostHeader = req.headers.host;
      if (
        hostHeader !== undefined &&
        !isAllowedHostHeader(hostHeader, port)
      ) {
        sendJson(res, 403, {
          error: 'Host header is not a permitted loopback address.',
        });
        return;
      }

      const method = (req.method ?? 'GET').toUpperCase();
      const originHeader = req.headers.origin;
      const corsHeaders: Record<string, string> = {};

      if (originHeader !== undefined) {
        if (!allowedOrigins.has(originHeader)) {
          sendJson(res, 403, {
            error: 'Origin not allowed by local collector CORS policy.',
          });
          return;
        }
        corsHeaders['Access-Control-Allow-Origin'] = originHeader;
        corsHeaders['Access-Control-Allow-Methods'] =
          'GET, POST, DELETE, OPTIONS';
        corsHeaders['Access-Control-Allow-Headers'] = 'Content-Type';
        corsHeaders['Access-Control-Max-Age'] = '600';
        if (
          req.headers['access-control-request-private-network'] === 'true'
        ) {
          corsHeaders['Access-Control-Allow-Private-Network'] = 'true';
        }
      }

      if (method === 'OPTIONS') {
        const varyHeader =
          req.headers['access-control-request-private-network'] === 'true'
            ? 'Origin, Access-Control-Request-Private-Network'
            : 'Origin';
        res.writeHead(204, {
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          Vary: varyHeader,
          ...corsHeaders,
        });
        res.end();
        return;
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(req.url ?? '/', `http://${urlHost}:${port}`);
      } catch {
        sendJson(res, 400, { error: 'Invalid request URL.' }, corsHeaders);
        return;
      }

      const pathname = parsedUrl.pathname;

      if (pathname === '/health') {
        if (method !== 'GET') {
          sendJson(
            res,
            405,
            { error: 'Method not allowed.' },
            { ...corsHeaders, Allow: 'GET, OPTIONS' }
          );
          return;
        }
        const stats = store.getStats();
        sendJson(
          res,
          200,
          {
            status: 'ok',
            service: 'netlens-collector',
            host,
            port,
            buffered: stats.buffered,
            maxBuffer: stats.maxBuffer,
            uptimeSec: stats.uptimeSec,
          },
          corsHeaders
        );
        return;
      }

      if (pathname === '/api/ingest') {
        if (method !== 'POST') {
          sendJson(
            res,
            405,
            { error: 'Method not allowed.' },
            { ...corsHeaders, Allow: 'POST, OPTIONS' }
          );
          return;
        }

        const mediaType = (req.headers['content-type'] ?? '')
          .split(';')[0]
          ?.trim()
          .toLowerCase();
        if (mediaType !== 'application/json') {
          sendJson(
            res,
            415,
            { error: 'Content-Type must be application/json.' },
            corsHeaders
          );
          return;
        }

        let rawBody: unknown;
        try {
          rawBody = await readJsonBodyWithLimit(req, INGEST_MAX_BYTES);
        } catch (err) {
          if (res.writableEnded || res.destroyed) {
            return;
          }
          if (err instanceof PayloadTooLargeError) {
            if (typeof res.once === 'function') {
              res.once('finish', () => {
                if (typeof req.destroy === 'function') {
                  req.destroy();
                }
              });
            }
            sendJson(
              res,
              413,
              { error: err.message },
              { ...corsHeaders, Connection: 'close' }
            );
            return;
          }
          sendJson(
            res,
            400,
            { error: err instanceof Error ? err.message : 'Invalid JSON body.' },
            corsHeaders
          );
          return;
        }

        const parsed = IngestPayloadSchema.safeParse(rawBody);
        if (!parsed.success) {
          sendJson(
            res,
            400,
            {
              error: 'Invalid ingest event payload.',
              details: parsed.error.issues.slice(0, 5).map((issue) => ({
                path: issue.path.join('.'),
                message: issue.message,
              })),
            },
            corsHeaders
          );
          return;
        }

        const event = store.ingest(parsed.data);
        sendJson(res, 201, { ok: true, event }, corsHeaders);
        return;
      }

      if (pathname === '/api/events') {
        if (method === 'GET') {
          const sinceParam = parseNonNegativeIntParam(
            parsedUrl.searchParams.get('since'),
            'since'
          );
          if (!sinceParam.ok) {
            sendJson(res, 400, { error: sinceParam.error }, corsHeaders);
            return;
          }

          const limitParam = parseNonNegativeIntParam(
            parsedUrl.searchParams.get('limit'),
            'limit'
          );
          if (!limitParam.ok) {
            sendJson(res, 400, { error: limitParam.error }, corsHeaders);
            return;
          }
          if (
            limitParam.value !== undefined &&
            (limitParam.value < 1 || limitParam.value > maxBuffer)
          ) {
            sendJson(
              res,
              400,
              {
                error: `Query parameter "limit" must be between 1 and ${maxBuffer}.`,
              },
              corsHeaders
            );
            return;
          }

          const listing = store.list({
            since: sinceParam.value,
            limit: limitParam.value,
          });
          sendJson(res, 200, listing, corsHeaders);
          return;
        }

        if (method === 'DELETE') {
          const result = store.clear();
          sendJson(res, 200, { ok: true, ...result }, corsHeaders);
          return;
        }

        sendJson(
          res,
          405,
          { error: 'Method not allowed.' },
          { ...corsHeaders, Allow: 'GET, DELETE, OPTIONS' }
        );
        return;
      }

      sendJson(res, 404, { error: 'Not found.' }, corsHeaders);
    } catch {
      if (!res.headersSent) {
        sendJson(res, 500, { error: 'Internal collector error.' });
      }
    }
  };

  const server = http.createServer((req, res) => {
    void handler(req, res);
  });

  return { server, handler, store, host, port, allowedOrigins };
}

function isDirectExecution(): boolean {
  if (typeof import.meta?.url !== 'string') return false;
  const entry = process.argv[1];
  if (!entry) return false;
  let resolvedPath = path.resolve(entry);
  try {
    resolvedPath = realpathSync(resolvedPath);
  } catch {
    // Fallback to path.resolve(entry) if realpath fails
  }
  const entryUrl = pathToFileURL(resolvedPath).href;
  if (process.platform === 'win32') {
    return import.meta.url.toLowerCase() === entryUrl.toLowerCase();
  }
  return import.meta.url === entryUrl;
}

export function startCollectorCli(): void {
  const envHost = process.env.COLLECTOR_HOST ?? DEFAULT_COLLECTOR_HOST;
  const rawPort = process.env.COLLECTOR_PORT;
  const envPort = rawPort ? Number(rawPort) : DEFAULT_COLLECTOR_PORT;

  if (!Number.isInteger(envPort) || envPort < 1 || envPort > 65535) {
    console.error(
      `[netlens-collector] Invalid COLLECTOR_PORT="${rawPort}". Must be 1..65535.`
    );
    process.exit(1);
  }

  const allowedOrigins = parseAllowedOrigins(
    process.env.COLLECTOR_ALLOWED_ORIGINS
  );

  const { server, host, port } = createCollectorServer({
    host: envHost,
    port: envPort,
    allowedOrigins,
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `[netlens-collector] Port ${port} on ${host} is already in use. Set COLLECTOR_PORT to use another port.`
      );
    } else {
      console.error(`[netlens-collector] Server error: ${err.message}`);
    }
    process.exit(1);
  });

  server.listen(port, host, () => {
    const displayUrl = `http://${formatUrlHost(host)}:${port}`;
    console.log('');
    console.log('  NetLens Local Agent (Live Stream Collector)');
    console.log('  -------------------------------------------');
    console.log(`  Listening : ${displayUrl} (RAM ring buffer: ${MAX_BUFFER_SIZE} events)`);
    console.log('  Web UI    : https://netlens-three.vercel.app/app?mode=live');
    console.log(`  Ingest    : POST ${displayUrl}/api/ingest`);
    console.log(`  CORS      : ${allowedOrigins.join(', ')}`);
    console.log('  Press Ctrl+C to stop.');
    console.log('');
  });

  const shutdown = (signal: string) => {
    console.log(`\n[netlens-collector] Received ${signal}, shutting down...`);
    server.closeIdleConnections?.();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

if (isDirectExecution()) {
  startCollectorCli();
}
