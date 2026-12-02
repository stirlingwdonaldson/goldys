"use client";

import { useState } from "react";
import { ProductRankingExplorer } from "./product-ranking-explorer";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { WidgetRenderer } from "@/components/widgets/widget-renderer";
import type { RankedListWidget } from "@/components/widgets/types";
import type { TopSeller, MetricCoverage } from "@/lib/api";
import { formatCurrency, formatNumber } from "@/lib/format";

/** Ranked best-sellers, rendered through the shared widget runtime. */
export function TopSellers({ items, notices, coverage }: {
  items: TopSeller[];
  notices?: string[];
  coverage?: MetricCoverage;
}) {
  const [exploring,setExploring] = useState(false);
  const widget: RankedListWidget = {
    schemaVersion: 2,
    id: "top-sellers",
    type: "ranked-list",
    title: "Top sellers",
    description: `Ranked by known sales; full-period ranking unverified.${coverage ? ` ${coverage.from} to ${coverage.to}.` : ""}`,
    items: items.map((t) => ({
      label: t.name,
      primary: `${formatNumber(t.quantitySold, 2)} sold`,
      secondary: `${formatCurrency(t.amount)} revenue`,
      badge: t.hasConflict ? "unresolved" : null,
    })),
  };
  return (
    <div className="space-y-3">
      <DataQualifications label="Top sellers" scope={coverage ? `${coverage.from} to ${coverage.to}` : "Trailing 30 days"} notices={notices} recovery={{ href: "/reconciliation", label: "Review reconciliation" }}><WidgetRenderer widget={widget} /></DataQualifications>
      <details className="rounded-md border p-4" onToggle={event=>setExploring(event.currentTarget.open)}><summary className="cursor-pointer text-sm font-medium">Explore historical products by source</summary><div className="mt-4">{exploring ? <ProductRankingExplorer /> : null}</div></details>
    </div>
  );
}
