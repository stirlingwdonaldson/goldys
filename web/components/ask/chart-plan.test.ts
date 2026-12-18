import { describe, expect, it } from "vitest";
import { trustBadge } from "@/components/states/trust-badge";
import { parseAskWidget } from "@/lib/api/ask-schema";
import { categoryParts } from "./answer-widget";
import { chartPlan, type SeriesWidget } from "./chart-plan";

const points = (values: (number | null)[], labels = ["A", "B", "C", "D"]) => values.map((y, index) => ({ x: labels[index], y }));

function widget(fields: Record<string, unknown>, series = [{ key: "q0", label: "This week", points: points([3, 2, 1]) }]): SeriesWidget {
  const parsed = parseAskWidget({ id: "w", title: "Chart", yFormat: "currency", series, ...fields });
  if (!parsed || !("series" in parsed)) throw new Error("widget did not parse");
  return parsed;
}

const two = [
  { key: "q0", label: "This week", points: points([3, 2, 1]) },
  { key: "q1", label: "Last week", points: points([2, 2, 2]) },
];

describe("Ask chart widgets parse their flags", () => {
  it("reads stacked and horizontal, and never assumes stacking", () => {
    expect(widget({ type: "chart", kind: "BAR", stacked: true, horizontal: true })).toMatchObject({ stacked: true, horizontal: true });
    expect(widget({ type: "chart", kind: "BAR" })).toMatchObject({ stacked: false, horizontal: false });
    expect(widget({ type: "bar-chart" })).toMatchObject({ stacked: false });
  });
  it("keeps the ranked-list badge", () => {
    expect(parseAskWidget({ id: "r", type: "ranked-list", title: "Top", items: [{ label: "Parma", primary: "$1", badge: "unresolved" }] }))
      .toMatchObject({ items: [{ badge: "unresolved" }] });
  });
});

describe("Ask chart plan", () => {
  it("draws each supported kind as itself", () => {
    expect(chartPlan(widget({ type: "time-series" }, two))).toEqual({ draw: "line" });
    expect(chartPlan(widget({ type: "chart", kind: "LINE" }, two))).toEqual({ draw: "line" });
    expect(chartPlan(widget({ type: "chart", kind: "AREA", stacked: true }, two))).toEqual({ draw: "area", stacked: true, horizontal: false });
    expect(chartPlan(widget({ type: "chart", kind: "AREA" }, two))).toEqual({ draw: "area", stacked: false, horizontal: false });
    expect(chartPlan(widget({ type: "chart", kind: "RADAR" }, two))).toEqual({ draw: "radar" });
    expect(chartPlan(widget({ type: "chart", kind: "PIE" }))).toEqual({ draw: "pie" });
    expect(chartPlan(widget({ type: "chart", kind: "DONUT" }))).toEqual({ draw: "donut" });
    expect(chartPlan(widget({ type: "chart", kind: "RADIAL" }))).toEqual({ draw: "radial" });
  });
  it("stacks and turns bars only when the widget says so", () => {
    expect(chartPlan(widget({ type: "chart", kind: "BAR" }, two))).toEqual({ draw: "bar", stacked: false, horizontal: false });
    expect(chartPlan(widget({ type: "chart", kind: "BAR", stacked: true }, two))).toEqual({ draw: "bar", stacked: true, horizontal: false });
    expect(chartPlan(widget({ type: "chart", kind: "BAR", horizontal: true }, two))).toEqual({ draw: "bar", stacked: false, horizontal: true });
    expect(chartPlan(widget({ type: "bar-chart" }, two))).toEqual({ draw: "bar", stacked: false, horizontal: false });
    expect(chartPlan(widget({ type: "bar-chart", stacked: true }, two))).toEqual({ draw: "bar", stacked: true, horizontal: false });
  });
  it("falls back to a table with a note rather than a different chart", () => {
    const table = (fields: Record<string, unknown>, series?: Parameters<typeof widget>[1]) => chartPlan(widget(fields, series)).draw;
    expect(table({ type: "chart", kind: "SCATTER" })).toBe("table");
    expect(table({ type: "chart", kind: "LINE", horizontal: true })).toBe("table");
    expect(table({ type: "chart", kind: "LINE", stacked: true })).toBe("table");
    expect(table({ type: "chart", kind: "PIE" }, two)).toBe("table");
    expect(table({ type: "chart", kind: "DONUT" }, [{ key: "q0", label: "x", points: points([3, null, 1]) }])).toBe("table");
    expect(table({ type: "chart", kind: "RADIAL" }, [{ key: "q0", label: "x", points: points([0, 0, 0]) }])).toBe("table");
    expect(table({ type: "chart", kind: "RADAR" }, [{ key: "q0", label: "x", points: points([1, 2]) }])).toBe("table");
    expect(table({ type: "chart", kind: "BAR", stacked: true }, [{ key: "q0", label: "x", points: points([1, null, 2]) }, two[1]])).toBe("table");
    expect(table({ type: "bar-chart", stacked: true }, [{ key: "q0", label: "x", points: points([1, -2, 2]) }, two[1]])).toBe("table");
    expect(table({ type: "chart", kind: "LINE" }, [two[0], { key: "q1", label: "y", points: points([1, 2, 3], ["A", "B", "D"]) }])).toBe("table");
    expect(table({ type: "chart", kind: "LINE" }, ["a", "b", "c", "d", "e"].map(key => ({ key, label: key, points: points([1, 2, 3]) })))).toBe("table");
    const plan = chartPlan(widget({ type: "chart", kind: "SCATTER" }));
    expect(plan.draw === "table" && plan.note).toMatch(/shown as a table/);
  });
  it("keeps missing points missing in an unstacked chart", () => {
    expect(chartPlan(widget({ type: "chart", kind: "BAR" }, [{ key: "q0", label: "x", points: points([1, null, 2]) }]))).toMatchObject({ draw: "bar" });
  });
  it("gives each slice its own colour and value", () => {
    expect(categoryParts(widget({ type: "chart", kind: "PIE", yFormat: "percent" }, [{ key: "q0", label: "x", points: points([0.5, 0.3, 0.2]) }])))
      .toEqual([
        { key: "c0", label: "A", value: 50, color: "var(--chart-1)" },
        { key: "c1", label: "B", value: 30, color: "var(--chart-2)" },
        { key: "c2", label: "C", value: 20, color: "var(--chart-3)" },
      ]);
  });
});

describe("Trust badges", () => {
  it("names every trust state, and an unknown one never as fine", () => {
    expect(trustBadge("SINGLE_SOURCE")).toEqual({ status: "singleSource", label: undefined });
    expect(trustBadge("MANUALLY_OVERRIDDEN")).toEqual({ status: "decidedByHand", label: undefined });
    expect(trustBadge("RESOLVED_BY_RULE")).toEqual({ status: "resolvedByRule", label: undefined });
    expect(trustBadge("CONFLICTED").status).toBe("conflict");
    expect(trustBadge("INCOMPLETE").status).toBe("partial");
    expect(trustBadge("NOT_RECEIVED").status).toBe("missing");
    expect(trustBadge(null)).toEqual({ status: "missing", label: "Trust unknown" });
  });
});
