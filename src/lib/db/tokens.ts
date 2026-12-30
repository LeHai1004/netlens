import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { nanoid } from 'nanoid';

export const SNAPSHOT_ID_LENGTH = 10;
export const DEFAULT_SNAPSHOT_TTL_DAYS = 14;

export function generateSnapshotId(): string {
  return nanoid(SNAPSHOT_ID_LENGTH);
}

export function generateDeleteToken(): string {
  return randomBytes(24).toString('base64url');
}

export function hashSha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function verifyDeleteToken(
  rawToken: string,
  expectedHash: string | null | undefined
): boolean {
  if (!rawToken || !expectedHash) {
    return false;
  }

  const actualHash = hashSha256(rawToken);
  const actualBuf = Buffer.from(actualHash, 'utf8');
  const expectedBuf = Buffer.from(expectedHash, 'utf8');

  if (actualBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(actualBuf, expectedBuf);
}

export function hashClientIp(ip: string, salt?: string): string {
  const effectiveSalt = salt ?? process.env.RATE_LIMIT_SALT ?? 'netlens-local-salt';
  const normalizedIp = ip.trim() || 'unknown';
  return hashSha256(`${normalizedIp}:${effectiveSalt}`);
}

export function computeExpiresAt(
  ttlDays: number = DEFAULT_SNAPSHOT_TTL_DAYS,
  fromDate: Date = new Date()
): Date {
  const clampedDays = Math.max(1, Math.min(30, Math.floor(ttlDays)));
  return new Date(fromDate.getTime() + clampedDays * 24 * 60 * 60 * 1000);
}
