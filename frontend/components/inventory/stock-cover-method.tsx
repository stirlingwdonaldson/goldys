import type { StockCoverForecast } from "@/lib/api";
import { Section } from "@/components/layout/section";
import { formatShortDay } from "@/lib/format";
import { STOCK_COVER_MAX_HORIZON_DAYS } from "@/lib/inventory/stock-cover";

/** Fine print for stock cover: how the figures are worked out, and the forecast's own notes. */
export function StockCoverMethod({ data }: { data?: Pick<StockCoverForecast, "rankingFrom" | "rankingTo" | "modelVersion" | "notices"> }) {
  return <Section title="How stock cover is worked out">
    <div role="note" aria-label="How stock cover is worked out" className="flex flex-col gap-2 text-sm text-text-secondary">
      <p className="text-text-primary">Forecasts are limited to 2 weeks ({STOCK_COVER_MAX_HORIZON_DAYS} days) ahead.</p>
      <ul className="list-disc space-y-2 pl-6">
        <li>Sizes are combined: pints, pots, jugs, glasses and other serves are converted into their stock item through Cooking the Books recipes.</li>
        <li>{data ? `Items are the ones we used most by volume from ${formatShortDay(data.rankingFrom)} to ${formatShortDay(data.rankingTo)}.` : "Items are ranked by stock volume used over the ranking window."}</li>
        <li>Expected on hand = latest complete stocktake + invoices since − recipe usage since. A negative figure means the evidence has a gap, not that stock is owed.</li>
        <li>Cooking the Books does not provide stock-order quantities, so open orders are shown per supplier only and are not added to expected stock.</li>
        <li>Quantities are in packs (kegs, bottles, cartons), the unit stock is counted and invoiced in. For a 50 l keg, 1 pack is 50 l.</li>
        {data ? <li>{data.modelVersion ? `Daily usage forecast by model ${data.modelVersion}.` : "No usage forecast model was available, so no forecasts could be produced."}</li> : null}
      </ul>
      {data?.notices.length ? <>
        <p className="mt-2 text-text-primary">Notes on this forecast</p>
        <ul role="status" className="list-disc space-y-2 pl-6">{data.notices.map(notice => <li key={notice}>{notice}</li>)}</ul>
      </> : null}
    </div>
  </Section>;
}
