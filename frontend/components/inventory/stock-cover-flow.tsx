"use client";

import { useMemo } from "react";
import type { StockCoverItem } from "@/lib/api";
import { FlowCanvas } from "@/components/flow/flow-canvas";
import { Section } from "@/components/layout/section";
import { buildStockCoverGraph } from "./stock-cover-graph";

export function StockCoverFlow({ item, horizonDays, stocktakeDate }: { item: StockCoverItem; horizonDays: number; stocktakeDate: string | null }) {
  const graph = useMemo(() => buildStockCoverGraph(item, horizonDays, stocktakeDate), [item, horizonDays, stocktakeDate]);
  return <Section title="How the numbers combine" description="Sale sizes convert to stock packs through recipes, plus loss measured from stocktakes (or the recipe allowance where it cannot be measured); the count, invoices and that use give stock on hand today, which the forecast and dated deliveries carry forward. Open orders are shown but not added because their quantity is unknown.">
    <FlowCanvas key={`${item.stockCode}:${horizonDays}`} graph={graph} direction="vertical" height={560} minZoom={0.2}
      ariaLabel={`How stock on hand, deliveries and forecast use combine for ${item.description}`} />
  </Section>;
}
