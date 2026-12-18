"use client";

import { SectionCard } from "@/components/layout/section-card";
import { MissingValue } from "@/components/states/missing-value";
import { DataTable, type Column } from "@/components/tables/data-table";
import { formatValue } from "@/lib/format";
import { forecastDrivers, type DayForecast } from "@/lib/plan/forecast";
import { dayLabel } from "@/lib/url-state/period";
import { ForecastDrivers } from "./forecast-drivers";

const NOT_COVERED = "Not covered by the latest forecast";

function figure(row: DayForecast, value: number | null | undefined, unit: "currency" | "count", reason?: string) {
  if (!row.forecast) return <MissingValue reason={NOT_COVERED} />;
  return value === null || value === undefined ? <MissingValue reason={reason} /> : formatValue(value, unit);
}

const COLUMNS: Column<DayForecast>[] = [
  { id: "date", header: "Day", value: row => row.date, cell: row => dayLabel(row.date) },
  {
    id: "median", header: "Net sales", numeric: true, value: row => row.forecast?.median ?? null,
    cell: row => row.forecast ? figure(row, row.forecast.median, "currency") : <span className="text-muted-foreground">Not covered</span>,
  },
  {
    id: "range", header: "Likely range", numeric: true, sortable: false, value: row => row.forecast?.p10 ?? null,
    cell: row => row.forecast && row.forecast.p10 !== null && row.forecast.p90 !== null
      ? `${formatValue(row.forecast.p10, "currency")} to ${formatValue(row.forecast.p90, "currency")}`
      : <MissingValue reason={row.forecast ? "No range for this day" : NOT_COVERED} />,
  },
  { id: "food", header: "Food", numeric: true, value: row => row.forecast?.food ?? null, cell: row => figure(row, row.forecast?.food, "currency") },
  { id: "bev", header: "Bev", numeric: true, value: row => row.forecast?.bev ?? null, cell: row => figure(row, row.forecast?.bev, "currency") },
  {
    id: "booked", header: "Booked covers", numeric: true, value: row => row.forecast?.observedBookedCovers ?? null,
    cell: row => figure(row, row.forecast?.observedBookedCovers, "count", "No bookings recorded when the forecast was made"),
  },
  {
    id: "expected", header: "Expected final covers", numeric: true, value: row => row.forecast?.bookedCovers ?? null,
    cell: row => figure(row, row.forecast?.bookedCovers, "count", "No covers estimate for this day"),
  },
  {
    id: "drivers", header: "Drivers", sortable: false, value: () => null,
    cell: row => row.forecast ? <ForecastDrivers drivers={forecastDrivers(row.forecast)} /> : <MissingValue reason={NOT_COVERED} />,
  },
];

export function ForecastDays({ days, madeOn }: { days: readonly DayForecast[]; madeOn: string }) {
  return (
    <SectionCard title={`Next ${days.length} days`} description={`Booked covers as at ${madeOn}, when the forecast was made.`} flush>
      <DataTable columns={COLUMNS} rows={days} rowKey={row => row.date} caption={`Forecast by day for the next ${days.length} days`} density="compact" />
    </SectionCard>
  );
}
