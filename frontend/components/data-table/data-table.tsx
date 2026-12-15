"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type ColumnFiltersState,
  type PaginationState,
  type Row,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { MoreHorizontal, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { DEFAULT_PAGE_SIZE, TablePagination } from "./table-pagination";

type TableState = {
  sorting: SortingState;
  columnFilters: ColumnFiltersState;
  columnVisibility: VisibilityState;
  pagination: PaginationState;
};

const retainedStates = new Map<string, TableState>();

interface DataTableProps<TData, TValue> {
  stateKey?: string;
  columns: ColumnDef<TData, TValue>[];
  data: TData[];

  filterColumn?: string;
  filterPlaceholder?: string;

  pageSize?: number | false;
  initialSorting?: SortingState;
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  manualSorting?: boolean;
  sortingPending?: boolean;
  pagination?: PaginationState;
  onPaginationChange?: OnChangeFn<PaginationState>;

  emptyMessage?: string;

  toolbar?: ReactNode;

  getRowId?: (row: TData, index: number) => string;

  onRowClick?: (row: TData) => void;

  isRowSelected?: (row: TData) => boolean;

  onRowOrderChange?: (rows: TData[]) => void;

  rowActions?: (row: TData) => ReactNode;

  selectable?: boolean;

  /** A row's state (e.g. "conflict", "missing"), exposed as data-status so the table look can tint it. */
  rowStatus?: (row: TData) => string | undefined;

  onSelectedRowsChange?: (rows: TData[]) => void;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  stateKey,
  filterColumn,
  filterPlaceholder = "Filter…",
  pageSize = DEFAULT_PAGE_SIZE,
  initialSorting = [],
  emptyMessage = "No results.",
  toolbar,
  getRowId,
  onRowClick,
  isRowSelected,
  onRowOrderChange,
  rowActions,
  selectable = false,
  rowStatus,
  onSelectedRowsChange,
  sorting: controlledSorting,
  onSortingChange,
  manualSorting = false,
  sortingPending = false,
  pagination: controlledPagination,
  onPaginationChange,
}: DataTableProps<TData, TValue>) {
  const retained = stateKey ? retainedStates.get(stateKey) : undefined;
  const [localSorting, setSorting] = useState<SortingState>(retained?.sorting ?? initialSorting);
  const sortingKey = JSON.stringify(controlledSorting ?? localSorting);
  const sorting = useMemo<SortingState>(() => JSON.parse(sortingKey), [sortingKey]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(retained?.columnFilters ?? []);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(retained?.columnVisibility ?? {});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const paginated = pageSize !== false;
  const [localPagination, setPagination] = useState<PaginationState>(() => {
    const initial = retained?.pagination ?? {
      pageIndex: 0,
      pageSize: pageSize === false ? DEFAULT_PAGE_SIZE : pageSize,
    };
    return { ...initial, pageIndex: Math.min(initial.pageIndex, Math.max(0, Math.ceil(data.length / initial.pageSize) - 1)) };
  });
  const pagination = controlledPagination ?? localPagination;

  useEffect(() => {
    if (stateKey) retainedStates.set(stateKey, { sorting, columnFilters, columnVisibility, pagination });
  }, [stateKey, sorting, columnFilters, columnVisibility, pagination]);

  const selectionColumn: ColumnDef<TData, TValue> = useMemo(
    () => ({
      id: "select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && "indeterminate")}
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
          onClick={(e) => e.stopPropagation()}
        />
      ),
      enableSorting: false,
      enableHiding: false,
    }),
    [],
  );

  const actionsColumn: ColumnDef<TData, TValue> = useMemo(
    () => ({
      id: "actions",
      header: () => null,
      cell: ({ row }) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="size-8" aria-label="Row actions">
                <MoreHorizontal className="size-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">{rowActions!(row.original)}</DropdownMenuContent>
          </DropdownMenu>
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
    }),
    [rowActions],
  );

  const allColumns: ColumnDef<TData, TValue>[] = [
    ...(selectable ? [selectionColumn] : []),
    ...columns,
    ...(rowActions ? [actionsColumn] : []),
  ];

  const displayedData = useMemo(() => sortingPending ? [] : data, [sortingPending, data]);
  const table = useReactTable({
    data: displayedData,
    autoResetPageIndex: paginated && !controlledPagination,
    columns: allColumns,
    enableMultiSort: false,
    defaultColumn: {
      sortUndefined: false,
      sortingFn: (a, b, id) => compareTableRows(a, b, id, sorting.find(item => item.id === id)?.desc ?? false),
    },
    manualSorting,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(paginated ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    ...(selectable ? { onRowSelectionChange: setRowSelection } : {}),
    onSortingChange: onSortingChange ?? setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: onPaginationChange ?? setPagination,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      ...(selectable ? { rowSelection } : {}),
      ...(paginated ? { pagination } : {}),
    },
  });

  const hideableColumns = table.getAllColumns().filter((c) => c.getCanHide());
  const filter = filterColumn ? table.getColumn(filterColumn) : undefined;
  const rows = table.getRowModel().rows;
  const filteredCount = table.getFilteredRowModel().rows.length;

  const rowOrderKey = rows.map((r) => r.id).join("\u0000");
  const onRowOrderChangeRef = useRef(onRowOrderChange);
  onRowOrderChangeRef.current = onRowOrderChange;
  useEffect(() => {
    onRowOrderChangeRef.current?.(rows.map((r) => r.original));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowOrderKey]);

  const onSelectedRowsChangeRef = useRef(onSelectedRowsChange);
  onSelectedRowsChangeRef.current = onSelectedRowsChange;
  const selectedRowKey = table.getSelectedRowModel().rows.map((r) => r.id).join("\u0000");
  useEffect(() => {
    if (!selectable || !onSelectedRowsChangeRef.current) return;
    onSelectedRowsChangeRef.current(table.getSelectedRowModel().rows.map((r) => r.original));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRowKey]);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {filter ? (
          <Input
            aria-label={filterPlaceholder}
            placeholder={filterPlaceholder}
            value={(filter.getFilterValue() as string) ?? ""}
            onChange={(e) => filter.setFilterValue(e.target.value)}
            className="w-64"
          />
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          {toolbar}
          {hideableColumns.length > 1 ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline">
                  <Settings2 aria-hidden="true" />
                  Columns
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>Show columns</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {hideableColumns.map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) => column.toggleVisibility(!!value)}
                  >
                    {columnTitle(column.columnDef.meta, column.id)}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
      </div>

      <div data-surface="table" className="overflow-hidden rounded-xl border">
        <Table aria-busy={sortingPending}>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="hover:bg-transparent">
                {group.headers.map((header) => (
                  <TableHead
                    key={header.id}
                    aria-sort={sortingPending || !header.column.getIsSorted() ? undefined : header.column.getIsSorted() === "asc" ? "ascending" : "descending"}
                    className={cn("h-10", alignClass(header.column.columnDef.meta))}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length ? (
              rows.map((row) => (
                <DataTableRow
                  key={row.id}
                  row={row}
                  rowStatus={rowStatus}
                  onRowClick={onRowClick}
                  isRowSelected={isRowSelected}
                />
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell
                  colSpan={table.getVisibleLeafColumns().length}
                  className="h-20 text-center text-muted-foreground"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {paginated ? (
        <TablePagination
          page={pagination.pageIndex}
          pageSize={pagination.pageSize}
          total={filteredCount}
          onPageChange={(pageIndex) => table.setPageIndex(pageIndex)}
          onPageSizeChange={(size) => setPagination({ pageIndex: 0, pageSize: size })}
        />
      ) : null}
    </div>
  );
}

function DataTableRow<TData>({
  row,
  onRowClick,
  isRowSelected,
  rowStatus,
}: {
  row: Row<TData>;
  rowStatus?: (row: TData) => string | undefined;
  onRowClick?: (row: TData) => void;
  isRowSelected?: (row: TData) => boolean;
}) {
  const selected = isRowSelected?.(row.original) ?? false;
  return (
    <TableRow
      data-state={selected ? "selected" : undefined}
      data-status={rowStatus?.(row.original)}
      className={onRowClick ? "cursor-pointer" : undefined}
      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
    >
      {row.getVisibleCells().map((cell) => (
        <TableCell
          key={cell.id}
          className={cn("px-4 py-2", alignClass(cell.column.columnDef.meta))}
        >
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </TableCell>
      ))}
    </TableRow>
  );
}

export interface DataTableColumnMeta {
  title?: string;
  align?: "left" | "right";
}

function asMeta(meta: unknown): DataTableColumnMeta {
  return (meta ?? {}) as DataTableColumnMeta;
}

function columnTitle(meta: unknown, fallback: string): string {
  return asMeta(meta).title ?? fallback;
}

function alignClass(meta: unknown): string {
  return asMeta(meta).align === "right" ? "text-right" : "";
}

function compareTableRows<T>(a: Row<T>, b: Row<T>, id: string, descending: boolean): number {
  const x = a.getValue<unknown>(id), y = b.getValue<unknown>(id);
  const reverse = descending ? -1 : 1;
  const identity = (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) * reverse;
  if (x == null || y == null) return x == null && y == null ? identity : (x == null ? 1 : -1) * reverse;
  const value = typeof x === "number" && typeof y === "number" ? x - y : String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0;
  return value || identity;
}
