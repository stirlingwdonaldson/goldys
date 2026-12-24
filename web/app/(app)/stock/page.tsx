import { RiArrowRightLine } from "@remixicon/react";
import Link from "next/link";
import { Suspense } from "react";
import type { SearchParams } from "nuqs/server";
import { RankedList, type RankedItem } from "@/components/charts/ranked-list";
import { PageNotes } from "@/components/layout/page-notes";
import { SectionCard } from "@/components/layout/section-card";
import { TabbedCard } from "@/components/layout/tabbed-card";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { PeriodComparison } from "@/components/metrics/period-comparison";
import { Await } from "@/components/states/await";
import { Notice } from "@/components/states/notice";
import { SectionStatusView, type SectionStatus } from "@/components/states/section-status";
import { RunOutList } from "@/components/stock/run-out-list";
import { StockSheet } from "@/components/stock/stock-sheet";
import { CogsWeeksTable, InvoiceChecksTable, InvoicesTable, RecipesTable, StockCoverTable, StockRowsTable, StocktakesTable, WastageRecordsTable } from "@/components/stock/stock-tables";
import { StockTrend } from "@/components/stock/stock-trend";
import { StockVarianceCard } from "@/components/stock/stock-variance";
import { RecordTabs } from "@/components/tables/record-tabs";
import { AreaPage } from "@/components/templates/area-page";
import { buttonVariants } from "@/components/ui/button";
import { getApi } from "@/lib/api/server";
import { formatValue } from "@/lib/format";
import { navItemFor } from "@/lib/nav";
import { noteGroups } from "@/lib/notes";
import { dayList, type Loaded } from "@/lib/sales/sales";
import { COVER_DAYS, INVOICE_PAGE_SIZE, loadStock, previousLabel, previousWastageFigure, STOCK_SCOPE, wastageFigure, type Ranked } from "@/lib/stock/stock";
import { loadStockRecords, loadUrlState, withStockState, type StockTab } from "@/lib/url-state/parsers";
import { formatDay, venueToday, weekOf } from "@/lib/url-state/period";

const NOT_FINISHED = "No trading day in this period has finished yet";
const DRIVER_ROWS = 8;

function status<T>(loaded: Loaded<T>, what: string, empty?: (value: T) => string | null): SectionStatus {
  if (loaded.kind === "denied") return { kind: "denied", what };
  if (loaded.kind === "error") return { kind: "error", what };
  const message = empty?.(loaded.value);
  return message ? { kind: "empty", message } : { kind: "ready" };
}

function view<T>(loaded: Loaded<T>, what: string, empty: (value: T) => string | null, render: (value: T) => React.ReactNode) {
  const result = status(loaded, what, empty);
  return result.kind === "ready" && loaded.kind === "ok" ? render(loaded.value) : <SectionStatusView status={result as Exclude<SectionStatus, { kind: "ready" }>} />;
}

function rankedItems(rows: readonly Ranked[], open: (name: string) => { href: string; openLabel: string }): RankedItem[] {
  const shown = rows.length > DRIVER_ROWS ? rows.slice(0, DRIVER_ROWS - 1) : rows;
  const rest = rows.slice(shown.length);
  const all = rest.length ? [...shown, {
    name: `${rest.length} other items`, value: rest.reduce((sum, row) => sum + row.value, 0),
    lines: rest.reduce((sum, row) => sum + row.lines, 0), uncosted: rest.reduce((sum, row) => sum + row.uncosted, 0),
  }] : shown;
  return all.map((row, index) => ({
    key: row.name,
    label: row.name,
    value: row.value,
    display: formatValue(row.value, "currency"),
    detail: `${row.lines} ${row.lines === 1 ? "line" : "lines"}${row.uncosted ? `, ${row.uncosted} not costed` : ""}`,
    muted: Boolean(rest.length) && index === all.length - 1,
    ...(rest.length && index === all.length - 1 ? {} : open(row.name)),
  }));
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

export default async function StockPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, records] = await Promise.all([loadUrlState(searchParams), loadStockRecords(searchParams)]);
  const today = venueToday();
  const period = state.period ?? weekOf(today);
  const page = Math.max(1, records.page);
  const unsplit = state.scope === "both" ? undefined : STOCK_SCOPE;
  const sections = loadStock(await getApi(), {
    period, scope: state.scope, today, tab: records.tab, page, search: records.q, record: records.record, compare: records.vs,
  }).then(stockSections);
  const slot = (key: keyof Awaited<typeof sections>) => <Await promise={sections}>{section => section[key]}</Await>;

  return (
    <>
      <AreaPage
        title={navItemFor("/stock")!.label}
        verdict={slot("verdict")}
        chart={slot("chart")}
        drivers={unsplit ? false : slot("drivers")}
        outOfTarget={slot("outOfTarget")}
        table={slot("table")}
        notes={slot("notes")}
      />
      <Suspense>{slot("sheet")}</Suspense>
    </>
  );

  function stockSections(model: Awaited<ReturnType<typeof loadStock>>) {
    const finished = model.window.cutoff;
    const hrefFor = (patch: { tab?: StockTab; page?: number; record?: string }) =>
      withStockState("/stock", { ...state, ...records, page: null, record: null, vs: null, chg: null, sq: null, ...patch, ...(patch.tab ? { q: null } : {}) });
    const openGroup = (prefix: "wi" | "wr", what: string) => (name: string) => ({
      href: hrefFor({ record: `${prefix}:${name}` }),
      openLabel: `Open the ${what} ${name}`,
    });
    const periodWastage = model.wastagePeriod;
    const periodLine = periodWastage?.kind === "ok" ? (
      <PeriodComparison className="mb-4" label="Wastage at cost" unit="currency" polarity="lowerIsBetter" against={previousLabel(periodWastage.value.range)}
        figure={wastageFigure(periodWastage.value.value, periodWastage.value.uncosted)} previous={previousWastageFigure(periodWastage.value.previous)} />
    ) : null;

    const wastageStatus = (loaded: Loaded<Ranked[]>, what: string): SectionStatus => !finished ? { kind: "empty", message: NOT_FINISHED }
      : status(loaded, what, rows => rows.length ? null : "No wastage recorded in this period");
    const suppliersStatus: SectionStatus = !finished ? { kind: "empty", message: NOT_FINISHED }
      : status(model.suppliers, "purchases by supplier", rows => rows.length ? null : "No invoices in this period");
    const runOutStatus = status(model.cover, "stock cover");
    const overdue = model.recipes.kind === "ok" ? model.recipes.value.filter(recipe => recipe.stale).length : 0;
    const checked = model.invoiceChecks.kind === "ok" ? model.invoiceChecks.value : [];
    const flagged = checked.flatMap(group => group.invoiceNumber ? [group.invoiceNumber] : []);

    const checksView = model.invoiceChecks.kind !== "ok" ? <SectionStatusView status={{ kind: model.invoiceChecks.kind === "denied" ? "denied" : "error", what: "invoice checks" }} />
      : checked.length ? <InvoiceChecksTable rows={checked.flatMap(group => group.flags)} today={today} /> : null;
    const coverNotices = model.cover.kind === "ok" ? model.cover.value.notices : [];
    const recordNotices = records.tab === "wastage" ? model.notices.wastage
      : records.tab === "stocktakes" ? model.notices.stocktakes
      : records.tab === "cover" ? coverNotices
      : records.tab === "cogs" && model.cogs?.kind === "ok" ? model.cogs.value.basis
      : [];

    const tabs = [
      { value: "rows", label: model.rowGrain === "day" ? "Days" : "Weeks", href: hrefFor({ tab: "rows" }) },
      { value: "cogs", label: "COGS", href: hrefFor({ tab: "cogs" }) },
      { value: "wastage", label: "Wastage records", href: hrefFor({ tab: "wastage" }) },
      { value: "invoices", label: "Invoices", href: hrefFor({ tab: "invoices" }) },
      { value: "stocktakes", label: "Stocktakes", href: hrefFor({ tab: "stocktakes" }) },
      { value: "cover", label: "Stock cover", href: hrefFor({ tab: "cover" }) },
      { value: "recipes", label: "Recipes", href: hrefFor({ tab: "recipes" }) },
    ];

    const recordsView = (() => {
      if (records.tab === "cover") {
        return view(model.cover, "stock cover", value => value.items.length ? null : "No items have a stock cover forecast", value => <StockCoverTable rows={value.items} />);
      }
      if (records.tab === "recipes") {
        return view(model.recipes, "recipes", rows => rows.length ? null : "No recipes from Cooking the Books", rows => <RecipesTable rows={rows} />);
      }
      if (records.tab === "stocktakes") {
        return view(model.stocktakes, "stocktakes", rows => rows.length ? null : "No stocktakes in this period or the 12 weeks before", rows => <StocktakesTable rows={rows} />);
      }
      if (!finished) return <SectionStatusView status={{ kind: "empty", message: NOT_FINISHED }} />;
      if (records.tab === "cogs" && model.cogs) {
        return view(model.cogs, "COGS", value => value.weeks.length ? null : "No whole week starts in this period", value => <CogsWeeksTable rows={value.weeks} scope={state.scope} today={today} latestCounted={model.latestCounted} />);
      }
      if (records.tab === "wastage") {
        return view(model.wastageRecords, "wastage records", rows => rows.length ? null : "No wastage recorded in this period", rows => <WastageRecordsTable rows={rows} />);
      }
      if (records.tab === "invoices") {
        const invoices = model.invoices;
        if (!invoices) return null;
        if (invoices.kind !== "ok") return <SectionStatusView status={invoices.kind === "denied" ? { kind: "denied", what: "invoices" } : { kind: "error", what: "invoices" }} />;
        if (!invoices.value.items.length && !records.q) return <SectionStatusView status={{ kind: "empty", message: "No invoices in this period" }} />;
        const total = invoices.value.total;
        const first = total ? (page - 1) * INVOICE_PAGE_SIZE + 1 : 0;
        const pagination = {
          summary: total ? `${first.toLocaleString("en-AU")}–${Math.min(total, page * INVOICE_PAGE_SIZE).toLocaleString("en-AU")} of ${plural(total, "invoice", "invoices")}` : "No invoices match",
          previousHref: page > 1 ? hrefFor({ page: page - 1 }) : null,
          nextHref: page * INVOICE_PAGE_SIZE < total ? hrefFor({ page: page + 1 }) : null,
        };
        return <InvoicesTable rows={invoices.value.items} pagination={pagination} flagged={flagged} />;
      }
      return view(model.rows, "wastage by day", rows => rows.length ? null : "No wastage recorded in this period", rows => <StockRowsTable rows={rows} grain={model.rowGrain} />);
    })();

    const problems = [
      model.overLimit.length ? `Wastage was over its limit in the ${model.overLimit.length === 1 ? "week" : "weeks"} of ${model.overLimit.map(week => formatDay(week, false)).join(", ")}.` : null,
      model.uncostedDays.length ? `Some wastage on ${dayList(model.uncostedDays)} has no cost, so those days are left out of wastage %.` : null,
    ].filter(Boolean);
    const checks = [
      checked.length ? { text: `${plural(checked.length, "invoice needs", "invoices need")} checking`, href: hrefFor({ tab: "invoices" }) } : null,
      overdue ? { text: `${plural(overdue, "recipe is", "recipes are")} overdue for costing`, href: hrefFor({ tab: "recipes" }) } : null,
    ].filter(check => check !== null);

    return {
      verdict: (
        <MetricGrid>
          {model.headlines.map(headline => (
            <MetricTile key={headline.label} size="md" label={headline.label} unit={headline.unit} polarity={headline.polarity}
              figure={headline.figure} comparisons={headline.comparisons} qualification={headline.qualification} note={headline.note} />
          ))}
        </MetricGrid>
      ),
      notes: <PageNotes groups={noteGroups([
        { title: "Totals", notes: model.notices.totals },
        ...(unsplit ? [] : [
          { title: "Where the wastage went", notes: model.notices.wastage },
          { title: "Purchases by supplier", notes: model.notices.suppliers },
          { title: "May run out", notes: coverNotices },
        ]),
        { title: "Stock variance", notes: model.variance.kind === "ok" ? model.variance.value.basis : [] },
        { title: "Records", notes: recordNotices },
      ])} />,
      chart: unsplit ? (
        <Notice tone="info">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>{unsplit}, so wastage and purchases show for Both only.</span>
            <Link href={withStockState("/stock", { ...state, ...records, scope: "both" })} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Show Both<RiArrowRightLine aria-hidden />
            </Link>
          </span>
        </Notice>
      ) : (
        <StockTrend weeks={model.chart.kind === "ok" ? model.chart.value : []} from={model.chartFrom} status={status(model.chart, "wastage by week")} />
      ),
      drivers: unsplit ? false : (
        <div className="@container">
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
            <TabbedCard title="Where the wastage went" viewKey="waste" views={[
              {
                value: "reasons", label: "Reasons", description: "Recorded wastage by reason, at cost. Open a reason to see its lines.",
                status: wastageStatus(model.reasons, "wastage by reason"),
                content: <>{periodLine}<RankedList caption="Wastage by reason" items={model.reasons.kind === "ok" ? rankedItems(model.reasons.value, openGroup("wr", "reason")) : []} /></>,
              },
              {
                value: "items", label: "Items", description: "Recorded wastage by item, at cost. Open an item to see every time it was wasted.",
                status: wastageStatus(model.items, "wastage by item"),
                content: <>{periodLine}<RankedList caption="Wastage by item" items={model.items.kind === "ok" ? rankedItems(model.items.value, openGroup("wi", "item")) : []} /></>,
              },
            ]} />
            <SectionCard title="Purchases by supplier" description="Invoice lines ex GST. Purchases aren't COGS.">
              {suppliersStatus.kind === "ready" ? (
                <RankedList caption="Purchases by supplier" items={(model.suppliers.kind === "ok" ? model.suppliers.value : []).slice(0, DRIVER_ROWS).map(row => ({
                  key: row.name, label: row.name, value: row.value, display: formatValue(row.value, "currency"),
                }))} />
              ) : <SectionStatusView status={suppliersStatus} />}
            </SectionCard>
            <div className="@3xl:col-span-2">
              <SectionCard title="May run out" description={`Items forecast to run short in the next ${COVER_DAYS} days, from the last count and forecast sales.`}>
                {runOutStatus.kind === "ready" && model.runOut ? <RunOutList check={model.runOut} days={COVER_DAYS} />
                  : <SectionStatusView status={runOutStatus as Exclude<SectionStatus, { kind: "ready" }>} />}
              </SectionCard>
            </div>
          </div>
        </div>
      ),
      outOfTarget: problems.length || checks.length ? (
        <Notice tone="caution">
          <span className="flex flex-col gap-2">
            {problems.length ? <span>{problems.join(" ")}</span> : null}
            {checks.length ? (
              <span className="flex flex-wrap gap-2">
                {checks.map(check => (
                  <Link key={check.text} href={check.href} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })}>
                    {check.text}<RiArrowRightLine aria-hidden />
                  </Link>
                ))}
              </span>
            ) : null}
          </span>
        </Notice>
      ) : null,
      table: (
        <div className="flex flex-col gap-6">
          {model.variance.kind === "ok" ? <StockVarianceCard variance={model.variance.value} scope={state.scope} />
            : <SectionCard title="Stock variance" status={{ kind: model.variance.kind, what: "stock variance" }}>{null}</SectionCard>}
          <SectionCard title="Records"
            description={records.tab === "invoices" ? "Open checks first, then invoices newest first. Open an invoice to see its lines. Lines only on the PDF aren't counted as checks."
              : records.tab === "stocktakes" ? "This period and the 12 weeks before. A count is complete when it has most of the usual lines and value, and its lines add up to CTB's total."
              : records.tab === "cover" ? `Next ${COVER_DAYS} days, from the last count and forecast sales.`
              : records.tab === "cogs" ? "Opening stock + purchases ex GST − closing stock, for each Monday–Sunday week, for the whole venue. Each week needs the count taken after its Sunday, so the newest week waits for it."
              : undefined}>
            <div className="flex flex-col gap-4">
              <RecordTabs label="Stock records" value={records.tab} tabs={tabs} />
              {records.tab === "invoices" ? checksView : null}
              {recordsView}
            </div>
          </SectionCard>
        </div>
      ),
      sheet: <StockSheet sheet={model.sheet} />,
    };
  }
}
