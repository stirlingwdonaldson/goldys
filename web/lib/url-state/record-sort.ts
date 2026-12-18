import type { RecordSort } from "@/lib/api/types";

export const DEFAULT_RECORD_SORT: RecordSort = { field: "tradingDate", direction: "desc" };

export const SALE_ITEM_SORTS = [
  "tradingDate", "saleNumber", "receiptLineId", "itemName", "productNumber", "sku",
  "categoryName", "orderType", "quantitySold", "soldPriceIncTax", "costIncTax", "amount",
] as const;

export const DELETED_SALE_SORTS = [
  "tradingDate", "saleNumber", "orderType", "note", "staffName", "deletedByStaffName",
  "deletedRegisterName", "tableNumber", "totalIncTax", "totalExTax", "totalTax", "totalCost",
] as const;

export const PAYMENT_SORTS = [
  "tradingDate", "saleNumber", "paymentTypeName", "lspayPaymentMode", "reconciled", "registerName",
  "staffName", "amount", "tip", "surcharge", "tendered", "paymentCount",
] as const;

export function recordSort(fields: readonly string[], sort: string | null, dir: RecordSort["direction"] | null): RecordSort {
  return sort && fields.includes(sort) ? { field: sort, direction: dir ?? "desc" } : DEFAULT_RECORD_SORT;
}
