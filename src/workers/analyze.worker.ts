import { parseHar } from '../lib/core/har-parser';
import { DEFAULT_REDACTION_RULES, redactTrace } from '../lib/core/redactor';
import { runRules } from '../lib/core/rules';
import type {
  Finding,
  ParseError,
  RedactionDiffItem,
  RedactionRules,
  TraceSpan,
} from '../lib/core/types';

export interface WorkerAnalysisData {
  spans: TraceSpan[];
  redactedCount: number;
  diffPreview: RedactionDiffItem[];
  findings: Finding[];
  processingMs: number;
}

export type WorkerRequest =
  | {
      type: 'ANALYZE_HAR';
      requestId: number;
      rawText: string;
      rules?: RedactionRules;
    }
  | {
      type: 'RE_REDACT';
      requestId: number;
      rules: RedactionRules;
    }
  | {
      type: 'RESET';
      requestId: number;
    };

export type WorkerResponse =
  | {
      type: 'ANALYZE_SUCCESS';
      requestId: number;
      data: WorkerAnalysisData;
    }
  | {
      type: 'ANALYZE_ERROR';
      requestId: number;
      error: ParseError;
    }
  | {
      type: 'RESET_DONE';
      requestId: number;
    };

function nowMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

export function createAnalyzeWorkerHandler(): (
  request: WorkerRequest
) => WorkerResponse {
  let lastParsedSpans: TraceSpan[] | null = null;

  return function handleRequest(request: WorkerRequest): WorkerResponse {
    const start = nowMs();

    if (request.type === 'RESET') {
      lastParsedSpans = null;
      return {
        type: 'RESET_DONE',
        requestId: request.requestId,
      };
    }

    if (request.type === 'ANALYZE_HAR') {
      const parsed = parseHar(request.rawText);
      if (!parsed.ok) {
        lastParsedSpans = null;
        return {
          type: 'ANALYZE_ERROR',
          requestId: request.requestId,
          error: parsed.error,
        };
      }

      lastParsedSpans = parsed.data;
      const activeRules = request.rules ?? DEFAULT_REDACTION_RULES;
      const redaction = redactTrace(lastParsedSpans, activeRules);
      const findings = runRules(redaction.sanitized);

      return {
        type: 'ANALYZE_SUCCESS',
        requestId: request.requestId,
        data: {
          spans: redaction.sanitized,
          redactedCount: redaction.redactedCount,
          diffPreview: redaction.diffPreview,
          findings,
          processingMs: Math.max(0, Math.round(nowMs() - start)),
        },
      };
    }

    if (request.type === 'RE_REDACT') {
      if (!lastParsedSpans) {
        return {
          type: 'ANALYZE_ERROR',
          requestId: request.requestId,
          error: {
            code: 'EMPTY_INPUT',
            message: 'No HAR capture is loaded to re-redact.',
          },
        };
      }

      const redaction = redactTrace(lastParsedSpans, request.rules);
      const findings = runRules(redaction.sanitized);

      return {
        type: 'ANALYZE_SUCCESS',
        requestId: request.requestId,
        data: {
          spans: redaction.sanitized,
          redactedCount: redaction.redactedCount,
          diffPreview: redaction.diffPreview,
          findings,
          processingMs: Math.max(0, Math.round(nowMs() - start)),
        },
      };
    }

    return {
      type: 'ANALYZE_ERROR',
      requestId: 0,
      error: {
        code: 'INVALID_SCHEMA',
        message: 'Unsupported worker request.',
      },
    };
  };
}

interface WorkerScopeLike {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse) => void;
}

if (
  typeof self !== 'undefined' &&
  typeof (self as unknown as WorkerScopeLike).postMessage === 'function'
) {
  const scope = self as unknown as WorkerScopeLike;
  const handleRequest = createAnalyzeWorkerHandler();

  scope.onmessage = (event: MessageEvent<WorkerRequest>) => {
    const response = handleRequest(event.data);
    scope.postMessage(response);
  };
}
