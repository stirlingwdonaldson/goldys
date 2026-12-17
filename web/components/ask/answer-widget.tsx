"use client";

import { ChartCard } from "@/components/charts/chart-card";
import { MultiLineChart, type MultiLinePoint } from "@/components/charts/multi-line-chart";
import { SectionCard } from "@/components/layout/section-card";
import { categoricalSeries } from "@/components/charts/series";
import { StackedBarsChart } from "@/components/charts/stacked-bars-chart";
import { MetricTile } from "@/components/metrics/metric-tile";
import { MissingValue } from "@/components/states/missing-value";
import { Notice } from "@/components/states/notice";
import { DataTable, type Column } from "@/components/tables/data-table";
import { parseAskWidget, type AskWidget } from "@/lib/api/ask-schema";
import { formatValue, type Unit } from "@/lib/format";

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

type SeriesWidget = Extract<AskWidget, { series: unknown }>;

function SeriesChart({ widget }: { widget: SeriesWidget }) {
  const unit = widgetUnit(widget.yFormat) ?? "count";
  const series = categoricalSeries(widget.series.map(item => item.label));
  const data: MultiLinePoint[] = widget.series[0].points.map((point, index) => ({
    label: point.x,
    ...Object.fromEntries(widget.series.slice(0, series.length).map((item, s) => {
      const y = item.points[index]?.y ?? null;
      return [series[s].key, y === null ? null : widgetNumber(y, widget.yFormat)];
    })),
  }));
  const bars = widget.type === "bar-chart" || (widget.type === "chart" && widget.kind === "BAR");
  return (
    <ChartCard title={widget.title} description={widget.description ?? undefined} legend={series.length > 1 ? series : undefined} height="sm">
      {bars
        ? <StackedBarsChart data={data} series={series} unit={unit} ariaLabel={widget.title} />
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
    { id: "label", header: "Item", value: item => item.label },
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
