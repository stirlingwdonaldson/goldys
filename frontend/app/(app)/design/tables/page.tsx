"use client";

import { Suspense, useMemo, useState } from "react";
import { notFound } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/data-table/data-table";
import { currencyColumn, numberColumn } from "@/components/data-table/columns";
import { DataTableColumnHeader } from "@/components/data-table/data-table-column-header";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PrototypeVariants } from "@/components/prototype/variant-switcher";

// Prototype: the five table looks on one fully featured DataTable (search, a
// category filter, sorting, column visibility, row selection, row actions and
// pagination). Flip with the floating bar or ←/→; "All five" stacks them for comparison.

type Status = "ok" | "low" | "out" | "unknown";
interface StockRow {
  id: string;
  product: string;
  category: string;
  supplier: string;
  onHand: number | null;
  coverDays: number | null;
  unitCost: number;
  status: Status;
}

const PRODUCTS: [string, string, string][] = [
  ["Pint Carlton Draught", "Beer", "CUB"], ["Stone & Wood Pacific Ale", "Beer", "Lion"], ["Guinness keg", "Beer", "Diageo"],
  ["House red", "Wine", "Vinomofo"], ["Yarra Valley pinot", "Wine", "Vinomofo"], ["Prosecco", "Wine", "Dan Murphy's"],
  ["Beef brisket", "Kitchen", "Hardwick's"], ["Chicken thigh", "Kitchen", "Hardwick's"], ["Barramundi fillet", "Kitchen", "Clamms"],
  ["Potato, brushed", "Kitchen", "Fresh Pack"], ["Garlic aioli", "Kitchen", "House-made"], ["Sourdough loaf", "Kitchen", "Baker Bleu"],
  ["Tanqueray gin", "Spirits", "Diageo"], ["Jameson whiskey", "Spirits", "Pernod"], ["Coke 330ml", "Soft drinks", "Coca-Cola"],
  ["Lemon lime bitters mix", "Soft drinks", "Bickford's"], ["Napkins", "Consumables", "Bunzl"], ["Takeaway boxes", "Consumables", "Bunzl"],
];

const DATA: StockRow[] = Array.from({ length: 54 }, (_, i) => {
  const [name, category, supplier] = PRODUCTS[i % PRODUCTS.length];
  const batch = Math.floor(i / PRODUCTS.length);
  const onHand = i % 11 === 7 ? null : ((i * 37) % 90) + (i % 4 === 0 ? 0 : 4);
  const coverDays = onHand == null ? null : Math.round((onHand / (3 + (i % 5))) * 10) / 10;
  const status: Status = onHand == null ? "unknown" : onHand === 0 || coverDays! < 1 ? "out" : coverDays! < 3 ? "low" : "ok";
  return {
    id: `p${i}`,
    product: batch ? `${name} (${["Bar", "Bistro", "Cellar"][batch]})` : name,
    category, supplier, onHand, coverDays,
    unitCost: Math.round((((i * 53) % 400) / 10 + 1.5) * 100) / 100,
    status,
  };
});

const STATUS: Record<Status, { label: string; variant: "success" | "conflict" | "failed" | "missing" }> = {
  ok: { label: "Covered", variant: "success" },
  low: { label: "Running low", variant: "conflict" },
  out: { label: "Out", variant: "failed" },
  unknown: { label: "No count", variant: "missing" },
};

const COLUMNS: ColumnDef<StockRow>[] = [
  {
    accessorKey: "product",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Product" />,
    cell: ({ row }) => <span className="font-medium">{row.original.product}</span>,
    meta: { title: "Product" },
    enableHiding: false,
  },
  { accessorKey: "category", header: ({ column }) => <DataTableColumnHeader column={column} title="Category" />, meta: { title: "Category" }, filterFn: "equalsString" },
  { accessorKey: "supplier", header: ({ column }) => <DataTableColumnHeader column={column} title="Supplier" />, meta: { title: "Supplier" } },
  numberColumn<StockRow>("onHand", "On hand", r => r.onHand, 0, () => "Not counted in the last stocktake"),
  numberColumn<StockRow>("coverDays", "Days of cover", r => r.coverDays, 1, () => "Needs a count first"),
  currencyColumn<StockRow>("unitCost", "Unit cost", r => r.unitCost),
  {
    accessorKey: "status",
    header: ({ column }) => <DataTableColumnHeader column={column} title="Status" />,
    cell: ({ row }) => <Badge variant={STATUS[row.original.status].variant}>{STATUS[row.original.status].label}</Badge>,
    meta: { title: "Status" },
  },
];

const LOOKS = [
  { key: "frosted", name: "Frosted glass" },
  { key: "card", name: "Solid card" },
  { key: "zebra", name: "Zebra stripes" },
  { key: "rows", name: "Separate rows" },
  { key: "status", name: "Status-led" },
];

function StockTable({ look, pageSize = 10 }: { look: string; pageSize?: number }) {
  const [category, setCategory] = useState("all");
  const data = useMemo(() => (category === "all" ? DATA : DATA.filter(r => r.category === category)), [category]);
  return (
    <div data-tables={look}>
      <DataTable
        columns={COLUMNS}
        data={data}
        getRowId={r => r.id}
        filterColumn="product"
        filterPlaceholder="Search products"
        initialSorting={[{ id: "coverDays", desc: false }]}
        pageSize={pageSize}
        rowStatus={r => ({ ok: undefined, low: "conflict", out: "failed", unknown: "missing" })[r.status]}
        selectable
        rowActions={() => (
          <>
            <DropdownMenuItem>Open product</DropdownMenuItem>
            <DropdownMenuItem>Add to order</DropdownMenuItem>
          </>
        )}
        toolbar={
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-44" aria-label="Category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {[...new Set(PRODUCTS.map(p => p[1]))].map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        }
      />
    </div>
  );
}

function AllLooks() {
  return (
    <div className="flex flex-col gap-12">
      {LOOKS.map((l, i) => (
        <section key={l.key} className="flex min-w-0 flex-col gap-4">
          <h2 className="text-lg font-medium text-text-primary">{String.fromCharCode(65 + i)} · {l.name}</h2>
          <StockTable look={l.key} pageSize={6} />
        </section>
      ))}
    </div>
  );
}

export default function TableLooksPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Table looks"
        description="One stock table with search, a category filter, sorting, columns, selection, row actions and pages, in each look."
        status={<Badge variant="neutral">Prototype</Badge>}
      />
      <Suspense>
        <PrototypeVariants
          variants={[
            { key: "all", name: "All five", render: () => <AllLooks /> },
            ...LOOKS.map((l, i) => ({ key: String.fromCharCode(65 + i), name: l.name, render: () => <StockTable look={l.key} /> })),
          ]}
        />
      </Suspense>
    </div>
  );
}
