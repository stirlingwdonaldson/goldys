"use client";

import type { StockCoverItem } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { EMPTY, formatDay } from "@/lib/format";
import { formatPacks } from "@/lib/inventory/stock-cover";

export interface RunOut {
  item: StockCoverItem;
  runsOut: string;
  nextDelivery: string | null;
  beforeDelivery: boolean;
}

/** Items forecast to run short, soonest first, and whether the next invoiced delivery arrives in time. */
export function runOuts(items: StockCoverItem[]): RunOut[] {
  return items.flatMap(item => {
    if (!item.firstShortfallDate) return [];
    const nextDelivery = item.days.find(day => day.deliveriesPacks > 0)?.date ?? null;
    return [{ item, runsOut: item.firstShortfallDate, nextDelivery, beforeDelivery: nextDelivery === null || nextDelivery > item.firstShortfallDate }];
  }).sort((a, b) => a.runsOut.localeCompare(b.runsOut) || a.item.rank - b.item.rank);
}

function deliveryText(row: RunOut, horizonDays: number) {
  if (!row.nextDelivery) return `No delivery invoiced in the next ${horizonDays} ${horizonDays === 1 ? "day" : "days"}`;
  return row.beforeDelivery ? `Next invoiced delivery ${formatDay(row.nextDelivery)} is too late` : `Still short after the delivery on ${formatDay(row.nextDelivery)}`;
}

export function StockRunOutList({ rows, horizonDays, onOpen }: { rows: RunOut[]; horizonDays: number; onOpen: (item: StockCoverItem) => void }) {
  return <ul className="flex flex-col divide-y divide-border">
    {rows.map(row => <li key={row.item.stockCode} className="flex flex-wrap items-start gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-1 basis-64 flex-col items-start gap-0.5">
        <Button variant="link" className="h-auto whitespace-normal p-0 text-left text-body-medium"
          onClick={() => onOpen(row.item)}>{row.item.description}</Button>
        <span className="text-sm text-text-secondary">{deliveryText(row, horizonDays)}</span>
        {row.item.openOrders.map(order => <span key={order.orderNo} className="text-sm text-text-secondary">
          Order #{order.orderNo}{row.item.supplierName ? ` with ${row.item.supplierName}` : ""} is open, <span className="font-medium text-text-primary">quantity unknown</span>
        </span>)}
      </div>
      <dl className="flex gap-6 text-sm">
        <div className="flex flex-col gap-0.5"><dt className="text-text-secondary">Runs out</dt><dd className="whitespace-nowrap font-medium text-destructive tabular-nums">{formatDay(row.runsOut)}</dd></div>
        <div className="flex flex-col gap-0.5"><dt className="text-text-secondary">On hand today</dt><dd className="tabular-nums">{row.item.onHandTodayPacks === null ? EMPTY : `${formatPacks(row.item.onHandTodayPacks)} packs`}</dd></div>
      </dl>
    </li>)}
  </ul>;
}
