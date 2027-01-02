import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetMemoryRateLimiter } from '@/lib/db/redis';
import type { NewSnapshotRow, SnapshotRow } from '@/lib/db/schema';
import { hashSha256 } from '@/lib/db/tokens';

const store = new Map<string, SnapshotRow>();
let dbConfigured = true;
const dbSelectSpy = vi.fn();

const fakeDb = {
  insert: () => ({
    values: async (row: NewSnapshotRow) => {
      const saved: SnapshotRow = {
        id: row.id,
        kind: row.kind,
        title: row.title,
        summaryStats: row.summaryStats,
        payloadJson: row.payloadJson,
        aiResult: row.aiResult ?? null,
        deleteTokenHash: row.deleteTokenHash ?? null,
        createdAt: new Date(),
        expiresAt: row.expiresAt,
      };
      store.set(saved.id, saved);
    },
  }),
  select: (projection?: Record<string, unknown>) => {
    dbSelectSpy(projection);
    return {
      from: () => ({
        where: () => ({
          limit: async () => {
            const now = Date.now();
            const active = Array.from(store.values()).filter(
              (item) => item.expiresAt.getTime() > now
            );
            const match = active.find((item) => item.id === currentLookupId);
            if (!match) {
              return [];
            }
            if (!projection) {
              return [match];
            }
            const projected: Record<string, unknown> = {};
            for (const key of Object.keys(projection)) {
              projected[key] = match[key as keyof SnapshotRow];
            }
            return [projected];
          },
        }),
      }),
    };
  },
  delete: () => ({
    where: async () => {
      if (currentLookupId) {
        store.delete(currentLookupId);
      }
    },
  }),
};

let currentLookupId = '';

vi.mock('@/lib/db/client', () => ({
  isDatabaseConfigured: () => dbConfigured,
  getDb: () => fakeDb,
}));

import { DELETE, GET } from '@/app/api/snapshots/[id]/route';
import { POST } from '@/app/api/snapshots/route';

function buildValidHarSnapshotBody() {
  return {
    kind: 'har' as const,
    title: 'slow-ecommerce.har',
    summaryStats: {
      totalDurationMs: 1240,
      requestCount: 1,
      flaggedCount: 1,
      redactedCount: 0,
    },
    payload: {
      kind: 'har' as const,
      spans: [
        {
          id: 'span-1',
          method: 'GET',
          route: '/orders?page=1',
          status: 200,
          startMs: 0,
          durationMs: 1240,
          payloadBytes: 18432,
          timings: {
            dnsMs: 18,
            connectMs: 32,
            ttfbMs: 1125,
            downloadMs: 65,
          },
          headers: {
            accept: 'application/json',
          } as Record<string, string>,
          sqlSpans: [],
        },
      ],
    },
  };
}

function makePostRequest(
  body: unknown,
  headers: Record<string, string> = {}
): Request {
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  return new Request('http://localhost:3000/api/snapshots', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-forwarded-for': '203.0.113.55',
      ...headers,
    },
    body: payload,
  });
}

describe('/api/snapshots & /api/snapshots/[id]', () => {
  beforeEach(() => {
    store.clear();
    dbConfigured = true;
    currentLookupId = '';
    vi.clearAllMocks();
    resetMemoryRateLimiter();
  });

  it('POST re-scans and redacts raw secrets sent via curl bypass before storing in DB', async () => {
    const dirtyBody = buildValidHarSnapshotBody();
    dirtyBody.title = 'Trace for alice@example.com';
    dirtyBody.payload.spans[0].route =
      '/orders?page=1&token=live_secret_token_999';
    dirtyBody.payload.spans[0].headers = {
      authorization:
        'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.signature_part_xyz',
      cookie: 'session_id=raw_cookie_value_888',
      'x-api-key': 'sk_live_00000000000000000000',
    };

    const res = await POST(
      makePostRequest({
        ...dirtyBody,
        aiResult: {
          rootCause: 'Token leaked for bob@company.vn',
          impact: 'High',
          suggestedFix: 'Never expose sk_live_secret_key_1234',
        },
      })
    );
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.id).toMatch(/^[A-Za-z0-9_-]{10}$/);
    expect(json.shareUrl).toBe(`/s/${json.id}`);
    expect(typeof json.deleteToken).toBe('string');
    expect(json.serverRedactedCount).toBeGreaterThanOrEqual(5);

    const saved = store.get(json.id);
    expect(saved).toBeDefined();
    expect(saved?.deleteTokenHash).toBe(hashSha256(json.deleteToken));
    expect(saved?.deleteTokenHash).not.toBe(json.deleteToken);

    const serializedSaved = JSON.stringify(saved);
    expect(serializedSaved).not.toContain('alice@example.com');
    expect(serializedSaved).not.toContain('bob@company.vn');
    expect(serializedSaved).not.toContain('live_secret_token_999');
    expect(serializedSaved).not.toContain('raw_cookie_value_888');
    expect(serializedSaved).not.toContain('sk_live_');
    expect(serializedSaved).not.toContain('signature_part_xyz');
    expect(serializedSaved).toContain('<REDACTED_JWT>');
    expect(serializedSaved).toContain('<REDACTED_COOKIE>');
    expect(serializedSaved).toContain('<REDACTED_API_KEY>');
    expect(serializedSaved).toContain('<REDACTED_QUERY>');
    expect(serializedSaved).toContain('<REDACTED_EMAIL>');
  });

  it('POST returns 413 when body exceeds 512 KB', async () => {
    const oversized = JSON.stringify({
      ...buildValidHarSnapshotBody(),
      pad: 'a'.repeat(520 * 1024),
    });

    const res = await POST(makePostRequest(oversized));
    expect(res.status).toBe(413);
    expect((await res.json()).error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(store.size).toBe(0);
  });

  it('POST returns 400 when snapshot kind does not match payload kind', async () => {
    const mismatched = {
      ...buildValidHarSnapshotBody(),
      kind: 'explain',
    };

    const res = await POST(makePostRequest(mismatched));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('VALIDATION_ERROR');
  });

  it('POST returns 503 when DATABASE_URL is not configured', async () => {
    dbConfigured = false;
    const res = await POST(makePostRequest(buildValidHarSnapshotBody()));
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe('SERVER_NOT_CONFIGURED');
  });

  it('POST returns 429 after 20 requests per minute from the same IP', async () => {
    for (let i = 0; i < 20; i += 1) {
      const res = await POST(
        makePostRequest(buildValidHarSnapshotBody(), {
          'x-forwarded-for': '198.51.100.88',
        })
      );
      expect(res.status).toBe(201);
    }

    const blocked = await POST(
      makePostRequest(buildValidHarSnapshotBody(), {
        'x-forwarded-for': '198.51.100.88',
      })
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBeTruthy();
  });

  it('GET returns snapshot without deleteTokenHash and rejects invalid/missing IDs with 404', async () => {
    const invalidRes = await GET(
      new Request('http://localhost:3000/api/snapshots/bad-id'),
      { params: Promise.resolve({ id: 'bad-id' }) }
    );
    expect(invalidRes.status).toBe(404);
    expect(dbSelectSpy).not.toHaveBeenCalled();

    const createRes = await POST(makePostRequest(buildValidHarSnapshotBody()));
    const created = await createRes.json();
    currentLookupId = created.id;

    const getRes = await GET(
      new Request(`http://localhost:3000/api/snapshots/${created.id}`),
      { params: Promise.resolve({ id: created.id }) }
    );
    const fetched = await getRes.json();

    expect(getRes.status).toBe(200);
    expect(getRes.headers.get('x-ratelimit-limit')).toBe('60');
    expect(fetched.id).toBe(created.id);
    expect(fetched.title).toBe('slow-ecommerce.har');
    expect(fetched.payload.kind).toBe('har');
    expect('deleteTokenHash' in fetched).toBe(false);
    expect('deleteToken' in fetched).toBe(false);
  });

  it('GET returns 429 after 60 reads per minute from the same IP', async () => {
    const createRes = await POST(makePostRequest(buildValidHarSnapshotBody()));
    const created = await createRes.json();
    currentLookupId = created.id;

    for (let i = 0; i < 60; i += 1) {
      const res = await GET(
        new Request(`http://localhost:3000/api/snapshots/${created.id}`, {
          headers: { 'x-forwarded-for': '198.51.100.99' },
        }),
        { params: Promise.resolve({ id: created.id }) }
      );
      expect(res.status).toBe(200);
    }

    const blocked = await GET(
      new Request(`http://localhost:3000/api/snapshots/${created.id}`, {
        headers: { 'x-forwarded-for': '198.51.100.99' },
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBeTruthy();
  });

  it('GET returns 404 for expired snapshots', async () => {
    const createRes = await POST(makePostRequest(buildValidHarSnapshotBody()));
    const created = await createRes.json();
    const row = store.get(created.id)!;
    row.expiresAt = new Date(Date.now() - 60_000);
    currentLookupId = created.id;

    const res = await GET(
      new Request(`http://localhost:3000/api/snapshots/${created.id}`),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(res.status).toBe(404);
  });

  it('DELETE rejects wrong token or query-param token with 403, and deletes on valid header or body token', async () => {
    const createRes = await POST(makePostRequest(buildValidHarSnapshotBody()));
    const created = await createRes.json();
    currentLookupId = created.id;

    // Query param token MUST be ignored -> 403
    const queryAttempt = await DELETE(
      new Request(
        `http://localhost:3000/api/snapshots/${created.id}?deleteToken=${encodeURIComponent(created.deleteToken)}`,
        { method: 'DELETE' }
      ),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(queryAttempt.status).toBe(403);
    expect(store.has(created.id)).toBe(true);

    // Wrong header token -> 403
    const wrongAttempt = await DELETE(
      new Request(`http://localhost:3000/api/snapshots/${created.id}`, {
        method: 'DELETE',
        headers: { 'x-delete-token': 'totally-wrong-token' },
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(wrongAttempt.status).toBe(403);
    expect(store.has(created.id)).toBe(true);

    // Valid header token -> 200 and deleted
    const okHeaderDelete = await DELETE(
      new Request(`http://localhost:3000/api/snapshots/${created.id}`, {
        method: 'DELETE',
        headers: { 'x-delete-token': created.deleteToken },
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(okHeaderDelete.status).toBe(200);
    expect(await okHeaderDelete.json()).toEqual({
      deleted: true,
      id: created.id,
    });
    expect(store.has(created.id)).toBe(false);

    // Second snapshot deleted via JSON body fallback -> 200
    const createRes2 = await POST(makePostRequest(buildValidHarSnapshotBody()));
    const created2 = await createRes2.json();
    currentLookupId = created2.id;

    const okBodyDelete = await DELETE(
      new Request(`http://localhost:3000/api/snapshots/${created2.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deleteToken: created2.deleteToken }),
      }),
      { params: Promise.resolve({ id: created2.id }) }
    );
    expect(okBodyDelete.status).toBe(200);
    expect(store.has(created2.id)).toBe(false);
  });

  it('GET returns 404 when a single character of a valid 10-char nanoid is altered', async () => {
    const createRes = await POST(makePostRequest(buildValidHarSnapshotBody()));
    const created = await createRes.json();
    const firstChar = created.id[0];
    const alteredId = `${firstChar === 'a' ? 'b' : 'a'}${created.id.slice(1)}`;
    currentLookupId = alteredId;

    const getRes = await GET(
      new Request(`http://localhost:3000/api/snapshots/${alteredId}`),
      { params: Promise.resolve({ id: alteredId }) }
    );
    expect(getRes.status).toBe(404);
    expect(dbSelectSpy).toHaveBeenCalledTimes(1);
  });

  it('POST / GET preserves Multi-DB explain dialect and rejects plans exceeding 64 levels', async () => {
    const explainRes = await POST(
      makePostRequest({
        kind: 'explain',
        title: 'sqlserver-slow-plan.sqlplan',
        summaryStats: {
          totalDurationMs: 842,
          requestCount: 1,
          flaggedCount: 1,
          redactedCount: 0,
        },
        payload: {
          kind: 'explain',
          plan: {
            id: 'plan-1',
            nodeType: 'Hash Match',
            dialect: 'sqlserver',
            isEstimated: false,
            actualTimeMs: 842,
            estRows: 140,
            actualRows: 2480,
            bufferHits: 4340,
            diskReads: 645,
            children: [],
          },
        },
      })
    );
    expect(explainRes.status).toBe(201);
    const created = await explainRes.json();
    currentLookupId = created.id;

    const fetchedRes = await GET(
      new Request(`http://localhost:3000/api/snapshots/${created.id}`),
      { params: Promise.resolve({ id: created.id }) }
    );
    const fetched = await fetchedRes.json();
    expect(fetchedRes.status).toBe(200);
    expect(fetched.payload.plan.dialect).toBe('sqlserver');

    // 65-level plan exceeds MAX_SNAPSHOT_PLAN_DEPTH (64)
    let deepPlan: Record<string, unknown> = {
      id: 'p-65',
      nodeType: 'Seq Scan',
      actualTimeMs: 1,
      estRows: 1,
      actualRows: 1,
      bufferHits: 0,
      diskReads: 0,
      children: [],
    };
    for (let i = 64; i >= 1; i -= 1) {
      deepPlan = {
        id: `p-${i}`,
        nodeType: 'Hash',
        actualTimeMs: 1,
        estRows: 1,
        actualRows: 1,
        bufferHits: 0,
        diskReads: 0,
        children: [deepPlan],
      };
    }

    const tooDeepRes = await POST(
      makePostRequest({
        kind: 'explain',
        title: 'too-deep.json',
        summaryStats: {
          totalDurationMs: 1,
          requestCount: 1,
          flaggedCount: 0,
          redactedCount: 0,
        },
        payload: {
          kind: 'explain',
          plan: deepPlan,
        },
      })
    );
    expect(tooDeepRes.status).toBe(400);
    expect((await tooDeepRes.json()).error.code).toBe('VALIDATION_ERROR');

    // 1,500-level plan must be rejected cleanly with 400 (no RangeError stack overflow)
    let stackBomb: Record<string, unknown> = {
      id: 'b-1500',
      nodeType: 'Seq Scan',
      actualTimeMs: 1,
      estRows: 1,
      actualRows: 1,
      bufferHits: 0,
      diskReads: 0,
      children: [],
    };
    for (let i = 1499; i >= 1; i -= 1) {
      stackBomb = {
        id: `b-${i}`,
        nodeType: 'Hash',
        actualTimeMs: 1,
        estRows: 1,
        actualRows: 1,
        bufferHits: 0,
        diskReads: 0,
        children: [stackBomb],
      };
    }

    const stackBombRes = await POST(
      makePostRequest({
        kind: 'explain',
        title: 'stack-bomb.json',
        summaryStats: {
          totalDurationMs: 1,
          requestCount: 1,
          flaggedCount: 0,
          redactedCount: 0,
        },
        payload: {
          kind: 'explain',
          plan: stackBomb,
        },
      })
    );
    expect(stackBombRes.status).toBe(400);
    expect((await stackBombRes.json()).error.code).toBe('VALIDATION_ERROR');
  });
});
