import { Notice } from "@/components/states/notice";
import { isStale, madeOn, type ForecastRuns } from "@/lib/plan/forecast";
import type { ForecastResult } from "@/lib/url-state/parsers";
import { formatDay } from "@/lib/url-state/period";

const RESULTS: Record<ForecastResult, { tone: "good" | "bad"; text: string }> = {
  started: { tone: "good", text: "Forecast update started. It appears here when it's ready." },
  denied: { tone: "bad", text: "Not updated. Your account can't make forecasts." },
  failed: { tone: "bad", text: "Not updated. The server couldn't start a forecast; try again." },
};

export function ForecastNotices({ runs, result, coveredTo, reachTo, today }: {
  runs: ForecastRuns;
  result: ForecastResult | null;
  coveredTo: string | null;
  reachTo: string;
  today: string;
}) {
  const made = runs.shown ? madeOn(runs.shown) : null;
  const stale = runs.shown !== null && runs.pending === null && runs.failed === null && isStale(runs.shown, today);
  return (
    <div className="flex flex-col gap-1.5 empty:hidden">
      {result ? <Notice tone={RESULTS[result].tone}>{RESULTS[result].text}</Notice> : null}
      {runs.pending && made ? <Notice tone="info">A newer forecast is being made. This is the one from {made} until it&apos;s ready.</Notice> : null}
      {runs.failed ? (
        <Notice tone="caution">
          The latest update failed{runs.failed.errorMessage ? `: ${runs.failed.errorMessage}` : ""}.{made ? ` This is the one from ${made}.` : ""}
        </Notice>
      ) : null}
      {stale ? <Notice tone="caution">The forecast normally updates every morning, but this one is from {made}. Update it to include newer sales and bookings.</Notice> : null}
      {coveredTo && coveredTo < reachTo ? (
        <Notice tone="caution">The newest forecast only reaches {formatDay(coveredTo, false)}. Update the forecast to see the weeks ahead.</Notice>
      ) : null}
    </div>
  );
}
