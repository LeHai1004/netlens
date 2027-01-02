import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { MAX_HAR_BYTES } from '../src/lib/core/har-parser';
import { DEFAULT_REDACTION_RULES } from '../src/lib/core/redactor';
import { createAnalyzeWorkerHandler } from '../src/workers/analyze.worker';

describe('analyze.worker handler', () => {
  it('runs parse -> redact -> rules end-to-end on slow-ecommerce.har', () => {
    const samplePath = resolve(process.cwd(), 'public/samples/slow-ecommerce.har');
    const rawText = readFileSync(samplePath, 'utf8');
    const handle = createAnalyzeWorkerHandler();

    const response = handle({
      type: 'ANALYZE_HAR',
      requestId: 1,
      rawText,
      rules: DEFAULT_REDACTION_RULES,
    });

    expect(response.type).toBe('ANALYZE_SUCCESS');
    if (response.type !== 'ANALYZE_SUCCESS') return;

    expect(response.requestId).toBe(1);
    expect(response.data.spans).toHaveLength(7);
    expect(response.data.redactedCount).toBe(11);
    expect(response.data.diffPreview).toHaveLength(11);
    expect(response.data.findings).toHaveLength(3);
    expect(response.data.processingMs).toBeGreaterThanOrEqual(0);
  });

  it('supports fast RE_REDACT using cached spans without re-sending raw HAR', () => {
    const samplePath = resolve(process.cwd(), 'public/samples/slow-ecommerce.har');
    const rawText = readFileSync(samplePath, 'utf8');
    const handle = createAnalyzeWorkerHandler();

    const first = handle({
      type: 'ANALYZE_HAR',
      requestId: 1,
      rawText,
      rules: DEFAULT_REDACTION_RULES,
    });
    expect(first.type).toBe('ANALYZE_SUCCESS');

    const second = handle({
      type: 'RE_REDACT',
      requestId: 2,
      rules: {
        ...DEFAULT_REDACTION_RULES,
        cookies: false,
      },
    });

    expect(second.type).toBe('ANALYZE_SUCCESS');
    if (second.type !== 'ANALYZE_SUCCESS') return;

    expect(second.requestId).toBe(2);
    // 4 cookie/set-cookie fields in slow-ecommerce.har are no longer redacted -> 11 - 4 = 7
    expect(second.data.redactedCount).toBe(7);
    expect(second.data.findings).toHaveLength(3);
  });

  it('returns EMPTY_INPUT on RE_REDACT before any capture or after RESET', () => {
    const handle = createAnalyzeWorkerHandler();

    const beforeLoad = handle({
      type: 'RE_REDACT',
      requestId: 1,
      rules: DEFAULT_REDACTION_RULES,
    });
    expect(beforeLoad).toMatchObject({
      type: 'ANALYZE_ERROR',
      requestId: 1,
      error: { code: 'EMPTY_INPUT' },
    });

    const resetResp = handle({ type: 'RESET', requestId: 2 });
    expect(resetResp).toEqual({ type: 'RESET_DONE', requestId: 2 });
  });

  it('returns clear ParseError on invalid JSON and oversized (> 30 MB) input', () => {
    const handle = createAnalyzeWorkerHandler();

    const invalid = handle({
      type: 'ANALYZE_HAR',
      requestId: 1,
      rawText: '{ broken json',
    });
    expect(invalid).toMatchObject({
      type: 'ANALYZE_ERROR',
      requestId: 1,
      error: { code: 'INVALID_JSON' },
    });

    const oversized = handle({
      type: 'ANALYZE_HAR',
      requestId: 2,
      rawText: 'a'.repeat(MAX_HAR_BYTES + 1),
    });
    expect(oversized).toMatchObject({
      type: 'ANALYZE_ERROR',
      requestId: 2,
      error: { code: 'TOO_LARGE' },
    });
  });

  it('clears cached spans when a subsequent ANALYZE_HAR fails to parse', () => {
    const samplePath = resolve(process.cwd(), 'public/samples/slow-ecommerce.har');
    const rawText = readFileSync(samplePath, 'utf8');
    const handle = createAnalyzeWorkerHandler();

    expect(
      handle({
        type: 'ANALYZE_HAR',
        requestId: 1,
        rawText,
        rules: DEFAULT_REDACTION_RULES,
      }).type
    ).toBe('ANALYZE_SUCCESS');

    expect(
      handle({
        type: 'ANALYZE_HAR',
        requestId: 2,
        rawText: '{ broken json',
      }).type
    ).toBe('ANALYZE_ERROR');

    expect(
      handle({
        type: 'RE_REDACT',
        requestId: 3,
        rules: DEFAULT_REDACTION_RULES,
      })
    ).toMatchObject({
      type: 'ANALYZE_ERROR',
      requestId: 3,
      error: { code: 'EMPTY_INPUT' },
    });
  });
});
