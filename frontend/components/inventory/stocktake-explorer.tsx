"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { StocktakeHeader } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatCard, type StatDelta } from "@/components/data-display/stat-card";
import { DataTable } from "@/components/data-table/data-table";
import { currencyColumn, dateColumn, numberColumn } from "@/components/data-table/columns";
import { BarChartWidgetView } from "@/components/widgets/bar-chart-widget";
import type { BarChartWidget } from "@/components/widgets/types";
import { EMPTY, formatCurrency, formatDay, formatNumber } from "@/lib/format";
import { assessStocktakes, COUNT_GAP_LABEL, missingHint, type CountAssessment } from "@/lib/inventory/stock-wastage";

export function stocktakeName(s: StocktakeHeader) {
  return s.description?.trim() || `Stocktake #${s.stocktakeId}`;
}

export function CoverageBadge({ partial }: { partial: boolean | null }) {
  if (partial === null) return <Badge variant="neutral">CTB: not stated</Badge>;
  return <Badge variant="outline">{partial ? "CTB: partial" : "CTB: full"}</Badge>;
}

export function LockBadge({ locked }: { locked: boolean | null }) {
  if (locked === null) return <Badge variant="neutral">Lock not stated</Badge>;
  return <Badge variant="outline">{locked ? "Locked" : "Not locked"}</Badge>;
}

export function CompletenessBadge({ assessment }: { assessment: CountAssessment | undefined }) {
  if (!assessment) return null;
  if (assessment.complete) return <Badge variant="success">Complete count</Badge>;
  return <span className="flex flex-col items-start gap-0.5">
    <Badge variant="missing">Looks incomplete</Badge>
    <span className="text-xs text-muted-foreground">{assessment.gaps.map(g => COUNT_GAP_LABEL[g]).join("; ")}</span>
  </span>;
}

export function previousStocktake(all: StocktakeHeader[], current: StocktakeHeader, assessment = assessStocktakes(all)): StocktakeHeader | null {
  const earlier = all.filter(s => s.stocktakeId !== current.stocktakeId &&
    (s.date < current.date || (s.date === current.date && s.stocktakeId < current.stocktakeId)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.stocktakeId - a.stocktakeId);
  return earlier.find(s => assessment.get(s.stocktakeId)?.complete) ?? earlier[0] ?? null;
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
  const assessment = assessStocktakes(sorted);
  const isComplete = (s: StocktakeHeader) => assessment.get(s.stocktakeId)?.complete === true;
  const latestFull = sorted.find(isComplete);
  const previous = latestFull ? previousStocktake(sorted, latestFull, assessment) : null;
  const full = sorted.filter(isComplete).reverse();
  const incomplete = sorted.length - full.length;
  const chart: BarChartWidget = {
    schemaVersion: 2, id: "stocktake-value", type: "bar-chart", title: "Counted stock value at each complete count",
    description: "Sum of valued count lines. Counts that look incomplete (far fewer lines or far less value than usual, or valued at $0) are left out so the bars compare like with like.",
    yFormat: "currency",
    series: [{ key: "value", label: "Counted value", points: full.map(s => ({
      x: full.filter(o => o.date === s.date).length > 1 ? `${s.date} #${s.stocktakeId}` : s.date, y: s.knownLineValue,
    })) }],
  };
  const columns: ColumnDef<StocktakeHeader>[] = [
    dateColumn("date"),
    { id: "name", accessorFn: stocktakeName, header: "Stocktake", meta: { title: "Stocktake" }, enableHiding: false,
      cell: ({ row: { original: s } }) => <Button variant="link" className="h-auto p-0 text-left" aria-label={`View stocktake ${stocktakeName(s)} on ${formatDay(s.date)}`} onClick={() => onOpen(s.stocktakeId)}>{stocktakeName(s)}</Button> },
    { id: "completeness", accessorFn: s => (isComplete(s) ? "Complete count" : "Looks incomplete"), header: "Completeness", meta: { title: "Completeness" },
      cell: ({ row }) => <CompletenessBadge assessment={assessment.get(row.original.stocktakeId)} /> },
    { id: "coverage", accessorFn: s => (s.partial === null ? "Not stated" : s.partial ? "Partial" : "Full"), header: "Cooking the Books says", meta: { title: "Cooking the Books says" },
      cell: ({ row }) => <CoverageBadge partial={row.original.partial} /> },
    { id: "locked", accessorFn: s => String(s.locked), header: "Locked", meta: { title: "Locked" }, cell: ({ row }) => <LockBadge locked={row.original.locked} /> },
    numberColumn("lineCount", "Lines", s => s.lineCount),
    numberColumn("areaCount", "Areas", s => s.areaCount),
    currencyColumn("knownLineValue", "Counted value", s => s.knownLineValue),
    currencyColumn("sourceTotalValue", "Cooking the Books total", s => s.sourceTotalValue),
    numberColumn("linesWithoutValue", "Lines without value", s => s.linesWithoutValue),
  ];
  const diff = latestFull && previous ? change(latestFull.knownLineValue, previous.knownLineValue) : null;
  const delta: StatDelta | undefined = diff === null || !previous ? undefined
    : { label: diff === 0 ? `Same as ${formatDay(previous.date)}` : `${diff > 0 ? "Up" : "Down"} ${formatCurrency(Math.abs(diff))} on ${formatDay(previous.date)}`,
      direction: diff > 0 ? "up" : diff < 0 ? "down" : "flat", tone: "neutral" };
  return <div className="flex flex-col gap-8">
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Stock value at the last complete count" value={formatCurrency(latestFull?.knownLineValue ?? null)} delta={delta}
        hint={latestFull ? `Counted ${formatDay(latestFull.date)}${latestFull.linesWithoutValue ? `; ${missingHint(latestFull.linesWithoutValue, "value")}` : ""}` : "No complete count in range"} />
      <StatCard label="Change since previous complete count" value={signedCurrency(diff)}
        hint={previous ? "Counted value, not a stock movement or cost of sales" : "Needs two complete stocktakes in range"} />
      <StatCard label="Latest stocktake" value={latest ? formatDay(latest.date) : EMPTY} hint={latest ? `${stocktakeName(latest)}, ${formatNumber(latest.lineCount)} lines` : undefined} />
      <StatCard label="Stocktakes in range" value={formatNumber(sorted.length)} hint={incomplete ? `${incomplete} ${incomplete === 1 ? "looks" : "look"} incomplete and ${incomplete === 1 ? "is" : "are"} left out of the totals and chart` : "All look complete"} />
    </div>
    {full.length >= 2 ? <BarChartWidgetView widget={chart} /> : null}
    <DataTable columns={columns} data={sorted} getRowId={s => `${s.sourceSystem}:${s.stocktakeId}`}
      filterColumn="name" filterPlaceholder="Filter stocktakes" onRowClick={s => onOpen(s.stocktakeId)}
      emptyMessage="No stocktakes in this range." />
  </div>;
}
