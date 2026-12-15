import type { Edge, Node } from "@xyflow/react";
import type { LucideIcon } from "lucide-react";

export type FlowTone = "ok" | "warn" | "fail" | "missing" | "info" | "neutral";

export interface StepNodeData extends Record<string, unknown> {
  title: string;

  subtitle?: string;

  detail?: string;
  icon: LucideIcon;
  tone: FlowTone;

  href?: string;

  drill?: string;

  hasInput?: boolean;
  hasOutput?: boolean;

  vertical?: boolean;

  emphasis?: boolean;
}

export type StepNode = Node<StepNodeData, "step">;
export type FlowEdge = Edge<{ tone?: FlowTone }>;

export interface ColumnHeadingData extends Record<string, unknown> {
  title: string;
}

export type ColumnHeadingNode = Node<ColumnHeadingData, "columnHeading">;

export type FlowNode = StepNode | ColumnHeadingNode;

export interface ColumnGraph {
  columns: { id: string; data: StepNodeData }[][];
  edges: { source: string; target: string; label?: string; tone?: FlowTone; value?: number }[];

  columnTitles?: (string | undefined)[];
}
