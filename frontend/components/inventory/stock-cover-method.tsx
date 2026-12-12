import { CalendarClock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { STOCK_COVER_MAX_HORIZON_DAYS } from "@/lib/inventory/stock-cover";

/** The always-visible horizon limit and a plain account of how stock cover is worked out. */
export function StockCoverMethod() {
  return <Alert role="note" aria-label="How stock cover is worked out">
    <CalendarClock className="size-4" aria-hidden="true" />
    <AlertTitle>Forecasts are limited to 2 weeks ({STOCK_COVER_MAX_HORIZON_DAYS} days) ahead.</AlertTitle>
    <AlertDescription>
      <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
        <li>Sizes are combined: pints, pots, jugs, glasses and other serves are converted into their stock item through Cooking the Books recipes.</li>
        <li>Items are ranked by stock volume used over the ranking window shown below.</li>
        <li>Expected on hand = latest complete stocktake + invoices since − recipe usage since. A negative figure means the evidence has a gap, not that stock is owed.</li>
        <li>Cooking the Books does not provide stock-order quantities, so open orders are shown per supplier only and are not added to expected stock.</li>
      </ul>
    </AlertDescription>
  </Alert>;
}
