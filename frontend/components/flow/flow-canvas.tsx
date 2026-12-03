"use client";

import "@xyflow/react/dist/style.css";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  type NodeTypes,
} from "@xyflow/react";
import { layoutColumns, type FlowDirection } from "./layout";
import { ColumnHeading } from "./column-heading";
import { StepNodeView } from "./step-node";
import type {
  ColumnGraph,
  FlowEdge,
  FlowNode,
  StepNode,
  StepNodeData,
} from "./types";

const nodeTypes: NodeTypes = {
  step: StepNodeView,
  columnHeading: ColumnHeading,
};

export function resolveNodeClick(
  data: StepNodeData,
  onDrill: ((id: string) => void) | undefined,
  navigate: (href: string) => void,
): void {
  if (onDrill && data.drill) {
    onDrill(data.drill);
    return;
  }
  if (data.href) {
    navigate(data.href);
  }
}

export interface LaidOutGraph {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

const EMPTY_GRAPH: ColumnGraph = { columns: [], edges: [] };

interface FlowCanvasProps {

  graph?: ColumnGraph;

  ariaLabel: string;
  height?: number;

  minZoom?: number;

  onDrill?: (id: string) => void;

  laidOut?: LaidOutGraph;

  columnGap?: number;

  direction?: FlowDirection;
}

export function FlowCanvas(props: FlowCanvasProps) {
  return (
    <ReactFlowProvider>
      <FlowCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

function FlowCanvasInner({
  graph,
  ariaLabel,
  height = 360,
  minZoom = 0.3,
  onDrill,
  laidOut,
  columnGap,
  direction,
}: FlowCanvasProps) {
  const router = useRouter();
  const laid = useMemo(
    () =>
      laidOut ?? layoutColumns(graph ?? EMPTY_GRAPH, { columnGap, direction }),
    [laidOut, graph, columnGap, direction],
  );
  const accessibleNodes = useMemo(
    () =>
      laid.nodes.map((node) =>
        node.type === "step" && (node.data.href || node.data.drill)
          ? { ...node, ariaRole: "button", ariaLabel: node.data.title }
          : node,
      ),
    [laid.nodes],
  );
  const [nodes, setNodes, onNodesChange] =
    useNodesState<FlowNode>(accessibleNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(laid.edges);

  useEffect(() => {
    setNodes(accessibleNodes);
    setEdges(laid.edges);
  }, [laid, accessibleNodes, setNodes, setEdges]);

  return (
    <div
      role="region"
      aria-label={ariaLabel}
      className="overflow-hidden rounded-lg border bg-muted/30"
      style={{ height }}
      onKeyDownCapture={(event) => {

        if (event.key !== "Enter" && event.key !== " ") return;
        const element = (event.target as HTMLElement).closest(
          ".react-flow__node",
        );
        const node = nodes.find(
          (candidate) => candidate.id === element?.getAttribute("data-id"),
        );
        if (node?.type !== "step" || (!node.data.href && !node.data.drill))
          return;
        event.preventDefault();
        event.stopPropagation();
        resolveNodeClick(node.data, onDrill, (href) => router.push(href));
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={(_, node) => {
          if (node.type !== "step") return;
          const data = (node as StepNode).data;
          resolveNodeClick(data, onDrill, (href) => router.push(href));
        }}
        nodesConnectable={false}
        edgesFocusable={false}
        zoomOnScroll={false}
        preventScrolling={false}
        panOnScroll={false}
        fitView
        fitViewOptions={{ padding: 0.15, maxZoom: 1 }}
        minZoom={minZoom}
        maxZoom={1.5}
        proOptions={{ hideAttribution: true }}
      >
        <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} />
        <Controls showInteractive={false} position="bottom-right" />
      </ReactFlow>
    </div>
  );
}
