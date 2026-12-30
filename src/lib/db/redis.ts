import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { hashClientIp } from './tokens';

export type RateLimitBucket = 'analyze' | 'snapshots';

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  backend: 'upstash' | 'memory';
}

interface BucketPolicy {
  limit: number;
  windowMs: number;
  windowLabel: '1 m';
  prefix: string;
}

export const RATE_LIMIT_POLICIES: Record<RateLimitBucket, BucketPolicy> = {
  analyze: {
    limit: 10,
    windowMs: 60_000,
    windowLabel: '1 m',
    prefix: 'rl:analyze',
  },
  snapshots: {
    limit: 20,
    windowMs: 60_000,
    windowLabel: '1 m',
    prefix: 'rl:snapshots',
  },
};

const memoryStore = new Map<string, number[]>();
const upstashLimiters = new Map<RateLimitBucket, Ratelimit>();

export function isUpstashConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

function getUpstashLimiter(bucket: RateLimitBucket): Ratelimit {
  const existing = upstashLimiters.get(bucket);
  if (existing) {
    return existing;
  }

  const policy = RATE_LIMIT_POLICIES[bucket];
  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!.trim(),
    token: process.env.UPSTASH_REDIS_REST_TOKEN!.trim(),
  });

  const limiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(policy.limit, policy.windowLabel),
    prefix: policy.prefix,
    analytics: false,
  });

  upstashLimiters.set(bucket, limiter);
  return limiter;
}

export function resetMemoryRateLimiter(): void {
  memoryStore.clear();
}

export function checkMemoryRateLimit(
  bucket: RateLimitBucket,
  identifier: string,
  nowMs: number = Date.now()
): RateLimitResult {
  const policy = RATE_LIMIT_POLICIES[bucket];
  const key = `${policy.prefix}:${identifier}`;
  const cutoff = nowMs - policy.windowMs;

  const timestamps = (memoryStore.get(key) ?? []).filter((ts) => ts > cutoff);

  if (timestamps.length >= policy.limit) {
    memoryStore.set(key, timestamps);
    const oldest = timestamps[0] ?? nowMs;
    return {
      allowed: false,
      limit: policy.limit,
      remaining: 0,
      resetAtMs: oldest + policy.windowMs,
      backend: 'memory',
    };
  }

  timestamps.push(nowMs);
  memoryStore.set(key, timestamps);

  return {
    allowed: true,
    limit: policy.limit,
    remaining: Math.max(0, policy.limit - timestamps.length),
    resetAtMs: nowMs + policy.windowMs,
    backend: 'memory',
  };
}

export async function checkRateLimit(
  bucket: RateLimitBucket,
  clientIp: string
): Promise<RateLimitResult> {
  const hashedIp = hashClientIp(clientIp);

  if (!isUpstashConfigured()) {
    return checkMemoryRateLimit(bucket, hashedIp);
  }

  const limiter = getUpstashLimiter(bucket);
  const res = await limiter.limit(hashedIp);

  return {
    allowed: res.success,
    limit: res.limit,
    remaining: res.remaining,
    resetAtMs: res.reset,
    backend: 'upstash',
  };
}
