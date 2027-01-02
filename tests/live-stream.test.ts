import { describe, expect, it } from 'vitest';

import {
  buildSimulatedPayload,
  canPollLocalCollector,
  createInitialDemoEvents,
  createLocalDemoEvent,
  formatEventTime,
  isLocalHttpOrigin,
  parseCollectorEventsPayload,
  toEnrichedSpan,
} from '@/lib/live-stream';

describe('live-stream helpers', () => {
  it('distinguishes local HTTP loopback origins and allows secure HTTPS origins to reach Local Agent', () => {
    expect(isLocalHttpOrigin('http:', 'localhost')).toBe(true);
    expect(isLocalHttpOrigin('http:', '127.0.0.1')).toBe(true);
    expect(isLocalHttpOrigin('http:', '[::1]')).toBe(true);

    expect(isLocalHttpOrigin('https:', 'netlens-three.vercel.app')).toBe(false);
    expect(isLocalHttpOrigin('https:', 'localhost')).toBe(false);
    expect(isLocalHttpOrigin('http:', '192.168.1.50')).toBe(false);

    expect(canPollLocalCollector('http:', 'localhost')).toBe(true);
    expect(canPollLocalCollector('https:', 'netlens-three.vercel.app')).toBe(true);
    expect(canPollLocalCollector('http:', '192.168.1.50')).toBe(false);
  });

  it('validates collector /api/events payloads and rejects malformed responses', () => {
    expect(parseCollectorEventsPayload(null)).toBeNull();
    expect(parseCollectorEventsPayload({ hello: 'world' })).toBeNull();

    const demo = createInitialDemoEvents(1_700_000_000_000);
    const parsed = parseCollectorEventsPayload({
      events: demo,
      count: demo.length,
      totalBuffered: demo.length,
      latestSeq: 3,
      maxBuffer: 200,
      updatedAt: '2026-12-31T08:00:00.000Z',
    });

    expect(parsed).not.toBeNull();
    expect(parsed?.events).toHaveLength(3);
    expect(parsed?.maxBuffer).toBe(200);

    // Malformed events missing timings/headers/sqlSpans must be filtered out safely
    const partial = parseCollectorEventsPayload({
      events: [
        demo[0],
        {
          seq: 99,
          id: 'broken-1',
          receivedAt: '2026-12-31T08:00:00.000Z',
          sqlCount: 0,
          redactedCount: 0,
          hasNPlusOne: false,
          findings: [],
          span: {
            id: 'broken-1',
            method: 'GET',
            route: '/broken',
            status: 200,
            durationMs: 12,
          },
        },
      ],
      count: 2,
      totalBuffered: 2,
      latestSeq: 99,
      maxBuffer: 200,
      updatedAt: '2026-12-31T08:00:00.000Z',
    });
    expect(partial?.events).toHaveLength(1);
    expect(partial?.events[0].id).toBe(demo[0].id);
  });

  it('runs real redaction and deterministic rule engine on simulated demo events', () => {
    const nPlusOnePayload = buildSimulatedPayload(0);
    const ev = createLocalDemoEvent(nPlusOnePayload, 1, [], 1_700_000_000_000);

    expect(ev.span.route).toBe('/orders?token=<REDACTED_QUERY>&page=1');
    expect(ev.span.headers).not.toHaveProperty('authorization');
    expect(ev.span.headers).not.toHaveProperty('cookie');
    expect(ev.span.headers['x-customer-email']).toBe('<REDACTED_EMAIL>');
    expect(ev.redactedCount).toBeGreaterThanOrEqual(4);
    expect(ev.hasNPlusOne).toBe(true);
    expect(ev.sqlCount).toBe(12);
    expect(ev.findings.some((f) => f.ruleId === 'N_PLUS_ONE_SQL')).toBe(true);

    const enriched = toEnrichedSpan(ev);
    expect(enriched.health).toBe('critical');
  });

  it('detects DUPLICATE_CALL in demo mode after 3 rapid requests', () => {
    const payload = buildSimulatedPayload(4);
    const t0 = 1_700_000_000_000;
    const e1 = createLocalDemoEvent(payload, 1, [], t0);
    const e2 = createLocalDemoEvent(payload, 2, [e1], t0 + 300);
    const e3 = createLocalDemoEvent(payload, 3, [e2, e1], t0 + 600);

    expect(e3.findings.some((f) => f.ruleId === 'DUPLICATE_CALL')).toBe(true);
    expect(toEnrichedSpan(e3).health).toBe('warning');
    expect(formatEventTime('invalid')).toBe('—');
  });
});
