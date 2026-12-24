"use client";

import { SectionCard } from "@/components/layout/section-card";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { MissingValue } from "@/components/states/missing-value";
import { Notice } from "@/components/states/notice";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column } from "@/components/tables/data-table";
import type { StockVariance, StockVarianceKey, StockVariancePeriod } from "@/lib/api/types";
import { groupOf, largestItems, missingReason, newestFirst, periodDates, VARIANCE_LABELS, varianceTiles, type VarianceItem } from "@/lib/stock/variance";
import type { Scope } from "@/lib/url-state/parsers";
import { signedMoney } from "./stock-tables";

const TITLE = "Stock variance";

const ITEM_COLUMNS: Column<VarianceItem>[] = [
  { id: "item", header: "Item", value: row => row.description ?? row.stockCode, cell: row => row.description ?? row.stockCode ?? <MissingValue reason="No name in CTB" /> },
  { id: "group", header: "Group", value: row => VARIANCE_LABELS[row.group] },
  { id: "category", header: "Category", value: row => row.category, cell: row => row.category ?? <MissingValue reason="No category in CTB" /> },
  { id: "check", header: "Caution", value: row => row.salesRecorded ? row.countedOnce ? 1 : 2 : 0, cell: row => (
    <span className="inline-flex flex-wrap items-center gap-1">
      {row.salesRecorded ? null : <StatusBadge status="partial" label="No sales in CTB" />}
      {row.countedOnce ? <StatusBadge status="partial" label="In only one count" /> : null}
      {row.salesRecorded && !row.countedOnce ? "—" : null}
    </span>
  ) },
  { id: "variance", header: "Variance", numeric: true, value: row => row.variance, cell: row => signedMoney(row.variance) },
];

function groupColumn(key: StockVarianceKey): Column<StockVariancePeriod> {
  return {
    id: key, header: VARIANCE_LABELS[key], numeric: true, value: row => groupOf(row, key)?.variance ?? null,
    cell: row => signedMoney(groupOf(row, key)?.variance ?? null, missingReason(row, key)),
  };
}

const PERIOD_COLUMNS: Column<StockVariancePeriod>[] = [
  { id: "period", header: "Between counts", value: row => row.closingDate, cell: periodDates },
  { id: "stocktakes", header: "Stocktakes", value: row => row.closingStocktakeId, cell: row => `${row.openingStocktakeId} and ${row.closingStocktakeId}` },
  groupColumn("BEV"), groupColumn("KEGS"), groupColumn("FOOD"), groupColumn("OTHER"),
];

function sentence(text: string) {
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

export function StockVarianceCard({ variance, scope }: { variance: StockVariance; scope: Scope }) {
  const periods = newestFirst(variance);
  const latest = periods[0];
  const skipped = variance.skippedStocktakes.length ? (
    <Notice tone="info">
      <span className="flex flex-col gap-1">
        <span>{variance.skippedStocktakes.length === 1 ? "One count isn't used:" : "These counts aren't used:"}</span>
        {variance.skippedStocktakes.map(text => <span key={text}>{sentence(text)}</span>)}
      </span>
    </Notice>
  ) : null;
  if (!latest) return (
    <SectionCard title={TITLE} status={{ kind: "empty", message: ["No two usable stocktakes to compare.", ...variance.skippedStocktakes.map(sentence)].join(" ") }}>{null}</SectionCard>
  );
  const items = largestItems(latest, scope);
  return (
    <SectionCard title={TITLE}
      description={`Counted stock against what Cooking the Books expected, at cost, ${periodDates(latest)} (stocktakes ${latest.openingStocktakeId} and ${latest.closingStocktakeId}).`}>
      <div className="flex flex-col gap-6">
        <MetricGrid>
          {varianceTiles(latest, scope).map(tile => (
            <MetricTile key={tile.key} label={tile.label} unit="currency" polarity="neutral" figure={tile.figure} qualification={tile.direction} note={tile.note} />
          ))}
        </MetricGrid>
        {skipped}
        {items.length ? <DataTable columns={ITEM_COLUMNS} rows={items} rowKey={row => row.id} caption="Biggest differences by item" density="compact" pageSize={10} noun="items" /> : null}
        {periods.length > 1 ? <DataTable columns={PERIOD_COLUMNS} rows={periods} rowKey={row => `${row.openingStocktakeId}-${row.closingStocktakeId}`}
          caption="Variance between each pair of counts" density="compact" initialSort={{ column: "period", direction: "desc" }} pageSize={8} noun="periods" /> : null}
      </div>
    </SectionCard>
  );
}
