'use client';

import '@xyflow/react/dist/style.css';

import { type ReactNode, useMemo, useState } from 'react';
import { Background, Controls, ReactFlow } from '@xyflow/react';
import { Database, GitFork, Sparkles, Trash2 } from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { StatusBanner } from '@/components/ui/StatusBanner';
import type { Finding, ParseError, PlanNode } from '@/lib/core/types';
import type { Dictionary } from '@/lib/i18n';

import {
  buildPlanFlowGraph,
  findDefaultSelectedNode,
  findPlanNodeById,
  getFindingsForPlanNode,
} from './layout';
import { PlanNodeCard } from './PlanNodeCard';
import { SqlInspector } from './SqlInspector';

export interface SqlAnalysisState {
  plan: PlanNode;
  findings: Finding[];
  sourceName: string;
}

interface SqlTreeViewProps {
  analysis: SqlAnalysisState | null;
  error?: ParseError | null;
  sampleLoading?: boolean;
  sampleError?: string | null;
  readOnly?: boolean;
  aiSlot?: ReactNode;
  onAnalyzeText?: (rawText: string, sourceName: string) => void;
  onLoadSample?: () => void;
  onClear?: () => void;
  dict: Dictionary;
}

const NODE_TYPES = { planNode: PlanNodeCard };

export function SqlTreeView({
  analysis,
  error = null,
  sampleLoading = false,
  sampleError = null,
  readOnly = false,
  aiSlot,
  onAnalyzeText,
  onLoadSample,
  onClear,
  dict,
}: SqlTreeViewProps) {
  const [rawInput, setRawInput] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const graph = useMemo(() => {
    if (!analysis) return null;
    return buildPlanFlowGraph(analysis.plan, analysis.findings, dict);
  }, [analysis, dict]);

  if (!analysis || !graph) {
    return (
      <div className="space-y-4">
        <section className="rounded-xl border border-line bg-panel p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-violet-400/30 bg-violet-500/10 text-violet-300">
                <Database className="size-5" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-zinc-100">
                  {dict.sqlTree.emptyTitle}
                </h2>
                <p className="mt-1 text-xs text-muted">
                  {dict.sqlTree.emptySubtitle}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={sampleLoading}
              onClick={onLoadSample}
              className="inline-flex items-center gap-2 rounded-lg border border-violet-400/35 bg-violet-600/20 px-3.5 py-2 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-600/30 disabled:opacity-60"
            >
              <Sparkles className="size-3.5" />
              {sampleLoading
                ? dict.sqlTree.loadingSample
                : dict.sqlTree.loadSample}
            </button>
          </div>

          <div className="mt-4">
            <label
              htmlFor="explain-json-input"
              className="mb-1.5 block text-xs font-medium text-zinc-300"
            >
              {dict.sqlTree.pasteLabel}
            </label>
            <textarea
              id="explain-json-input"
              rows={8}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder={dict.sqlTree.pastePlaceholder}
              className="w-full rounded-lg border border-line bg-canvas p-3 font-mono text-xs text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-blue-500/60"
            />
          </div>

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={() => onAnalyzeText?.(rawInput, dict.sqlTree.pastedSource)}
              className="inline-flex items-center gap-2 rounded-lg border border-blue-500/35 bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500"
            >
              <GitFork className="size-3.5" />
              {dict.sqlTree.analyzeButton}
            </button>
          </div>
        </section>

        {(sampleError || error) && (
          <StatusBanner
            variant="error"
            message={sampleError ?? (error ? dict.errors[error.code] : '')}
            detail={error?.message}
          />
        )}
      </div>
    );
  }

  const resolvedSelected =
    (selectedNodeId
      ? findPlanNodeById(analysis.plan, selectedNodeId)
      : null) ?? findDefaultSelectedNode(analysis.plan, analysis.findings);

  const selectedFindings = getFindingsForPlanNode(
    resolvedSelected.id,
    analysis.findings
  );

  const styledNodes = graph.nodes.map((n) => ({
    ...n,
    selected: n.id === resolvedSelected.id,
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="text-muted">{dict.sqlTree.activePlan}:</span>
          <code className="rounded border border-line bg-canvas px-2 py-0.5 font-mono text-zinc-200">
            {analysis.sourceName}
          </code>
          <Badge tone={analysis.findings.length > 0 ? 'red' : 'emerald'}>
            {analysis.findings.length} findings
          </Badge>
        </div>

        {!readOnly && onClear && (
          <button
            type="button"
            onClick={() => {
              setSelectedNodeId(null);
              onClear();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
          >
            <Trash2 className="size-3.5" />
            {dict.sqlTree.clearPlan}
          </button>
        )}
      </div>

      {aiSlot}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <GitFork className="size-4 text-blue-300" />
              {dict.sqlTree.treeTitle}
            </h2>
            <span className="text-[11px] text-muted">
              {dict.sqlTree.treeHint}
            </span>
          </div>

          <div className="h-[460px] w-full bg-[#0d0e13]">
            <ReactFlow
              nodes={styledNodes}
              edges={graph.edges}
              nodeTypes={NODE_TYPES}
              fitView
              fitViewOptions={{ padding: 0.25 }}
              nodesDraggable={false}
              nodesConnectable={false}
              proOptions={{ hideAttribution: true }}
              onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            >
              <Background color="#27324a" gap={20} size={1} />
              <Controls showInteractive={false} />
            </ReactFlow>
          </div>
        </section>

        <SqlInspector
          node={resolvedSelected}
          rootTimeMs={analysis.plan.actualTimeMs}
          findings={selectedFindings}
          dict={dict}
        />
      </div>
    </div>
  );
}
