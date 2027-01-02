'use client';

import '@xyflow/react/dist/style.css';

import { type DragEvent, type ReactNode, useMemo, useRef, useState } from 'react';
import { Background, Controls, ReactFlow } from '@xyflow/react';
import {
  Database,
  FileUp,
  GitFork,
  Sparkles,
  Trash2,
} from 'lucide-react';

import { Badge } from '@/components/ui/Badge';
import { StatusBanner } from '@/components/ui/StatusBanner';
import { detectExplainDialect } from '@/lib/core/explain-parser';
import type {
  Finding,
  ParseError,
  PlanNode,
  SqlExplainDialect,
} from '@/lib/core/types';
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
  loadingDialect?: SqlExplainDialect | null;
  sampleError?: string | null;
  readOnly?: boolean;
  aiSlot?: ReactNode;
  onAnalyzeText?: (rawText: string, sourceName: string) => void;
  onSelectFile?: (file: File) => void;
  onLoadSample?: (dialect: SqlExplainDialect) => void;
  onClear?: () => void;
  dict: Dictionary;
}

const NODE_TYPES = { planNode: PlanNodeCard };
const SAMPLE_DIALECTS: SqlExplainDialect[] = [
  'postgresql',
  'sqlserver',
  'mysql',
  'sqlite',
];

const DIALECT_BADGE_TONE: Record<
  SqlExplainDialect,
  'blue' | 'violet' | 'amber' | 'emerald'
> = {
  postgresql: 'blue',
  sqlserver: 'violet',
  mysql: 'amber',
  sqlite: 'emerald',
};

export function SqlTreeView({
  analysis,
  error = null,
  loadingDialect = null,
  sampleError = null,
  readOnly = false,
  aiSlot,
  onAnalyzeText,
  onSelectFile,
  onLoadSample,
  onClear,
  dict,
}: SqlTreeViewProps) {
  const [rawInput, setRawInput] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const graph = useMemo(() => {
    if (!analysis) return null;
    return buildPlanFlowGraph(analysis.plan, analysis.findings, dict);
  }, [analysis, dict]);

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      onSelectFile?.(file);
    }
  };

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

            {onLoadSample && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-muted">
                  {dict.sqlTree.samplePrefix}
                </span>
                {SAMPLE_DIALECTS.map((dialect) => {
                  const isLoading = loadingDialect === dialect;
                  return (
                    <button
                      key={dialect}
                      type="button"
                      disabled={loadingDialect !== null}
                      onClick={() => onLoadSample(dialect)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-600/15 px-3 py-1.5 text-xs font-medium text-violet-200 transition-colors hover:bg-violet-600/30 disabled:opacity-60"
                    >
                      <Sparkles className="size-3" />
                      {isLoading
                        ? dict.sqlTree.loadingSample
                        : dict.sqlTree.dialects[dialect]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setIsDragging(false);
              }
            }}
            onDrop={handleDrop}
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3 transition-colors ${
              isDragging
                ? 'border-blue-400 bg-blue-500/10'
                : 'border-line bg-canvas/70'
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs">
              <FileUp className="size-4 shrink-0 text-blue-300" />
              <div>
                <p className="font-medium text-zinc-200">
                  {dict.sqlTree.uploadTitle}
                </p>
                <p className="text-[11px] text-muted">
                  {dict.sqlTree.uploadHint}
                </p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.sqlplan,.xml,.txt,application/json,application/xml,text/xml,text/plain"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onSelectFile?.(file);
                }
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel px-3 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
            >
              <FileUp className="size-3.5" />
              {dict.sqlTree.uploadButton}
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
              rows={7}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder={dict.sqlTree.pastePlaceholder}
              className="w-full rounded-lg border border-line bg-canvas p-3 font-mono text-xs text-zinc-100 outline-none placeholder:text-zinc-500 focus:border-blue-500/60"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-muted">
              {dict.sqlTree.exportGuideTitle}:
            </p>
            <button
              type="button"
              onClick={() =>
                onAnalyzeText?.(rawInput, dict.sqlTree.pastedSource)
              }
              className="inline-flex items-center gap-2 rounded-lg border border-blue-500/35 bg-blue-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-500"
            >
              <GitFork className="size-3.5" />
              {dict.sqlTree.analyzeButton}
            </button>
          </div>

          <div className="mt-3 grid gap-2.5 md:grid-cols-2 lg:grid-cols-4">
            {SAMPLE_DIALECTS.map((dialect) => {
              const hint = dict.sqlTree.exportHints[dialect];
              return (
                <div
                  key={dialect}
                  className="rounded-lg border border-line bg-canvas/70 px-3 py-2.5"
                >
                  <p className="text-[11px] font-semibold text-zinc-300">
                    {hint.label}
                  </p>
                  <p className="mt-1 break-words font-mono text-[11px] text-zinc-400">
                    {hint.command}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {(sampleError || error) && (
          <StatusBanner
            variant="error"
            message={
              sampleError ?? (error ? dict.sqlTree.errors[error.code] : '')
            }
            detail={error?.message}
          />
        )}
      </div>
    );
  }

  const dialect = detectExplainDialect(analysis.plan);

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
          <Badge tone={DIALECT_BADGE_TONE[dialect]}>
            {dict.sqlTree.dialects[dialect]}
          </Badge>
          <code className="rounded border border-line bg-canvas px-2 py-0.5 font-mono text-zinc-200">
            {analysis.sourceName}
          </code>
          <Badge
            tone={
              analysis.findings.some((f) => f.severity === 'critical')
                ? 'red'
                : analysis.findings.length > 0
                  ? 'amber'
                  : 'emerald'
            }
          >
            {analysis.findings.length}{' '}
            {dict.locale === 'vi' ? 'cảnh báo' : 'findings'}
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
