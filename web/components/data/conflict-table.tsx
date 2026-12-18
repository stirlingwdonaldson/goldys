"use client";

import { MissingValue } from "@/components/states/missing-value";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column, type ServerPagination } from "@/components/tables/data-table";
import type { ConflictRow, SourceFigure } from "@/lib/data/conflicts";
import { formatValue } from "@/lib/format";
import { useServerRecord } from "@/lib/url-state/hooks";
import { dayLabel } from "@/lib/url-state/period";

export function SourceFigureText({ figure, kind }: { figure: SourceFigure | undefined; kind: "daily" | "product" }) {
  if (!figure?.present) return <MissingValue reason={`${figure?.name ?? "This source"} has no figure`} />;
  const amount = figure.amount === null ? <MissingValue /> : formatValue(figure.amount, "currency", { cents: true });
  if (kind === "daily" || figure.quantity === null) return <span className="tabular-nums">{amount}</span>;
  return <span className="tabular-nums">{formatValue(figure.quantity, "count")} sold · {amount}</span>;
}

function columns(kind: "daily" | "product", sources: readonly { source: string; name: string }[]): Column<ConflictRow>[] {
  const lead: Column<ConflictRow>[] = kind === "daily"
    ? [{ id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) }]
    : [
      { id: "product", header: "Item", value: row => row.product ?? "", cell: row => <span className="capitalize">{row.product}</span> },
      { id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) },
    ];
  return [
    ...lead,
    { id: "status", header: "Problem", value: row => row.status, cell: row => row.status === "conflict"
      ? <StatusBadge status="conflict" label="Sources disagree" /> : <StatusBadge status="missing" label="One source missing" /> },
    ...sources.map<Column<ConflictRow>>(source => ({
      id: source.source, header: source.name, numeric: true,
      value: row => row.figures.find(figure => figure.source === source.source)?.amount ?? null,
      cell: row => <SourceFigureText figure={row.figures.find(figure => figure.source === source.source)} kind={kind} />,
    })),
    { id: "gap", header: "Difference", numeric: true, value: row => row.gap,
      cell: row => row.gap === null ? <MissingValue reason="Needs a figure from every source" /> : formatValue(row.gap, "currency", { cents: true }) },
  ];
}

export function ConflictTable({ kind, rows, pagination }: { kind: "daily" | "product"; rows: readonly ConflictRow[]; pagination?: ServerPagination }) {
  const { openRecord } = useServerRecord();
  const sources = [...new Map(rows.flatMap(row => row.figures).map(figure => [figure.source, { source: figure.source, name: figure.name }])).values()];
  return (
    <DataTable columns={columns(kind, sources)} rows={rows} rowKey={row => row.key} density="compact"
      caption={kind === "daily" ? "Days where sales sources disagree" : "Items where sales sources disagree"}
      onOpenRow={row => openRecord(row.key)}
      openLabel={row => `Decide ${kind === "daily" ? `sales for ${dayLabel(row.date)}` : `${row.product}, ${dayLabel(row.date)}`}`}
      initialSort={{ column: "date", direction: "desc" }} pagination={pagination} />
  );
}
