import type { AsyncResult, ParseError, PlanNode } from './types';

export const MAX_EXPLAIN_BYTES = 5 * 1024 * 1024;
export const MAX_EXPLAIN_DEPTH = 64;

const textEncoder = new TextEncoder();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNonNegativeNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return value;
}

function buildPlanNode(
  rawNode: Record<string, unknown>,
  nextId: () => string,
  depth: number
): AsyncResult<PlanNode, ParseError> {
  if (depth > MAX_EXPLAIN_DEPTH) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: `EXPLAIN plan exceeds maximum nesting depth (${MAX_EXPLAIN_DEPTH}).`,
      },
    };
  }

  const nodeType = rawNode['Node Type'];
  if (typeof nodeType !== 'string' || nodeType.trim() === '') {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message: 'Plan node is missing a valid "Node Type" string.',
      },
    };
  }

  const rawRelation = rawNode['Relation Name'];
  const relation =
    typeof rawRelation === 'string' && rawRelation.trim() !== ''
      ? rawRelation.trim()
      : undefined;

  const rawRowsRemoved = rawNode['Rows Removed by Filter'];
  const rowsRemoved =
    typeof rawRowsRemoved === 'number' && Number.isFinite(rawRowsRemoved)
      ? Math.max(0, rawRowsRemoved)
      : undefined;

  const children: PlanNode[] = [];
  const rawPlans = rawNode['Plans'];
  if (rawPlans !== undefined) {
    if (!Array.isArray(rawPlans)) {
      return {
        ok: false,
        error: {
          code: 'INVALID_SCHEMA',
          message: `Plan node "${nodeType}" has a non-array "Plans" field.`,
        },
      };
    }

    for (const child of rawPlans) {
      if (!isRecord(child)) {
        return {
          ok: false,
          error: {
            code: 'INVALID_SCHEMA',
            message: `Child plan under "${nodeType}" must be an object.`,
          },
        };
      }
      const parsedChild = buildPlanNode(child, nextId, depth + 1);
      if (!parsedChild.ok) {
        return parsedChild;
      }
      children.push(parsedChild.data);
    }
  }

  return {
    ok: true,
    data: {
      id: nextId(),
      nodeType: nodeType.trim(),
      relation,
      actualTimeMs: toNonNegativeNumber(rawNode['Actual Total Time']),
      estRows: toNonNegativeNumber(rawNode['Plan Rows']),
      actualRows: toNonNegativeNumber(rawNode['Actual Rows']),
      rowsRemoved,
      bufferHits: toNonNegativeNumber(rawNode['Shared Hit Blocks']),
      diskReads: toNonNegativeNumber(rawNode['Shared Read Blocks']),
      children,
    },
  };
}

export function parseExplain(
  rawInput: unknown
): AsyncResult<PlanNode, ParseError> {
  let parsed: unknown = rawInput;

  if (typeof rawInput === 'string') {
    if (rawInput.trim() === '') {
      return {
        ok: false,
        error: {
          code: 'EMPTY_INPUT',
          message: 'EXPLAIN JSON input is empty.',
        },
      };
    }

    if (textEncoder.encode(rawInput).byteLength > MAX_EXPLAIN_BYTES) {
      return {
        ok: false,
        error: {
          code: 'TOO_LARGE',
          message: 'EXPLAIN JSON exceeds the 5 MB limit.',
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
          message: 'EXPLAIN input is not valid JSON.',
        },
      };
    }
  }

  if (Array.isArray(parsed) && parsed.length === 0) {
    return {
      ok: false,
      error: {
        code: 'EMPTY_INPUT',
        message: 'EXPLAIN JSON array is empty.',
      },
    };
  }

  const rootEnvelope = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!isRecord(rootEnvelope) || !isRecord(rootEnvelope['Plan'])) {
    return {
      ok: false,
      error: {
        code: 'INVALID_SCHEMA',
        message:
          'Invalid EXPLAIN JSON structure (expected "[{ Plan: { ... } }]" or "{ Plan: { ... } }").',
      },
    };
  }

  let counter = 0;
  const nextId = () => {
    counter += 1;
    return `plan-${counter}`;
  };

  return buildPlanNode(rootEnvelope['Plan'], nextId, 0);
}
