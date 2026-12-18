"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { SERIES } from "@/components/charts/series";
import { TrendChart } from "@/components/charts/lazy-charts";
import type { TrendPoint } from "@/components/charts/trend-chart";
import type { SectionStatus } from "@/components/states/section-status";
import type { GuestDay, GuestWeek } from "@/lib/guests/guests";
import { dayLabel, formatDay } from "@/lib/url-state/period";

const LABELS = { actual: "Booked covers" };

function legendOf(data: readonly TrendPoint[]) {
  return [{ ...SERIES.actual, label: LABELS.actual }, SERIES.lastYear].filter(series => data.some(point => point[series.key as keyof TrendPoint] != null));
}

export function BookedCoversTrend({ weeks, from, status }: { weeks: readonly GuestWeek[]; from: string; status: SectionStatus }) {
  const data: TrendPoint[] = weeks.map(week => ({ label: formatDay(week.week, false), actual: week.booked, lastYear: week.lastYear }));
  const gaps = data.some(point => point.actual === null) && data.some(point => point.actual !== null);
  const description = `Booked covers each week from ${formatDay(from, false)}, against the same weeks last year.${gaps ? " A gap is a week with a day missing from OpenTable." : ""}`;
  const ready = status.kind !== "ready" || data.some(point => point.actual !== null)
    ? status : { kind: "empty" as const, message: "No bookings from OpenTable in these weeks" };
  const legend = legendOf(data);
  return (
    <ChartCard title="Booked covers by week" description={description} height="lg" legend={legend.length > 1 ? legend : undefined} status={ready}>
      <TrendChart data={data} unit="count" labels={LABELS} ariaLabel={`Booked covers by week. ${description}`} />
    </ChartCard>
  );
}

export function BookedCoversByDay({ days, today, status }: { days: readonly GuestDay[]; today: string; status: SectionStatus }) {
  const data: TrendPoint[] = days.map(day => ({ label: dayLabel(day.date), actual: day.bookedCovers, lastYear: day.bookedCoversLastYear }));
  const ahead = days.some(day => day.date >= today);
  const legend = legendOf(data);
  const ready = status.kind !== "ready" || data.some(point => point.actual !== null)
    ? status : { kind: "empty" as const, message: "No bookings in this period" };
  return (
    <ChartCard title="Booked covers by day" description={ahead ? "Days ahead show what's booked so far." : undefined}
      legend={legend.length > 1 ? legend : undefined} status={ready}>
      <TrendChart data={data} unit="count" labels={LABELS} ariaLabel="Booked covers each day against the same weekday last year" />
    </ChartCard>
  );
}
