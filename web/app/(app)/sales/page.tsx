import { RiArrowRightLine } from "@remixicon/react";
import Link from "next/link";
import { Suspense } from "react";
import type { SearchParams } from "nuqs/server";
import { WhatMoved } from "@/components/briefing/what-moved";
import { MultiLineChart, RadarAmountChart } from "@/components/charts/lazy-charts";
import type { MultiLinePoint } from "@/components/charts/multi-line-chart";
import { RankedList, type RankedItem } from "@/components/charts/ranked-list";
import { categoricalSeries, radarSeries, type RadarPoint, type Series } from "@/components/charts/series";
import { TabbedCard } from "@/components/layout/tabbed-card";
import { SectionCard } from "@/components/layout/section-card";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { SaleSheet } from "@/components/sales/sale-sheet";
import { DeletedOrdersTable, SaleItemsTable, SalesRowsTable } from "@/components/sales/sales-tables";
import { SalesTrend } from "@/components/sales/sales-trend";
import { Await } from "@/components/states/await";
import { Notice } from "@/components/states/notice";
import { SectionStatusView, type SectionStatus } from "@/components/states/section-status";
import { UnderDevelopment } from "@/components/states/under-development";
import { RecordTabs } from "@/components/tables/record-tabs";
import { AreaPage } from "@/components/templates/area-page";
import { buttonVariants } from "@/components/ui/button";
import type { DataPage } from "@/lib/api/types";
import { formatValue } from "@/lib/format";
import { getApi } from "@/lib/api/server";
import { navItemFor } from "@/lib/nav";
import { amount, dayList, loadSales, PAGE_SIZE, SCOPE_LABEL, TREND_LINES, type DailyTrend, type CategoryShare, type Loaded, type SalesModel } from "@/lib/sales/sales";
import { loadSalesRecords, loadUrlState, withSalesState, withUrlState, type SalesTab } from "@/lib/url-state/parsers";
import { DELETED_SALE_SORTS, recordSort, SALE_ITEM_SORTS } from "@/lib/url-state/record-sort";
import { addDays, dayLabel, formatDay, venueToday, weekOf } from "@/lib/url-state/period";

const MIX_ROWS = 8;

function status<T>(loaded: Loaded<T>, what: string, empty?: (value: T) => string | null): SectionStatus {
  if (loaded.kind === "denied") return { kind: "denied", what };
  if (loaded.kind === "error") return { kind: "error", what };
  const message = empty?.(loaded.value);
  return message ? { kind: "empty", message } : { kind: "ready" };
}

function categoryItems(categories: readonly CategoryShare[]): RankedItem[] {
  const shown = categories.length > MIX_ROWS ? categories.slice(0, MIX_ROWS - 1) : categories;
  const rest = categories.slice(shown.length);
  const rows = rest.length
    ? [...shown, {
        name: `${rest.length} other categories`,
        amount: rest.reduce((sum, row) => sum + row.amount, 0),
        share: rest.reduce((sum, row) => sum + row.share, 0),
        lastYearShare: rest.some(row => row.lastYearShare === null) ? null : rest.reduce((sum, row) => sum + (row.lastYearShare ?? 0), 0),
      }]
    : shown;
  return rows.map((row, index) => ({
    muted: Boolean(rest.length) && index === rows.length - 1,
    key: row.name,
    label: row.name,
    value: row.share,
    display: formatValue(row.share, "percent"),
    detail: row.lastYearShare === null ? "No last year" : `${formatValue(row.lastYearShare, "percent")} last year`,
  }));
}

function trendLines(trend: Loaded<DailyTrend>): { data: MultiLinePoint[]; series: Series[] } {
  if (trend.kind !== "ok") return { data: [], series: [] };
  const series = categoricalSeries(trend.value.series.map(line => line.name));
  const data = trend.value.days.map((day, index) => ({
    label: dayLabel(day),
    ...Object.fromEntries(series.map((item, line) => [item.key, trend.value.series[line].values[index]])),
  }));
  return { data, series };
}

function trendStatus(trend: Loaded<DailyTrend>, what: string): SectionStatus {
  return status(trend, what, value => value.series.length ? null : "No items sold in the past week");
}

function countOf(loaded: Loaded<DataPage<unknown>>): number | null {
  return loaded.kind === "ok" ? loaded.value.total : null;
}

export default async function SalesPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, records] = await Promise.all([loadUrlState(searchParams), loadSalesRecords(searchParams)]);
  const today = venueToday();
  const period = state.period ?? weekOf(today);
  const page = Math.max(1, records.page);
  const sort = recordSort(records.tab === "deleted" ? DELETED_SALE_SORTS : SALE_ITEM_SORTS, records.sort, records.dir);
  const category = records.tab === "items" ? records.category : null;
  const sections = loadSales(await getApi(), {
    period, scope: state.scope, today, tab: records.tab, page, sale: records.record, search: records.q, category, sort,
  }).then(salesSections);
  const slot = (key: keyof Awaited<typeof sections>) => <Await promise={sections}>{section => section[key]}</Await>;

  return (
    <>
      <AreaPage
        title={navItemFor("/sales")!.label}
        verdict={slot("verdict")}
        chart={slot("chart")}
        drivers={slot("drivers")}
        outOfTarget={slot("outOfTarget")}
        table={slot("table")}
        underDevelopment={
          <UnderDevelopment title="Specials" description="Special-night counts, such as parma and steak nights." />
        }
      />
      <Suspense>{slot("sheet")}</Suspense>
    </>
  );

  function salesSections(model: SalesModel) {
    const label = SCOPE_LABEL[state.scope];
    const hrefFor = (patch: { tab?: SalesTab; page?: number }) =>
      withSalesState("/sales", { ...state, ...records, tab: records.tab, page: null, record: null, ...patch, ...(patch.tab ? { q: null, category: null, sort: null, dir: null } : {}) });
    const scopeCaveat = state.scope === "both" ? undefined : "Every category. Categories aren't marked Food or Bev yet.";
    const finished = model.window.cutoff;

    const tabs = [
      { value: "rows", label: model.rowGrain === "day" ? "Days" : "Weeks", href: hrefFor({ tab: "rows" }) },
      { value: "items", label: "Sale items", href: hrefFor({ tab: "items" }) },
      { value: "deleted", label: "Deleted orders", href: hrefFor({ tab: "deleted" }), count: model.deletedCount },
    ];

    const recordsView = (() => {
      const rows = model.records;
      if (!finished) return <SectionStatusView status={{ kind: "empty", message: "No trading day in this period has finished yet" }} />;
      if (rows.tab === "rows") {
        const empty = status(model.rows, "sales", list => list.length ? null : "No sales in this period");
        return empty.kind === "ready" && model.rows.kind === "ok"
          ? <SalesRowsTable rows={model.rows.value} grain={model.rowGrain} label={label} />
          : <SectionStatusView status={empty as Exclude<SectionStatus, { kind: "ready" }>} />;
      }
      const what = rows.tab === "items" ? "sale items" : "deleted orders";
      if (rows.data.kind !== "ok") return <SectionStatusView status={rows.data.kind === "denied" ? { kind: "denied", what } : { kind: "error", what }} />;
      if (!rows.data.value.items.length && !records.q && !category) {
        return <SectionStatusView status={{ kind: "empty", message: rows.tab === "deleted" ? "No orders were deleted in this period" : "Nothing recorded in this period" }} />;
      }
      const total = rows.data.value.total;
      const noun = rows.tab === "deleted" ? "orders" : "lines";
      const first = total ? (rows.page - 1) * PAGE_SIZE + 1 : 0;
      const pagination = {
        summary: total ? `${first.toLocaleString("en-AU")}–${Math.min(total, rows.page * PAGE_SIZE).toLocaleString("en-AU")} of ${total.toLocaleString("en-AU")} ${noun}` : `No ${noun} match`,
        previousHref: rows.page > 1 ? hrefFor({ page: rows.page - 1 }) : null,
        nextHref: rows.page * PAGE_SIZE < total ? hrefFor({ page: rows.page + 1 }) : null,
      };
      if (rows.tab === "items") return <SaleItemsTable rows={rows.data.value.items} pagination={pagination} sort={sort} categories={model.itemCategories} />;
      return <DeletedOrdersTable rows={rows.data.value.items} pagination={pagination} sort={sort} />;
    })();

    const { missing, conflicts } = model.outOfTarget;
    const weekSpan = finished ? `${dayLabel(addDays(finished, -6))} to ${dayLabel(finished)}` : "the past week";
    const sellerLines = trendLines(model.sellerTrend);
    const categoryLines = trendLines(model.categoryTrend);
    const sellers = model.topSellers.kind === "ok" ? model.topSellers.value : [];
    const sellerItems: RankedItem[] = sellers.map(item => {
      const sold = amount(item.quantitySold) ?? 0;
      const value = amount(item.amount);
      return { key: item.name, label: item.name, value: sold, display: `${formatValue(sold, "count")} sold`, detail: value === null ? "Amount missing" : formatValue(value, "currency") };
    });
    const sellerRadar: RadarPoint[] = sellers.map(item => ({ label: item.name, value: amount(item.amount) }));
    const categoryRadar: RadarPoint[] = model.categories.kind === "ok"
      ? model.categories.value.slice(0, MIX_ROWS).map(row => ({ label: row.name, value: row.amount, lastYear: row.lastYearAmount }))
      : [];

    return {
      verdict: (
        <MetricGrid>
          {model.headlines.map(headline => (
            <MetricTile key={headline.label} size="md" label={headline.label} unit={headline.unit} polarity={headline.polarity}
              figure={headline.figure} comparisons={headline.comparisons} qualification={headline.qualification} note={headline.note} />
          ))}
        </MetricGrid>
      ),
      chart: (
        <SalesTrend title={`${label} by week`} points={model.chart.kind === "ok" ? model.chart.value : []}
          description={`Finished weeks from ${formatDay(model.chartFrom, false)}, against target and last year.`}
          status={status(model.chart, "sales")} />
      ),
      drivers: (
        <div className="@container">
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
            <div className="@3xl:col-span-2"><WhatMoved model={model.bridge} /></div>
            <TabbedCard title="Category mix" viewKey="mix" views={[
              {
                value: "list", label: "List", description: scopeCaveat ?? "Share of items sold, incl. GST.",
                status: status(model.categories, "the category mix", rows => rows.length ? null : "No items sold in this period"),
                content: <RankedList caption="Share of sales by category" items={model.categories.kind === "ok" ? categoryItems(model.categories.value) : []} />,
              },
              {
                value: "week", label: "Past week", chart: true, description: `Amount sold each day incl. GST, ${weekSpan}. Top ${TREND_LINES} categories.`,
                legend: categoryLines.series, status: trendStatus(model.categoryTrend, "the category trend"),
                content: <MultiLineChart data={categoryLines.data} series={categoryLines.series} unit="currency" ariaLabel={`Top categories by amount sold each day, ${weekSpan}`} />,
              },
              {
                value: "amount", label: "Amount sold", chart: true, description: "Total amount sold incl. GST, against the same days last year.",
                legend: radarSeries(categoryRadar), status: status(model.categories, "the category mix", rows => rows.length ? null : "No items sold in this period"),
                content: <RadarAmountChart data={categoryRadar} unit="currency" ariaLabel="Amount sold by category, this period and last year" />,
              },
            ]} />
            <TabbedCard title="Top sellers" viewKey="sellers" views={[
              {
                value: "list", label: "List", description: scopeCaveat ?? "By number sold. Amounts include GST.",
                status: status(model.topSellers, "top sellers", rows => rows.length ? null : "No items sold in this period"),
                content: <RankedList caption="Top sellers by number sold" items={sellerItems} />,
              },
              {
                value: "week", label: "Past week", chart: true, description: `Number sold each day, ${weekSpan}. Top ${TREND_LINES} sellers.`,
                legend: sellerLines.series, status: trendStatus(model.sellerTrend, "the top-seller trend"),
                content: <MultiLineChart data={sellerLines.data} series={sellerLines.series} unit="count" ariaLabel={`Top sellers by number sold each day, ${weekSpan}`} />,
              },
              {
                value: "amount", label: "Amount sold", chart: true, description: "Total amount sold incl. GST, the top 10 sellers.",
                legend: radarSeries(sellerRadar), status: status(model.topSellers, "top sellers", rows => rows.length ? null : "No items sold in this period"),
                content: <RadarAmountChart data={sellerRadar} unit="currency" ariaLabel="Amount sold by top seller" />,
              },
            ]} />
          </div>
        </div>
      ),
      outOfTarget: missing.length || conflicts.length ? (
        <Notice tone="caution">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>
              {missing.length ? `Sales are missing for ${dayList(missing)}. ` : null}
              {conflicts.length ? `Lightspeed and Cooking the Books disagree on ${dayList(conflicts)}.` : null}
            </span>
            <Link href={withUrlState("/data/conflicts", state)} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Review in Data<RiArrowRightLine aria-hidden />
            </Link>
          </span>
        </Notice>
      ) : null,
      table: (
        <SectionCard title="Records"
          description={model.records.tab === "rows" ? undefined : "Newest first, or by the column you sort. Open a row to see the whole sale."}>
          <div className="flex flex-col gap-4">
            <RecordTabs label="Sales records" value={records.tab} tabs={tabs.map(tab => ({ ...tab, count: tab.value === "deleted" ? tab.count : model.records.tab === tab.value && model.records.tab !== "rows" && !records.q && !category ? countOf(model.records.data as Loaded<DataPage<unknown>>) : undefined }))} />
            {recordsView}
          </div>
        </SectionCard>
      ),
      sheet: <SaleSheet record={model.sale} />,
    };
  }
}
