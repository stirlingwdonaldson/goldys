"use client";

import type { Unit } from "@/lib/format";
import { BarsChart, type BarsPoint } from "./bars-chart";
import type { Series } from "./series";

export function StackedBarsChart(props: {
  data: readonly BarsPoint[];
  series: readonly Series[];
  unit: Unit;
  ariaLabel: string;
}) {
  return <BarsChart {...props} stacked />;
}
