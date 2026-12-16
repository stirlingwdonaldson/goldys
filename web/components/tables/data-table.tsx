"use client";

import { RiArrowDownSLine, RiArrowUpDownLine, RiArrowUpSLine } from "@remixicon/react";
import { useMemo, useState } from "react";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { nextSort, sortRows, type SortDirection, type SortValue } from "./sort";

export interface Column<T> {
  id: string;
  header: string;
  value: (row: T) => SortValue;
  cell?: (row: T) => React.ReactNode;
  numeric?: boolean;
  sortable?: boolean;
}

export type Density = "comfortable" | "compact";

const CELL: Record<Density, string> = { comfortable: "h-11 px-3", compact: "h-8 px-2 text-xs" };

export function DataTable<T>({ columns, rows, rowKey, caption, onOpenRow, openLabel, initialSort, density = "comfortable" }: {
  columns: Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  caption: string;
  onOpenRow?: (row: T) => void;
  openLabel?: (row: T) => string;
  initialSort?: { column: string; direction: SortDirection };
  density?: Density;
}) {
  const [sort, setSort] = useState(initialSort ?? null);
  const sorted = useMemo(() => {
    const column = columns.find(candidate => candidate.id === sort?.column);
    return column && sort ? sortRows(rows, column.value, sort.direction) : [...rows];
  }, [columns, rows, sort]);
  return (
    <Table>
      <TableCaption className="sr-only">{caption}</TableCaption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {columns.map(column => {
            const active = sort?.column === column.id;
            const Icon = !active ? RiArrowUpDownLine : sort.direction === "asc" ? RiArrowUpSLine : RiArrowDownSLine;
            return (
              <TableHead key={column.id} className={cn(CELL[density], column.numeric && "text-right")}
                aria-sort={active ? (sort.direction === "asc" ? "ascending" : "descending") : undefined}>
                {column.sortable === false ? column.header : (
                  <button type="button" onClick={() => setSort(nextSort(sort, column.id, Boolean(column.numeric)))}
                    className={cn("-mx-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                      column.numeric && "flex-row-reverse")}>
                    {column.header}
                    <Icon aria-hidden className={cn("size-3.5", !active && "text-muted-foreground/70")} />
                  </button>
                )}
              </TableHead>
            );
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map(row => (
          <TableRow key={rowKey(row)} className={cn(onOpenRow && "cursor-pointer")} onClick={onOpenRow ? () => onOpenRow(row) : undefined}>
            {columns.map((column, index) => (
              <TableCell key={column.id} className={cn(CELL[density], column.numeric && "text-right")}>
                {index === 0 && onOpenRow ? (
                  <button type="button" aria-label={openLabel?.(row)} onClick={event => { event.stopPropagation(); onOpenRow(row); }}
                    className="rounded-sm text-left font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                    {column.cell ? column.cell(row) : column.value(row)}
                  </button>
                ) : column.cell ? column.cell(row) : column.value(row)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
