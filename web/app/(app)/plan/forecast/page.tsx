import type { SearchParams } from "nuqs/server";
import { ForecastNotices } from "@/components/plan/forecast-notices";
import { ForecastUpdate } from "@/components/plan/forecast-update";
import { ForecastView } from "@/components/plan/forecast-view";
import { SectionCard } from "@/components/layout/section-card";
import { getApi } from "@/lib/api/server";
import { loadForecastView, madeOn } from "@/lib/plan/forecast";
import { FORECAST_RESULT_KEY, loadForecastResult, loadUrlState, withUrlState } from "@/lib/url-state/parsers";
import { financialYearEnding, formatDay, venueToday } from "@/lib/url-state/period";

export default async function PlanForecastPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const state = loadUrlState(params);
  const result = loadForecastResult(params)[FORECAST_RESULT_KEY];
  const today = venueToday();
  const endYear = financialYearEnding(today);
  const view = await loadForecastView(await getApi(), endYear, today);
  const returnPath = withUrlState("/plan/forecast", state);
  const title = `Rest of FY ${endYear - 1}/${String(endYear).slice(2)}`;
  if (view.kind !== "ok") {
    return (
      <SectionCard title={title} status={view.kind === "denied" ? { kind: "denied", what: "the forecast" } : { kind: "error", what: "the forecast" }}>
        {null}
      </SectionCard>
    );
  }
  const shown = view.runs.shown;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">
            {shown
              ? `Made ${madeOn(shown)} from sales up to ${formatDay(shown.historyTo, false)}. Starts next week; this week is on Home.`
              : "No forecast has been made yet."}
          </p>
        </div>
        <ForecastUpdate returnPath={returnPath} pending={view.runs.pending !== null} />
      </div>
      <ForecastNotices runs={view.runs} result={result} />
      {shown ? <ForecastView weeks={view.weeks} coveredTo={view.coveredTo} /> : (
        <SectionCard title="No forecast yet" status={{ kind: "empty", message: "Update the forecast to see the coming weeks against target." }}>{null}</SectionCard>
      )}
    </div>
  );
}
