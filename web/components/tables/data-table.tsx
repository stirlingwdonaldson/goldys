"use client";

import { RiArrowDownSLine, RiArrowUpDownLine, RiArrowUpSLine } from "@remixicon/react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { nextSort, sortRows, type SortValue, type TableSort } from "./sort";

export interface Column<T> {
  id: string;
  header: string;
  value: (row: T) => SortValue;
  cell?: (row: T) => React.ReactNode;
  numeric?: boolean;
  sortable?: boolean;
  defaultHidden?: boolean;
}

export type Density = "comfortable" | "compact";

export interface TableFilter<T> {
  placeholder: string;
  text?: (row: T) => string;
  value?: string;
  onChange?: (value: string) => void;
}

export interface TableSorting {
  value: TableSort | null;
  onChange: (sort: TableSort) => void;
  server?: boolean;
}

export interface ServerPagination {
  summary: string;
  previousHref: string | null;
  nextHref: string | null;
}

const CELL: Record<Density, string> = { comfortable: "h-11 px-3", compact: "h-8 px-2 text-xs" };
const count = new Intl.NumberFormat("en-AU");

function PageButton({ href, onClick, children }: { href?: string | null; onClick?: () => void; children: React.ReactNode }) {
  if (href) return <Link href={href} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })}>{children}</Link>;
  return <Button variant="outline" size="sm" disabled={!onClick} onClick={onClick}>{children}</Button>;
}

export function DataTable<T>({ columns, rows, rowKey, caption, onOpenRow, openLabel, initialSort, sorting, density = "comfortable", filter, controls, columnMenu = false, pageSize, pagination, noun = "rows" }: {
  columns: Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  caption: string;
  onOpenRow?: (row: T) => void;
  openLabel?: (row: T) => string;
  initialSort?: TableSort;
  sorting?: TableSorting;
  density?: Density;
  filter?: TableFilter<T>;
  controls?: React.ReactNode;
  columnMenu?: boolean;
  pageSize?: number;
  pagination?: ServerPagination;
  noun?: string;
}) {
  const [query, setQuery] = useState("");
  const [hidden, setHidden] = useState(() => columns.filter(column => column.defaultHidden).map(column => column.id));
  const [page, setPage] = useState(0);
  const filterValue = filter?.onChange ? filter.value ?? "" : query;
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return filter?.text && needle ? rows.filter(row => filter.text!(row).toLowerCase().includes(needle)) : rows;
  }, [filter, query, rows]);
  const pages = pageSize ? Math.max(1, Math.ceil(filtered.length / pageSize)) : 1;
  const current = Math.min(page, pages - 1);
  const shownColumns = columns.filter(column => !hidden.includes(column.id));
  const framed = Boolean(filter || controls || columnMenu || pageSize || pagination);
  const grid = (
    <DataGrid columns={shownColumns} rows={filtered} rowKey={rowKey} caption={caption} onOpenRow={onOpenRow} openLabel={openLabel}
      initialSort={initialSort} sorting={sorting} density={density} slice={pageSize ? [current * pageSize, (current + 1) * pageSize] : undefined} />
  );
  if (!framed) return grid;
  const first = filtered.length ? current * (pageSize ?? 0) + 1 : 0;
  const last = pageSize ? Math.min(filtered.length, (current + 1) * pageSize) : filtered.length;
  return (
    <div className="flex flex-col gap-4">
      {filter || controls || columnMenu ? (
        <div className="flex flex-wrap items-center gap-2">
          {filter ? (
            <Input aria-label={filter.placeholder} placeholder={filter.placeholder} value={filterValue} className="h-8 max-w-sm min-w-40 flex-1"
              onChange={event => {
                if (filter.onChange) filter.onChange(event.target.value);
                else { setQuery(event.target.value); setPage(0); }
              }} />
          ) : null}
          {controls}
          {columnMenu ? (
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="sm" className="ml-auto" />}>
                Columns<RiArrowDownSLine aria-hidden data-icon="inline-end" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-auto min-w-48">
                {columns.slice(1).map(column => (
                  <DropdownMenuCheckboxItem key={column.id} checked={!hidden.includes(column.id)}
                    onCheckedChange={checked => setHidden(list => checked ? list.filter(id => id !== column.id) : [...list, column.id])}>
                    {column.header}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      ) : null}
      <div className="overflow-hidden rounded-lg border">{grid}</div>
      {pageSize || pagination ? (
        <nav aria-label={`${caption} pages`} className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="tabular-nums">
            {pagination ? pagination.summary : filtered.length ? `${count.format(first)}–${count.format(last)} of ${count.format(filtered.length)} ${noun}` : `No ${noun}`}
          </span>
          <span className="flex gap-2">
            {pagination ? (
              <>
                <PageButton href={pagination.previousHref}>Previous</PageButton>
                <PageButton href={pagination.nextHref}>Next</PageButton>
              </>
            ) : (
              <>
                <PageButton onClick={current > 0 ? () => setPage(current - 1) : undefined}>Previous</PageButton>
                <PageButton onClick={current < pages - 1 ? () => setPage(current + 1) : undefined}>Next</PageButton>
              </>
            )}
          </span>
        </nav>
      ) : null}
    </div>
  );
}

function DataGrid<T>({ columns, rows, rowKey, caption, onOpenRow, openLabel, initialSort, sorting, density, slice }: {
  columns: Column<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  caption: string;
  onOpenRow?: (row: T) => void;
  openLabel?: (row: T) => string;
  initialSort?: TableSort;
  sorting?: TableSorting;
  density: Density;
  slice?: [number, number];
}) {
  const [localSort, setLocalSort] = useState(initialSort ?? null);
  const sort = sorting ? sorting.value : localSort;
  const setSort = sorting ? sorting.onChange : setLocalSort;
  const server = Boolean(sorting?.server);
  const sorted = useMemo(() => {
    const column = server ? undefined : columns.find(candidate => candidate.id === sort?.column);
    const ordered = column && sort ? sortRows(rows, column.value, sort.direction) : [...rows];
    return slice ? ordered.slice(...slice) : ordered;
  }, [columns, rows, sort, server, slice]);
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
