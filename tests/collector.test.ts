import type { IncomingMessage, ServerResponse } from 'node:http';
import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import {
  CollectorStore,
  DEFAULT_ALLOWED_ORIGINS,
  INGEST_MAX_BYTES,
  MAX_BUFFER_SIZE,
  MAX_TIMESTAMP_MS,
  createCollectorServer,
  parseAllowedOrigins,
  type CollectorRequestHandler,
} from '../collector/server.ts';

interface MockResponseResult {
  status: number;
  headers: Record<string, string>;
  text: string;
  json: <T = unknown>() => T;
}

async function invokeHandler(
  handler: CollectorRequestHandler,
  options: {
    method?: string;
    url?: string;
    headers?: Record<string, string>;
    body?: string | Buffer | Array<string | Buffer>;
  }
): Promise<MockResponseResult> {
  const reqStream = new PassThrough();
  const normalizedHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(options.headers ?? {})) {
    normalizedHeaders[k.toLowerCase()] = v;
  }

  const req = Object.assign(reqStream, {
    method: options.method ?? 'GET',
    url: options.url ?? '/',
    headers: normalizedHeaders,
  }) as unknown as IncomingMessage;

  let statusCode = 200;
  let headersSent = false;
  let writableEnded = false;
  const responseHeaders: Record<string, string> = {};
  const chunks: Buffer[] = [];
  const finishListeners: Array<() => void> = [];

  const res = {
    get headersSent() {
      return headersSent;
    },
    get writableEnded() {
      return writableEnded;
    },
    get destroyed() {
      return false;
    },
    once(event: string, listener: () => void) {
      if (event === 'finish') {
        finishListeners.push(listener);
      }
      return res;
    },
    writeHead(status: number, headers?: Record<string, string | number>) {
      statusCode = status;
      headersSent = true;
      if (headers) {
        for (const [k, v] of Object.entries(headers)) {
          responseHeaders[k.toLowerCase()] = String(v);
        }
      }
      return res;
    },
    end(chunk?: string | Buffer) {
      headersSent = true;
      writableEnded = true;
      if (chunk !== undefined) {
        chunks.push(
          typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk
        );
      }
      for (const listener of finishListeners) {
        listener();
      }
      return res;
    },
  } as unknown as ServerResponse;

  const done = handler(req, res);
  if (Array.isArray(options.body)) {
    for (const part of options.body) {
      reqStream.write(part);
    }
    reqStream.end();
  } else if (options.body !== undefined) {
    reqStream.end(options.body);
  } else {
    reqStream.end();
  }
  await done;

  const text = Buffer.concat(chunks).toString('utf8');
  return {
    status: statusCode,
    headers: responseHeaders,
    text,
    json: <T = unknown>() => JSON.parse(text) as T,
  };
}

describe('CollectorStore (Ring buffer, Redaction & Rule Engine)', () => {
  it('enforces FIFO ring buffer of 200 events max', () => {
    let clock = 1_700_000_000_000;
    const store = new CollectorStore({ now: () => (clock += 5000) });

    for (let i = 1; i <= 205; i += 1) {
      store.ingest({
        method: 'GET',
        route: `/items/${i}`,
        status: 200,
        durationMs: 25,
      });
    }

    const listing = store.list();
    expect(listing.maxBuffer).toBe(MAX_BUFFER_SIZE);
    expect(listing.totalBuffered).toBe(200);
    expect(listing.count).toBe(200);
    expect(listing.latestSeq).toBe(205);
    expect(listing.events[0]?.seq).toBe(205);
    expect(listing.events[0]?.span.route).toBe('/items/205');
    expect(listing.events[199]?.seq).toBe(6);
    expect(listing.events[199]?.span.route).toBe('/items/6');
  });

  it('strips forbidden secret headers and redacts query params, emails, and JWTs', () => {
    const store = new CollectorStore();
    const fakeJwt =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTYifQ.signature12345';

    const event = store.ingest({
      method: 'GET',
      route: '/orders?token=supersecret&page=2',
      status: 200,
      durationMs: 80,
      headers: {
        Authorization: `Bearer ${fakeJwt}`,
        Cookie: 'session_id=abc123',
        'Set-Cookie': 'sid=xyz',
        'x-api-key': 'sk_live_9876543210',
        'x-auth-token': 'internal-secret',
        'Proxy-Authorization': 'Basic dXNlcjpwYXNz',
        'x-user-email': 'minh.nguyen@company.vn',
        'content-type': 'application/json',
      },
      sqlLogs: [
        {
          sql: "SELECT * FROM users WHERE email = 'minh.nguyen@company.vn' AND id = 42",
          durationMs: 12,
        },
      ],
    });

    expect(event.span.route).toBe('/orders?token=<REDACTED_QUERY>&page=2');
    expect(event.span.headers).not.toHaveProperty('authorization');
    expect(event.span.headers).not.toHaveProperty('cookie');
    expect(event.span.headers).not.toHaveProperty('set-cookie');
    expect(event.span.headers).not.toHaveProperty('x-api-key');
    expect(event.span.headers).not.toHaveProperty('x-auth-token');
    expect(event.span.headers).not.toHaveProperty('proxy-authorization');
    expect(event.span.headers['x-user-email']).toBe('<REDACTED_EMAIL>');
    expect(event.span.headers['content-type']).toBe('application/json');
    expect(event.span.sqlSpans[0]?.template).toBe(
      'SELECT * FROM users WHERE email = ? AND id = ?'
    );
    expect(event.redactedCount).toBeGreaterThanOrEqual(8);
  });

  it('flags N+1 SQL, Heavy Payload, Slow Server, and Duplicate Calls within window only', () => {
    let clock = 1_700_000_000_000;
    const store = new CollectorStore({ now: () => clock });

    const nPlusOneEvent = store.ingest({
      method: 'GET',
      route: '/orders',
      status: 200,
      durationMs: 1240,
      ttfbMs: 1180,
      payloadBytes: 400 * 1024,
      sqlLogs: Array.from({ length: 10 }, (_, idx) => ({
        sql: `SELECT name FROM customers WHERE id = ${idx + 1}`,
        durationMs: 25,
      })),
    });

    expect(nPlusOneEvent.hasNPlusOne).toBe(true);
    expect(nPlusOneEvent.sqlCount).toBe(10);
    expect(nPlusOneEvent.findings.map((f) => f.ruleId)).toEqual(
      expect.arrayContaining([
        'N_PLUS_ONE_SQL',
        'HEAVY_PAYLOAD',
        'SLOW_SERVER',
      ])
    );

    clock += 200;
    store.ingest({
      method: 'POST',
      route: '/api/analytics',
      status: 200,
      durationMs: 40,
    });
    clock += 200;
    store.ingest({
      method: 'POST',
      route: '/api/analytics',
      status: 200,
      durationMs: 40,
    });
    clock += 200;
    const thirdCall = store.ingest({
      method: 'POST',
      route: '/api/analytics',
      status: 200,
      durationMs: 40,
    });
    const dupFinding = thirdCall.findings.find(
      (f) => f.ruleId === 'DUPLICATE_CALL'
    );
    expect(dupFinding).toBeDefined();
    expect(dupFinding?.id).toBe(`duplicate-call-${thirdCall.id}`);

    // Outside 2,000ms window: should NOT trigger DUPLICATE_CALL
    clock += 5000;
    const laterCall = store.ingest({
      method: 'POST',
      route: '/api/analytics',
      status: 200,
      durationMs: 40,
      sqlCount: 4,
    });
    expect(
      laterCall.findings.some((f) => f.ruleId === 'DUPLICATE_CALL')
    ).toBe(false);
    expect(laterCall.sqlCount).toBe(4);
  });

  it('parses ALLOWED_ORIGINS env value safely', () => {
    expect(parseAllowedOrigins(undefined)).toEqual([...DEFAULT_ALLOWED_ORIGINS]);
    expect(parseAllowedOrigins('  ')).toEqual([...DEFAULT_ALLOWED_ORIGINS]);
    expect(
      parseAllowedOrigins('http://localhost:3000, http://localhost:3002 ')
    ).toEqual(['http://localhost:3000', 'http://localhost:3002']);
  });
});

describe('Local Collector HTTP handler (:3001)', () => {
  it('refuses to bind to non-loopback hosts and supports IPv6 ::1', async () => {
    expect(() => createCollectorServer({ host: '0.0.0.0' })).toThrow(
      /non-loopback/i
    );

    const { handler } = createCollectorServer({ host: '::1', port: 3001 });
    const res = await invokeHandler(handler, {
      method: 'GET',
      url: '/health',
      headers: { Host: '[::1]:3001' },
    });
    expect(res.status).toBe(200);
    expect(res.json<{ host: string }>().host).toBe('::1');
  });

  it('serves GET /health with security headers', async () => {
    const { handler } = createCollectorServer();
    const res = await invokeHandler(handler, {
      method: 'GET',
      url: '/health',
      headers: { Host: '127.0.0.1:3001' },
    });

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['vary']).toBe('Origin');

    const body = res.json<Record<string, unknown>>();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('netlens-collector');
    expect(body.buffered).toBe(0);
    expect(body.maxBuffer).toBe(200);
  });

  it('blocks DNS rebinding via non-loopback Host headers with 403', async () => {
    const { handler } = createCollectorServer({ port: 3001 });

    const evilHost = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events',
      headers: { Host: 'evil.attacker.com:3001' },
    });
    expect(evilHost.status).toBe(403);

    const wrongPort = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events',
      headers: { Host: 'localhost:9999' },
    });
    expect(wrongPort.status).toBe(403);

    const validLocalhost = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events',
      headers: { Host: 'localhost:3001' },
    });
    expect(validLocalhost.status).toBe(200);
  });

  it('ingests events, supports ?since & ?limit polling, and clears via DELETE /api/events', async () => {
    const { handler } = createCollectorServer();

    for (let i = 1; i <= 4; i += 1) {
      const res = await invokeHandler(handler, {
        method: 'POST',
        url: '/api/ingest',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          method: i === 1 ? 'get' : 'POST',
          route: i === 1 ? '/api/orders?session=secret999' : `/api/step/${i}`,
          status: i === 2 ? 500 : 200,
          durationMs: 120 * i,
          sqlLogs: [{ template: 'SELECT * FROM orders', durationMs: 15, count: 1 }],
        }),
      });
      expect(res.status).toBe(201);
      if (i === 1) {
        const body1 = res.json<{
          ok: boolean;
          event: { seq: number; span: { method: string; route: string } };
        }>();
        expect(body1.ok).toBe(true);
        expect(body1.event.seq).toBe(1);
        expect(body1.event.span.method).toBe('GET');
        expect(body1.event.span.route).toBe('/api/orders?session=<REDACTED_QUERY>');
      }
    }

    const listLimited = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events?limit=2',
    });
    expect(listLimited.status).toBe(200);
    const limitedData = listLimited.json<{
      events: Array<{ seq: number }>;
      count: number;
      totalBuffered: number;
      latestSeq: number;
    }>();
    expect(limitedData.count).toBe(2);
    expect(limitedData.totalBuffered).toBe(4);
    expect(limitedData.latestSeq).toBe(4);
    expect(limitedData.events.map((e) => e.seq)).toEqual([4, 3]);

    const listSince = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events?since=2&limit=10',
    });
    expect(listSince.status).toBe(200);
    const sinceData = listSince.json<{
      events: Array<{ seq: number }>;
      count: number;
    }>();
    expect(sinceData.count).toBe(2);
    expect(sinceData.events.map((e) => e.seq)).toEqual([4, 3]);

    const del = await invokeHandler(handler, {
      method: 'DELETE',
      url: '/api/events',
    });
    expect(del.status).toBe(200);
    expect(del.json()).toEqual({ ok: true, cleared: 4, latestSeq: 4 });

    const afterClear = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events',
    });
    const afterData = afterClear.json<{
      events: unknown[];
      totalBuffered: number;
      latestSeq: number;
    }>();
    expect(afterData.events).toEqual([]);
    expect(afterData.totalBuffered).toBe(0);
    expect(afterData.latestSeq).toBe(4);
  });

  it('enforces strict localhost CORS allowlist and blocks foreign or empty origins with 403', async () => {
    const { handler } = createCollectorServer();

    const allowedPreflight = await invokeHandler(handler, {
      method: 'OPTIONS',
      url: '/api/events',
      headers: { Origin: 'http://localhost:3000' },
    });
    expect(allowedPreflight.status).toBe(204);
    expect(allowedPreflight.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000'
    );
    expect(allowedPreflight.headers['vary']).toBe('Origin');

    const allowedGet = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events',
      headers: { Origin: 'http://127.0.0.1:3000' },
    });
    expect(allowedGet.status).toBe(200);
    expect(allowedGet.headers['access-control-allow-origin']).toBe(
      'http://127.0.0.1:3000'
    );

    const blockedGet = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events',
      headers: { Origin: 'https://evil.example.com' },
    });
    expect(blockedGet.status).toBe(403);
    expect(blockedGet.headers['access-control-allow-origin']).toBeUndefined();

    const blockedEmptyOrigin = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events',
      headers: { Origin: '' },
    });
    expect(blockedEmptyOrigin.status).toBe(403);

    const blockedPreflight = await invokeHandler(handler, {
      method: 'OPTIONS',
      url: '/api/ingest',
      headers: { Origin: 'https://evil.example.com' },
    });
    expect(blockedPreflight.status).toBe(403);
  });

  it('rejects oversized (> 64 KB), spoofed Content-Type, out-of-range timestamp, invalid queries, and wrong routes/methods', async () => {
    const { handler } = createCollectorServer();

    const wrongType = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/ingest',
      headers: { 'Content-Type': 'text/plain; x=application/json' },
      body: '{}',
    });
    expect(wrongType.status).toBe(415);

    const malformed = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/ingest',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid-json',
    });
    expect(malformed.status).toBe(400);

    const badSchema = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/ingest',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method: 'GET', status: 200 }),
    });
    expect(badSchema.status).toBe(400);

    const outOfRangeTimestamp = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/ingest',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        method: 'GET',
        route: '/overflow-time',
        status: 200,
        durationMs: 10,
        timestamp: MAX_TIMESTAMP_MS + 1,
      }),
    });
    expect(outOfRangeTimestamp.status).toBe(400);

    // Multi-chunk stream overflow (> 64 KB)
    const chunkA = '{"method":"POST","route":"/huge","status":200,"durationMs":10,"headers":{"a":"';
    const chunkB = 'x'.repeat(36 * 1024);
    const chunkC = 'y'.repeat(36 * 1024) + '"}}';
    const tooLargeStream = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/ingest',
      headers: { 'Content-Type': 'application/json' },
      body: [chunkA, chunkB, chunkC],
    });
    expect(tooLargeStream.status).toBe(413);
    expect(tooLargeStream.headers['connection']).toBe('close');

    const tooLargeHeader = await invokeHandler(handler, {
      method: 'POST',
      url: '/api/ingest',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': String(INGEST_MAX_BYTES + 1),
      },
      body: '{}',
    });
    expect(tooLargeHeader.status).toBe(413);
    expect(tooLargeHeader.headers['connection']).toBe('close');

    const badSince = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events?since=-5',
    });
    expect(badSince.status).toBe(400);

    const limitZero = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events?limit=0',
    });
    expect(limitZero.status).toBe(400);

    const limitTooHigh = await invokeHandler(handler, {
      method: 'GET',
      url: '/api/events?limit=201',
    });
    expect(limitTooHigh.status).toBe(400);

    const wrongMethod = await invokeHandler(handler, {
      method: 'PUT',
      url: '/api/events',
    });
    expect(wrongMethod.status).toBe(405);

    const notFound = await invokeHandler(handler, {
      method: 'GET',
      url: '/unknown',
    });
    expect(notFound.status).toBe(404);
  });

  it('allows https://netlens-three.vercel.app with Private Network Access preflight and blocks unknown HTTPS origins', async () => {
    const { handler } = createCollectorServer();

    const pnaPreflight = await invokeHandler(handler, {
      method: 'OPTIONS',
      url: '/api/events',
      headers: {
        Host: '127.0.0.1:3001',
        Origin: 'https://netlens-three.vercel.app',
        'Access-Control-Request-Private-Network': 'true',
      },
    });
    expect(pnaPreflight.status).toBe(204);
    expect(pnaPreflight.headers['access-control-allow-origin']).toBe(
      'https://netlens-three.vercel.app'
    );
    expect(pnaPreflight.headers['access-control-allow-private-network']).toBe(
      'true'
    );

    const evilHttps = await invokeHandler(handler, {
      method: 'OPTIONS',
      url: '/api/events',
      headers: {
        Host: '127.0.0.1:3001',
        Origin: 'https://evil-phishing.example.com',
        'Access-Control-Request-Private-Network': 'true',
      },
    });
    expect(evilHttps.status).toBe(403);
  });
});
