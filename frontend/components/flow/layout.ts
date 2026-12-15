import { MarkerType } from "@xyflow/react";
import type { ColumnGraph, FlowEdge, FlowNode, FlowTone, StepNodeData } from "./types";

export const NODE_WIDTH = 216;
export const NODE_HEIGHT = 64;
const COLUMN_GAP = 120;
const ROW_GAP = 20;

const VERTICAL_SIDE_GAP = 24;
const VERTICAL_STAGE_GAP = 56;
const HEADING_HEIGHT = 24;
const HEADING_GAP = 12;
const MIN_EDGE_WIDTH = 2;
const MAX_EDGE_WIDTH = 6;

const TREE_SIBLING_GAP = 24;
const TREE_LEVEL_GAP = 48;

export type FlowDirection = "horizontal" | "vertical";

const EDGE_STROKE: Record<FlowTone, string> = {
  ok: "color-mix(in srgb, var(--color-muted-foreground) 45%, transparent)",
  neutral: "color-mix(in srgb, var(--color-muted-foreground) 45%, transparent)",
  info: "var(--color-status-info)",
  warn: "var(--color-status-conflict)",
  fail: "var(--color-destructive)",
  missing: "var(--color-status-missing)",
};

function edgeWidth(value: number, min: number, max: number): number {
  if (max <= min) return (MIN_EDGE_WIDTH + MAX_EDGE_WIDTH) / 2;
  return MIN_EDGE_WIDTH + ((value - min) / (max - min)) * (MAX_EDGE_WIDTH - MIN_EDGE_WIDTH);
}

export function bestDirection(graph: ColumnGraph, viewport: { width: number; height: number }): FlowDirection {
  const stages = Math.max(1, graph.columns.length);
  const widest = Math.max(1, ...graph.columns.map((c) => c.length));
  const zoom = (w: number, h: number) => Math.min(viewport.width / w, viewport.height / h);
  const horizontal = zoom(
    stages * NODE_WIDTH + (stages - 1) * COLUMN_GAP,
    widest * NODE_HEIGHT + (widest - 1) * ROW_GAP,
  );
  const vertical = zoom(
    widest * NODE_WIDTH + (widest - 1) * VERTICAL_SIDE_GAP,
    stages * NODE_HEIGHT + (stages - 1) * VERTICAL_STAGE_GAP,
  );
  return vertical > horizontal ? "vertical" : "horizontal";
}

export function layoutColumns(
  graph: ColumnGraph,
  options: { columnGap?: number; direction?: FlowDirection } = {},
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const columnGap = options.columnGap ?? COLUMN_GAP;
  const vertical = options.direction === "vertical";
  const hasHeadings = graph.columnTitles?.some((t) => t != null) ?? false;
  const topOffset = hasHeadings ? HEADING_HEIGHT + HEADING_GAP : 0;

  const values = graph.edges
    .map((e) => e.value)
    .filter((v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0);
  const minValue = values.length ? Math.min(...values) : 0;
  const maxValue = values.length ? Math.max(...values) : 0;

  const tallest = Math.max(1, ...graph.columns.map((c) => c.length));
  const lastColumn = graph.columns.length - 1;

  const crossSize = vertical ? NODE_WIDTH : NODE_HEIGHT;
  const crossGap = vertical ? VERTICAL_SIDE_GAP : ROW_GAP;
  const stageStep = vertical ? NODE_HEIGHT + VERTICAL_STAGE_GAP : NODE_WIDTH + columnGap;
  const fullCross = tallest * crossSize + (tallest - 1) * crossGap;

  const nodes: FlowNode[] = [];
  graph.columns.forEach((column, col) => {
    const along = col * stageStep;
    const title = graph.columnTitles?.[col];
    if (title) {
      nodes.push({
        id: `heading:${col}`,
        type: "columnHeading",
        position: vertical ? { x: 0, y: along } : { x: along, y: 0 },
        data: { title },
        draggable: false,
        selectable: false,
        focusable: false,
        connectable: false,
        deletable: false,
      });
    }
    const extent = column.length * crossSize + Math.max(0, column.length - 1) * crossGap;
    const start = topOffset + (fullCross - extent) / 2;
    column.forEach((n, row) => {
      const across = start + row * (crossSize + crossGap);
      nodes.push({
        id: n.id,
        type: "step" as const,
        position: vertical ? { x: across, y: along } : { x: along, y: across },
        data: { hasInput: col > 0, hasOutput: col < lastColumn, vertical, ...n.data },
        draggable: true,
        connectable: false,
      });
    });
  });

  const edges: FlowEdge[] = graph.edges.map((e) => {
    const tone = e.tone ?? "neutral";
    const stroke = EDGE_STROKE[tone];
    const hasValue = typeof e.value === "number" && Number.isFinite(e.value) && e.value > 0;
    const width =
      hasValue && e.value != null
        ? edgeWidth(e.value, minValue, maxValue)
        : tone === "neutral" || tone === "ok"
          ? 1.5
          : 2;
    return {
      id: `${e.source}->${e.target}`,
      source: e.source,
      target: e.target,
      label: e.label,
      data: { tone },
      style: {
        stroke,
        strokeWidth: width,

        strokeDasharray: tone === "missing" ? "5 5" : undefined,
      },
      markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: stroke },
      labelStyle: { fontSize: 11, fill: "var(--color-muted-foreground)" },
      labelBgStyle: { fill: "var(--color-background)" },
      labelBgPadding: [6, 3] as [number, number],
      labelBgBorderRadius: 4,
    };
  });

  return { nodes, edges };
}

export interface TreeNode {
  id: string;
  data: StepNodeData;
  children?: TreeNode[];
}

function childEdge(source: string, target: string, tone: FlowTone): FlowEdge {
  const stroke = EDGE_STROKE[tone];
  return {
    id: `${source}->${target}`,
    source,
    target,
    data: { tone },
    style: {
      stroke,
      strokeWidth: tone === "neutral" || tone === "ok" ? 1.5 : 2,
      strokeDasharray: tone === "missing" ? "5 5" : undefined,
    },
    markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14, color: stroke },
    labelStyle: { fontSize: 11, fill: "var(--color-muted-foreground)" },
    labelBgStyle: { fill: "var(--color-background)" },
    labelBgPadding: [6, 3] as [number, number],
    labelBgBorderRadius: 4,
  };
}

export function layoutTree(
  roots: TreeNode[],
  options: { direction?: "horizontal" | "vertical"; rootGap?: number } = {},
): { nodes: FlowNode[]; edges: FlowEdge[] } {
  const vertical = options.direction !== "horizontal";
  const crossSize = vertical ? NODE_WIDTH : NODE_HEIGHT;
  const alongSize = vertical ? NODE_HEIGHT : NODE_WIDTH;

  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const slot = { value: 0 };

  const place = (n: TreeNode, depth: number, hasParent: boolean): number => {
    const kids = n.children ?? [];
    const isLeaf = kids.length === 0;
    let centre: number;
    if (isLeaf) {
      const cross = slot.value * (crossSize + TREE_SIBLING_GAP);
      slot.value += 1;
      centre = cross + crossSize / 2;
    } else {
      const childCentres = kids.map((c) => place(c, depth + 1, true));
      centre = (childCentres[0] + childCentres[childCentres.length - 1]) / 2;
      for (const c of kids) edges.push(childEdge(n.id, c.id, c.data.tone));
    }
    const along = depth * (alongSize + TREE_LEVEL_GAP);
    const cross = centre - crossSize / 2;
    nodes.push({
      id: n.id,
      type: "step" as const,
      position: vertical ? { x: cross, y: along } : { x: along, y: cross },
      data: { ...n.data, hasInput: hasParent, hasOutput: !isLeaf, vertical },
      draggable: true,
      connectable: false,
    });
    return centre;
  };

  for (const root of roots) {
    place(root, 0, false);

    slot.value += (options.rootGap ?? crossSize + TREE_SIBLING_GAP) / (crossSize + TREE_SIBLING_GAP);
  }

  return { nodes, edges };
}

