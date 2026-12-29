'use client';

import { useMemo, useState } from 'react';
import { ArrowRight, ShieldCheck, TriangleAlert } from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { CopyButton } from '@/components/ui/CopyButton';
import type { RedactionRules } from '@/lib/core/types';
import type { Dictionary } from '@/lib/i18n';
import type { WorkerAnalysisData } from '@/workers/analyze.worker';

const INITIAL_ROWS = 10;
const MAX_ROWS = 200;

const RULE_KEYS: Array<keyof RedactionRules> = [
  'jwtBearer',
  'cookies',
  'apiKeys',
  'emailsPhones',
  'queryParams',
];

interface RedactionDiffTableProps {
  data: WorkerAnalysisData;
  rules: RedactionRules;
  onToggleRule: (key: keyof RedactionRules) => void;
  onOpenWaterfall: () => void;
  dict: Dictionary;
}

export function RedactionDiffTable({
  data,
  rules,
  onToggleRule,
  onOpenWaterfall,
  dict,
}: RedactionDiffTableProps) {
  const [activeFilter, setActiveFilter] = useState<'all' | keyof RedactionRules>('all');
  const [expanded, setExpanded] = useState(false);

  const filteredDiff = useMemo(() => {
    if (activeFilter === 'all') {
      return data.diffPreview;
    }
    return data.diffPreview.filter((item) => item.rule === activeFilter);
  }, [activeFilter, data.diffPreview]);

  const visibleRows = expanded
    ? filteredDiff.slice(0, MAX_ROWS)
    : filteredDiff.slice(0, INITIAL_ROWS);

  const safeJson = useMemo(
    () => JSON.stringify({ spans: data.spans, findings: data.findings }, null, 2),
    [data.findings, data.spans]
  );

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-line bg-panel p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold text-zinc-100">
                {dict.redaction.heading}
              </h2>
              <Badge tone={data.redactedCount > 0 ? 'emerald' : 'neutral'}>
                <ShieldCheck className="size-3.5" />
                {dict.redaction.countLabel(data.redactedCount)}
              </Badge>
              <Badge tone="blue">
                {dict.redaction.spansProcessed(data.spans.length, data.processingMs)}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted">{dict.redaction.subheading}</p>
          </div>

          <CopyButton
            value={safeJson}
            label={dict.redaction.copySafeJson}
            copiedLabel={dict.redaction.copied}
            unavailableLabel={dict.redaction.copyUnavailable}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <span className="mr-1 text-xs font-medium text-muted">
            {dict.redaction.rulesTitle}:
          </span>
          {RULE_KEYS.map((key) => (
            <label
              key={key}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                rules[key]
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-line bg-canvas text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <input
                type="checkbox"
                checked={rules[key]}
                onChange={() => onToggleRule(key)}
                className="accent-emerald-500"
              />
              {dict.redaction.ruleLabels[key]}
            </label>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveFilter('all');
              setExpanded(false);
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
              activeFilter === 'all'
                ? 'bg-zinc-200 text-zinc-950'
                : 'bg-canvas text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {dict.redaction.filterAll} ({data.diffPreview.length})
          </button>
          {RULE_KEYS.map((key) => {
            const count = data.diffPreview.filter((d) => d.rule === key).length;
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveFilter(key);
                  setExpanded(false);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  activeFilter === key
                    ? 'bg-zinc-200 text-zinc-950'
                    : 'bg-canvas text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {dict.redaction.ruleLabels[key]} ({count})
              </button>
            );
          })}
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-line bg-canvas">
          {visibleRows.length === 0 ? (
            <p className="p-4 text-center text-xs text-muted">
              {dict.redaction.noMatches}
            </p>
          ) : (
            <table className="w-full min-w-[680px] border-collapse text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-line bg-panel/70 text-muted">
                  <th className="px-3 py-2 font-sans font-medium">
                    {dict.redaction.fieldCol}
                  </th>
                  <th className="px-3 py-2 font-sans font-medium text-red-300">
                    {dict.redaction.beforeCol}
                  </th>
                  <th className="px-3 py-2 font-sans font-medium text-emerald-300">
                    {dict.redaction.afterCol}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {visibleRows.map((item, idx) => (
                  <tr key={`${item.spanId}-${item.field}-${idx}`}>
                    <td className="whitespace-nowrap px-3 py-2 text-zinc-300">
                      <span className="text-muted">{item.spanId}</span> · {item.field}
                    </td>
                    <td className="max-w-xs break-all bg-red-500/5 px-3 py-2 text-red-300">
                      {item.before}
                    </td>
                    <td className="max-w-xs break-all bg-emerald-500/5 px-3 py-2 text-emerald-300">
                      {item.after}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {filteredDiff.length > INITIAL_ROWS && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-600"
            >
              {expanded
                ? dict.redaction.showLess
                : dict.redaction.viewAll(filteredDiff.length, MAX_ROWS)}
            </button>

            {expanded && filteredDiff.length > MAX_ROWS && (
              <span className="text-xs text-muted">
                {dict.redaction.truncatedNotice(MAX_ROWS, filteredDiff.length)}
              </span>
            )}
          </div>
        )}
      </section>

      <section className="rounded-xl border border-line bg-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TriangleAlert className="size-4 text-amber-300" />
            <h2 className="text-sm font-semibold text-zinc-100">
              {dict.findings.heading}
            </h2>
            <Badge tone={data.findings.length > 0 ? 'amber' : 'emerald'}>
              {data.findings.length}
            </Badge>
          </div>

          <button
            type="button"
            onClick={onOpenWaterfall}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/35 bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-500"
          >
            {dict.redaction.jumpToWaterfall}
            <ArrowRight className="size-3.5" />
          </button>
        </div>

        {data.findings.length === 0 ? (
          <p className="mt-2 text-xs text-muted">{dict.findings.empty}</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.findings.map((finding) => (
              <li
                key={finding.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3 py-2 text-xs"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    tone={finding.severity === 'critical' ? 'red' : 'amber'}
                  >
                    {finding.ruleId}
                  </Badge>
                  <code className="font-mono text-zinc-200">
                    {finding.target}
                  </code>
                </div>
                <span className="text-muted">{finding.summary}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
