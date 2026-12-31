import { and, eq, gt } from 'drizzle-orm';
import { getDb, isDatabaseConfigured } from '@/lib/db/client';
import { checkRateLimit } from '@/lib/db/redis';
import { snapshots } from '@/lib/db/schema';
import { verifyDeleteToken } from '@/lib/db/tokens';
import {
  buildRateLimitHeaders,
  getClientIp,
  jsonError,
  jsonOk,
  readJsonBodyWithLimit,
} from '@/lib/http';
import {
  DELETE_TOKEN_BODY_MAX_BYTES,
  deleteSnapshotBodySchema,
  isValidSnapshotId,
} from '@/lib/validation';

interface RouteContextParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: Request, { params }: RouteContextParams) {
  const { id } = await params;
  if (!isValidSnapshotId(id)) {
    return jsonError(404, 'NOT_FOUND', 'Snapshot not found.');
  }

  const clientIp = getClientIp(request);
  let rateLimit;
  try {
    rateLimit = await checkRateLimit('snapshotsRead', clientIp);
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
      'Too many snapshot read requests. Please wait a moment and try again.',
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

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: snapshots.id,
        kind: snapshots.kind,
        title: snapshots.title,
        summaryStats: snapshots.summaryStats,
        payloadJson: snapshots.payloadJson,
        aiResult: snapshots.aiResult,
        createdAt: snapshots.createdAt,
        expiresAt: snapshots.expiresAt,
      })
      .from(snapshots)
      .where(and(eq(snapshots.id, id), gt(snapshots.expiresAt, new Date())))
      .limit(1);

    const row = rows[0];
    if (!row) {
      return jsonError(
        404,
        'NOT_FOUND',
        'Snapshot not found or has expired.',
        rlHeaders
      );
    }

    return jsonOk(
      {
        id: row.id,
        kind: row.kind,
        title: row.title,
        summaryStats: row.summaryStats,
        payload: row.payloadJson,
        aiResult: row.aiResult ?? null,
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
      },
      200,
      rlHeaders
    );
  } catch {
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Failed to fetch snapshot.',
      rlHeaders
    );
  }
}

export async function DELETE(request: Request, { params }: RouteContextParams) {
  const { id } = await params;
  if (!isValidSnapshotId(id)) {
    return jsonError(404, 'NOT_FOUND', 'Snapshot not found.');
  }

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

  if (!isDatabaseConfigured()) {
    return jsonError(
      503,
      'SERVER_NOT_CONFIGURED',
      'Snapshot storage service is not configured on this server.',
      rlHeaders
    );
  }

  // Never read deleteToken from URL query parameters to prevent leaking into access logs.
  let rawToken = request.headers.get('x-delete-token')?.trim() ?? '';

  if (!rawToken) {
    const contentLength = request.headers.get('content-length');
    const hasNoBody = contentLength === '0';
    if (!hasNoBody && request.body) {
      const bodyResult = await readJsonBodyWithLimit(
        request,
        DELETE_TOKEN_BODY_MAX_BYTES
      );
      if (!bodyResult.ok) {
        if (
          bodyResult.code === 'INVALID_JSON' &&
          bodyResult.message === 'Request body must not be empty.'
        ) {
          rawToken = '';
        } else {
          return jsonError(
            bodyResult.status,
            bodyResult.code,
            bodyResult.message,
            rlHeaders
          );
        }
      } else {
        const parsedBody = deleteSnapshotBodySchema.safeParse(bodyResult.data);
        if (parsedBody.success) {
          rawToken = parsedBody.data.deleteToken;
        }
      }
    }
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        id: snapshots.id,
        deleteTokenHash: snapshots.deleteTokenHash,
      })
      .from(snapshots)
      .where(and(eq(snapshots.id, id), gt(snapshots.expiresAt, new Date())))
      .limit(1);

    const existing = rows[0];
    if (!existing) {
      return jsonError(
        404,
        'NOT_FOUND',
        'Snapshot not found or has expired.',
        rlHeaders
      );
    }

    if (!verifyDeleteToken(rawToken, existing.deleteTokenHash)) {
      return jsonError(
        403,
        'FORBIDDEN',
        'Invalid or missing delete token.',
        rlHeaders
      );
    }

    await db.delete(snapshots).where(eq(snapshots.id, id));
    return jsonOk({ deleted: true, id }, 200, rlHeaders);
  } catch {
    return jsonError(
      500,
      'INTERNAL_ERROR',
      'Failed to delete snapshot.',
      rlHeaders
    );
  }
}
