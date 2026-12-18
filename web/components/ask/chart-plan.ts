import { CATEGORICAL, PART_COLORS } from "@/components/charts/series";
import type { AskWidget } from "@/lib/api/ask-schema";

export type SeriesWidget = Extract<AskWidget, { series: unknown }>;

export const MAX_CATEGORY_SLICES = PART_COLORS.length;

export type ChartPlan =
  | { draw: "line" }
  | { draw: "area" | "bar"; stacked: boolean; horizontal: boolean }
  | { draw: "radar" }
  | { draw: "pie" | "donut" | "radial" }
  | { draw: "table"; note: string };

const KIND_NAMES: Record<string, string> = { LINE: "line", AREA: "area", BAR: "bar", PIE: "pie", DONUT: "donut", RADAR: "radar", RADIAL: "radial" };

function table(note: string): ChartPlan {
  return { draw: "table", note: `${note} The figures are shown as a table instead.` };
}

function aligned(widget: SeriesWidget): boolean {
  const axis = widget.series[0].points.map(point => point.x);
  return widget.series.every(item => item.points.length === axis.length && item.points.every((point, index) => point.x === axis[index]));
}

function complete(widget: SeriesWidget): boolean {
  return widget.series.every(item => item.points.every(point => point.y !== null && point.y >= 0));
}

export function chartPlan(widget: SeriesWidget): ChartPlan {
  if (!aligned(widget)) return table("The series in this chart don't share the same categories, so they can't be drawn together.");
  if (widget.series.length > CATEGORICAL.length) return table(`This chart has ${widget.series.length} series, more than a chart here can tell apart.`);
  if (widget.type === "time-series") return { draw: "line" };
  if (widget.type === "bar-chart") {
    if (widget.stacked && !complete(widget)) return table("Some values are missing or negative, so stacking them would misstate the totals.");
    return { draw: "bar", stacked: widget.stacked, horizontal: false };
  }
  const name = KIND_NAMES[widget.kind];
  if (!name) return table(`Goldy's can't draw a “${widget.kind.toLowerCase()}” chart.`);
  const { stacked, horizontal } = widget;
  if (horizontal && widget.kind !== "BAR") return table(`A ${name} chart can't be drawn sideways.`);
  if (stacked && widget.kind !== "BAR" && widget.kind !== "AREA") return table(`A ${name} chart can't be stacked.`);
  if (stacked && !complete(widget)) return table("Some values are missing or negative, so stacking them would misstate the totals.");
  switch (widget.kind) {
    case "LINE":
      return { draw: "line" };
    case "AREA":
    case "BAR":
      return { draw: name as "area" | "bar", stacked, horizontal };
    case "RADAR":
      if (widget.series[0].points.length < 3) return table("A radar chart needs at least three categories.");
      if (!complete(widget)) return table("Some values are missing or negative, which a radar chart can't show.");
      return { draw: "radar" };
    default: {
      if (widget.series.length !== 1) return table(`A ${name} chart shows one series, and this answer has ${widget.series.length}.`);
      if (!complete(widget)) return table(`Some values are missing or negative, so a ${name} chart would misstate the whole.`);
      if (widget.series[0].points.every(point => point.y === 0)) return table(`Every value is zero, so a ${name} chart would be empty.`);
      if (widget.series[0].points.length > MAX_CATEGORY_SLICES) return table(`This chart has ${widget.series[0].points.length} categories, more than a ${name} chart here can tell apart.`);
      return { draw: name as "pie" | "donut" | "radial" };
    }
  }
}
