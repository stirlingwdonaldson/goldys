"use client";

import { Suspense } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import { useInvestigationUrl, investigationRange } from "@/lib/use-investigation-url";
import type { InventorySummary, SupplierCogs, UomUnitCost } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TimeRangeSelector, defaultRange } from "@/components/ui/time-range-selector";
import { LoadingState } from "@/components/states/loading-state";
import { ErrorState } from "@/components/states/error-state";
import { EmptyState } from "@/components/states/empty-state";
import { PermissionDenied } from "@/components/states/permission-denied";
import { InlineError } from "@/components/states/inline-error";
import { DataTable } from "@/components/data-table/data-table";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { currencyColumn, numberColumn } from "@/components/data-table/columns";
import { StatCard } from "@/components/data-display/stat-card";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { AttentionCallout } from "@/components/data-display/attention-callout";
import { ObservationList } from "@/components/inventory/observation-list";
import { InvoiceGraphView } from "@/components/inventory/invoice-graph-view";
import { PurchaseTaxDetails } from "@/components/inventory/purchase-tax-details";
import { useInvoiceFlags } from "@/components/invoices/invoice-mismatches";
import { EMPTY, formatCurrency, formatDay, formatPercent } from "@/lib/format";
import { completeNetSales } from "@/components/inventory/kitchen-costs";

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

function CostStats({ s, sales, salesLoaded }: { s: InventorySummary; sales: number | null; salesLoaded: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard label="Food cost against sales" value={formatPercent(s.foodCostPercent)}
        hint={s.foodCostPercent === null ? "Not available yet: needs valued opening and closing stock" : "Consumed food cost as a share of net sales"} />
      <StatCard label="Invoice purchases" value={formatCurrency(s.purchases)} hint="Stock invoiced in this period, not what was used"
        footer={<Button asChild variant="link" size="sm" className="h-auto p-0"><Link href="/invoices">See invoices</Link></Button>} />
      <StatCard label="Wastage" value={formatCurrency(s.wastage)} hint="Recorded waste in this period"
        footer={<Button asChild variant="link" size="sm" className="h-auto p-0"><Link href="/wastage">See what was wasted</Link></Button>} />
      <StatCard label="Net sales" value={formatCurrency(sales)}
        hint={sales !== null ? "Excluding GST, same period" : salesLoaded ? "Not every day has a sales figure yet" : "Loading sales"} />
    </div>
  );
}

export default function KitchenPage() {
  return <Suspense fallback={<LoadingState rows={6} />}><Kitchen /></Suspense>;
}

function Kitchen() {
  const queryApi = useApi();
  const { params, update } = useInvestigationUrl();
  const { from, to } = investigationRange(params, defaultRange());
  const lines = useQuery({ queryKey: ["getInventoryLines", from, to], queryFn: ({ signal }) => queryApi.getInventoryLines(from, to, { signal }) });
  const summary = useQuery({ queryKey: ["getInventorySummary", from, to], queryFn: ({ signal }) => queryApi.getInventorySummary(from, to, { signal }) });
  const sales = useQuery({ queryKey: ["getSalesTrend", from, to], queryFn: ({ signal }) => queryApi.getSalesTrend(from, to, { signal }) });
  const { toReview } = useInvoiceFlags();
  const scope = `${formatDay(from)} to ${formatDay(to)}`;

  const header = (
    <PageHeader
      title="Kitchen costs"
      description="What did stock cost us against sales, and where did the money go?"
      actions={<TimeRangeSelector value={{ from, to }} onChange={value => update({ ...value })} />}
    />
  );

  if (lines.isPending) return <div className="flex flex-col gap-8">{header}<LoadingState rows={6} /></div>;
  if (lines.isLoadingError) {
    return <div className="flex flex-col gap-8">{header}{lines.error.code === "NOT_PERMITTED"
      ? <PermissionDenied subject="invoice purchases" />
      : <ErrorState title="Couldn't load invoice purchases" message={lines.error.message} onRetry={lines.refetch} />}</div>;
  }
  const data = lines.data;
  const uom = data?.unitCostByUom ?? [];
  const suppliers = data?.cogsBySupplier ?? [];
  const purchaseNotices = [...new Set(suppliers.flatMap(s => s.notices ?? []))];

  return (
    <div className="flex flex-col gap-8">
      {header}

      {toReview.length ? (
        <AttentionCallout title={`${toReview.length} invoice ${toReview.length === 1 ? "check needs" : "checks need"} review`}
          action={{ href: "/invoices?view=review", label: "Review invoices" }}>
          Purchases include invoices that do not match their PDF or are missing one. Check them before relying on supplier spend.
        </AttentionCallout>
      ) : null}

      {summary.isPending ? <LoadingState rows={1} /> : null}
      {summary.error ? (
        <InlineError>Couldn&apos;t load the period totals. Refresh the page to try again.</InlineError>
      ) : null}
      {summary.data ? (
        <DataQualifications label="Kitchen totals" scope={scope} notices={(summary.data.notices ?? []).filter(notice => !notice.startsWith("Food cost % unavailable"))}>
          <CostStats s={summary.data} sales={completeNetSales(sales.data, from, to)} salesLoaded={!sales.isPending} />
        </DataQualifications>
      ) : null}

      <Tabs defaultValue="suppliers">
        <TabsList aria-label="Kitchen cost detail">
          <TabsTrigger value="suppliers">Spend by supplier</TabsTrigger>
          <TabsTrigger value="units">Unit cost by measure</TabsTrigger>
          <TabsTrigger value="counts">Stock counts and waste</TabsTrigger>
          <TabsTrigger value="lineage">Supplier to invoice line</TabsTrigger>
        </TabsList>
        <TabsContent value="suppliers">
          {suppliers.length ? (
            <DataQualifications label="Supplier spend" scope={scope} notices={purchaseNotices}>
              <DataTable columns={supplierColumns} data={suppliers} filterColumn="supplier" filterPlaceholder="Filter suppliers"
                initialSorting={[{ id: "lineTotal", desc: true }]} getRowId={(r) => r.supplier} />
            </DataQualifications>
          ) : <EmptyState title="No supplier spend" description="Supplier spend appears once invoice lines are enriched. This does not mean nothing was bought." />}
        </TabsContent>
        <TabsContent value="units">
          {uom.length ? (
            <DataTable columns={uomColumns} data={uom} initialSorting={[{ id: "lineTotal", desc: true }]} getRowId={(r) => r.uom ?? "(unmeasured)"} />
          ) : <EmptyState title="No line-level data" description="Unit costs appear once invoices are enriched with matching items and units." />}
        </TabsContent>
        <TabsContent value="counts">
          <ObservationList key={`${from}:${to}`} from={from} to={to} />
        </TabsContent>
        <TabsContent value="lineage">
          <InvoiceGraphView from={from} to={to} />
        </TabsContent>
      </Tabs>

      <Section title="About these figures">
        <ul className="list-disc space-y-2 pl-6 text-sm text-text-secondary">
          <li>Invoice purchases are what was bought, not what was used. Food cost against sales needs valued opening and closing stock plus complete movements{summary.data?.foodCostPercent === null ? ", which are not established yet" : ""}.</li>
          <li>Comparable unit costs need matching items and units. Missing values are shown as {EMPTY}, never as zero.</li>
          <li>Figures cover {scope}.</li>
        </ul>
      </Section>
    </div>
  );
}
