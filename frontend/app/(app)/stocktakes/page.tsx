"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import { useInvestigationUrl, investigationRange } from "@/lib/use-investigation-url";
import { PageHeader } from "@/components/layout/page-header";
import { LoadingState } from "@/components/states/loading-state";
import { QueryRegion } from "@/components/states/query-region";
import { EmptyState } from "@/components/states/empty-state";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { TimeRangeSelector, presetRange } from "@/components/ui/time-range-selector";
import { StocktakeExplorer, stocktakeName } from "@/components/inventory/stocktake-explorer";
import { StocktakeDetail } from "@/components/inventory/stocktake-detail";
import { formatDay } from "@/lib/format";

function positiveId(value: string | null) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export default function StocktakesPage() {
  return <Suspense fallback={<LoadingState rows={4} />}><Stocktakes /></Suspense>;
}

function Stocktakes() {
  const api = useApi();
  const { params, update, openPanel, closePanel, restoreFocus } = useInvestigationUrl();
  const range = investigationRange(params, presetRange("year"));
  const selected = positiveId(params.get("stocktake"));
  const compare = positiveId(params.get("compare"));
  const query = useQuery({ queryKey: ["getStocktakes", range.from, range.to], queryFn: ({ signal }) => api.getStocktakes(range.from, range.to, { signal }) });
  const stocktakes = query.data?.stocktakes ?? [];
  const open = stocktakes.find(s => s.stocktakeId === selected) ?? null;

  return <div className="flex flex-col gap-8">
    <PageHeader title="Stocktakes" description="How much stock did we count, and how has it changed since the last full count?"
      actions={<>
        <TimeRangeSelector value={range} onChange={value => update({ ...value })} />
        <Button asChild variant="ghost"><Link href="/stock-cover">Stock cover</Link></Button>
      </>} />
    <QueryRegion query={query} subject="stocktakes">
      {query.data ? <DataQualifications label="Stocktakes" scope={`${formatDay(range.from)} to ${formatDay(range.to)}`} notices={query.data.notices}>
        {stocktakes.length === 0
          ? <EmptyState title="No stocktakes in this range" description="No stocktake was recorded in Cooking the Books for these dates. Try a longer range, or check that the source is collecting."
              action={<Button asChild variant="outline"><Link href="/data-health">Check source collection</Link></Button>} />
          : <StocktakeExplorer stocktakes={stocktakes} onOpen={id => openPanel("stocktake", String(id), { ...range, compare: "" })} />}
      </DataQualifications> : null}
    </QueryRegion>

    <Sheet open={selected !== null} onOpenChange={isOpen => { if (!isOpen) closePanel("stocktake"); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-5xl" onCloseAutoFocus={event => restoreFocus(event)}>
        <SheetHeader>
          <SheetTitle>{open ? stocktakeName(open) : `Stocktake #${selected}`}</SheetTitle>
          <SheetDescription>{open ? `Counted ${formatDay(open.date)}.` : "Stock on hand at the stocktake date."}</SheetDescription>
        </SheetHeader>
        {open ? <StocktakeDetail key={open.stocktakeId} stocktake={open} all={stocktakes} compareId={compare}
            onCompareChange={id => update({ compare: id === null ? null : String(id) })} />
          : query.isPending ? <LoadingState rows={3} />
          : <div className="p-4"><EmptyState title="Stocktake not in this range" description="Widen the date range on the page to find this stocktake." /></div>}
      </SheetContent>
    </Sheet>
  </div>;
}
