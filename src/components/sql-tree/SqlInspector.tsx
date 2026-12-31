'use client';

import { Check, Database, TriangleAlert } from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import type { Finding, PlanNode } from '@/lib/core/types';
import type { Dictionary } from '@/lib/i18n';

interface SqlInspectorProps {
  node: PlanNode | null;
  rootTimeMs: number;
  findings: Finding[];
  dict: Dictionary;
}

export function SqlInspector({
  node,
  rootTimeMs,
  findings,
  dict,
}: SqlInspectorProps) {
  if (!node) {
    return (
      <aside className="grid min-h-60 place-items-center rounded-xl border border-line bg-panel p-6 text-center text-xs text-muted">
        {dict.sqlTree.inspector.empty}
      </aside>
    );
  }

  const title = node.relation
    ? `${node.nodeType} on ${node.relation}`
    : node.nodeType;
  const sharePct =
    rootTimeMs > 0 ? Math.round((node.actualTimeMs / rootTimeMs) * 100) : 0;
  const rowMax = Math.max(node.estRows, node.actualRows, 1);

  return (
    <aside className="min-w-0 self-start overflow-hidden rounded-xl border border-line bg-panel">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Database className="size-4 text-blue-300" />
          {dict.sqlTree.inspector.title}
        </h2>
        <Badge tone="neutral">{node.id}</Badge>
      </div>

      <div className="space-y-4 p-4">
        <h3 className="break-words font-mono text-xs font-semibold text-zinc-100">
          {title}
        </h3>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-line bg-canvas p-3">
            <p className="text-muted">{dict.sqlTree.inspector.actualTime}</p>
            <p className="mt-1 font-mono text-sm font-semibold text-zinc-100">
              {node.isEstimated
                ? node.actualTimeMs.toFixed(2)
                : `${node.actualTimeMs.toFixed(1)}ms`}
            </p>
          </div>
          <div className="rounded-lg border border-line bg-canvas p-3">
            <p className="text-muted">{dict.sqlTree.inspector.timeShare}</p>
            <p className="mt-1 font-mono text-sm font-semibold text-zinc-100">
              {sharePct}%
            </p>
          </div>
          <div className="rounded-lg border border-line bg-canvas p-3">
            <p className="text-muted">{dict.sqlTree.inspector.bufferHits}</p>
            <p className="mt-1 font-mono text-sm font-semibold text-emerald-300">
              {Math.round(node.bufferHits).toLocaleString('en-US')}
            </p>
          </div>
          <div className="rounded-lg border border-line bg-canvas p-3">
            <p className="text-muted">{dict.sqlTree.inspector.diskReads}</p>
            <p className="mt-1 font-mono text-sm font-semibold text-amber-300">
              {Math.round(node.diskReads).toLocaleString('en-US')}
            </p>
          </div>
        </div>

        <div className="space-y-2.5 text-xs">
          <h4 className="font-medium text-zinc-200">
            {dict.sqlTree.inspector.rowEstimation}
          </h4>

          <div>
            <div className="mb-1 flex justify-between text-muted">
              <span>{dict.sqlTree.inspector.estimated}</span>
              <span className="font-mono text-zinc-200">
                {Math.round(node.estRows).toLocaleString('en-US')}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-amber-400"
                style={{ width: `${(node.estRows / rowMax) * 100}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-muted">
              <span>{dict.sqlTree.inspector.actual}</span>
              <span className="font-mono text-zinc-200">
                {Math.round(node.actualRows).toLocaleString('en-US')}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-blue-400"
                style={{ width: `${(node.actualRows / rowMax) * 100}%` }}
              />
            </div>
          </div>

          {typeof node.rowsRemoved === 'number' && node.rowsRemoved > 0 && (
            <div className="flex items-center justify-between rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2 text-red-200">
              <span>{dict.sqlTree.inspector.rowsRemoved}</span>
              <span className="font-mono font-semibold">
                {Math.round(node.rowsRemoved).toLocaleString('en-US')}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2 border-t border-line pt-3">
          <h4 className="text-xs font-medium text-zinc-200">
            {dict.sqlTree.inspector.findingsHeading}
          </h4>
          {findings.length === 0 ? (
            <p className="flex items-center gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-3 text-xs text-emerald-300">
              <Check className="size-4 shrink-0" />
              {dict.sqlTree.inspector.noFindings}
            </p>
          ) : (
            <div className="space-y-2">
              {findings.map((finding) => {
                const isCritical = finding.severity === 'critical';
                return (
                  <div
                    key={finding.id}
                    className={`rounded-lg border p-3 text-xs ${
                      isCritical
                        ? 'border-red-500/30 bg-red-500/10'
                        : 'border-amber-500/30 bg-amber-500/10'
                    }`}
                  >
                    <p
                      className={`flex items-center gap-1.5 font-mono font-semibold ${
                        isCritical ? 'text-red-300' : 'text-amber-300'
                      }`}
                    >
                      <TriangleAlert className="size-3.5 shrink-0" />
                      {finding.ruleId}
                    </p>
                    <p className="mt-1 text-zinc-200">{finding.summary}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
