"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph3D, {
  type ForceGraphMethods,
  type LinkObject,
  type NodeObject,
} from "react-force-graph-3d";
import { DRAWABLE_RELATIONSHIPS, type Entity, type EntityGroupId, groupById } from "./entity-model";

interface EntityNode extends Entity {
  value: number;
}

type EntityLink = {
  source: string;
  target: string;
  label: string;
  cardinality: string;
};

interface EntityForceGraphProps {
  entities: readonly Entity[];
  counts: ReadonlyMap<string, number>;
  colours: Partial<Record<EntityGroupId, string>>;
  focusId?: string;
  onFocus: (id: string | undefined) => void;
}

const SELF = new Set<string>();

function onInk(colour: string | undefined): string {
  if (!colour) return "#cfc9bd";
  const match = colour.match(/^hsl\(\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*\)$/);
  if (!match) return colour;
  return `hsl(${match[1]} ${match[2]}% ${Math.max(Number(match[3]), 64)}%)`;
}

export default function EntityForceGraph({
  entities,
  counts,
  colours,
  focusId,
  onFocus,
}: EntityForceGraphProps) {
  const graph = useRef<ForceGraphMethods<EntityNode, EntityLink> | undefined>(undefined);
  const host = useRef<HTMLDivElement>(null);
  const settled = useRef(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hoverId, setHoverId] = useState<string>();
  const activeId = focusId ?? hoverId;

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const data = useMemo(
    () => ({
      nodes: entities.map((entity) => ({
        ...entity,
        value: 1.1 + Math.sqrt(counts.get(entity.id) ?? 0),
      })),
      links: DRAWABLE_RELATIONSHIPS.map((relationship) => ({ ...relationship })),
    }),
    [entities, counts],
  );

  const related = useMemo(() => {
    if (!activeId) return SELF;
    const ids = new Set<string>([activeId]);
    for (const relationship of DRAWABLE_RELATIONSHIPS) {
      if (relationship.source === activeId) ids.add(relationship.target);
      if (relationship.target === activeId) ids.add(relationship.source);
    }
    return ids;
  }, [activeId]);

  const nodeColour = (node: EntityNode) => {
    if (!activeId) return onInk(colours[node.group]);
    if (node.id === activeId) return "#f2d27e";
    if (related.has(node.id)) return onInk(colours[node.group]);
    return "#353538";
  };

  const linkTouchesActive = (link: LinkObject<EntityNode, EntityLink>) => {
    if (!activeId) return false;
    const endId = (end: unknown) =>
      end && typeof end === "object" && "id" in end
        ? String((end as { id: string | number }).id)
        : String(end);
    return endId(link.source) === activeId || endId(link.target) === activeId;
  };

  const fitView = () => {
    const fg = graph.current;
    if (!fg) return;
    const bbox = fg.getGraphBbox();
    const centre = {
      x: (bbox.x[0] + bbox.x[1]) / 2,
      y: (bbox.y[0] + bbox.y[1]) / 2,
      z: (bbox.z[0] + bbox.z[1]) / 2,
    };
    const camera = fg.camera() as { fov?: number; aspect?: number };
    const fov = ((camera.fov ?? 45) * Math.PI) / 180;
    const aspect = camera.aspect || size.width / size.height || 1;
    const distance = Math.max(
      (bbox.x[1] - bbox.x[0]) / 2 / (Math.tan(fov / 2) * aspect),
      (bbox.y[1] - bbox.y[0]) / 2 / Math.tan(fov / 2),
    );
    fg.cameraPosition(
      {
        x: centre.x + distance * 0.35,
        y: centre.y + distance * 0.18,
        z: centre.z + distance * 1.08,
      },
      centre,
      900,
    );
  };

  useEffect(() => {
    const node = data.nodes.find((candidate) => candidate.id === focusId) as
      | NodeObject<EntityNode>
      | undefined;
    if (!node || typeof node.x !== "number" || typeof node.y !== "number" || typeof node.z !== "number") {
      return;
    }
    const { x, y, z } = node;
    const distance = 200;
    const offset = 1 + distance / (Math.hypot(x, y, z) || 1);
    graph.current?.cameraPosition(
      { x: x * offset, y: y * offset, z: z * offset },
      { x, y, z },
      700,
    );
  }, [focusId, data]);

  return (
    <div ref={host} className="absolute inset-0" aria-hidden="true">
      {size.width > 0 && size.height > 0 ? (
        <ForceGraph3D<EntityNode, EntityLink>
          ref={graph}
          graphData={data}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0,0,0,0)"
          showNavInfo={false}
          nodeId="id"
          nodeVal={(node) => node.value}
          nodeRelSize={3.2}
          nodeResolution={20}
          nodeOpacity={1}
          nodeColor={nodeColour}
          nodeLabel={(node) =>
            `<div style="padding:6px 8px;border-radius:8px;background:#111114;color:#f4efe4;font:12px Geist,system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.45)"><strong>${node.label}</strong><div style="margin-top:2px;color:#9b968c;font-size:11px">${node.ref ? `${node.ref} · ` : ""}${groupById(node.group).label}</div></div>`
          }
          linkColor={(link) =>
            !activeId
              ? "rgba(212, 175, 87, 0.3)"
              : linkTouchesActive(link)
                ? "rgba(242, 210, 126, 0.95)"
                : "rgba(255, 255, 255, 0.04)"
          }
          linkWidth={(link) => (linkTouchesActive(link) ? 0.8 : 0.34)}
          linkOpacity={1}
          linkResolution={6}
          onNodeHover={(node) => setHoverId(node?.id)}
          onNodeClick={(node) => onFocus(node.id)}
          onBackgroundClick={() => onFocus(undefined)}
          onEngineStop={() => {
            if (settled.current) return;
            settled.current = true;
            fitView();
          }}
          warmupTicks={70}
          cooldownTicks={160}
          cooldownTime={9000}
          d3AlphaDecay={0.02}
          d3VelocityDecay={0.32}
        />
      ) : null}
    </div>
  );
}
