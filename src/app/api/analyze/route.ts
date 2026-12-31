import { analyzeWithAI } from '@/lib/ai/adapter';
import { DEFAULT_REDACTION_RULES, redactUnknown } from '@/lib/core/redactor';
import type { CompactAISummary } from '@/lib/core/types';
import { checkRateLimit } from '@/lib/db/redis';
import {
  buildRateLimitHeaders,
  getClientIp,
  jsonError,
  jsonOk,
  readJsonBodyWithLimit,
} from '@/lib/http';
import { ANALYZE_MAX_BYTES, analyzeRequestSchema } from '@/lib/validation';

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  let rateLimit;
  try {
    rateLimit = await checkRateLimit('analyze', clientIp);
  } catch {
    return jsonError(
      503,
      'SERVER_NOT_CONFIGURED',
      'Rate limiter service is temporarily unavailable.'
    );
  }

  const rlHeaders = buildRateLimitHeaders(rateLimit);
  if (!rateLimit.allowed) {
    return jsonError(
      429,
      'RATE_LIMITED',
      'Too many analyze requests. Please wait a moment and try again.',
      rlHeaders
    );
  }

  const bodyResult = await readJsonBodyWithLimit(request, ANALYZE_MAX_BYTES);
  if (!bodyResult.ok) {
    return jsonError(
      bodyResult.status,
      bodyResult.code,
      bodyResult.message,
      rlHeaders
    );
  }

  const parsed = analyzeRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Invalid analyze request payload.',
      rlHeaders
    );
  }

  const rescanned = redactUnknown(
    parsed.data.summary,
    DEFAULT_REDACTION_RULES
  );
  const sanitizedSummary = rescanned.sanitized as CompactAISummary;

  const aiResult = await analyzeWithAI(sanitizedSummary, {
    locale: parsed.data.locale,
  });

  if (!aiResult.ok) {
    if (
      aiResult.error.code === 'MISSING_API_KEY' ||
      aiResult.error.code === 'UNSUPPORTED_PROVIDER'
    ) {
      return jsonError(
        503,
        'SERVER_NOT_CONFIGURED',
        'AI diagnosis service is not configured on this server.',
        rlHeaders
      );
    }

    return jsonError(
      502,
      'AI_PROVIDER_ERROR',
      'AI diagnosis provider failed to return a valid response.',
      rlHeaders
    );
  }

  return jsonOk({ diagnosis: aiResult.data }, 200, rlHeaders);
}
