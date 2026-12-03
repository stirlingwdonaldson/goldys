import type { FlowTone } from "@/components/flow/types";

export type NetworkKind =
  | "source"
  | "domain"
  | "metric"
  | "derived-metric"
  | "dashboard"
  | "permission"
  | "product";

export const NETWORK_KINDS: readonly NetworkKind[] = [
  "source",
  "domain",
  "metric",
  "derived-metric",
  "dashboard",
  "permission",
  "product",
];

export interface NetworkNode {

  id: string;
  kind: NetworkKind;
  label: string;

  subtitle?: string;

  tone: FlowTone;

  size: number;

  group?: string;

  href?: string;
}

export interface NetworkEdge {
  source: string;
  target: string;

  weight: number;
  label?: string;
  tone?: FlowTone;
}

export interface NetworkGraph {
  nodes: NetworkNode[];
  edges: NetworkEdge[];
}

export interface NetworkGroup {
  id: string;
  label: string;
  colourVar: string;
  matches: (node: NetworkNode) => boolean;
}

export interface NetworkGroupSet {
  id: string;
  label: string;
  groups: NetworkGroup[];
}
