import type { FormatOptions, Unit } from "@/lib/format";
import { compare, type Delta, type Polarity } from "./delta";

export type ComparisonKind = "target" | "lastYear" | "forecast";

export interface Comparison {
  kind: ComparisonKind;
  value: number | null;
}

export const COMPARISON_LABELS: Record<ComparisonKind, string> = {
  target: "Target",
  lastYear: "Last year",
  forecast: "Forecast",
};

const ORDER: ComparisonKind[] = ["target", "lastYear", "forecast"];

export interface ResolvedComparison {
  kind: ComparisonKind;
  value: number;
  delta: Delta;
}

export function resolveComparisons({ actual, comparisons, unit, polarity, format }: {
  actual: number;
  comparisons: readonly Comparison[];
  unit: Unit;
  polarity: Polarity;
  format?: FormatOptions;
}): ResolvedComparison[] {
  return [...comparisons]
    .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
    .flatMap(comparison => comparison.value === null ? [] : [{
      kind: comparison.kind,
      value: comparison.value,
      delta: compare({ actual, reference: comparison.value, unit, polarity: comparison.kind === "forecast" ? "neutral" : polarity, format }),
    }]);
}
