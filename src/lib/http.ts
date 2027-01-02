import { NextResponse } from 'next/server';
import type { RateLimitResult } from './db/redis';

export type ApiErrorCode =
  | 'INVALID_JSON'
  | 'VALIDATION_ERROR'
  | 'PAYLOAD_TOO_LARGE'
  | 'RATE_LIMITED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'AI_PROVIDER_ERROR'
  | 'SERVER_NOT_CONFIGURED'
  | 'INTERNAL_ERROR';

export interface JsonBodyReadOk {
  ok: true;
  data: unknown;
}

export interface JsonBodyReadError {
  ok: false;
  status: 400 | 413;
  code: 'INVALID_JSON' | 'PAYLOAD_TOO_LARGE';
  message: string;
}

export type JsonBodyReadResult = JsonBodyReadOk | JsonBodyReadError;

const BASE_SECURITY_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

export function getClientIp(request: Request): string {
  const vercelIp = request.headers
    .get('x-vercel-forwarded-for')
    ?.split(',')[0]
    ?.trim();
  if (vercelIp) {
    return vercelIp;
  }

  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) {
    return cfIp;
  }

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp;
  }

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const parts = forwarded
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1];
    }
  }

  return '127.0.0.1';
}

export function buildRateLimitHeaders(
  result: RateLimitResult
): Record<string, string> {
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((result.resetAtMs - Date.now()) / 1000)
  );
  const headers: Record<string, string> = {
    'X-RateLimit-Limit': String(result.limit),
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(Math.ceil(result.resetAtMs / 1000)),
  };

  if (!result.allowed) {
    headers['Retry-After'] = String(retryAfterSeconds);
  }

  return headers;
}

export function jsonOk<T>(
  data: T,
  status: number = 200,
  extraHeaders?: Record<string, string>
): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: {
      ...BASE_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

export function jsonError(
  status: number,
  code: ApiErrorCode,
  message: string,
  extraHeaders?: Record<string, string>
): NextResponse {
  return NextResponse.json(
    {
      error: {
        code,
        message,
      },
    },
    {
      status,
      headers: {
        ...BASE_SECURITY_HEADERS,
        ...extraHeaders,
      },
    }
  );
}

export async function readJsonBodyWithLimit(
  request: Request,
  maxBytes: number
): Promise<JsonBodyReadResult> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const declaredBytes = Number(contentLengthHeader);
    if (Number.isFinite(declaredBytes) && declaredBytes > maxBytes) {
      return {
        ok: false,
        status: 413,
        code: 'PAYLOAD_TOO_LARGE',
        message: `Request body exceeds maximum allowed size of ${maxBytes} bytes.`,
      };
    }
  }

  let bytes: Uint8Array;
  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => {});
            return {
              ok: false,
              status: 413,
              code: 'PAYLOAD_TOO_LARGE',
              message: `Request body exceeds maximum allowed size of ${maxBytes} bytes.`,
            };
          }
          chunks.push(value);
        }
      }
    } finally {
      reader.releaseLock();
    }

    bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    const buffer = await request.arrayBuffer();
    if (buffer.byteLength > maxBytes) {
      return {
        ok: false,
        status: 413,
        code: 'PAYLOAD_TOO_LARGE',
        message: `Request body exceeds maximum allowed size of ${maxBytes} bytes.`,
      };
    }
    bytes = new Uint8Array(buffer);
  }

  if (bytes.byteLength === 0) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Request body must not be empty.',
    };
  }

  let rawText: string;
  try {
    rawText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Request body must be valid UTF-8 JSON.',
    };
  }

  try {
    const data: unknown = JSON.parse(rawText);
    return {
      ok: true,
      data,
    };
  } catch {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_JSON',
      message: 'Request body is not valid JSON.',
    };
  }
}
