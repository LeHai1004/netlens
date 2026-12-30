'use client';

import { Loader2, Sparkles, Terminal } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { CopyButton } from '@/components/ui/CopyButton';
import { StatusBanner } from '@/components/ui/StatusBanner';
import type { AiStatus } from '@/hooks/useAiDiagnosis';
import type { Dictionary } from '@/lib/i18n';
import type { AIDiagnosis } from '@/lib/validation';

interface AiDiagnosisCardProps {
  status: AiStatus;
  diagnosis: AIDiagnosis | null;
  errorMessage: string | null;
  tokenEstimate: number | null;
  findingCount: number;
  readOnly?: boolean;
  onRun?: () => void;
  dict: Dictionary;
}

export function AiDiagnosisCard({
  status,
  diagnosis,
  errorMessage,
  tokenEstimate,
  findingCount,
  readOnly = false,
  onRun,
  dict,
}: AiDiagnosisCardProps) {
  if (readOnly && !diagnosis) {
    return null;
  }

  return (
    <section className="rounded-xl border border-violet-500/25 bg-panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-violet-400/30 bg-violet-500/10 text-violet-300">
            <Sparkles className="size-4" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-100">
                {dict.ai.heading}
              </h2>
              {readOnly ? (
                <Badge tone="emerald">{dict.ai.cachedBadge}</Badge>
              ) : (
                tokenEstimate !== null && (
                  <Badge tone="blue">{dict.ai.tokenBadge(tokenEstimate)}</Badge>
                )
              )}
            </div>
            <p className="mt-1 text-xs text-muted">{dict.ai.subtitle}</p>
          </div>
        </div>

        {!readOnly && onRun && (
          <button
            type="button"
            disabled={status === 'loading'}
            onClick={onRun}
            className="inline-flex items-center gap-2 rounded-lg border border-violet-400/35 bg-violet-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-violet-500 disabled:opacity-60"
          >
            {status === 'loading' ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Sparkles className="size-3.5" />
            )}
            {status === 'loading'
              ? dict.ai.running
              : diagnosis
                ? dict.ai.rerunButton
                : dict.ai.runButton}
          </button>
        )}
      </div>

      {!readOnly && status === 'idle' && findingCount === 0 && (
        <p className="mt-3 text-xs text-muted">{dict.ai.noFindingsHint}</p>
      )}

      {status === 'error' && errorMessage && (
        <div className="mt-4">
          <StatusBanner variant="error" message={errorMessage} />
        </div>
      )}

      {diagnosis && (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg border border-line bg-canvas p-3.5">
              <div className="text-[11px] font-semibold tracking-wide text-violet-300 uppercase">
                {dict.ai.rootCause}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">
                {diagnosis.rootCause}
              </p>
            </div>

            <div className="rounded-lg border border-line bg-canvas p-3.5">
              <div className="text-[11px] font-semibold tracking-wide text-amber-300 uppercase">
                {dict.ai.impact}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-200">
                {diagnosis.impact}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.04] p-3.5">
            <div className="text-[11px] font-semibold tracking-wide text-emerald-300 uppercase">
              {dict.ai.suggestedFix}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-zinc-100">
              {diagnosis.suggestedFix}
            </p>
          </div>

          {diagnosis.codeSnippet && (
            <div className="overflow-hidden rounded-lg border border-line bg-canvas">
              <div className="flex items-center justify-between border-b border-line px-3.5 py-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                  <Terminal className="size-3.5 text-blue-400" />
                  {dict.ai.codeSnippet}
                </span>
                <CopyButton
                  value={diagnosis.codeSnippet}
                  label={dict.ai.copyCode}
                  copiedLabel={dict.redaction.copied}
                  unavailableLabel={dict.redaction.copyUnavailable}
                />
              </div>
              <pre className="overflow-x-auto p-3.5 font-mono text-xs leading-relaxed text-zinc-200">
                <code>{diagnosis.codeSnippet}</code>
              </pre>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
