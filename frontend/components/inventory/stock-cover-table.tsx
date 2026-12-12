"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle } from "lucide-react";
import type { StockCoverItem, StockCoverOpenOrder, StockCoverStatus } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { numberColumn } from "@/components/data-table/columns";
import { FigureValue } from "@/components/data-display/figure-value";
import { formatCurrency, formatDay } from "@/lib/format";
import { forecastTotal, isShortfall, packLabel, saleItemLabel, STOCK_COVER_STATUS } from "@/lib/inventory/stock-cover";

export function StockCoverStatusBadge({ status }: { status: StockCoverStatus }) {
  const s = STOCK_COVER_STATUS[status];
  return <Badge variant={s.variant} title={s.description}>
    {isShortfall(status) ? <AlertTriangle aria-hidden="true" /> : null}{s.label}
  </Badge>;
}

/** Supplier-level open orders: CTB stock orders have headers only, so what is on them is unknown. */
export function OpenOrderList({ orders, supplierName }: { orders: StockCoverOpenOrder[]; supplierName: string | null }) {
  if (orders.length === 0) return null;
  return <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
    {orders.map(order => <li key={order.orderNo}>
      Open order #{order.orderNo}{supplierName ? ` from ${supplierName}` : ""}, {formatDay(order.orderDate)}
      {order.total !== null ? ` · ${formatCurrency(order.total)}` : ""} · <span className="font-medium text-foreground">quantity unknown</span>
    </li>)}
  </ul>;
}

function countMissing(item: StockCoverItem) {
  return item.countedPacks === null ? "not in the latest complete stocktake" : "unknown";
}

function shortfallCell(item: StockCoverItem, horizonDays: number) {
  if (item.firstShortfallDate) {
    return <span className="whitespace-nowrap font-medium text-destructive">{formatDay(item.firstShortfallDate)}</span>;
  }
  if (item.status === "OK") return <span className="whitespace-nowrap text-muted-foreground">None in {horizonDays} days</span>;
  return <FigureValue value={null} text="" missing={item.status === "NO_COUNT" ? "stock on hand unknown" : "no forecast to compare"} />;
}

export function StockCoverTable({ items, horizonDays, onOpen }: { items: StockCoverItem[]; horizonDays: number; onOpen: (item: StockCoverItem) => void }) {
  // Decision columns (status, first shortfall) come first so they stay on screen; evidence follows.
  const columns: ColumnDef<StockCoverItem>[] = [
    numberColumn<StockCoverItem>("rank", "Rank", i => i.rank),
    { id: "item", accessorFn: i => i.description, header: ({ column }) => <DataTableColumnHeader column={column} title="Stock item" />,
      meta: { title: "Stock item" }, enableHiding: false,
      cell: ({ row: { original: i } }) => <div className="flex min-w-44 max-w-64 flex-col items-start gap-0.5 whitespace-normal">
        <Button variant="link" className="h-auto whitespace-normal p-0 text-left" aria-label={`Day by day for ${i.description}`}
          onClick={event => { event.stopPropagation(); onOpen(i); }}>{i.description}</Button>
        <span className="text-xs text-muted-foreground">{[packLabel(i), i.supplierName ?? "Supplier unknown", `Code ${i.stockCode}`].filter(Boolean).join(" · ")}</span>
      </div> },
    { id: "status", accessorFn: i => STOCK_COVER_STATUS[i.status].label, header: "Status", meta: { title: "Status" }, enableHiding: false,
      cell: ({ row: { original: i } }) => <div className="flex min-w-40 max-w-56 flex-col items-start gap-1 whitespace-normal">
        <StockCoverStatusBadge status={i.status} />
        {i.status === "SHORTFALL_OPEN_ORDER" ? <OpenOrderList orders={i.openOrders} supplierName={i.supplierName} /> : null}
      </div> },
    { id: "firstShortfall", accessorFn: i => i.firstShortfallDate, header: ({ column }) => <DataTableColumnHeader column={column} title="First shortfall" />,
      meta: { title: "First shortfall" }, cell: ({ row }) => shortfallCell(row.original, horizonDays) },
    numberColumn<StockCoverItem>("onHand", "On hand today", i => i.onHandTodayPacks, 1, () => "stock on hand unknown"),
    numberColumn<StockCoverItem>("forecast", `${horizonDays}-day forecast`, i => forecastTotal(i), 1, () => "no forecast"),
    numberColumn<StockCoverItem>("counted", "Counted at stocktake", i => i.countedPacks, 1, countMissing),
    numberColumn<StockCoverItem>("received", "Received since count", i => i.receivedSinceCountPacks, 1, () => "no count to start from"),
    numberColumn<StockCoverItem>("used", "Used since count", i => i.usedSinceCountPacks, 1, () => "no count to start from"),
    { id: "sizes", accessorFn: i => i.saleItems.map(s => s.name).join(", "), header: "Sizes combined", meta: { title: "Sizes combined" }, enableSorting: false,
      cell: ({ row: { original: i } }) => i.saleItems.length === 0
        ? <FigureValue value={null} text="" missing="no sale items linked by recipe" />
        : <ul className="flex min-w-40 max-w-64 flex-col gap-0.5 whitespace-normal text-xs">{i.saleItems.map(s => <li key={s.name}>{saleItemLabel(s)}</li>)}</ul> },
  ];
  return <div className="flex flex-col gap-2">
    <p className="text-xs text-muted-foreground">Quantities are in packs (kegs, bottles, cartons), the unit stock is counted and invoiced in. For a 50 l keg, 1 pack is 50 l.</p>
    <DataTable columns={columns} data={items} getRowId={i => i.stockCode} pageSize={false}
      initialSorting={[{ id: "rank", desc: false }]} onRowClick={onOpen} emptyMessage="No stock items to show." />
  </div>;
}
