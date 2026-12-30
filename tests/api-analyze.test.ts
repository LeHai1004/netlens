import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CompactAISummary } from '@/lib/core/types';
import { resetMemoryRateLimiter } from '@/lib/db/redis';

const analyzeWithAIMock = vi.fn();

vi.mock('@/lib/ai/adapter', () => ({
  analyzeWithAI: (...args: unknown[]) => analyzeWithAIMock(...args),
}));

import { POST } from '@/app/api/analyze/route';

function buildValidSummary(overrides?: Partial<CompactAISummary>): CompactAISummary {
  return {
    kind: 'har',
    totalDurationMs: 1240,
    requestCount: 7,
    findings: [
      {
        ruleId: 'SLOW_SERVER',
        severity: 'warning',
        target: 'GET /orders',
        summary: 'TTFB 1125ms exceeds 500ms threshold.',
        metrics: { ttfbMs: 1125 },
      },
    ],
    ...overrides,
  };
}

function makeRequest(
  body: unknown,
  headers: Record<string, string> = {}
): Request {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  return new Request('http://localhost:3000/api/analyze', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '203.0.113.10',
      ...headers,
    },
    body: payload,
  });
}

describe('POST /api/analyze', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetMemoryRateLimiter();
  });

  it('returns 200 with AI diagnosis and security headers on valid request', async () => {
    analyzeWithAIMock.mockResolvedValueOnce({
      ok: true,
      data: {
        rootCause: 'Slow database query behind GET /orders.',
        impact: 'Users wait 1.24s before first paint.',
        suggestedFix: 'Add composite index on orders(user_id, created_at).',
        codeSnippet: 'CREATE INDEX idx_orders_user ON orders(user_id);',
      },
    });

    const res = await POST(
      makeRequest({ summary: buildValidSummary(), locale: 'vi' })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-ratelimit-limit')).toBe('10');
    expect(json.diagnosis.rootCause).toContain('Slow database query');
    expect(analyzeWithAIMock).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'har' }),
      { locale: 'vi' }
    );
  });

  it('re-scans and redacts raw secrets in summary before sending to AI', async () => {
    analyzeWithAIMock.mockResolvedValueOnce({
      ok: true,
      data: {
        rootCause: 'Redacted safely.',
        impact: 'Low',
        suggestedFix: 'Keep secrets out of summaries.',
      },
    });

    const dirtySummary = buildValidSummary({
      findings: [
        {
          ruleId: 'SLOW_SERVER',
          severity: 'warning',
          target: 'GET /orders?token=super_secret_123&page=1',
          summary:
            'Contact alice@example.com with key sk_live_1234567890abcdef',
          metrics: { ttfbMs: 900 },
        },
      ],
    });

    const res = await POST(makeRequest({ summary: dirtySummary }));
    expect(res.status).toBe(200);

    const passedSummary = analyzeWithAIMock.mock.calls[0]?.[0] as CompactAISummary;
    expect(passedSummary.findings[0]?.target).toBe(
      'GET /orders?token=<REDACTED_QUERY>&page=1'
    );
    expect(passedSummary.findings[0]?.summary).toContain('<REDACTED_EMAIL>');
    expect(passedSummary.findings[0]?.summary).toContain('<REDACTED_API_KEY>');
    expect(passedSummary.findings[0]?.summary).not.toContain('alice@example.com');
    expect(passedSummary.findings[0]?.summary).not.toContain('sk_live_');
  });

  it('returns 413 when payload exceeds 8 KB', async () => {
    const oversized = JSON.stringify({
      summary: buildValidSummary(),
      pad: 'x'.repeat(9 * 1024),
    });

    const res = await POST(makeRequest(oversized));
    const json = await res.json();

    expect(res.status).toBe(413);
    expect(json.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(analyzeWithAIMock).not.toHaveBeenCalled();
  });

  it('returns 400 for malformed JSON or invalid Zod schema', async () => {
    const badJsonRes = await POST(makeRequest('{invalid-json'));
    expect(badJsonRes.status).toBe(400);
    expect((await badJsonRes.json()).error.code).toBe('INVALID_JSON');

    const badSchemaRes = await POST(
      makeRequest({ summary: { kind: 'unknown-kind' } })
    );
    expect(badSchemaRes.status).toBe(400);
    expect((await badSchemaRes.json()).error.code).toBe('VALIDATION_ERROR');
    expect(analyzeWithAIMock).not.toHaveBeenCalled();
  });

  it('returns 429 after 10 requests per minute from the same IP', async () => {
    analyzeWithAIMock.mockResolvedValue({
      ok: true,
      data: {
        rootCause: 'ok',
        impact: 'ok',
        suggestedFix: 'ok',
      },
    });

    for (let i = 0; i < 10; i += 1) {
      const res = await POST(
        makeRequest(
          { summary: buildValidSummary() },
          { 'x-forwarded-for': '198.51.100.7' }
        )
      );
      expect(res.status).toBe(200);
    }

    const blocked = await POST(
      makeRequest(
        { summary: buildValidSummary() },
        { 'x-forwarded-for': '198.51.100.7' }
      )
    );
    const json = await blocked.json();

    expect(blocked.status).toBe(429);
    expect(json.error.code).toBe('RATE_LIMITED');
    expect(blocked.headers.get('retry-after')).toBeTruthy();
    expect(analyzeWithAIMock).toHaveBeenCalledTimes(10);
  });

  it('returns 503 when AI_API_KEY is not configured without leaking env var names', async () => {
    analyzeWithAIMock.mockResolvedValueOnce({
      ok: false,
      error: {
        code: 'MISSING_API_KEY',
        message: 'AI_API_KEY is not configured on the server.',
      },
    });

    const res = await POST(makeRequest({ summary: buildValidSummary() }));
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json.error.code).toBe('SERVER_NOT_CONFIGURED');
    expect(json.error.message).not.toContain('AI_API_KEY');
  });

  it('returns 502 when AI provider fails or times out', async () => {
    analyzeWithAIMock.mockResolvedValueOnce({
      ok: false,
      error: {
        code: 'TIMEOUT',
        message: 'AI provider request timed out.',
      },
    });

    const res = await POST(makeRequest({ summary: buildValidSummary() }));
    const json = await res.json();

    expect(res.status).toBe(502);
    expect(json.error.code).toBe('AI_PROVIDER_ERROR');
  });
});
