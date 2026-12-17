import type { SearchParams } from "nuqs/server";
import { SectionCard } from "@/components/layout/section-card";
import { FillFromRule } from "@/components/plan/fill-from-rule";
import { TargetGrid } from "@/components/plan/target-grid";
import { TargetsNotice } from "@/components/plan/targets-notice";
import { getApi } from "@/lib/api/server";
import { fyMondays, loadTargetGrid, PENDING_TARGET_ROWS } from "@/lib/plan/targets";
import { loadTargetsResult, loadUrlState, TARGETS_RESULT_KEY, withUrlState } from "@/lib/url-state/parsers";
import { financialYearEnding, periodRange, venueToday, weekOf } from "@/lib/url-state/period";

export default async function PlanTargetsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const state = loadUrlState(params);
  const result = loadTargetsResult(params)[TARGETS_RESULT_KEY];
  const today = venueToday();
  const endYear = state.period?.grain === "fy"
    ? state.period.endYear
    : financialYearEnding(state.period ? periodRange(state.period).start : today);
  const loaded = await loadTargetGrid(await getApi(), endYear);
  const weeks = fyMondays(endYear);
  const thisWeek = weekOf(today).start;
  const currentWeek = weeks.includes(thisWeek) ? thisWeek : null;
  const returnPath = withUrlState("/plan/targets", state);
  return (
    <SectionCard
      title={`Weekly targets, FY ${endYear - 1}/${String(endYear).slice(2)}`}
      description="Grey values carry forward from an earlier week. Select a week to change it."
      action={loaded.kind === "ok" ? <FillFromRule weeks={weeks} initialFrom={currentWeek ?? weeks[0]} returnPath={returnPath} /> : undefined}
      status={loaded.kind === "denied" ? { kind: "denied", what: "targets" } : loaded.kind === "error" ? { kind: "error", what: "targets" } : undefined}
      flush>
      {loaded.kind === "ok" ? (
        <div className="flex flex-col gap-3">
          <TargetsNotice result={result} className="px-6" />
          <TargetGrid grid={loaded.grid} pending={PENDING_TARGET_ROWS} currentWeek={currentWeek} returnPath={returnPath} />
        </div>
      ) : null}
    </SectionCard>
  );
}
