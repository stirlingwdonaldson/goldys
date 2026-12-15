"use client";

import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Banknote, CalendarCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/data-display/stat-card";
import { FigureValue } from "@/components/data-display/figure-value";
import { Sparkline } from "@/components/data-display/sparkline";
import { PrototypeVariants } from "@/components/prototype/variant-switcher";
import { formatCurrency } from "@/lib/format";

// Template for a variant prototype. On a real page, keep the page's data fetching
// where it is and swap only the rendered subtree with <PrototypeVariants>.
// Flip with the floating bar or ←/→; the choice lives in ?variant= so it is shareable.

const DATA = {
  sales: 48210,
  labour: 14980,
  covers: null as number | null,
  spark: [4210, 3980, 5120, null, 6230, 7110, 5890, 4420, 4870, 5300, 6980, 7420],
};

export default function VariantExamplePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Week at a glance" description="Prototype: three structurally different takes on the same data."
        status={<Badge variant="neutral">Prototype</Badge>} />
      <Suspense>
        <PrototypeVariants
          variants={[
            { key: "A", name: "Card row", render: () => <CardRow /> },
            { key: "B", name: "Ledger list", render: () => <Ledger /> },
            { key: "C", name: "Hero figure", render: () => <Hero /> },
          ]}
        />
      </Suspense>
    </div>
  );
}

function CardRow() {
  return (
    <div className="grid grid-cols-3 gap-4">
      <StatCard label="Net sales" value={formatCurrency(DATA.sales)} icon={Banknote} spark={DATA.spark} />
      <StatCard label="Labour" value={formatCurrency(DATA.labour)} icon={Users} hint="31.1% of sales" />
      <StatCard label="Covers" value="—" icon={CalendarCheck} hint="No data from OpenTable" />
    </div>
  );
}

function Ledger() {
  const rows = [
    { label: "Net sales", value: DATA.sales, text: formatCurrency(DATA.sales) },
    { label: "Labour", value: DATA.labour, text: formatCurrency(DATA.labour) },
    { label: "Covers", value: DATA.covers, text: "" },
  ];
  return (
    <Section title="This week" card>
      <dl className="divide-y">
        {rows.map((r) => (
          <div key={r.label} className="flex items-baseline justify-between py-4">
            <dt className="text-ui text-muted-foreground">{r.label}</dt>
            <dd className="text-lg font-medium"><FigureValue value={r.value} text={r.text} /></dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function Hero() {
  return (
    <div className="grid grid-cols-[2fr_1fr] gap-6 rounded-lg border bg-card p-6 shadow-panel">
      <div>
        <div className="text-ui text-muted-foreground">Net sales, week to date</div>
        <div className="mt-2 text-5xl font-semibold tabular-nums tracking-tight">{formatCurrency(DATA.sales)}</div>
        <Sparkline values={DATA.spark} className="mt-4 h-12 w-72" />
      </div>
      <div className="flex flex-col justify-center gap-4 border-l pl-6 text-ui">
        <div className="flex justify-between"><span className="text-muted-foreground">Labour</span><FigureValue value={DATA.labour} text={formatCurrency(DATA.labour)} /></div>
        <div className="flex justify-between"><span className="text-muted-foreground">Covers</span><FigureValue value={DATA.covers} text="" missing="no data from OpenTable" /></div>
      </div>
    </div>
  );
}
