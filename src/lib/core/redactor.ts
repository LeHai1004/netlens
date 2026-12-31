import type {
  RedactionDiffItem,
  RedactionResult,
  RedactionRules,
  SqlSpan,
  TraceSpan,
} from './types';

export const DEFAULT_REDACTION_RULES: Readonly<RedactionRules> = {
  jwtBearer: true,
  cookies: true,
  apiKeys: true,
  emailsPhones: true,
  queryParams: true,
};

const SENSITIVE_QUERY_KEYWORDS = [
  'token',
  'session',
  'sig',
  'key',
  'secret',
  'password',
  'code',
] as const;

const JWT_REGEX = /\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g;
const API_KEY_REGEX =
  /\b(?:sk_live_|sk_test_|AIza|ghp_|gho_|xoxb-)[A-Za-z0-9_-]+/g;
const EMAIL_REGEX = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_REGEX =
  /(?<![A-Za-z0-9])(?:\+84[\s.-]?|0)[35789](?:[\s.-]?\d){8}\b/g;

interface TextRedactionOutput {
  value: string;
  matchedRule: keyof RedactionRules | null;
}

function isSensitiveQueryKey(rawKey: string): boolean {
  let decoded = rawKey;
  try {
    decoded = decodeURIComponent(rawKey);
  } catch {
    decoded = rawKey;
  }
  const lower = decoded.toLowerCase();
  return SENSITIVE_QUERY_KEYWORDS.some((keyword) => lower.includes(keyword));
}

function redactTextContent(
  input: string,
  rules: RedactionRules
): TextRedactionOutput {
  if (!input) {
    return { value: input, matchedRule: null };
  }

  let current = input;
  let matchedRule: keyof RedactionRules | null = null;

  if (rules.jwtBearer) {
    const next = current.replace(JWT_REGEX, '<REDACTED_JWT>');
    if (next !== current) {
      matchedRule = matchedRule ?? 'jwtBearer';
      current = next;
    }
  }

  if (rules.apiKeys) {
    const next = current.replace(API_KEY_REGEX, '<REDACTED_API_KEY>');
    if (next !== current) {
      matchedRule = matchedRule ?? 'apiKeys';
      current = next;
    }
  }

  if (rules.emailsPhones) {
    const afterEmail = current.replace(EMAIL_REGEX, '<REDACTED_EMAIL>');
    if (afterEmail !== current) {
      matchedRule = matchedRule ?? 'emailsPhones';
      current = afterEmail;
    }

    const afterPhone = current.replace(PHONE_REGEX, '<REDACTED_PHONE>');
    if (afterPhone !== current) {
      matchedRule = matchedRule ?? 'emailsPhones';
      current = afterPhone;
    }
  }

  return { value: current, matchedRule };
}

function redactHeaderValue(
  headerName: string,
  value: string,
  rules: RedactionRules
): TextRedactionOutput {
  if (!value) {
    return { value, matchedRule: null };
  }

  const normalizedName = headerName.trim().toLowerCase();

  if (
    rules.jwtBearer &&
    (normalizedName === 'authorization' ||
      normalizedName === 'proxy-authorization')
  ) {
    if (value === '<REDACTED_JWT>') {
      return { value, matchedRule: null };
    }
    return { value: '<REDACTED_JWT>', matchedRule: 'jwtBearer' };
  }

  if (
    rules.cookies &&
    (normalizedName === 'cookie' || normalizedName === 'set-cookie')
  ) {
    if (value === '<REDACTED_COOKIE>') {
      return { value, matchedRule: null };
    }
    return { value: '<REDACTED_COOKIE>', matchedRule: 'cookies' };
  }

  if (
    rules.apiKeys &&
    (normalizedName === 'x-api-key' || normalizedName === 'x-auth-token')
  ) {
    if (value === '<REDACTED_API_KEY>') {
      return { value, matchedRule: null };
    }
    return { value: '<REDACTED_API_KEY>', matchedRule: 'apiKeys' };
  }

  if (value.includes('?') && value.includes('=')) {
    return redactRoute(value, rules);
  }

  return redactTextContent(value, rules);
}

function redactRoute(
  route: string,
  rules: RedactionRules
): TextRedactionOutput {
  if (!route) {
    return { value: route, matchedRule: null };
  }

  const hashIndex = route.indexOf('#');
  const withoutHash = hashIndex >= 0 ? route.slice(0, hashIndex) : route;
  const rawHash = hashIndex >= 0 ? route.slice(hashIndex) : '';

  const queryIndex = withoutHash.indexOf('?');
  const rawPath =
    queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash;
  const rawQuery = queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : null;

  let matchedRule: keyof RedactionRules | null = null;

  const pathResult = redactTextContent(rawPath, rules);
  if (pathResult.matchedRule) {
    matchedRule = matchedRule ?? pathResult.matchedRule;
  }

  let sanitizedQuery: string | null = null;
  if (rawQuery !== null) {
    const parts = rawQuery.split('&').map((part) => {
      if (!part) {
        return part;
      }
      const eqIndex = part.indexOf('=');
      if (eqIndex < 0) {
        const res = redactTextContent(part, rules);
        if (res.matchedRule) {
          matchedRule = matchedRule ?? res.matchedRule;
        }
        return res.value;
      }

      const rawKey = part.slice(0, eqIndex);
      const rawVal = part.slice(eqIndex + 1);

      if (
        rules.queryParams &&
        rawVal.length > 0 &&
        isSensitiveQueryKey(rawKey)
      ) {
        if (rawVal !== '<REDACTED_QUERY>') {
          matchedRule = matchedRule ?? 'queryParams';
        }
        return `${rawKey}=<REDACTED_QUERY>`;
      }

      const valResult = redactTextContent(rawVal, rules);
      if (valResult.matchedRule) {
        matchedRule = matchedRule ?? valResult.matchedRule;
      }
      return `${rawKey}=${valResult.value}`;
    });

    sanitizedQuery = parts.join('&');
  }

  const hashResult = redactTextContent(rawHash, rules);
  if (hashResult.matchedRule) {
    matchedRule = matchedRule ?? hashResult.matchedRule;
  }

  const rebuilt =
    sanitizedQuery !== null
      ? `${pathResult.value}?${sanitizedQuery}${hashResult.value}`
      : `${pathResult.value}${hashResult.value}`;

  return {
    value: rebuilt,
    matchedRule: rebuilt !== route ? matchedRule : null,
  };
}

function redactSqlSpans(
  spanId: string,
  sqlSpans: SqlSpan[],
  rules: RedactionRules,
  diffPreview: RedactionDiffItem[]
): SqlSpan[] {
  return sqlSpans.map((sqlSpan, index) => {
    const result = redactTextContent(sqlSpan.template, rules);
    if (result.matchedRule && result.value !== sqlSpan.template) {
      diffPreview.push({
        spanId,
        field: `sqlSpans[${index}].template`,
        rule: result.matchedRule,
        before: sqlSpan.template,
        after: result.value,
      });
    }
    return {
      ...sqlSpan,
      template: result.value,
    };
  });
}

export function redactTrace(
  spans: TraceSpan[],
  rules: RedactionRules = DEFAULT_REDACTION_RULES
): RedactionResult {
  const diffPreview: RedactionDiffItem[] = [];

  const sanitized: TraceSpan[] = spans.map((span) => {
    const routeResult = redactRoute(span.route, rules);
    if (routeResult.matchedRule && routeResult.value !== span.route) {
      diffPreview.push({
        spanId: span.id,
        field: 'route',
        rule: routeResult.matchedRule,
        before: span.route,
        after: routeResult.value,
      });
    }

    const sanitizedHeaders: Record<string, string> = {};
    for (const [headerName, headerValue] of Object.entries(span.headers)) {
      const headerResult = redactHeaderValue(headerName, headerValue, rules);
      sanitizedHeaders[headerName] = headerResult.value;

      if (headerResult.matchedRule && headerResult.value !== headerValue) {
        diffPreview.push({
          spanId: span.id,
          field: `headers.${headerName}`,
          rule: headerResult.matchedRule,
          before: headerValue,
          after: headerResult.value,
        });
      }
    }

    const sanitizedSqlSpans = redactSqlSpans(
      span.id,
      span.sqlSpans,
      rules,
      diffPreview
    );

    return {
      ...span,
      route: routeResult.value,
      timings: { ...span.timings },
      headers: sanitizedHeaders,
      sqlSpans: sanitizedSqlSpans,
    };
  });

  return {
    sanitized,
    redactedCount: diffPreview.length,
    diffPreview,
  };
}

export interface UnknownRedactionResult {
  sanitized: unknown;
  redactedCount: number;
}

export function redactUnknown(
  value: unknown,
  rules: RedactionRules = DEFAULT_REDACTION_RULES
): UnknownRedactionResult {
  let redactedCount = 0;
  const seen = new WeakMap<object, unknown>();

  function walk(node: unknown, parentKey?: string): unknown {
    if (typeof node === 'string') {
      if (parentKey) {
        const headerAttempt = redactHeaderValue(parentKey, node, rules);
        if (headerAttempt.matchedRule && headerAttempt.value !== node) {
          redactedCount += 1;
          return headerAttempt.value;
        }
      }

      const routeOrText =
        node.includes('?') && node.includes('=')
          ? redactRoute(node, rules)
          : redactTextContent(node, rules);

      if (routeOrText.matchedRule && routeOrText.value !== node) {
        redactedCount += 1;
        return routeOrText.value;
      }
      return node;
    }

    if (node === null || typeof node !== 'object') {
      return node;
    }

    if (seen.has(node)) {
      return seen.get(node);
    }

    if (Array.isArray(node)) {
      const clonedArray: unknown[] = [];
      seen.set(node, clonedArray);
      for (const item of node) {
        clonedArray.push(walk(item));
      }
      return clonedArray;
    }

    const clonedObj: Record<string, unknown> = {};
    seen.set(node, clonedObj);
    for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
      clonedObj[key] = walk(child, key);
    }
    return clonedObj;
  }

  const sanitized = walk(value);
  return {
    sanitized,
    redactedCount,
  };
}
