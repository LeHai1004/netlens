import type { CompactAISummary } from '../core/types';
import type { AnalyzeLocale } from '../validation';

export interface DiagnosisPrompts {
  systemPrompt: string;
  userPrompt: string;
}

export function buildDiagnosisPrompts(
  summary: CompactAISummary,
  locale: AnalyzeLocale = 'en'
): DiagnosisPrompts {
  const languageRule =
    locale === 'vi'
      ? 'Write rootCause, impact, and suggestedFix in clear, natural Vietnamese (keep technical SQL/HTTP terms in English).'
      : 'Write rootCause, impact, and suggestedFix in clear, concise English.';

  const systemPrompt = [
    'You are NetLens AI, a senior Web and PostgreSQL performance engineer.',
    'Analyze the pre-redacted deterministic findings JSON and diagnose the primary bottleneck.',
    languageRule,
    'Return ONLY a valid raw JSON object (no markdown fences, no extra prose) with exact keys:',
    '{"rootCause": string, "impact": string, "suggestedFix": string, "codeSnippet"?: string}',
    'Keep each field concise and actionable. Provide a short SQL or code fix in codeSnippet when applicable.',
  ].join(' ');

  const userPrompt = [
    `Trace type: ${summary.kind}`,
    `Summary JSON: ${JSON.stringify(summary)}`,
  ].join('\n');

  return { systemPrompt, userPrompt };
}
