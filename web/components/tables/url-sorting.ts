"use client";

import type { RecordSort } from "@/lib/api/types";
import { useTableSort } from "@/lib/url-state/hooks";
import type { Column, TableSorting } from "./data-table";
import type { TableSort } from "./sort";

export function useUrlSorting(fallback?: TableSort): TableSorting {
  const [value, setValue] = useTableSort();
  return { value: value ?? fallback ?? null, onChange: setValue };
}

export function useServerSorting(sort: RecordSort): TableSorting {
  const [, setValue] = useTableSort({ server: true });
  return { value: { column: sort.field, direction: sort.direction }, onChange: setValue, server: true };
}

export function sortableBy<T>(fields: readonly string[], columns: Column<T>[]): Column<T>[] {
  return columns.map(column => fields.includes(column.id) ? column : { ...column, sortable: false });
}
