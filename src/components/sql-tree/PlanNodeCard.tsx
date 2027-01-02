'use client';

import { Handle, Position, type NodeProps } from '@xyflow/react';

import { Badge } from '@/components/ui/Badge';

import type { PlanFlowNode, SqlNodeTone } from './layout';

const CARD_STYLE: Record<SqlNodeTone, string> = {
  critical:
    'border-red-400/65 bg-[#1a1216] shadow-[0_0_20px_rgba(239,68,68,0.16)]',
  warning:
    'border-amber-400/55 bg-[#1a1710] shadow-[0_0_16px_rgba(245,158,11,0.12)]',
  indexed: 'border-emerald-500/45 bg-[#101a17]',
  neutral: 'border-[#35517c] bg-[#141b2b]',
};

const BADGE_TONE: Record<SqlNodeTone, 'red' | 'amber' | 'emerald' | 'blue'> = {
  critical: 'red',
  warning: 'amber',
  indexed: 'emerald',
  neutral: 'blue',
};

export function PlanNodeCard({ data, selected }: NodeProps<PlanFlowNode>) {
  const {
    plan,
    tone,
    badgeText,
    sqliteStrategyHint,
    rowsRemovedText,
    estVsActualText,
  } = data;
  const title = plan.relation
    ? `${plan.nodeType} on ${plan.relation}`
    : plan.nodeType;

  return (
    <div
      className={`w-[268px] rounded-xl border p-3.5 text-left transition-all ${CARD_STYLE[tone]} ${
        selected
          ? 'ring-2 ring-blue-400/80 ring-offset-2 ring-offset-canvas'
          : ''
      }`}
    >
      {data.hasParent && (
        <Handle
          type="target"
          position={Position.Top}
          className="!size-2 !border-zinc-700 !bg-zinc-400"
        />
      )}

      <Badge tone={BADGE_TONE[tone]} className="mb-2 text-[10px]">
        {badgeText}
      </Badge>

      <p className="break-words font-mono text-xs font-semibold text-zinc-100">
        {title}
      </p>

      {plan.dialect === 'sqlite' ? (
        <p className="mt-2 font-mono text-[11px] text-muted">
          {sqliteStrategyHint}
        </p>
      ) : (
        <p className="mt-2 font-mono text-[11px] text-muted">
          {plan.isEstimated ? 'cost: ' : 'actual: '}
          <span className="text-zinc-100">
            {plan.isEstimated
              ? plan.actualTimeMs.toFixed(1)
              : `${plan.actualTimeMs.toFixed(1)}ms`}
          </span>{' '}
          · {Math.round(plan.actualRows).toLocaleString('en-US')} rows
        </p>
      )}

      {rowsRemovedText && (
        <p className="mt-1 font-mono text-[11px] text-red-300/90">
          {rowsRemovedText}
        </p>
      )}

      {estVsActualText && (
        <p className="mt-1 font-mono text-[11px] text-amber-300">
          {estVsActualText}
        </p>
      )}

      {data.hasChildren && (
        <Handle
          type="source"
          position={Position.Bottom}
          className="!size-2 !border-zinc-700 !bg-zinc-400"
        />
      )}
    </div>
  );
}
