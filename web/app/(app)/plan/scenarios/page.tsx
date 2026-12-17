import { SectionCard } from "@/components/layout/section-card";
import { ScenarioWorkspace } from "@/components/plan/scenario-workspace";
import { getApi } from "@/lib/api/server";
import { loadForecastView, madeOn } from "@/lib/plan/forecast";
import { financialYearEnding, venueToday } from "@/lib/url-state/period";

export default async function PlanScenariosPage() {
  const today = venueToday();
  const view = await loadForecastView(await getApi(), financialYearEnding(today), today);
  if (view.kind !== "ok" || !view.runs.shown) {
    return (
      <SectionCard title="What if"
        status={view.kind === "denied" ? { kind: "denied", what: "the forecast scenarios start from" }
          : view.kind === "error" ? { kind: "error", what: "the forecast" }
          : { kind: "empty", message: "Scenarios start from the forecast. Update it under Forecast first." }}>
        {null}
      </SectionCard>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">What if</h2>
        <p className="text-sm text-muted-foreground">
          Starts from the forecast made {madeOn(view.runs.shown)}, for the weeks it covers.
        </p>
      </div>
      <ScenarioWorkspace weeks={view.weeks} />
    </div>
  );
}
