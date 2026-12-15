"use client";

import { Suspense } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useApi } from "@/lib/demo-mode";
import { useInvestigationUrl } from "@/lib/use-investigation-url";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { LoadingState } from "@/components/states/loading-state";
import { QueryRegion } from "@/components/states/query-region";
import { EmptyState } from "@/components/states/empty-state";
import { StatCard } from "@/components/data-display/stat-card";
import { Button } from "@/components/ui/button";
import { OptionSelect } from "@/components/ui/option-select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StockCoverMethod } from "@/components/inventory/stock-cover-method";
import { StockCoverTable } from "@/components/inventory/stock-cover-table";
import { StockCoverDetail } from "@/components/inventory/stock-cover-detail";
import { StockRunOutList, runOuts } from "@/components/inventory/stock-cover-runout";
import { AttentionCallout } from "@/components/data-display/attention-callout";
import type { StockCoverItem } from "@/lib/api";
import { EMPTY, formatDay, formatNumber } from "@/lib/format";
import { HORIZON_OPTIONS, parseHorizon } from "@/lib/inventory/stock-cover";

export default function StockCoverPage() {
  return <Suspense fallback={<LoadingState rows={4} />}><StockCover /></Suspense>;
}

function StockCover() {
  const api = useApi();
  const { params, update, openPanel, closePanel, restoreFocus } = useInvestigationUrl();
  const horizon = parseHorizon(params.get("horizon"));
  const selected = params.get("item")?.slice(0, 128) || null;
  const query = useQuery({ placeholderData: keepPreviousData, queryKey: ["getTopItemStockCover", horizon], queryFn: ({ signal }) => api.getTopItemStockCover(horizon, { signal }) });
  const data = query.data;
  const items = data?.items ?? [];
  const open = items.find(i => i.stockCode === selected) ?? null;

  const rows = runOuts(items);
  const beforeDelivery = rows.filter(row => row.beforeDelivery).length;
  const covered = items.filter(item => item.status === "OK").length;
  const unchecked = items.filter(item => item.status === "NO_COUNT" || item.status === "NO_FORECAST").length;
  const days = data ? `${data.horizonDays} ${data.horizonDays === 1 ? "day" : "days"}` : "";
  const openItem = (item: StockCoverItem) => openPanel("item", item.stockCode, { horizon: String(horizon) });

  return <div className="flex flex-col gap-8">
    <PageHeader title="Stock cover"
      description="Which of the stock we use most will run out before the next delivery?"
      actions={<>
        <OptionSelect label="Look ahead" value={String(horizon)} options={HORIZON_OPTIONS} onChange={value => update({ horizon: value, item: null })} />
        <Button asChild variant="ghost" className="self-end"><Link href="/stocktakes">Stocktakes</Link></Button>
      </>} />
    <QueryRegion query={query} subject="stock cover">
      {data ? <div className="flex flex-col gap-8">
        {!data.stocktakeDate ? <AttentionCallout title="No complete stocktake to start from" action={{ href: "/stocktakes", label: "Open stocktakes" }}>
          Stock on hand is unknown until a complete stocktake is recorded in Cooking the Books, so run-out dates cannot be worked out.
        </AttentionCallout> : !data.modelVersion ? <AttentionCallout title="No usage forecast this time" action={{ href: "/data-health", label: "Check data health" }}>
          The forecast model was unavailable, so no item can be checked for running out.
        </AttentionCallout> : null}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Run out before the next delivery" value={formatNumber(beforeDelivery)}
            hint={rows.length > beforeDelivery ? `${rows.length - beforeDelivery} more still short after a delivery` : `Of ${items.length} items, next ${days}`} />
          <StatCard label="Covered" value={formatNumber(covered)} hint={`Enough stock for all ${days}`} />
          <StatCard label="Can't be checked" value={formatNumber(unchecked)} hint={unchecked ? "Not in the latest count, or no forecast" : "Every item could be checked"} />
          <StatCard label="Last complete stocktake" value={data.stocktakeDate ? formatDay(data.stocktakeDate) : EMPTY}
            hint={data.stocktakeDate ? `Stocktake #${data.stocktakeId ?? EMPTY}; stock on hand counts from here` : "None: stock on hand is unknown"} />
        </div>
        {items.length === 0
          ? <EmptyState title="No stock items to forecast"
              description="No purchased stock item had recipe usage in the ranking window. Check that Cooking the Books stocktakes, invoices and recipes are collecting."
              action={<Button asChild variant="outline"><Link href="/data-health">Check source collection</Link></Button>} />
          : <>
            <Section card title={rows.length ? `${formatNumber(rows.length)} ${rows.length === 1 ? "item runs" : "items run"} short in the next ${days}` : `Nothing runs short in the next ${days}`}
              description={rows.length ? `Soonest first, from ${formatDay(data.asOf)}. Open an item for its day-by-day forecast.` : unchecked ? `${unchecked} ${unchecked === 1 ? "item" : "items"} could not be checked; see the table below.` : "Expected stock covers the forecast for every item."}>
              {rows.length ? <StockRunOutList rows={rows} horizonDays={data.horizonDays} onOpen={openItem} /> : null}
            </Section>
            <Section title="All top items" description="Our most-used stock, ranked by volume. Select a row for its day-by-day forecast.">
              <StockCoverTable items={items} horizonDays={data.horizonDays} onOpen={openItem} />
            </Section>
          </>}
        <StockCoverMethod data={data} />
      </div> : null}
    </QueryRegion>

    <Sheet open={selected !== null} onOpenChange={isOpen => { if (!isOpen) closePanel("item"); }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-4xl" onCloseAutoFocus={event => restoreFocus(event)}>
        <SheetHeader>
          <SheetTitle>{open ? open.description : `Stock item ${selected ?? ""}`}</SheetTitle>
          <SheetDescription>{data ? `Day by day for ${data.horizonDays} ${data.horizonDays === 1 ? "day" : "days"} from ${formatDay(data.asOf)}. Quantities in packs.` : "Day-by-day stock cover."}</SheetDescription>
        </SheetHeader>
        {open && data ? <StockCoverDetail item={open} horizonDays={data.horizonDays} stocktakeDate={data.stocktakeDate} />
          : query.isPending ? <LoadingState rows={3} />
          : <div className="p-4"><EmptyState title="Item not in the top items" description="This stock item is not in the current top-item list. Close this panel to see the items that are." /></div>}
      </SheetContent>
    </Sheet>
  </div>;
}
