import { describe, expect, it, vi } from 'vitest';
import {
  analyzeWithAI,
  stripMarkdownCodeFence,
} from '../src/lib/ai/adapter';
import { buildDiagnosisPrompts } from '../src/lib/ai/prompts';
import type { CompactAISummary } from '../src/lib/core/types';
import {
  aiDiagnosisSchema,
  analyzeRequestSchema,
} from '../src/lib/validation';

const sampleSummary: CompactAISummary = {
  kind: 'explain',
  totalDurationMs: 842.6,
  requestCount: 1,
  findings: [
    {
      ruleId: 'SEQ_SCAN_HEAVY',
      severity: 'critical',
      target: 'Seq Scan on orders',
      summary: 'Sequential scan took 791ms (94% of total) and filtered out 184,320 rows.',
      metrics: { actualTimeMs: 791.3, rowsRemoved: 184320 },
    },
  ],
};

describe('validation schemas & prompts', () => {
  it('validates analyzeRequestSchema with default locale and rejects invalid ruleId', () => {
    const valid = analyzeRequestSchema.safeParse({ summary: sampleSummary });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.locale).toBe('en');
    }

    const invalid = analyzeRequestSchema.safeParse({
      summary: {
        ...sampleSummary,
        findings: [{ ...sampleSummary.findings[0], ruleId: 'UNKNOWN_RULE' }],
      },
    });
    expect(invalid.success).toBe(false);
  });

  it('builds localized prompts for en and vi and propagates Multi-DB SQL dialect', () => {
    const enPrompt = buildDiagnosisPrompts(sampleSummary, 'en');
    const viPrompt = buildDiagnosisPrompts(sampleSummary, 'vi');

    expect(enPrompt.systemPrompt).toContain('English');
    expect(viPrompt.systemPrompt).toContain('Vietnamese');
    expect(viPrompt.userPrompt).toContain('SEQ_SCAN_HEAVY');

    const sqlServerPrompt = buildDiagnosisPrompts(
      { ...sampleSummary, dialect: 'sqlserver' },
      'vi'
    );
    expect(sqlServerPrompt.systemPrompt).toContain(
      'Microsoft SQL Server (T-SQL)'
    );
    expect(sqlServerPrompt.userPrompt).toContain(
      'Database dialect: Microsoft SQL Server (T-SQL)'
    );
  });

  it('strips markdown json fences cleanly', () => {
    expect(stripMarkdownCodeFence('```json\n{"a":1}\n```')).toBe('{"a":1}');
    expect(stripMarkdownCodeFence('{"a":1}')).toBe('{"a":1}');
  });
});

describe('analyzeWithAI', () => {
  it('returns MISSING_API_KEY when key is absent', async () => {
    const res = await analyzeWithAI(sampleSummary, {
      config: { provider: 'gemini', apiKey: '' },
    });
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('MISSING_API_KEY');
    }
  });

  it('parses fenced JSON from Gemini provider and validates via Zod', async () => {
    const fakePayload = {
      rootCause: 'Missing index on orders filter column caused a full sequential scan.',
      impact: '94% of total query latency (791ms) is spent scanning discarded rows.',
      suggestedFix: 'Create a B-tree index on the filtered column and run ANALYZE orders.',
      codeSnippet: 'CREATE INDEX CONCURRENTLY idx_orders_status ON orders (status);',
    };

    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  { text: `\`\`\`json\n${JSON.stringify(fakePayload)}\n\`\`\`` },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    const res = await analyzeWithAI(sampleSummary, {
      locale: 'en',
      config: { provider: 'gemini', apiKey: 'test-key' },
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(aiDiagnosisSchema.safeParse(res.data).success).toBe(true);
      expect(res.data.codeSnippet).toContain('CREATE INDEX');
    }

    const [calledUrl, calledInit] = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock
      .calls[0] as [string, RequestInit];
    expect(calledUrl).not.toContain('key=');
    expect(calledInit.headers).toMatchObject({
      'x-goog-api-key': 'test-key',
    });
  });

  it('supports Groq and OpenRouter OpenAI-compatible responses', async () => {
    const fakePayload = {
      rootCause: 'Thiếu index trên bảng orders.',
      impact: 'Chiếm 94% thời gian thực thi truy vấn.',
      suggestedFix: 'Tạo index cho cột lọc WHERE và chạy ANALYZE orders.',
    };

    const fetchMock = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify(fakePayload) } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as unknown as typeof fetch;

    const groqRes = await analyzeWithAI(sampleSummary, {
      locale: 'vi',
      config: { provider: 'groq', apiKey: 'gsk-test' },
      fetchImpl: fetchMock,
    });
    expect(groqRes.ok).toBe(true);
    if (groqRes.ok) {
      expect(groqRes.data.rootCause).toBe(fakePayload.rootCause);
    }

    const orRes = await analyzeWithAI(sampleSummary, {
      locale: 'vi',
      config: { provider: 'openrouter', apiKey: 'or-test' },
      fetchImpl: fetchMock,
    });
    expect(orRes.ok).toBe(true);
    if (orRes.ok) {
      expect(orRes.data.suggestedFix).toBe(fakePayload.suggestedFix);
    }

    const calls = (fetchMock as unknown as ReturnType<typeof vi.fn>).mock
      .calls as Array<[string, RequestInit]>;
    expect(calls[0][0]).toContain('api.groq.com');
    expect(calls[0][1].headers).toMatchObject({
      Authorization: 'Bearer gsk-test',
    });
    expect(calls[1][0]).toContain('openrouter.ai');
    expect(calls[1][1].headers).toMatchObject({
      Authorization: 'Bearer or-test',
      'X-Title': 'NetLens',
    });
  });

  it('returns HTTP_ERROR on non-2xx upstream status', async () => {
    const fetchMock = vi.fn(async () => {
      return new Response('Rate limited', { status: 429 });
    }) as unknown as typeof fetch;

    const res = await analyzeWithAI(sampleSummary, {
      config: { provider: 'groq', apiKey: 'gsk-test' },
      fetchImpl: fetchMock,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('HTTP_ERROR');
      expect(res.error.status).toBe(429);
    }
  });

  it('returns INVALID_AI_OUTPUT when LLM returns malformed JSON or missing fields', async () => {
    const badJsonFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: 'not json at all' } }],
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const badJsonRes = await analyzeWithAI(sampleSummary, {
      config: { provider: 'groq', apiKey: 'gsk-test' },
      fetchImpl: badJsonFetch,
    });
    expect(badJsonRes.ok).toBe(false);
    if (!badJsonRes.ok) {
      expect(badJsonRes.error.code).toBe('INVALID_AI_OUTPUT');
    }

    const missingFieldFetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ rootCause: 'only one field' }) } }],
        }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const missingRes = await analyzeWithAI(sampleSummary, {
      config: { provider: 'groq', apiKey: 'gsk-test' },
      fetchImpl: missingFieldFetch,
    });
    expect(missingRes.ok).toBe(false);
    if (!missingRes.ok) {
      expect(missingRes.error.code).toBe('INVALID_AI_OUTPUT');
    }
  });
});
