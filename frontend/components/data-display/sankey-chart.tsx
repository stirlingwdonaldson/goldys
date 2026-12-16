"use client";

import { useMemo, useState } from "react";
import { Layer, Rectangle, ResponsiveContainer, Sankey, Tooltip } from "recharts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CHART_TOOLTIP_PROPS } from "@/components/widgets/chart-style";

export type SankeyTone = "neutral" | "ok" | "warn" | "missing";

export interface SankeyStageNode {
  id: string;
  label: string;
  /** Zero-based column. Every link must go from one stage to the next. */
  stage: number;
  /** The node's own figure, which may differ from the drawn flow width (e.g. net of refunds). */
  valueLabel: string;
  tone?: SankeyTone;
}

export interface SankeyFlowLink {
  source: string;
  target: string;
  /** Positive amount; the caller reports anything it could not draw. */
  value: number;
}

export interface SankeyFlow {
  stages: string[];
  nodes: SankeyStageNode[];
  links: SankeyFlowLink[];
}

const TONE_FILL: Record<SankeyTone, string> = {
  neutral: "var(--color-ink)",
  ok: "var(--color-status-success)",
  warn: "var(--color-status-conflict)",
  missing: "var(--color-status-missing)",
};

const MARGIN = { top: 32, right: 200, bottom: 8, left: 240 };
const MAX_LABEL = 24;

function truncate(label: string, max: number): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}
const NODE_WIDTH = 10;
const MIN_WIDTH = 960;
const NODE_PADDING = 18;

interface RenderedNode {
  x: number;
  y: number;
  width: number;
  height: number;
  index: number;
  payload: SankeyStageNode & { heading?: string; lastStage: boolean };
}

interface RenderedLink {
  sourceX: number;
  targetX: number;
  sourceY: number;
  targetY: number;
  sourceControlX: number;
  targetControlX: number;
  linkWidth: number;
  index: number;
}

/**
 * A staged Sankey: nodes sit in fixed columns (stages) in the order given, and
 * links carry positive amounts from one stage to the next. Labels show each
 * node's own figure; a table of every flow follows for keyboard and screen-reader use.
 */
export function SankeyChart({
  flow,
  ariaLabel,
  formatValue,
}: {
  flow: SankeyFlow;
  ariaLabel: string;
  formatValue: (value: number) => string;
}) {
  const [activeLink, setActiveLink] = useState<number | null>(null);

  const data = useMemo(() => {
    const index = new Map(flow.nodes.map((node, i) => [node.id, i]));
    const lastStage = flow.stages.length - 1;
    const seen = new Set<number>();
    const nodes = flow.nodes.map((node) => {
      const heading = seen.has(node.stage) ? undefined : flow.stages[node.stage];
      seen.add(node.stage);
      return { ...node, name: node.label, heading, lastStage: node.stage === lastStage };
    });
    const links = flow.links.map((link) => ({
      source: index.get(link.source)!,
      target: index.get(link.target)!,
      value: link.value,
    }));
    return { nodes, links };
  }, [flow]);

  const labels = new Map(flow.nodes.map((node) => [node.id, node.label]));
  const tallest = Math.max(1, ...flow.stages.map((_, stage) => flow.nodes.filter((n) => n.stage === stage).length));
  const height = Math.max(320, tallest * 32 + MARGIN.top + MARGIN.bottom);

  if (flow.links.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      {/* Four columns plus side labels need room; narrow layouts scroll rather than overlap. */}
      <div className="overflow-x-auto">
      <div role="img" aria-label={ariaLabel} style={{ height, minWidth: MIN_WIDTH }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <Sankey
            data={data}
            margin={MARGIN}
            nodeWidth={NODE_WIDTH}
            nodePadding={NODE_PADDING}
            // Keep the caller's order (largest first) instead of relaxing positions.
            iterations={0}
            sort={false}
            node={(props: RenderedNode) => <StageNode {...props} />}
            link={(props: RenderedLink) => (
              <path
                d={`M${props.sourceX},${props.sourceY}C${props.sourceControlX},${props.sourceY} ${props.targetControlX},${props.targetY} ${props.targetX},${props.targetY}`}
                fill="none"
                stroke="var(--color-chart-1)"
                strokeOpacity={activeLink === props.index ? 0.5 : 0.2}
                strokeWidth={Math.max(1, props.linkWidth)}
                onMouseEnter={() => setActiveLink(props.index)}
                onMouseLeave={() => setActiveLink(null)}
              />
            )}
          >
            <Tooltip
              {...CHART_TOOLTIP_PROPS}
              formatter={(value: number) => formatValue(value)}
            />
          </Sankey>
        </ResponsiveContainer>
      </div>
      </div>
      <details>
        <summary className="cursor-pointer text-sm underline">View flow data</summary>
        <Table className="mt-2 tabular-nums">
          <TableHeader>
            <TableRow>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {flow.links.map((link) => (
              <TableRow key={`${link.source}->${link.target}`}>
                <TableCell>{labels.get(link.source)}</TableCell>
                <TableCell>{labels.get(link.target)}</TableCell>
                <TableCell className="text-right">{formatValue(link.value)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </details>
    </div>
  );
}

function StageNode({ x, y, width, height, payload }: RenderedNode) {
  const fill = TONE_FILL[payload.tone ?? "neutral"];
  const firstStage = payload.stage === 0;
  // First column labels sit left of the bars, all others to the right.
  const labelX = firstStage ? x - 8 : x + width + 8;
  const anchor = firstStage ? "end" : "start";
  const middle = y + height / 2;
  // Middle-column labels share space with the next column's bars, so they stack
  // name over value to stay narrow.
  const middleStage = !firstStage && !payload.lastStage;
  const stacked = middleStage && height >= 24;
  const name = truncate(payload.label, middleStage && !stacked ? 16 : MAX_LABEL);
  return (
    <Layer>
      {payload.heading ? (
        <text
          x={payload.lastStage ? x + width : firstStage ? x : x + width / 2}
          y={14}
          textAnchor={payload.lastStage ? "end" : firstStage ? "start" : "middle"}
          fontSize={11}
          fill="var(--color-muted-foreground)"
          style={{ textTransform: "uppercase", letterSpacing: "0.04em" }}
        >
          {payload.heading}
        </text>
      ) : null}
      <Rectangle x={x} y={y} width={width} height={Math.max(1, height)} fill={fill} radius={2} />
      <text
        x={labelX}
        y={middle}
        textAnchor={anchor}
        fontSize={12}
        className="tabular-nums"
        // A halo keeps labels legible where they cross links.
        stroke="var(--color-background)"
        strokeWidth={firstStage ? 0 : 3}
        paintOrder="stroke"
      >
        <title>{`${payload.label} ${payload.valueLabel}`}</title>
        {stacked ? (
          <>
            <tspan x={labelX} dy="-0.2em" fill="var(--color-ink)" fontWeight={600}>{name}</tspan>
            <tspan x={labelX} dy="1.25em" fill="var(--color-muted-foreground)">{payload.valueLabel}</tspan>
          </>
        ) : (
          <>
            <tspan dy="0.35em" fill="var(--color-ink)" fontWeight={payload.lastStage ? 600 : 400}>{name}</tspan>
            <tspan dx={6} fill="var(--color-muted-foreground)">{payload.valueLabel}</tspan>
          </>
        )}
      </text>
    </Layer>
  );
}
