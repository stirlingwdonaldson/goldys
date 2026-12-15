"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import { useInvestigationUrl, investigationRange } from "@/lib/use-investigation-url";
import type { WastageLine } from "@/lib/api";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { LoadingState } from "@/components/states/loading-state";
import { QueryRegion } from "@/components/states/query-region";
import { EmptyState } from "@/components/states/empty-state";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { StatCard } from "@/components/data-display/stat-card";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TimeRangeSelector, defaultRange } from "@/components/ui/time-range-selector";
import { isWastageView, previousRange, quantityLabel, WastageExplorer, WastageLineTable, wastageSummaryLine, type WastageItemRef } from "@/components/inventory/wastage-explorer";
import { formatCurrency, formatDay, formatNumber } from "@/lib/format";
import { groupWastage, missingHint } from "@/lib/inventory/stock-wastage";

export default function WastagePage() {
  return <Suspense fallback={<LoadingState rows={4} />}><Wastage /></Suspense>;
}

function Wastage() {
  const api = useApi();
  const { params, update, openPanel, closePanel, restoreFocus } = useInvestigationUrl();
  const range = investigationRange(params, defaultRange());
  const viewParam = params.get("view");
  const view = isWastageView(viewParam) ? viewParam : "items";
  const recordParam = Number(params.get("record"));
  const record = Number.isInteger(recordParam) && recordParam > 0 ? recordParam : null;
  const itemName = params.get("item")?.slice(0, 512) || null;
  const item: WastageItemRef | null = itemName ? { name: itemName, unit: params.get("unit") || null } : null;
  const query = useQuery({ queryKey: ["getWastage", range.from, range.to], queryFn: ({ signal }) => api.getWastage(range.from, range.to, { signal }) });
  const lines = query.data?.lines ?? [];
  const before = previousRange(range.from, range.to);
  const previous = useQuery({ queryKey: ["getWastage", before.from, before.to], queryFn: ({ signal }) => api.getWastage(before.from, before.to, { signal }) });

  function openItem(ref: WastageItemRef) {
    openPanel("item", ref.name, { view, ...range, record: "", unit: ref.unit ?? "" });
  }
  function openRecord(id: number) { openPanel("record", String(id), { view, ...range, item: "", unit: "" }); }
  function close() { closePanel(item ? "item" : "record"); }

  return <div className="flex flex-col gap-8">
    <PageHeader title="Wastage" description="How much did we throw out, and why? As recorded in Cooking the Books."
      actions={<TimeRangeSelector value={range} onChange={value => update({ ...value })} />} />
    <QueryRegion query={query} subject="wastage">
      {query.data ? <DataQualifications label="Wastage" scope={`${formatDay(range.from)} to ${formatDay(range.to)}`} notices={query.data.notices}>
        {lines.length === 0
          ? <EmptyState title="No waste recorded in this range"
              description="Nothing was entered in Cooking the Books for these dates. That does not mean nothing was wasted. Try a longer range, or check that the source is collecting."
              action={<Button asChild variant="outline"><Link href="/data-health">Check source collection</Link></Button>} />
          : <WastageExplorer lines={lines} previous={previous.data?.lines ?? null} from={range.from} to={range.to} view={view}
              onViewChange={value => update({ view: value })} onOpenItem={openItem} onOpenRecord={openRecord} />}
      </DataQualifications> : null}
    </QueryRegion>

    <Sheet open={record !== null || item !== null} onOpenChange={open => { if (!open) close(); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-4xl" onCloseAutoFocus={event => restoreFocus(event)}>
        {item ? <ItemDetail item={item} lines={lines.filter(l => l.productName === item.name && (l.unit ?? null) === item.unit)} onOpenRecord={openRecord} loading={query.isPending} />
          : record !== null ? <RecordDetail record={record} lines={lines.filter(l => l.wastageRecordId === record)} loading={query.isPending} from={range.from} to={range.to} onOpenItem={openItem} /> : null}
      </SheetContent>
    </Sheet>
  </div>;
}

function ItemDetail({ item, lines, loading, onOpenRecord }: { item: WastageItemRef; lines: WastageLine[]; loading: boolean; onOpenRecord: (id: number) => void }) {
  const summary = wastageSummaryLine(lines);
  const reasons = groupWastage(lines, "reason");
  const quantity = groupWastage(lines, "item")[0];
  return <>
    <SheetHeader><SheetTitle>{item.name}</SheetTitle>
      <SheetDescription>Every time this item was recorded as waste{item.unit ? ` (in ${item.unit})` : ""} in the selected range.</SheetDescription></SheetHeader>
    <div className="flex flex-col gap-4 p-4">
      {loading ? <LoadingState rows={3} /> : lines.length === 0
        ? <EmptyState title="Not wasted in this range" description="This item has no waste lines for the selected dates. Widen the range on the page to see older records." />
        : <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Value" value={formatCurrency(summary.value)} hint={missingHint(summary.missing, "cost")} />
            <StatCard label="Times wasted" value={formatNumber(lines.length)} hint={`${summary.first} to ${summary.last}`} />
            <StatCard label="Quantity" value={quantityLabel(quantity?.quantity ?? null, quantity?.unit ?? null)} hint="Source units, not converted" />
          </div>
          <Section title="Reasons">
            <ul className="flex flex-col gap-2 text-sm">
              {reasons.map(r => <li key={r.key} className="flex justify-between gap-4"><span>{r.label}</span><span className="tabular-nums text-muted-foreground">{r.lines} {r.lines === 1 ? "time" : "times"}, {formatCurrency(r.value)}</span></li>)}
            </ul>
          </Section>
          <Section title="Waste lines"><WastageLineTable lines={lines} onOpenRecord={onOpenRecord} /></Section>
        </>}
    </div>
  </>;
}

function RecordDetail({ record, lines, loading, from, to, onOpenItem }: { record: number; lines: WastageLine[]; loading: boolean; from: string; to: string; onOpenItem: (item: WastageItemRef) => void }) {
  const summary = wastageSummaryLine(lines);
  return <>
    <SheetHeader><SheetTitle>Wastage record #{record}</SheetTitle>
      <SheetDescription>{lines.length ? `Recorded ${summary.last} in Cooking the Books.` : `Record lines within ${from} to ${to}.`}</SheetDescription></SheetHeader>
    <div className="flex flex-col gap-4 p-4">
      {loading ? <LoadingState rows={3} /> : lines.length === 0
        ? <EmptyState title="Record not in this range" description="This record has no lines in the selected dates. Widen the range on the page to find it." />
        : <>
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard label="Value" value={formatCurrency(summary.value)} hint={missingHint(summary.missing, "cost")} />
            <StatCard label="Lines" value={formatNumber(lines.length)} />
          </div>
          <WastageLineTable lines={lines} onOpenItem={onOpenItem} showRecord={false} />
        </>}
    </div>
  </>;
}
