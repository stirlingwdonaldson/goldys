import { positionCacheKey, seededRandom } from "./graph-ops";
import type { NetworkGraph } from "./types";

export type Positions = Record<string, { x: number; y: number }>;

export function readPositions(graphKey: string, graph: NetworkGraph): Positions | undefined {
  try {
    const raw = window.localStorage.getItem(positionCacheKey(graphKey, graph));
    if (!raw) return undefined;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Positions) : undefined;
  } catch {
    return undefined;
  }
}

export function writePositions(graphKey: string, graph: NetworkGraph, positions: Positions): void {
  try {
    window.localStorage.setItem(positionCacheKey(graphKey, graph), JSON.stringify(positions));
  } catch {

  }
}

export function initialPositions(graph: NetworkGraph, cached: Positions | undefined): Positions {
  const random = seededRandom(graph.nodes.length + 1);
  const radius = 40 * Math.sqrt(Math.max(1, graph.nodes.length));
  const sorted = [...graph.nodes].sort((a, b) => a.id.localeCompare(b.id));
  const positions: Positions = {};
  for (const node of sorted) {
    const angle = random() * 2 * Math.PI;
    const distance = radius * Math.sqrt(random());
    positions[node.id] = cached?.[node.id] ?? {
      x: distance * Math.cos(angle),
      y: distance * Math.sin(angle),
    };
  }
  return positions;
}
