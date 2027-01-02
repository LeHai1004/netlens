'use client';

import { TriangleAlert } from 'lucide-react';

import { CopyButton } from '@/components/ui/CopyButton';
import type { Finding } from '@/lib/core/types';
import { explainFinding } from '@/lib/finding-diagnosis';
import type { Dictionary } from '@/lib/i18n';

interface FindingCardProps {
  finding: Finding;
  dict: Dictionary;
}

export function FindingCard({ finding, dict }: FindingCardProps) {
  const isCritical = finding.severity === 'critical';
  const diagnosis = explainFinding(finding, dict.locale);

  return (
    <div
      className={`rounded-lg border p-3 text-xs ${
        isCritical
          ? 'border-red-500/30 bg-red-500/10'
          : 'border-amber-500/30 bg-amber-500/10'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p
            className={`flex items-center gap-1.5 font-mono font-semibold ${
              isCritical ? 'text-red-300' : 'text-amber-300'
            }`}
          >
            <TriangleAlert className="size-3.5 shrink-0" />
            {finding.ruleId}
          </p>
          <p className="mt-0.5 font-medium text-zinc-100">{diagnosis.title}</p>
        </div>

        <CopyButton
          value={diagnosis.copyText}
          label={dict.diagnosisLabels.copy}
          copiedLabel={dict.diagnosisLabels.copied}
          unavailableLabel={dict.diagnosisLabels.copyUnavailable}
          className="px-2 py-1 text-[11px]"
        />
      </div>

      {finding.sampleSql && (
        <code className="mt-2 block break-all rounded-md border border-white/10 bg-canvas/80 px-2 py-1.5 font-mono text-[11px] text-zinc-300">
          {finding.sampleSql}
        </code>
      )}

      <dl className="mt-2.5 space-y-1.5 border-t border-white/10 pt-2 text-[11px] leading-relaxed">
        <div>
          <dt className="inline font-semibold text-zinc-200">
            {dict.diagnosisLabels.why}:{' '}
          </dt>
          <dd className="inline text-zinc-300">{diagnosis.why}</dd>
        </div>
        <div>
          <dt className="inline font-semibold text-amber-200/90">
            {dict.diagnosisLabels.impact}:{' '}
          </dt>
          <dd className="inline text-zinc-300">{diagnosis.impact}</dd>
        </div>
        <div>
          <dt className="inline font-semibold text-emerald-300">
            {dict.diagnosisLabels.approach}:{' '}
          </dt>
          <dd className="inline text-zinc-200">{diagnosis.approach}</dd>
        </div>
      </dl>
    </div>
  );
}
