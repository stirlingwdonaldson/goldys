"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { StocktakeHeader } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/data-display/stat-card";
import { DataTable } from "@/components/data-table/data-table";
import { currencyColumn, dateColumn, numberColumn } from "@/components/data-table/columns";
import { BarChartWidgetView } from "@/components/widgets/bar-chart-widget";
import type { BarChartWidget } from "@/components/widgets/types";
import { EMPTY, formatCurrency, formatDay, formatNumber } from "@/lib/format";
import { missingHint } from "@/lib/inventory/stock-wastage";

export function stocktakeName(s: StocktakeHeader) {
  return s.description?.trim() || `Stocktake #${s.stocktakeId}`;
}

/** Full as reported by the source; unknown when the source did not say. */
export function CoverageBadge({ partial }: { partial: boolean | null }) {
  if (partial === null) return <Badge variant="missing">Coverage unknown</Badge>;
  return partial ? <Badge variant="info">Partial</Badge> : <Badge variant="outline">Full</Badge>;
}

export function LockBadge({ locked }: { locked: boolean | null }) {
  if (locked === null) return <Badge variant="missing">Lock unknown</Badge>;
  return locked ? <Badge variant="outline">Locked</Badge> : <Badge variant="conflict">Open</Badge>;
}

/** The previous stocktake to compare with: the latest earlier full one, else the latest earlier one. */
export function previousStocktake(all: StocktakeHeader[], current: StocktakeHeader): StocktakeHeader | null {
  const earlier = all.filter(s => s.stocktakeId !== current.stocktakeId &&
    (s.date < current.date || (s.date === current.date && s.stocktakeId < current.stocktakeId)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.stocktakeId - a.stocktakeId);
  return earlier.find(s => s.partial === false) ?? earlier[0] ?? null;
}

function change(current: number | null, previous: number | null) {
  return current === null || previous === null ? null : current - previous;
}

function signedCurrency(v: number | null) {
  if (v === null) return EMPTY;
  return `${v > 0 ? "+" : ""}${formatCurrency(v)}`;
}

export function StocktakeExplorer({ stocktakes, onOpen }: { stocktakes: StocktakeHeader[]; onOpen: (id: number) => void }) {
  const sorted = [...stocktakes].sort((a, b) => b.date.localeCompare(a.date) || b.stocktakeId - a.stocktakeId);
  const latest = sorted[0];
  const latestFull = sorted.find(s => s.partial === false);
  const previous = latestFull ? previousStocktake(sorted, latestFull) : null;
  const full = sorted.filter(s => s.partial === false).reverse();
  const chart: BarChartWidget = {
    schemaVersion: 2, id: "stocktake-value", type: "bar-chart", title: "Counted stock value by full stocktake",
    description: "Sum of valued count lines. Partial counts and stocktakes of unknown coverage are left out so the bars compare like with like.",
    yFormat: "currency",
    series: [{ key: "value", label: "Counted value", points: full.map(s => ({
      // Dates label the axis; two full counts on one day keep their ids so the bars stay distinct.
      x: full.filter(o => o.date === s.date).length > 1 ? `${s.date} #${s.stocktakeId}` : s.date, y: s.knownLineValue,
    })) }],
  };
  const columns: ColumnDef<StocktakeHeader>[] = [
    dateColumn("date"),
    { id: "name", accessorFn: stocktakeName, header: "Stocktake", meta: { title: "Stocktake" }, enableHiding: false,
      cell: ({ row: { original: s } }) => <Button variant="link" className="h-auto p-0 text-left" aria-label={`View stocktake ${stocktakeName(s)} on ${formatDay(s.date)}`} onClick={() => onOpen(s.stocktakeId)}>{stocktakeName(s)}</Button> },
    { id: "coverage", accessorFn: s => (s.partial === null ? "Unknown" : s.partial ? "Partial" : "Full"), header: "Coverage", meta: { title: "Coverage" },
      cell: ({ row }) => <CoverageBadge partial={row.original.partial} /> },
    { id: "locked", accessorFn: s => String(s.locked), header: "Status", meta: { title: "Status" }, cell: ({ row }) => <LockBadge locked={row.original.locked} /> },
    numberColumn("lineCount", "Lines", s => s.lineCount),
    numberColumn("areaCount", "Areas", s => s.areaCount),
    currencyColumn("knownLineValue", "Counted value", s => s.knownLineValue),
    currencyColumn("sourceTotalValue", "CTB total", s => s.sourceTotalValue),
    numberColumn("linesWithoutValue", "Lines without value", s => s.linesWithoutValue),
  ];
  return <div className="flex flex-col gap-6">
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Latest stocktake" value={latest ? formatDay(latest.date) : EMPTY} hint={latest ? `${stocktakeName(latest)} · ${formatNumber(latest.lineCount)} lines` : undefined} />
      <StatCard label="Latest full count value" value={formatCurrency(latestFull?.knownLineValue ?? null)}
        hint={latestFull ? `${formatDay(latestFull.date)}${latestFull.linesWithoutValue ? ` · ${missingHint(latestFull.linesWithoutValue, "value")}` : ""}` : "No full stocktake in range"} />
      <StatCard label="Change since previous full count" value={signedCurrency(latestFull && previous ? change(latestFull.knownLineValue, previous.knownLineValue) : null)}
        hint={previous ? `Against ${formatDay(previous.date)}. Counted value, not a stock movement or cost of sales.` : "Needs two stocktakes in range"} />
      <StatCard label="Stocktakes in range" value={formatNumber(sorted.length)} hint={`${sorted.filter(s => s.partial === true).length} partial · ${sorted.filter(s => s.locked === false).length} still open`} />
    </div>
    {full.length >= 2 ? <BarChartWidgetView widget={chart} /> : null}
    <DataTable columns={columns} data={sorted} getRowId={s => `${s.sourceSystem}:${s.stocktakeId}`}
      filterColumn="name" filterPlaceholder="Filter stocktakes" onRowClick={s => onOpen(s.stocktakeId)}
      emptyMessage="No stocktakes in this range." />
  </div>;
}
