"use client";

import { MissingValue } from "@/components/states/missing-value";
import { DataTable, type Column, type ServerPagination } from "@/components/tables/data-table";
import type { AuditLine } from "@/lib/data/audit";

const COLUMNS: Column<AuditLine & { when: string }>[] = [
  { id: "at", header: "When", value: row => row.at, cell: row => <span className="whitespace-nowrap">{row.when}</span> },
  { id: "by", header: "Who", value: row => row.by },
  { id: "what", header: "What changed", value: row => row.what },
  { id: "reason", header: "Why", value: row => row.reason ?? "", cell: row => row.reason ?? <MissingValue reason="No reason given" /> },
];

export function AuditTable({ rows, pagination }: { rows: readonly (AuditLine & { when: string })[]; pagination?: ServerPagination }) {
  return <DataTable columns={COLUMNS} rows={rows} rowKey={row => row.id} caption="Changes to how figures are decided" density="compact"
    initialSort={{ column: "at", direction: "desc" }} pagination={pagination} />;
}
