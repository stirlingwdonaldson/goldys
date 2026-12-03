import type { AssignmentRow, DendrogramNode } from "@/lib/api";

export type DendroTone = "settled" | "mixed" | "missing";

export interface DendroLayoutNode {
  id: string;
  parentId: string | null;
  isLeaf: boolean;
  productNameKey: string | null;

  size: number;
  mergeHeight: number;

  x: number;

  y: number;
  tone: DendroTone;

  categoryId: string | null;
}

export interface DendroLayoutEdge {
  id: string;

  source: string;

  target: string;
}

export interface DendroLayout {
  nodes: DendroLayoutNode[];
  edges: DendroLayoutEdge[];
  width: number;
  height: number;

  axisHeight: number;

  leafY: number;

  maxHeight: number;

  slot: number;
}

export const DENDRO_LEFT_PAD = 48;
export const DENDRO_RIGHT_PAD = 16;
export const DENDRO_TOP_PAD = 14;

export const DENDRO_BOTTOM_PAD = 80;
export const DENDRO_MIN_SLOT = 16;

export const DENDRO_MAX_SLOT = 160;
const DENDRO_MIN_AXIS = 120;

export function dendroToneForLeaf(row: AssignmentRow | undefined): DendroTone {
  if (row == null || row.categoryId == null || row.status === "UNASSIGNED") return "missing";
  if (row.status === "NEEDS_REVIEW") return "mixed";
  return "settled";
}

interface Subtree {
  total: number;

  settled: number;

  unassigned: number;
  categoryIds: Set<string>;
  minX: number;
  maxX: number;
}

function isSettled(row: AssignmentRow | undefined): boolean {
  return row != null && row.status === "ASSIGNED" && row.categoryId != null;
}

export function layoutDendrogram(
  nodes: DendrogramNode[],
  assignments: AssignmentRow[],
  size: { width: number; height: number },
): DendroLayout {
  const leaves = nodes.filter((n) => n.isLeaf);
  const leafCount = leaves.length;
  const slot = Math.min(
    DENDRO_MAX_SLOT,
    Math.max(
      DENDRO_MIN_SLOT,
      (size.width - DENDRO_LEFT_PAD - DENDRO_RIGHT_PAD) / Math.max(1, leafCount),
    ),
  );
  const axisHeight = Math.max(DENDRO_MIN_AXIS, size.height - DENDRO_TOP_PAD - DENDRO_BOTTOM_PAD);
  const leafY = DENDRO_TOP_PAD + axisHeight;
  const width = DENDRO_LEFT_PAD + leafCount * slot + DENDRO_RIGHT_PAD;

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const byKey = new Map(assignments.map((a) => [a.productNameKey, a]));

  const children = new Map<string, DendrogramNode[]>();
  for (const n of nodes) {
    if (n.parentId == null || !byId.has(n.parentId)) continue;
    const list = children.get(n.parentId) ?? [];
    list.push(n);
    children.set(n.parentId, list);
  }

  const maxHeight = nodes.reduce(
    (m, n) => (!n.isLeaf && n.mergeHeight > m ? n.mergeHeight : m),
    0,
  );
  const yOf = (n: DendrogramNode): number => {
    if (n.isLeaf || maxHeight <= 0) return leafY;
    return DENDRO_TOP_PAD + axisHeight * (1 - n.mergeHeight / maxHeight);
  };

  const leafX = new Map<string, number>();
  leaves.forEach((leaf, i) => leafX.set(leaf.id, DENDRO_LEFT_PAD + (i + 0.5) * slot));

  const out: DendroLayoutNode[] = [];
  const edges: DendroLayoutEdge[] = [];
  const subtree = new Map<string, Subtree>();

  const visit = (id: string): Subtree => {
    const cached = subtree.get(id);
    if (cached) return cached;
    const node = byId.get(id);
    if (!node) {

      return { total: 1, settled: 0, unassigned: 1, categoryIds: new Set(), minX: DENDRO_LEFT_PAD, maxX: DENDRO_LEFT_PAD };
    }
    const kids = children.get(id) ?? [];
    if (node.isLeaf || kids.length === 0) {
      const cx = leafX.get(id) ?? DENDRO_LEFT_PAD;
      const row = node.isLeaf ? byKey.get(node.productNameKey ?? "") : undefined;
      const leafTone = node.isLeaf ? dendroToneForLeaf(row) : "missing";
      const result: Subtree = {
        total: 1,
        settled: isSettled(row) ? 1 : 0,
        unassigned: row == null || row.categoryId == null ? 1 : 0,
        categoryIds: new Set(row?.categoryId ? [row.categoryId] : []),
        minX: cx,
        maxX: cx,
      };
      out.push({
        id,
        parentId: node.parentId,
        isLeaf: node.isLeaf,
        productNameKey: node.productNameKey,
        size: node.size,
        mergeHeight: node.mergeHeight,
        x: cx,
        y: yOf(node),
        tone: leafTone,
        categoryId: leafTone === "settled" ? (row?.categoryId ?? null) : null,
      });
      subtree.set(id, result);
      return result;
    }

    let total = 0;
    let settled = 0;
    let unassigned = 0;
    let minX = Infinity;
    let maxX = -Infinity;
    const categoryIds = new Set<string>();
    for (const kid of kids) {
      const ki = visit(kid.id);
      total += ki.total;
      settled += ki.settled;
      unassigned += ki.unassigned;
      minX = Math.min(minX, ki.minX);
      maxX = Math.max(maxX, ki.maxX);
      for (const c of ki.categoryIds) categoryIds.add(c);
    }

    const tone: DendroTone =
      settled === total && categoryIds.size === 1
        ? "settled"
        : unassigned === total
          ? "missing"
          : "mixed";
    const result: Subtree = { total, settled, unassigned, categoryIds, minX, maxX };
    out.push({
      id,
      parentId: node.parentId,
      isLeaf: false,
      productNameKey: null,
      size: node.size,
      mergeHeight: node.mergeHeight,
      x: (minX + maxX) / 2,
      y: yOf(node),
      tone,
      categoryId: tone === "settled" ? [...categoryIds][0] : null,
    });
    subtree.set(id, result);
    return result;
  };

  for (const n of nodes) {
    if (n.parentId == null || !byId.has(n.parentId)) visit(n.id);
  }

  for (const n of nodes) {
    if (n.parentId != null && byId.has(n.parentId)) {
      edges.push({ id: `${n.id}->${n.parentId}`, source: n.id, target: n.parentId });
    }
  }

  return {
    nodes: out,
    edges,
    width,
    height: leafY + DENDRO_BOTTOM_PAD,
    axisHeight,
    leafY,
    maxHeight,
    slot,
  };
}
