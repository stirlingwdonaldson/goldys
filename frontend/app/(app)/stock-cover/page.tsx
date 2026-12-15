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
import { EMPTY, formatDay, formatNumber, formatShortDay } from "@/lib/format";
import { HORIZON_OPTIONS, parseHorizon, shortfallCount, isShortfall } from "@/lib/inventory/stock-cover";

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
  const shortfalls = shortfallCount(items);
  const shortfallsOnly = params.get("cover") === "shortfalls";

  return <div className="flex flex-col gap-6">
    <PageHeader title="Top item stock cover"
      description="Will the stock you use most last? Daily usage forecasts for the top purchased stock items, against stock expected on hand."
      actions={<>
        <OptionSelect label="Forecast horizon" value={String(horizon)} options={HORIZON_OPTIONS} onChange={value => update({ horizon: value, item: null })} />
        <Button asChild variant="outline" className="self-end"><Link href="/stocktakes">Stocktakes</Link></Button>
      </>} />
    <StockCoverMethod />
    <QueryRegion query={query} subject="stock cover">
      {data ? <div className="flex flex-col gap-6">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Shortfalls" value={formatNumber(shortfalls)} action={{ label: "Review stock shortfalls", onClick: () => { update({ cover: "shortfalls" }, "push"); requestAnimationFrame(() => document.getElementById("stock-cover-results")?.focus()); }, selected: shortfallsOnly }}
            hint={`Of ${items.length} items within ${data.horizonDays} ${data.horizonDays === 1 ? "day" : "days"} from ${formatDay(data.asOf)}`} />
          <StatCard action={{ label: "Inspect stocktakes", href: "/stocktakes" }} label="Latest complete stocktake" value={data.stocktakeDate ? formatDay(data.stocktakeDate) : EMPTY}
            hint={data.stocktakeDate ? `Stocktake #${data.stocktakeId ?? EMPTY}; expected on hand starts here` : "No complete stocktake: stock on hand is unknown"} />
          <StatCard label="Ranking window" value={`${formatShortDay(data.rankingFrom)} – ${formatShortDay(data.rankingTo)}`} hint="Ranked by stock volume used" />
          <StatCard label="Forecast model" value={data.modelVersion ?? "Unavailable"}
            hint={data.modelVersion ? `Daily usage, at most ${data.maxHorizonDays} days ahead` : "No usage forecasts could be produced"} />
        </div>
        {data.notices.length ? <Section title="Notes on this forecast">
          <ul role="status" className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">{data.notices.map(notice => <li key={notice}>{notice}</li>)}</ul>
        </Section> : null}
        <div id="stock-cover-results" tabIndex={-1} className="space-y-3 scroll-mt-6 outline-none">
        {shortfallsOnly ? <div className="flex items-center gap-3"><span className="text-sm">Stock shortfalls</span><Button variant="outline" onClick={() => update({ cover: null }, "push")}>Show all items</Button></div> : null}
        {items.length === 0
          ? <EmptyState title="No stock items to forecast"
              description="No purchased stock item had recipe usage in the ranking window. Check that Cooking the Books stocktakes, invoices and recipes are collecting."
              action={<Button asChild variant="outline"><Link href="/data-health">Check source collection</Link></Button>} />
          : <StockCoverTable items={shortfallsOnly ? items.filter(item => isShortfall(item.status)) : items} horizonDays={data.horizonDays} onOpen={item => openPanel("item", item.stockCode, { horizon: String(horizon) })} />}
        </div>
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
