import type { Edge, Node } from '@xyflow/react';

import type { Finding, PlanNode } from '@/lib/core/types';
import type { Dictionary } from '@/lib/i18n';

export type SqlNodeTone = 'critical' | 'warning' | 'indexed' | 'neutral';

export type PlanNodeCardData = {
  plan: PlanNode;
  tone: SqlNodeTone;
  badgeText: string;
  sqliteStrategyHint: string;
  rowsRemovedText?: string;
  estVsActualText?: string;
  hasParent: boolean;
  hasChildren: boolean;
};

export type PlanFlowNode = Node<PlanNodeCardData, 'planNode'>;

const NODE_WIDTH = 270;
const HORIZONTAL_GAP = 40;
const VERTICAL_GAP = 190;

export function getFindingsForPlanNode(
  nodeId: string,
  findings: Finding[]
): Finding[] {
  return findings.filter(
    (f) => f.id === `seq-scan-${nodeId}` || f.id === `row-mismatch-${nodeId}`
  );
}

export function getNodeTone(
  node: PlanNode,
  nodeFindings: Finding[]
): SqlNodeTone {
  if (nodeFindings.some((f) => f.severity === 'critical')) {
    return 'critical';
  }
  if (nodeFindings.some((f) => f.severity === 'warning')) {
    return 'warning';
  }
  const lower = node.nodeType.toLowerCase();
  if (
    (lower.includes('index') || lower.includes('primary key search')) &&
    !lower.includes('clustered index scan') &&
    !lower.includes('full index scan') &&
    !lower.includes('automatic index')
  ) {
    return 'indexed';
  }
  return 'neutral';
}

export function findDefaultSelectedNode(
  root: PlanNode,
  findings: Finding[]
): PlanNode {
  let firstWarning: PlanNode | null = null;

  const visit = (node: PlanNode): PlanNode | null => {
    const nodeFindings = getFindingsForPlanNode(node.id, findings);
    if (nodeFindings.some((f) => f.severity === 'critical')) {
      return node;
    }
    if (!firstWarning && nodeFindings.length > 0) {
      firstWarning = node;
    }
    for (const child of node.children) {
      const found = visit(child);
      if (found) return found;
    }
    return null;
  };

  return visit(root) ?? firstWarning ?? root;
}

export function findPlanNodeById(
  root: PlanNode,
  id: string
): PlanNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const match = findPlanNodeById(child, id);
    if (match) return match;
  }
  return null;
}

function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

export function buildPlanFlowGraph(
  root: PlanNode,
  findings: Finding[],
  dict: Dictionary
): { nodes: PlanFlowNode[]; edges: Edge[] } {
  const widths = new Map<string, number>();

  const measure = (node: PlanNode): number => {
    if (node.children.length === 0) {
      widths.set(node.id, NODE_WIDTH);
      return NODE_WIDTH;
    }
    const childrenTotal =
      node.children.reduce((sum, child) => sum + measure(child), 0) +
      HORIZONTAL_GAP * (node.children.length - 1);
    const span = Math.max(NODE_WIDTH, childrenTotal);
    widths.set(node.id, span);
    return span;
  };

  const totalWidth = measure(root);
  const nodes: PlanFlowNode[] = [];
  const edges: Edge[] = [];
  const rootTimeMs = root.actualTimeMs;

  const place = (
    node: PlanNode,
    leftX: number,
    depth: number,
    parentId: string | null
  ) => {
    const subtreeWidth = widths.get(node.id) ?? NODE_WIDTH;
    const x = leftX + (subtreeWidth - NODE_WIDTH) / 2;
    const y = depth * VERTICAL_GAP;

    const nodeFindings = getFindingsForPlanNode(node.id, findings);
    const tone = getNodeTone(node, nodeFindings);
    const sharePct =
      rootTimeMs > 0 ? Math.round((node.actualTimeMs / rootTimeMs) * 100) : 0;

    const hasScanFinding = nodeFindings.some(
      (f) => f.ruleId === 'SEQ_SCAN_HEAVY'
    );
    const badgeText =
      tone === 'critical'
        ? dict.sqlTree.bottleneckBadge(sharePct)
        : tone === 'warning'
          ? hasScanFinding
            ? dict.sqlTree.scanWarnBadge
            : dict.sqlTree.mismatchBadge
          : tone === 'indexed'
            ? dict.sqlTree.indexedBadge
            : dict.sqlTree.okBadge;

    nodes.push({
      id: node.id,
      type: 'planNode',
      position: { x, y },
      data: {
        plan: node,
        tone,
        badgeText,
        sqliteStrategyHint: dict.sqlTree.sqliteStrategyHint,
        rowsRemovedText:
          node.rowsRemoved && node.rowsRemoved > 0
            ? dict.sqlTree.rowsRemoved(formatNumber(node.rowsRemoved))
            : undefined,
        estVsActualText:
          node.estRows !== node.actualRows
            ? dict.sqlTree.estVsActual(
                formatNumber(node.estRows),
                formatNumber(node.actualRows)
              )
            : undefined,
        hasParent: parentId !== null,
        hasChildren: node.children.length > 0,
      },
    });

    if (parentId) {
      edges.push({
        id: `${parentId}->${node.id}`,
        source: parentId,
        target: node.id,
        type: 'smoothstep',
        animated: tone === 'critical',
        style: {
          stroke: tone === 'critical' ? '#f87171' : '#526585',
          strokeWidth: tone === 'critical' ? 2 : 1.5,
        },
      });
    }

    let cursorX = leftX;
    for (const child of node.children) {
      const childWidth = widths.get(child.id) ?? NODE_WIDTH;
      place(child, cursorX, depth + 1, node.id);
      cursorX += childWidth + HORIZONTAL_GAP;
    }
  };

  place(root, -totalWidth / 2, 0, null);
  return { nodes, edges };
}
