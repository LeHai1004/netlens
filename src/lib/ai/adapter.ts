import type { AsyncResult, CompactAISummary } from '../core/types';
import {
  aiDiagnosisSchema,
  type AIDiagnosis,
  type AnalyzeLocale,
} from '../validation';
import { buildDiagnosisPrompts } from './prompts';

export type AIProviderName = 'gemini' | 'groq' | 'openrouter';

export interface AIAdapterConfig {
  provider: AIProviderName;
  apiKey: string;
  model?: string;
  timeoutMs?: number;
}

export interface AIAdapterError {
  code:
    | 'MISSING_API_KEY'
    | 'UNSUPPORTED_PROVIDER'
    | 'HTTP_ERROR'
    | 'TIMEOUT'
    | 'INVALID_AI_OUTPUT'
    | 'NETWORK_ERROR';
  message: string;
  status?: number;
}

export interface AnalyzeOptions {
  locale?: AnalyzeLocale;
  config?: Partial<AIAdapterConfig>;
  fetchImpl?: typeof fetch;
}

export const DEFAULT_MODELS: Record<AIProviderName, string> = {
  gemini: 'gemini-2.5-flash',
  groq: 'llama-3.3-70b-versatile',
  openrouter: 'google/gemini-2.5-flash',
};

const DEFAULT_TIMEOUT_MS = 15_000;

function isSupportedProvider(value: string): value is AIProviderName {
  return value === 'gemini' || value === 'groq' || value === 'openrouter';
}

export function stripMarkdownCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function resolveConfig(
  overrides?: Partial<AIAdapterConfig>
): AsyncResult<AIAdapterConfig, AIAdapterError> {
  const rawProvider = (
    overrides?.provider ??
    process.env.AI_PROVIDER ??
    'gemini'
  )
    .trim()
    .toLowerCase();

  if (!isSupportedProvider(rawProvider)) {
    return {
      ok: false,
      error: {
        code: 'UNSUPPORTED_PROVIDER',
        message: `Unsupported AI_PROVIDER "${rawProvider}". Use gemini, groq, or openrouter.`,
      },
    };
  }

  const apiKey = (overrides?.apiKey ?? process.env.AI_API_KEY ?? '').trim();
  if (!apiKey) {
    return {
      ok: false,
      error: {
        code: 'MISSING_API_KEY',
        message: 'AI_API_KEY is not configured on the server.',
      },
    };
  }

  const model =
    (overrides?.model ?? process.env.AI_MODEL)?.trim() ||
    DEFAULT_MODELS[rawProvider];

  const envTimeout = Number(process.env.AI_TIMEOUT_MS);
  const timeoutMs =
    overrides?.timeoutMs ??
    (Number.isFinite(envTimeout) && envTimeout > 0
      ? envTimeout
      : DEFAULT_TIMEOUT_MS);

  return {
    ok: true,
    data: {
      provider: rawProvider,
      apiKey,
      model,
      timeoutMs,
    },
  };
}

async function callProvider(
  config: AIAdapterConfig,
  systemPrompt: string,
  userPrompt: string,
  fetchImpl: typeof fetch,
  signal: AbortSignal
): Promise<AsyncResult<string, AIAdapterError>> {
  const model = config.model ?? DEFAULT_MODELS[config.provider];

  if (config.provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.apiKey,
      },
      signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        error: {
          code: 'HTTP_ERROR',
          status: response.status,
          message: `Gemini API failed with status ${response.status}.`,
        },
      };
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== 'string' || !text.trim()) {
      return {
        ok: false,
        error: {
          code: 'INVALID_AI_OUTPUT',
          message: 'Gemini returned an empty response.',
        },
      };
    }
    return { ok: true, data: text };
  }

  const endpoint =
    config.provider === 'groq'
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : 'https://openrouter.ai/api/v1/chat/completions';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
  };
  if (config.provider === 'openrouter') {
    headers['X-Title'] = 'NetLens';
  }

  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    return {
      ok: false,
      error: {
        code: 'HTTP_ERROR',
        status: response.status,
        message: `${config.provider} API failed with status ${response.status}.`,
      },
    };
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) {
    return {
      ok: false,
      error: {
        code: 'INVALID_AI_OUTPUT',
        message: `${config.provider} returned an empty response.`,
      },
    };
  }
  return { ok: true, data: text };
}

export async function analyzeWithAI(
  summary: CompactAISummary,
  options: AnalyzeOptions = {}
): Promise<AsyncResult<AIDiagnosis, AIAdapterError>> {
  const resolved = resolveConfig(options.config);
  if (!resolved.ok) {
    return resolved;
  }

  const config = resolved.data;
  const fetchImpl = options.fetchImpl ?? fetch;
  const { systemPrompt, userPrompt } = buildDiagnosisPrompts(
    summary,
    options.locale ?? 'en'
  );

  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    config.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );

  try {
    const rawResult = await callProvider(
      config,
      systemPrompt,
      userPrompt,
      fetchImpl,
      controller.signal
    );
    if (!rawResult.ok) {
      return rawResult;
    }

    const cleaned = stripMarkdownCodeFence(rawResult.data);
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(cleaned);
    } catch {
      return {
        ok: false,
        error: {
          code: 'INVALID_AI_OUTPUT',
          message: 'AI provider did not return valid JSON.',
        },
      };
    }

    const validated = aiDiagnosisSchema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        ok: false,
        error: {
          code: 'INVALID_AI_OUTPUT',
          message: 'AI JSON output failed schema validation.',
        },
      };
    }

    return { ok: true, data: validated.data };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        error: {
          code: 'TIMEOUT',
          message: 'AI provider request timed out.',
        },
      };
    }
    return {
      ok: false,
      error: {
        code: 'NETWORK_ERROR',
        message:
          err instanceof Error ? err.message : 'Unexpected network error.',
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
