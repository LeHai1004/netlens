import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { parseHar } from '../src/lib/core/har-parser';
import {
  DEFAULT_REDACTION_RULES,
  redactTrace,
  redactUnknown,
} from '../src/lib/core/redactor';
import type { RedactionRules, TraceSpan } from '../src/lib/core/types';

function makeSpan(overrides: Partial<TraceSpan> = {}): TraceSpan {
  return {
    id: 'span-1',
    method: 'GET',
    route: '/api/orders',
    status: 200,
    startMs: 0,
    durationMs: 120,
    payloadBytes: 512,
    timings: { dnsMs: 5, connectMs: 10, ttfbMs: 90, downloadMs: 15 },
    headers: {},
    sqlSpans: [],
    ...overrides,
  };
}

const ALL_OFF: RedactionRules = {
  jwtBearer: false,
  cookies: false,
  apiKeys: false,
  emailsPhones: false,
  queryParams: false,
};

const FAKE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEifQ.c2lnbmF0dXJlLWRlbW8';

describe('redactTrace', () => {
  it('is immutable and never mutates input spans, headers, timings, or sqlSpans', () => {
    const original = [
      makeSpan({
        route: '/orders?token=secret123&page=2',
        headers: {
          authorization: `Bearer ${FAKE_JWT}`,
          cookie: 'sid=abc; theme=dark',
        },
        sqlSpans: [
          {
            template: "SELECT * FROM users WHERE email = 'alice@example.com'",
            durationMs: 12,
            count: 1,
          },
        ],
      }),
    ];
    const snapshotBefore = JSON.stringify(original);

    const result = redactTrace(original, DEFAULT_REDACTION_RULES);

    expect(JSON.stringify(original)).toBe(snapshotBefore);
    expect(result.sanitized[0]).not.toBe(original[0]);
    expect(result.sanitized[0].headers).not.toBe(original[0].headers);
    expect(result.sanitized[0].sqlSpans).not.toBe(original[0].sqlSpans);
    expect(result.redactedCount).toBe(4);
  });

  it('dynamically respects rule toggles (all off and individual rules)', () => {
    const spans = [
      makeSpan({
        route: '/orders?token=abc&page=2',
        headers: {
          authorization: `Bearer ${FAKE_JWT}`,
          cookie: 'sid=123',
          'x-api-key': 'sk_live_demo_999999',
          'x-user': 'hai@example.com',
        },
      }),
    ];

    const none = redactTrace(spans, ALL_OFF);
    expect(none.redactedCount).toBe(0);
    expect(none.diffPreview).toEqual([]);
    expect(none.sanitized[0].headers.authorization).toBe(`Bearer ${FAKE_JWT}`);

    const onlyCookies = redactTrace(spans, { ...ALL_OFF, cookies: true });
    expect(onlyCookies.redactedCount).toBe(1);
    expect(onlyCookies.diffPreview[0]).toMatchObject({
      spanId: 'span-1',
      field: 'headers.cookie',
      rule: 'cookies',
      after: '<REDACTED_COOKIE>',
    });
    expect(onlyCookies.sanitized[0].headers.authorization).toBe(
      `Bearer ${FAKE_JWT}`
    );
  });

  it('redacts sensitive headers completely (authorization, cookie, set-cookie, x-api-key, x-auth-token)', () => {
    const spans = [
      makeSpan({
        headers: {
          authorization: `Bearer ${FAKE_JWT}`,
          cookie: 'session_id=abc; csrftoken=xyz; theme=dark',
          'set-cookie': 'sid=new_val; HttpOnly; Path=/',
          'x-api-key': 'sk_live_1234567890',
          'x-auth-token': 'custom_auth_secret',
          accept: 'application/json',
        },
      }),
    ];

    const result = redactTrace(spans, DEFAULT_REDACTION_RULES);

    expect(result.redactedCount).toBe(5);
    expect(result.sanitized[0].headers).toEqual({
      authorization: '<REDACTED_JWT>',
      cookie: '<REDACTED_COOKIE>',
      'set-cookie': '<REDACTED_COOKIE>',
      'x-api-key': '<REDACTED_API_KEY>',
      'x-auth-token': '<REDACTED_API_KEY>',
      accept: 'application/json',
    });
  });

  it('redacts sensitive query params in URL headers (referer/location) and proxy-authorization', () => {
    const spans = [
      makeSpan({
        headers: {
          referer:
            'https://shop.example.com/checkout?token=secret_ref_123&page=2',
          'proxy-authorization': `Bearer ${FAKE_JWT}`,
        },
      }),
    ];

    const result = redactTrace(spans, DEFAULT_REDACTION_RULES);

    expect(result.redactedCount).toBe(2);
    expect(result.sanitized[0].headers).toEqual({
      referer:
        'https://shop.example.com/checkout?token=<REDACTED_QUERY>&page=2',
      'proxy-authorization': '<REDACTED_JWT>',
    });
  });

  it('redacts sensitive query params while preserving harmless params and redacting PII in URL values', () => {
    const spans = [
      makeSpan({
        route:
          '/orders?token=abc123&page=2&sig=xyz999&contact=buyer@example.com',
      }),
    ];

    const result = redactTrace(spans, DEFAULT_REDACTION_RULES);

    expect(result.sanitized[0].route).toBe(
      '/orders?token=<REDACTED_QUERY>&page=2&sig=<REDACTED_QUERY>&contact=<REDACTED_EMAIL>'
    );
    expect(result.redactedCount).toBe(1);
    expect(result.diffPreview).toHaveLength(1);
    expect(result.diffPreview[0]).toMatchObject({
      spanId: 'span-1',
      field: 'route',
      rule: 'queryParams',
    });
  });

  it('counts 1 field = 1 diff item even when multiple rules match the same field', () => {
    const spans = [
      makeSpan({
        headers: {
          'x-debug-note': `jwt=${FAKE_JWT} key=ghp_abc123456 email=dev@netlens.dev phone=0901234567`,
        },
      }),
    ];

    const result = redactTrace(spans, DEFAULT_REDACTION_RULES);

    expect(result.redactedCount).toBe(1);
    expect(result.diffPreview).toHaveLength(1);
    expect(result.diffPreview[0].rule).toBe('jwtBearer');
    expect(result.sanitized[0].headers['x-debug-note']).toBe(
      'jwt=<REDACTED_JWT> key=<REDACTED_API_KEY> email=<REDACTED_EMAIL> phone=<REDACTED_PHONE>'
    );
  });

  it('is idempotent when re-run on already sanitized spans', () => {
    const spans = [
      makeSpan({
        route: '/orders?token=abc&page=1',
        headers: {
          authorization: `Bearer ${FAKE_JWT}`,
          cookie: 'sid=123',
        },
      }),
    ];

    const first = redactTrace(spans, DEFAULT_REDACTION_RULES);
    const second = redactTrace(first.sanitized, DEFAULT_REDACTION_RULES);

    expect(first.redactedCount).toBe(3);
    expect(second.redactedCount).toBe(0);
    expect(second.diffPreview).toEqual([]);
  });

  it('dynamically redacts all 11 sensitive fields from src/samples/slow-ecommerce.har', () => {
    const samplePath = resolve(process.cwd(), 'src/samples/slow-ecommerce.har');
    const rawHar = readFileSync(samplePath, 'utf8');
    const parsed = parseHar(rawHar);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    const result = redactTrace(parsed.data, DEFAULT_REDACTION_RULES);

    expect(result.redactedCount).toBe(11);
    expect(result.diffPreview).toHaveLength(11);

    const serialized = JSON.stringify(result.sanitized);
    expect(serialized).not.toContain('demo_tok_abc123xyz');
    expect(serialized).not.toContain('demo_sess_987654');
    expect(serialized).not.toContain('demo_csrf_112233');
    expect(serialized).not.toContain('sk_live_demo');
    expect(serialized).not.toContain('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
    expect(serialized).not.toContain('demo_export_sid');
    expect(serialized).toContain('page=1');
    expect(serialized).toContain('format=json');
  });
});

describe('redactUnknown', () => {
  it('recursively redacts secrets nested 3+ levels deep without mutating input', () => {
    const payload = {
      level1: {
        level2: {
          level3: {
            email: 'nested.user@example.com',
            phone: '+84 901 234 567',
            token: FAKE_JWT,
            apiKey: 'AIzaSyDemoKey123456',
            authorization: `Bearer ${FAKE_JWT}`,
            safeCount: 42,
            active: true,
            empty: null,
          },
          items: ['ok', '0987654321', '/cb?code=secret_code&ok=1'],
        },
      },
    };
    const before = JSON.stringify(payload);

    const { sanitized, redactedCount } = redactUnknown(
      payload,
      DEFAULT_REDACTION_RULES
    );

    expect(JSON.stringify(payload)).toBe(before);
    expect(redactedCount).toBe(7);

    const out = sanitized as typeof payload;
    expect(out.level1.level2.level3).toEqual({
      email: '<REDACTED_EMAIL>',
      phone: '<REDACTED_PHONE>',
      token: '<REDACTED_JWT>',
      apiKey: '<REDACTED_API_KEY>',
      authorization: '<REDACTED_JWT>',
      safeCount: 42,
      active: true,
      empty: null,
    });
    expect(out.level1.level2.items).toEqual([
      'ok',
      '<REDACTED_PHONE>',
      '/cb?code=<REDACTED_QUERY>&ok=1',
    ]);
  });

  it('handles primitives, null, empty arrays, and circular references safely', () => {
    expect(redactUnknown(null)).toEqual({ sanitized: null, redactedCount: 0 });
    expect(redactUnknown(123)).toEqual({ sanitized: 123, redactedCount: 0 });
    expect(redactUnknown([])).toEqual({ sanitized: [], redactedCount: 0 });

    const cyclic: Record<string, unknown> = { email: 'loop@example.com' };
    cyclic.self = cyclic;

    const { sanitized, redactedCount } = redactUnknown(
      cyclic,
      DEFAULT_REDACTION_RULES
    );
    const out = sanitized as Record<string, unknown>;
    expect(redactedCount).toBe(1);
    expect(out.email).toBe('<REDACTED_EMAIL>');
    expect(out.self).toBe(out);
  });
});
