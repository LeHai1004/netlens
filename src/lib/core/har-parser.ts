import type { AsyncResult, ParseError, TraceSpan } from './types';

export const MAX_HAR_BYTES = 30 * 1024 * 1024;

interface RawHarHeader {
  name?: unknown;
  value?: unknown;
}

interface RawHarEntry {
  startedDateTime?: unknown;
  time?: unknown;
  request?: {
    method?: unknown;
    url?: unknown;
    headers?: unknown;
  };
  response?: {
    status?: unknown;
    bodySize?: unknown;
    headers?: unknown;
    content?: {
      size?: unknown;
    };
  };
  timings?: {
    dns?: unknown;
    connect?: unknown;
    wait?: unknown;
    receive?: unknown;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getUtf8ByteLength(input: string): number {
  if (input.length > MAX_HAR_BYTES) {
    return input.length;
  }
  return new TextEncoder().encode(input).byteLength;
}

function clampMs(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

function extractRoute(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return '/';
  }

  try {
    const parsed = new URL(trimmed);
    return `${parsed.pathname || '/'}${parsed.search}`;
  } catch {
    try {
      const parsedRelative = new URL(trimmed, 'http://netlens.local');
      return `${parsedRelative.pathname || '/'}${parsedRelative.search}`;
    } catch {
      return trimmed;
    }
  }
}

function appendHeader(
  target: Record<string, string>,
  rawName: unknown,
  rawValue: unknown
): void {
  if (typeof rawName !== 'string' || typeof rawValue !== 'string') {
    return;
  }
  const key = rawName.trim().toLowerCase();
  if (
    !key ||
    key === '__proto__' ||
    key === 'constructor' ||
    key === 'prototype'
  ) {
    return;
  }
  if (Object.prototype.hasOwnProperty.call(target, key)) {
    const separator = key === 'cookie' || key === 'set-cookie' ? '; ' : ', ';
    target[key] = `${target[key]}${separator}${rawValue}`;
  } else {
    target[key] = rawValue;
  }
}

function normalizeHeaders(
  reqHeaders: unknown,
  resHeaders: unknown
): Record<string, string> {
  const headers: Record<string, string> = {};

  if (Array.isArray(reqHeaders)) {
    for (const item of reqHeaders as RawHarHeader[]) {
      if (isRecord(item)) {
        appendHeader(headers, item.name, item.value);
      }
    }
  }

  if (Array.isArray(resHeaders)) {
    for (const item of resHeaders as RawHarHeader[]) {
      if (
        isRecord(item) &&
        typeof item.name === 'string' &&
        item.name.trim().toLowerCase() === 'set-cookie'
      ) {
        appendHeader(headers, item.name, item.value);
      }
    }
  }

  return headers;
}

function resolvePayloadBytes(response: RawHarEntry['response']): number {
  const contentSize = response?.content?.size;
  if (typeof contentSize === 'number' && Number.isFinite(contentSize) && contentSize >= 0) {
    return contentSize;
  }
  const bodySize = response?.bodySize;
  if (typeof bodySize === 'number' && Number.isFinite(bodySize) && bodySize >= 0) {
    return bodySize;
  }
  return 0;
}

function parseTimestampMs(value: unknown): number | null {
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapEntryToSpan(
  entry: RawHarEntry,
  index: number,
  timestampMs: number | null,
  baseTimeMs: number | null
): TraceSpan {
  const methodRaw = entry.request?.method;
  const method =
    typeof methodRaw === 'string' && methodRaw.trim()
      ? methodRaw.trim().toUpperCase()
      : 'GET';

  const urlRaw = typeof entry.request?.url === 'string' ? entry.request.url : '';
  const statusRaw = entry.response?.status;
  const status =
    typeof statusRaw === 'number' && Number.isFinite(statusRaw) ? statusRaw : 0;

  const dnsMs = clampMs(entry.timings?.dns);
  const connectMs = clampMs(entry.timings?.connect);
  const ttfbMs = clampMs(entry.timings?.wait);
  const downloadMs = clampMs(entry.timings?.receive);

  const rawDuration = clampMs(entry.time);
  const durationMs =
    rawDuration > 0 ? rawDuration : dnsMs + connectMs + ttfbMs + downloadMs;

  const startMs =
    timestampMs !== null && baseTimeMs !== null
      ? Math.max(0, timestampMs - baseTimeMs)
      : 0;

  return {
    id: `span-${index + 1}`,
    method,
    route: extractRoute(urlRaw),
    status,
    startMs,
    durationMs,
    payloadBytes: resolvePayloadBytes(entry.response),
    timings: {
      dnsMs,
      connectMs,
      ttfbMs,
      downloadMs,
    },
    headers: normalizeHeaders(entry.request?.headers, entry.response?.headers),
    sqlSpans: [],
  };
}

export function parseHar(rawInput: unknown): AsyncResult<TraceSpan[], ParseError> {
  if (rawInput === null || rawInput === undefined) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_INPUT',
        message: 'HAR input is empty.',
      },
    };
  }

  let parsed: unknown = rawInput;

  if (typeof rawInput === 'string') {
    if (getUtf8ByteLength(rawInput) > MAX_HAR_BYTES) {
      return {
        ok: false,
        error: {
          code: 'TOO_LARGE',
          message: `HAR input exceeds the maximum allowed size of ${MAX_HAR_BYTES} bytes (30 MB).`,
        },
      };
    }

    if (rawInput.trim().length === 0) {
      return {
        ok: false,
        error: {
          code: 'EMPTY_INPUT',
          message: 'HAR input string is empty.',
        },
      };
    }

    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return {
        ok: false,
        error: {
          code: 'INVALID_JSON',
          message: 'HAR input is not valid JSON.',
        },
      };
    }
  }

  if (!isRecord(parsed) || !isRecord(parsed.log) || !Array.isArray(parsed.log.entries)) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: 'Invalid HAR structure: expected an object with log.entries array.',
      },
    };
  }

  const rawEntries = parsed.log.entries;
  if (rawEntries.length === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_INPUT',
        message: 'HAR file contains no entries.',
      },
    };
  }

  const validatedEntries: Array<{
    entry: RawHarEntry;
    originalIndex: number;
    timestampMs: number | null;
  }> = [];

  let minTimestampMs: number | null = null;

  for (let i = 0; i < rawEntries.length; i += 1) {
    const candidate = rawEntries[i];
    if (
      !isRecord(candidate) ||
      !isRecord(candidate.request) ||
      typeof candidate.request.url !== 'string' ||
      candidate.request.url.trim().length === 0
    ) {
      return {
        ok: false,
        error: {
          code: 'INVALID_SCHEMA',
          message: `Invalid HAR entry at index ${i}: missing request.url.`,
        },
      };
    }

    const entry = candidate as RawHarEntry;
    const timestampMs = parseTimestampMs(entry.startedDateTime);
    if (timestampMs !== null && (minTimestampMs === null || timestampMs < minTimestampMs)) {
      minTimestampMs = timestampMs;
    }

    validatedEntries.push({
      entry,
      originalIndex: i,
      timestampMs,
    });
  }

  validatedEntries.sort((a, b) => {
    const startA =
      a.timestampMs !== null && minTimestampMs !== null
        ? Math.max(0, a.timestampMs - minTimestampMs)
        : 0;
    const startB =
      b.timestampMs !== null && minTimestampMs !== null
        ? Math.max(0, b.timestampMs - minTimestampMs)
        : 0;
    if (startA !== startB) {
      return startA - startB;
    }
    return a.originalIndex - b.originalIndex;
  });

  const spans = validatedEntries.map((item, idx) =>
    mapEntryToSpan(item.entry, idx, item.timestampMs, minTimestampMs)
  );

  return {
    ok: true,
    data: spans,
  };
}
