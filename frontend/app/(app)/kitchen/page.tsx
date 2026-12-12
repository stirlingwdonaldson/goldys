"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

import { InvoiceMismatches } from "@/components/invoices/invoice-mismatches";
import { PurchaseTaxDetails } from "@/components/inventory/purchase-tax-details";
import type { ColumnDef } from "@tanstack/react-table";
import { useApi } from "@/lib/demo-mode";
import { useQuery } from "@tanstack/react-query";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import { EmptyState } from "@/components/states/empty-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { ObservationList } from "@/components/inventory/observation-list";
import { InvoiceGraphView } from "@/components/inventory/invoice-graph-view";
import type { InventorySummary, SupplierCogs, UomUnitCost } from "@/lib/api";
import { currencyColumn, numberColumn } from "@/components/data-table/columns";
import { StatCard } from "@/components/data-display/stat-card";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { InlineError } from "@/components/states/inline-error";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { formatCurrency } from "@/lib/format";
import { defaultRange } from "@/components/ui/time-range-selector";

const uomColumns: ColumnDef<UomUnitCost>[] = [
  {
    id: "uom",
    accessorFn: (r) => r.uom ?? "Unmeasured",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Measure" />,
    meta: { title: "Measure" },
    enableHiding: false,
  },
  currencyColumn("lineTotal", "Line total", (r) => r.lineTotal),
  numberColumn("quantity", "Quantity", (r) => r.quantity, 3),
  currencyColumn("unitCost", "Comparable unit cost", (r) => r.unitCost),
];

const supplierColumns: ColumnDef<SupplierCogs>[] = [
  {
    accessorKey: "supplier",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Supplier" />,
    meta: { title: "Supplier" },
    enableHiding: false,
  },
  currencyColumn("lineTotal", "Invoice purchases", (r) => r.lineTotal),
  { id: "purchaseTax", header: "Purchase tax", meta: { title: "Purchase tax" }, cell: ({ row }) => <PurchaseTaxDetails supplier={row.original} /> },
];

function SummaryStats({ s }: { s: InventorySummary }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <StatCard label="Invoice purchases" value={formatCurrency(s.purchases)} hint="Invoiced stock, last 30 days" />
      <StatCard label="Wastage" value={formatCurrency(s.wastage)} hint="Recorded waste, last 30 days" />
    </div>
  );
}

export default function KitchenPage() {
  const queryApi = useApi();
  const { from, to } = defaultRange();
  const lines = useQuery({ queryKey: ["getInventoryLines", from, to], queryFn: ({ signal }) => queryApi.getInventoryLines(from, to, { signal }) });
  const summary = useQuery({ queryKey: ["getInventorySummary", from, to], queryFn: ({ signal }) => queryApi.getInventorySummary(from, to, { signal }) });

  if (lines.isPending) return <LoadingState rows={6} />;
  if (lines.isLoadingError) {
    if (lines.error.code === "NOT_PERMITTED") return <PermissionDenied subject="invoice purchases" />;
    return (
      <ErrorState
        title="Couldn't load invoice purchases"
        message={lines.error.message}
        onRetry={lines.refetch}
      />
    );
  }
  const data = lines.data;
  const uom = data?.unitCostByUom ?? [];
  const suppliers = data?.cogsBySupplier ?? [];
  const purchaseNotices = [...new Set(suppliers.flatMap(s => s.notices ?? []))];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Kitchen"
        description="Invoice purchases, recorded waste, and supplier spend."
      />

      <Section title="Purchase and waste totals" help={<p>Invoice purchases are not consumed cost. Food cost percentage needs valued opening and closing inventory plus complete movements. Comparable unit costs need matching items and units.</p>}>
      <p className="text-sm text-muted-foreground">Food cost % unavailable · consumed cost and valuation are not established.</p>
      {summary.isPending ? <LoadingState rows={1} /> : null}
      {summary.error ? (
        <InlineError>Couldn&apos;t load the 30-day totals. Refresh the page to try again.</InlineError>
      ) : null}
      {summary.data ? <DataQualifications label="Kitchen totals" scope={`${from} to ${to}`} notices={(summary.data.notices ?? []).filter(notice => !notice.startsWith("Food cost % unavailable"))}><SummaryStats s={summary.data} /></DataQualifications> : null}

      </Section>
      <Section title="Stock count and waste observations"
        actions={<div className="flex gap-2"><Button asChild variant="outline" size="sm"><Link href="/wastage">Explore wastage</Link></Button><Button asChild variant="outline" size="sm"><Link href="/stocktakes">Explore stocktakes</Link></Button></div>}><ObservationList from={from} to={to} /></Section>

      <Section title="Purchase lineage">
        <InvoiceGraphView from={from} to={to} />
      </Section>

      <InvoiceMismatches />

      {uom.length === 0 && suppliers.length === 0 ? (
        <EmptyState
          title="No line-level data"
          description="Unit cost and supplier spend appear once invoices are enriched."
        />
      ) : null}

      {uom.length > 0 ? (
        <Section title="Unit cost per measure">
          <DataTable
            columns={uomColumns}
            data={uom}
            initialSorting={[{ id: "lineTotal", desc: true }]}
            getRowId={(r) => r.uom ?? "(unmeasured)"}
          />
        </Section>
      ) : null}

      {suppliers.length > 0 ? (
        <Section title="Spend by supplier">
          <DataQualifications label="Supplier spend" scope={`${from} to ${to}`} notices={purchaseNotices}>
          <DataTable
            columns={supplierColumns}
            data={suppliers}
            filterColumn="supplier"
            filterPlaceholder="Filter suppliers"
            initialSorting={[{ id: "lineTotal", desc: true }]}
            getRowId={(r) => r.supplier}
          />
          </DataQualifications>
        </Section>
      ) : null}
    </div>
  );
}
