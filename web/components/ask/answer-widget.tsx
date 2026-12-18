"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { BarsChart, MultiLineChart, RadialBarsChart, SeriesAreaChart, SeriesRadarChart, ShareChart } from "@/components/charts/lazy-charts";
import type { MultiLinePoint } from "@/components/charts/multi-line-chart";
import type { CategoryValue } from "@/components/charts/polar-charts";
import { categoricalSeries, PART_COLORS, type Series } from "@/components/charts/series";
import { SectionCard } from "@/components/layout/section-card";
import { MetricTile } from "@/components/metrics/metric-tile";
import { MissingValue } from "@/components/states/missing-value";
import { Notice } from "@/components/states/notice";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column } from "@/components/tables/data-table";
import { parseAskWidget, type AskWidget } from "@/lib/api/ask-schema";
import { formatValue, type Unit } from "@/lib/format";
import { chartPlan, type SeriesWidget } from "./chart-plan";

type CellValue = string | number | boolean | null;

export function widgetUnit(format: string | null | undefined): Unit | null {
  if (format === "currency") return "currency";
  if (format === "percent") return "percent";
  if (format === "number") return "count";
  return null;
}

export function widgetNumber(value: number, format: string | null | undefined): number {
  return format === "percent" ? value * 100 : value;
}

function cellText(value: CellValue, format: string | null | undefined): React.ReactNode {
  if (value === null) return <MissingValue />;
  const unit = widgetUnit(format);
  if (typeof value === "number" && unit) return formatValue(widgetNumber(value, format), unit, { cents: false });
  return String(value);
}

function seriesRows(widget: SeriesWidget, series: readonly Series[]): MultiLinePoint[] {
  return widget.series[0].points.map((point, index) => ({
    label: point.x,
    ...Object.fromEntries(widget.series.slice(0, series.length).map((item, s) => {
      const y = item.points[index]?.y ?? null;
      return [series[s].key, y === null ? null : widgetNumber(y, widget.yFormat)];
    })),
  }));
}

export function categoryParts(widget: SeriesWidget): CategoryValue[] {
  return widget.series[0].points.map((point, index) => ({
    key: `c${index}`,
    label: point.x,
    value: widgetNumber(point.y ?? 0, widget.yFormat),
    color: PART_COLORS[index % PART_COLORS.length],
  }));
}

function SeriesTable({ widget, note }: { widget: SeriesWidget; note: string }) {
  type Row = { label: string; values: (number | null)[] };
  const labels = [...new Set(widget.series.flatMap(item => item.points.map(point => point.x)))];
  const rows: Row[] = labels.map(label => ({
    label,
    values: widget.series.map(item => item.points.find(point => point.x === label)?.y ?? null),
  }));
  const columns: Column<Row>[] = [
    { id: "label", header: "Category", value: row => row.label },
    ...widget.series.map((item, s): Column<Row> => ({
      id: item.key,
      header: item.label,
      value: row => row.values[s],
      cell: row => cellText(row.values[s], widget.yFormat),
      numeric: true,
    })),
  ];
  return (
    <SectionCard title={widget.title} description={widget.description ?? undefined} flush>
      <div className="flex flex-col gap-2">
        <Notice tone="info" className="px-4 text-xs">{note}</Notice>
        <DataTable columns={columns} rows={rows} rowKey={row => row.label} caption={widget.title} density="compact" />
      </div>
    </SectionCard>
  );
}

function SeriesChart({ widget }: { widget: SeriesWidget }) {
  const plan = chartPlan(widget);
  if (plan.draw === "table") return <SeriesTable widget={widget} note={plan.note} />;
  const unit = widgetUnit(widget.yFormat) ?? "count";
  const card = { title: widget.title, description: widget.description ?? undefined, height: "sm" as const };
  if (plan.draw === "pie" || plan.draw === "donut" || plan.draw === "radial") {
    const parts = categoryParts(widget);
    const legend = parts.map(part => ({ key: part.key, label: part.label, color: part.color, style: "bar" as const }));
    return (
      <ChartCard {...card} legend={legend}>
        {plan.draw === "radial"
          ? <RadialBarsChart parts={parts} unit={unit} ariaLabel={`${widget.title}, radial chart`} />
          : <ShareChart parts={parts} unit={unit} hole={plan.draw === "donut"} ariaLabel={`${widget.title}, ${plan.draw} chart`} />}
      </ChartCard>
    );
  }
  const series = categoricalSeries(widget.series.map(item => item.label))
    .map(item => plan.draw === "bar" ? { ...item, style: "bar" as const } : item);
  const data = seriesRows(widget, series);
  return (
    <ChartCard {...card} legend={series.length > 1 ? series : undefined}>
      {plan.draw === "bar" ? <BarsChart data={data} series={series} unit={unit} stacked={plan.stacked} horizontal={plan.horizontal} ariaLabel={widget.title} />
        : plan.draw === "area" ? <SeriesAreaChart data={data} series={series} unit={unit} stacked={plan.stacked} ariaLabel={widget.title} />
        : plan.draw === "radar" ? <SeriesRadarChart data={data} series={series} unit={unit} ariaLabel={widget.title} />
        : <MultiLineChart data={data} series={series} unit={unit} ariaLabel={widget.title} />}
    </ChartCard>
  );
}

function TableWidget({ widget }: { widget: Extract<AskWidget, { type: "table" }> }) {
  const columns: Column<Record<string, CellValue>>[] = widget.columns.map((column, index) => ({
    id: column.key,
    header: column.label,
    value: row => {
      const value = row[column.key];
      return typeof value === "boolean" ? String(value) : value;
    },
    cell: row => cellText(row[column.key] ?? null, column.format),
    numeric: index > 0 && widgetUnit(column.format) !== null,
  }));
  return (
    <SectionCard title={widget.title} description={widget.description ?? undefined} flush>
      <DataTable columns={columns} rows={widget.rows} rowKey={row => widget.rows.indexOf(row).toString()} caption={widget.title} density="compact" />
    </SectionCard>
  );
}

function RankedWidget({ widget }: { widget: Extract<AskWidget, { type: "ranked-list" }> }) {
  type Item = (typeof widget.items)[number];
  const columns: Column<Item>[] = [
    { id: "label", header: "Item", value: item => item.label, cell: item => (
      <span className="inline-flex flex-wrap items-center gap-2">
        {item.label}
        {item.badge ? <StatusBadge status="conflict" label={item.badge.charAt(0).toUpperCase() + item.badge.slice(1)} /> : null}
      </span>
    ) },
    { id: "primary", header: "Value", value: item => item.primary ?? null, cell: item => item.primary ?? <MissingValue />, numeric: true, sortable: false },
    ...(widget.items.some(item => item.secondary) ? [{ id: "secondary", header: "Detail", value: (item: Item) => item.secondary ?? null, numeric: true, sortable: false }] : []),
  ];
  return (
    <SectionCard title={widget.title} description={widget.description ?? undefined} flush>
      <DataTable columns={columns} rows={widget.items} rowKey={item => item.label} caption={widget.title} density="compact" />
    </SectionCard>
  );
}

export function AnswerWidget({ value }: { value: unknown }) {
  const widget = parseAskWidget(value);
  if (!widget) return <Notice tone="caution">A chart or table in this answer couldn&apos;t be shown.</Notice>;
  switch (widget.type) {
    case "stat": {
      const unit = widgetUnit(widget.format) ?? "count";
      return (
        <MetricTile label={widget.title} unit={unit} polarity="neutral" size="sm"
          figure={widget.value === null ? { kind: "missing", reason: "No data for this figure" } : { kind: "value", value: widgetNumber(widget.value, widget.format) }}
          note={widget.hint ?? undefined} />
      );
    }
    case "chart":
    case "time-series":
    case "bar-chart":
      return <SeriesChart widget={widget} />;
    case "table":
      return <TableWidget widget={widget} />;
    case "ranked-list":
      return <RankedWidget widget={widget} />;
  }
}
