import { MultiLineChart } from "@/components/charts/lazy-charts";
import type { MultiLinePoint } from "@/components/charts/multi-line-chart";
import { categoricalSeries, type Series } from "@/components/charts/series";
import { TabbedCard } from "@/components/layout/tabbed-card";
import type { SectionStatus } from "@/components/states/section-status";
import type { LabourWeek } from "@/lib/labour/labour";
import { formatDay } from "@/lib/url-state/period";

type Key = "labourPercent" | "wages" | "rosteredWages" | "workedHours" | "rosteredHours";

function lines(weeks: readonly LabourWeek[], keys: readonly Key[], labels: readonly string[]): { data: MultiLinePoint[]; series: Series[] } {
  const series = categoricalSeries(labels);
  return {
    series,
    data: weeks.map(week => ({ label: formatDay(week.week, false), ...Object.fromEntries(series.map((item, index) => [item.key, week[keys[index]]])) })),
  };
}

function hasAny(weeks: readonly LabourWeek[], keys: readonly Key[]): boolean {
  return weeks.some(week => keys.some(key => week[key] !== null));
}

export function LabourTrend({ weeks, from, status }: {
  weeks: readonly LabourWeek[];
  from: string;
  status: SectionStatus;
}) {
  const percent = lines(weeks, ["labourPercent"], ["Labour %"]);
  const wages = lines(weeks, ["wages", "rosteredWages"], ["Recorded wages", "Rostered wages"]);
  const hours = lines(weeks, ["workedHours", "rosteredHours"], ["Worked", "Rostered"]);
  const since = `Finished weeks from ${formatDay(from, false)}.`;
  const pendingWeeks = weeks.filter(week => week.unapprovedShifts > 0).map(week => formatDay(week.week, false));
  const pending = pendingWeeks.length
    ? ` ${pendingWeeks.length === 1 ? `The week of ${pendingWeeks[0]} has` : `${pendingWeeks.length} weeks have`} shifts awaiting approval, so may change.`
    : "";
  const viewStatus = (keys: readonly Key[], empty: string): SectionStatus =>
    status.kind !== "ready" ? status
      : hasAny(weeks, keys) ? status : { kind: "empty", message: empty };
  return (
    <TabbedCard title="Labour by week" viewKey="trend" views={[
      {
        value: "percent", label: "Labour %", chart: true, description: `Wages as a share of net sales. ${since}${pending}`,
        legend: percent.series, status: viewStatus(["labourPercent"], "No week has both wages and sales"),
        content: <MultiLineChart data={percent.data} series={percent.series} unit="percent" ariaLabel={`Labour % by week. ${since}`} />,
      },
      {
        value: "wages", label: "Wages", chart: true, description: `Recorded against rostered, before super. ${since}${pending}`,
        legend: wages.series, status: viewStatus(["wages", "rosteredWages"], "No wages recorded in these weeks"),
        content: <MultiLineChart data={wages.data} series={wages.series} unit="currency" ariaLabel={`Recorded and rostered wages by week. ${since}`} />,
      },
      {
        value: "hours", label: "Hours", chart: true, description: `Worked against rostered. ${since}${pending}`,
        legend: hours.series, status: viewStatus(["workedHours", "rosteredHours"], "No hours recorded in these weeks"),
        content: <MultiLineChart data={hours.data} series={hours.series} unit="hours" ariaLabel={`Worked and rostered hours by week. ${since}`} />,
      },
    ]} />
  );
}
