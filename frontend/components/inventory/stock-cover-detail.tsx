"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ColumnDef } from "@tanstack/react-table";
import type { StockCoverDay, StockCoverItem } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/data-table/data-table";
import { dateColumn, numberColumn } from "@/components/data-table/columns";
import { FigureValue } from "@/components/data-display/figure-value";
import { StatCard } from "@/components/data-display/stat-card";
import { Section } from "@/components/layout/section";
import { EMPTY, formatDay, formatNumber } from "@/lib/format";
import { forecastTotal, formatPacks, packLabel, saleItemLabel, STOCK_COVER_STATUS } from "@/lib/inventory/stock-cover";
import { OpenOrderList, StockCoverStatusBadge } from "./stock-cover-table";
import { StockCoverChart } from "./stock-cover-chart";
import { StockCoverFlow } from "./stock-cover-flow";

const dayColumns: ColumnDef<StockCoverDay>[] = [
  dateColumn<StockCoverDay>("date", "Day"),
  { id: "forecast", accessorFn: d => d.forecastPacks, header: "Forecast use", meta: { title: "Forecast use", align: "right" },
    cell: ({ row: { original: d } }) => <span className="flex flex-col items-end">
      <FigureValue value={d.forecastPacks} text={formatPacks(d.forecastPacks)} missing="no forecast" />
      {d.lowPacks !== null && d.highPacks !== null
        ? <span className="text-xs tabular-nums text-muted-foreground">{formatPacks(d.lowPacks)}–{formatPacks(d.highPacks)}</span> : null}
    </span> },
  numberColumn<StockCoverDay>("deliveries", "Deliveries", d => d.deliveriesPacks, 1),
  numberColumn<StockCoverDay>("expected", "Expected on hand", d => d.expectedOnHandPacks, 1, () => "stock on hand unknown"),
  { id: "shortfall", accessorFn: d => (d.shortfall ? "Shortfall" : ""), header: "Shortfall", meta: { title: "Shortfall" },
    cell: ({ row: { original: d } }) => d.shortfall ? <Badge variant="failed">Shortfall</Badge> : <span className="text-muted-foreground"><span aria-hidden="true">{EMPTY}</span><span className="sr-only">No shortfall</span></span> },
];

export function StockCoverDetail({ item, horizonDays, stocktakeDate }: { item: StockCoverItem; horizonDays: number; stocktakeDate: string | null }) {
  const total = forecastTotal(item);
  const status = STOCK_COVER_STATUS[item.status];
  return <div className="flex flex-col gap-5 p-4">
    <div className="flex flex-col gap-1.5">
      <StockCoverStatusBadge status={item.status} />
      <p className="text-sm text-muted-foreground">{status.description}</p>
      {item.status !== "OK" ? <div className="space-y-2"><p className="text-sm text-muted-foreground">Confirm the physical count and expected deliveries with your supplier. Place or adjust orders in your purchasing system; Goldy’s does not send orders.</p><div className="flex flex-wrap gap-2"><Button asChild variant="outline"><Link href="/stocktakes">Check stock counts</Link></Button><Button asChild variant="outline"><Link href="/invoices">Check invoiced deliveries</Link></Button></div></div> : null}
      {item.openOrders.length ? <OpenOrderList orders={item.openOrders} supplierName={item.supplierName} /> : null}
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard label="On hand today" value={formatPacks(item.onHandTodayPacks)} hint={item.onHandTodayPacks === null ? "Unknown: no count to start from" : "packs, from count, invoices and recipe use"} />
      <StatCard label={`${horizonDays}-day forecast`} value={formatPacks(total)} hint={total === null ? "No complete forecast" : "packs, median"} />
      <StatCard label="First shortfall" value={item.firstShortfallDate ? formatDay(item.firstShortfallDate) : EMPTY}
        hint={item.firstShortfallDate ? "Forecast use exceeds stock expected that day" : item.status === "OK" ? `None in ${horizonDays} days` : "Cannot be assessed"} />
      <StatCard label="Ranking volume" value={item.volumeUsed === null ? EMPTY : `${formatNumber(item.volumeUsed, 1)} ${item.volumeUnit ?? ""}`.trim()} hint={`Rank ${item.rank} of the top items`} />
    </div>
    <StockCoverFlow item={item} horizonDays={horizonDays} stocktakeDate={stocktakeDate} />
    <Section title="Day by day" description="Forecast median with its low–high range, invoiced deliveries and stock expected at the start of each day.">
      {item.days.some(d => d.forecastPacks !== null || d.expectedOnHandPacks !== null) ? <StockCoverChart days={item.days} title={item.description} /> : null}
      <DataTable columns={dayColumns} data={item.days} getRowId={d => d.date} pageSize={false} emptyMessage="No forecast days." />
    </Section>
    <Section title="Sizes combined" description="Each sale size converts to this stock item through its Cooking the Books recipe.">
      {item.saleItems.length
        ? <ul className="flex flex-col gap-1 text-sm">{item.saleItems.map(s => <li key={s.name}>{saleItemLabel(s)}</li>)}</ul>
        : <p className="text-sm text-muted-foreground">No sale items are linked to this stock item by recipe.</p>}
      <p className="text-xs text-muted-foreground">{[packLabel(item), item.supplierName ? `Supplier: ${item.supplierName}` : "Supplier unknown", `Stock code ${item.stockCode}`].filter(Boolean).join(" · ")}</p>
    </Section>
  </div>;
}
