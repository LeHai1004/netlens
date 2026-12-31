import {
  DEFAULT_REDACTION_RULES,
  redactTrace,
  redactUnknown,
} from '@/lib/core/redactor';
import { getDb, isDatabaseConfigured } from '@/lib/db/client';
import { checkRateLimit } from '@/lib/db/redis';
import {
  snapshots,
  type SnapshotPayload,
  type SnapshotSummaryStats,
} from '@/lib/db/schema';
import {
  computeExpiresAt,
  generateDeleteToken,
  generateSnapshotId,
  hashSha256,
} from '@/lib/db/tokens';
import {
  buildRateLimitHeaders,
  getClientIp,
  jsonError,
  jsonOk,
  readJsonBodyWithLimit,
} from '@/lib/http';
import {
  createSnapshotRequestSchema,
  SNAPSHOT_MAX_BYTES,
  type AIDiagnosis,
} from '@/lib/validation';

export async function POST(request: Request) {
  const clientIp = getClientIp(request);
  let rateLimit;
  try {
    rateLimit = await checkRateLimit('snapshots', clientIp);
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
      'Too many snapshot requests. Please wait a moment and try again.',
      rlHeaders
    );
  }

  const bodyResult = await readJsonBodyWithLimit(request, SNAPSHOT_MAX_BYTES);
  if (!bodyResult.ok) {
    return jsonError(
      bodyResult.status,
      bodyResult.code,
      bodyResult.message,
      rlHeaders
    );
  }

  const parsed = createSnapshotRequestSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return jsonError(
      400,
      'VALIDATION_ERROR',
      'Invalid snapshot payload.',
      rlHeaders
    );
  }

  if (!isDatabaseConfigured()) {
    return jsonError(
      503,
      'SERVER_NOT_CONFIGURED',
      'Snapshot storage service is not configured on this server.',
      rlHeaders
    );
  }

  const input = parsed.data;
  let serverRedactedCount = 0;

  // Layer 2 Defense-in-Depth: mandatory server-side Redactor re-scan before DB write
  const titleScan = redactUnknown(input.title, DEFAULT_REDACTION_RULES);
  serverRedactedCount += titleScan.redactedCount;
  const sanitizedTitle = String(titleScan.sanitized).slice(0, 120);

  let sanitizedPayload: SnapshotPayload;
  if (input.payload.kind === 'har') {
    const traceScan = redactTrace(input.payload.spans, DEFAULT_REDACTION_RULES);
    serverRedactedCount += traceScan.redactedCount;
    const deepScan = redactUnknown(traceScan.sanitized, DEFAULT_REDACTION_RULES);
    serverRedactedCount += deepScan.redactedCount;
    sanitizedPayload = {
      kind: 'har',
      spans: deepScan.sanitized as typeof input.payload.spans,
    };
  } else {
    const deepScan = redactUnknown(input.payload.plan, DEFAULT_REDACTION_RULES);
    serverRedactedCount += deepScan.redactedCount;
    sanitizedPayload = {
      kind: 'explain',
      plan: deepScan.sanitized as typeof input.payload.plan,
    };
  }

  let sanitizedAiResult: AIDiagnosis | null = null;
  if (input.aiResult) {
    const aiScan = redactUnknown(input.aiResult, DEFAULT_REDACTION_RULES);
    serverRedactedCount += aiScan.redactedCount;
    sanitizedAiResult = aiScan.sanitized as AIDiagnosis;
  }

  const updatedSummaryStats: SnapshotSummaryStats = {
    ...input.summaryStats,
    redactedCount: input.summaryStats.redactedCount + serverRedactedCount,
  };

  const id = generateSnapshotId();
  const deleteToken = generateDeleteToken();
  const deleteTokenHash = hashSha256(deleteToken);
  const expiresAt = computeExpiresAt(input.ttlDays);

  try {
    const db = getDb();
    await db.insert(snapshots).values({
      id,
      kind: input.kind,
      title: sanitizedTitle,
      summaryStats: updatedSummaryStats,
      payloadJson: sanitizedPayload,
      aiResult: sanitizedAiResult,
      deleteTokenHash,
      expiresAt,
    });
  } catch {
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Failed to save snapshot.',
      rlHeaders
    );
  }

  return jsonOk(
    {
      id,
      shareUrl: `/s/${id}`,
      deleteToken,
      expiresAt: expiresAt.toISOString(),
      serverRedactedCount,
    },
    201,
    rlHeaders
  );
}
