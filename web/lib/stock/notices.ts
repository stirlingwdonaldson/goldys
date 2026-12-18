import type { InventoryLineBreakdown, InventorySummary, StocktakeList, WastagePage } from "@/lib/api/types";
import type { Loaded } from "@/lib/sales/sales";

export interface StockNotices { totals: string[]; suppliers: string[]; wastage: string[]; stocktakes: string[] }

function noticesOf<T>(loaded: Loaded<T> | null, pick: (value: T) => readonly string[] | undefined): string[] {
  return loaded?.kind === "ok" ? [...pick(loaded.value) ?? []] : [];
}

export function supplierNotices(rows: InventoryLineBreakdown["cogsBySupplier"]): string[] {
  const all = rows.flatMap(row => row.notices ?? []);
  const everywhere = new Set(all.filter(notice => rows.every(row => row.notices?.includes(notice))));
  return [
    ...everywhere,
    ...rows.flatMap(row => (row.notices ?? []).filter(notice => !everywhere.has(notice)).map(notice => `${row.supplier}: ${notice}`)),
  ];
}

export function stockNotices({ summary, lines, wastage, stocktakes }: {
  summary: Loaded<InventorySummary> | null;
  lines: Loaded<InventoryLineBreakdown> | null;
  wastage: Loaded<WastagePage> | null;
  stocktakes: Loaded<StocktakeList> | null;
}): StockNotices {
  return {
    totals: noticesOf(summary, value => value.notices),
    suppliers: noticesOf(lines, value => supplierNotices(value.cogsBySupplier)),
    wastage: noticesOf(wastage, value => value.notices),
    stocktakes: noticesOf(stocktakes, value => value.notices),
  };
}
