import { getTableName } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  RATE_LIMIT_POLICIES,
  checkMemoryRateLimit,
  checkRateLimit,
  getMemoryRateLimiterSize,
  resetMemoryRateLimiter,
} from '../src/lib/db/redis';
import { snapshots } from '../src/lib/db/schema';
import {
  SNAPSHOT_ID_LENGTH,
  computeExpiresAt,
  generateDeleteToken,
  generateSnapshotId,
  hashClientIp,
  hashSha256,
  verifyDeleteToken,
} from '../src/lib/db/tokens';

describe('db schema & token helpers', () => {
  it('defines snapshots table with expected columns', () => {
    expect(getTableName(snapshots)).toBe('snapshots');
    expect(snapshots.id.name).toBe('id');
    expect(snapshots.kind.name).toBe('kind');
    expect(snapshots.summaryStats.name).toBe('summary_stats');
    expect(snapshots.payloadJson.name).toBe('payload_json');
    expect(snapshots.aiResult.name).toBe('ai_result');
    expect(snapshots.deleteTokenHash.name).toBe('delete_token_hash');
    expect(snapshots.expiresAt.name).toBe('expires_at');
  });

  it('generates 10-char nanoid and verifies SHA-256 deleteToken safely', () => {
    const id1 = generateSnapshotId();
    const id2 = generateSnapshotId();
    expect(id1).toHaveLength(SNAPSHOT_ID_LENGTH);
    expect(id1).not.toBe(id2);

    const token = generateDeleteToken();
    const hash = hashSha256(token);

    expect(hash).toHaveLength(64);
    expect(hash).not.toContain(token);
    expect(verifyDeleteToken(token, hash)).toBe(true);
    expect(verifyDeleteToken(`${token}x`, hash)).toBe(false);
    expect(verifyDeleteToken('', hash)).toBe(false);
    expect(verifyDeleteToken(token, null)).toBe(false);
  });

  it('hashes client IP with salt and clamps expiresAt between 1 and 30 days', () => {
    const h1 = hashClientIp('127.0.0.1', 'salt-a');
    const h2 = hashClientIp('127.0.0.1', 'salt-b');
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(h2);
    expect(h1).not.toContain('127.0.0.1');

    const base = new Date('2026-01-01T00:00:00.000Z');
    const d14 = computeExpiresAt(14, base);
    expect(d14.toISOString()).toBe('2026-01-15T00:00:00.000Z');

    const dClamped = computeExpiresAt(90, base);
    expect(dClamped.toISOString()).toBe('2026-01-31T00:00:00.000Z');
  });
});

describe('rate limiter (memory fallback)', () => {
  beforeEach(() => {
    resetMemoryRateLimiter();
  });

  it('enforces sliding window limit and recovers after window expires', () => {
    const limit = RATE_LIMIT_POLICIES.analyze.limit;
    const start = 1_000_000;

    for (let i = 0; i < limit; i += 1) {
      const res = checkMemoryRateLimit('analyze', 'user-1', start + i * 100);
      expect(res.allowed).toBe(true);
      expect(res.remaining).toBe(limit - i - 1);
    }

    const blocked = checkMemoryRateLimit('analyze', 'user-1', start + 2_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);

    const recovered = checkMemoryRateLimit(
      'analyze',
      'user-1',
      start + RATE_LIMIT_POLICIES.analyze.windowMs + 10
    );
    expect(recovered.allowed).toBe(true);
  });

  it('uses memory fallback automatically when Upstash env vars are unset', async () => {
    const res = await checkRateLimit('snapshots', '10.0.0.1');
    expect(res.allowed).toBe(true);
    expect(res.backend).toBe('memory');
  });

  it('prunes expired keys from memoryStore so map size stays bounded', () => {
    const start = 2_000_000;
    for (let i = 0; i < 120; i += 1) {
      checkMemoryRateLimit('snapshotsRead', `ip-${i}`, start);
    }
    expect(getMemoryRateLimiterSize()).toBe(120);

    // Advance past the 1-minute window and trigger periodic prune
    const later = start + RATE_LIMIT_POLICIES.snapshotsRead.windowMs + 5_000;
    for (let i = 0; i < 100; i += 1) {
      checkMemoryRateLimit('snapshotsRead', 'fresh-ip', later);
    }
    expect(getMemoryRateLimiterSize()).toBe(1);
  });
});
