import { RiArrowRightLine } from "@remixicon/react";
import Link from "next/link";
import type { SearchParams } from "nuqs/server";
import { CashDaysTable, CashPaymentsTable, ClosesTable } from "@/components/cash/cash-tables";
import { PaymentMixChart, TakingsVarianceChart } from "@/components/cash/cash-charts";
import { mixSeries } from "@/components/cash/mix-series";
import { RankedList } from "@/components/charts/ranked-list";
import { SectionCard } from "@/components/layout/section-card";
import { TabbedCard } from "@/components/layout/tabbed-card";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { MissingValue } from "@/components/states/missing-value";
import { Await } from "@/components/states/await";
import { Notice } from "@/components/states/notice";
import { SectionStatusView, type SectionStatus } from "@/components/states/section-status";
import { UnderDevelopment } from "@/components/states/under-development";
import { RecordTabs } from "@/components/tables/record-tabs";
import { AreaPage } from "@/components/templates/area-page";
import { buttonVariants } from "@/components/ui/button";
import { getApi } from "@/lib/api/server";
import { CASH_SCOPE, COUNTED_SOURCE, loadCash, PAYMENTS_PAGE_SIZE, type CashHeadline } from "@/lib/cash/cash";
import { formatValue } from "@/lib/format";
import { navItemFor } from "@/lib/nav";
import { dayList, type Loaded } from "@/lib/sales/sales";
import { loadCashRecords, loadUrlState, withCashState, withUrlState, type CashTab } from "@/lib/url-state/parsers";
import { PAYMENT_SORTS, recordSort } from "@/lib/url-state/record-sort";
import { venueToday, weekOf } from "@/lib/url-state/period";

const NOT_FINISHED = "No trading day in this period has finished yet";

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

function money(value: number | null, reason?: string) {
  return value === null ? <MissingValue reason={reason} /> : formatValue(value, "currency", { cents: true });
}

function signed(value: number | null, reason?: string) {
  if (value === null) return <MissingValue reason={reason} />;
  if (Math.abs(value) < 0.005) return formatValue(0, "currency", { cents: true });
  return `${value > 0 ? "+" : "−"}${formatValue(Math.abs(value), "currency", { cents: true })}`;
}

function tile(headline: CashHeadline, state: Parameters<typeof withUrlState>[1]) {
  const note = headline.note
    ? headline.note.href
      ? <Link href={withUrlState(headline.note.href, state)} className="text-primary underline-offset-4 hover:underline">{headline.note.text}</Link>
      : headline.note.text
    : undefined;
  return <MetricTile key={headline.label} size="md" label={headline.label} unit={headline.unit} polarity="neutral"
    figure={headline.figure} comparisons={[]} qualification={headline.qualification} note={note} precise={headline.precise} />;
}

function Line({ label, detail, value, strong = false }: { label: string; detail?: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <li className="flex items-baseline justify-between gap-4 py-2">
      <span className="min-w-0">{label}{detail ? <span className="block text-xs text-muted-foreground">{detail}</span> : null}</span>
      <span className={strong ? "shrink-0 font-semibold tabular-nums" : "shrink-0 tabular-nums"}>{value}</span>
    </li>
  );
}

export default async function CashPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, records] = await Promise.all([loadUrlState(searchParams), loadCashRecords(searchParams)]);
  const today = venueToday();
  const period = state.period ?? weekOf(today);
  const page = Math.max(1, records.page);
  const unsplit = state.scope === "both" ? undefined : CASH_SCOPE;
  const sort = recordSort(PAYMENT_SORTS, records.sort, records.dir);
  const sections = loadCash(await getApi(), { period, scope: state.scope, today, tab: records.tab, page, paymentType: records.ptype, saleNumber: records.q, sort }).then(cashSections);
  const slot = (key: keyof Awaited<typeof sections>) => <Await promise={sections}>{section => section[key]}</Await>;

  return (
    <AreaPage
      title={navItemFor("/cash")!.label}
      verdict={slot("verdict")}
      chart={slot("chart")}
      drivers={unsplit ? false : slot("drivers")}
      outOfTarget={slot("outOfTarget")}
      table={slot("table")}
      underDevelopment={
        <UnderDevelopment title="Cash to bank and card payouts" description="Banked cash and card-processor payouts against takings, once a bank or processor source is connected." />
      }
    />
  );

  function cashSections(model: Awaited<ReturnType<typeof loadCash>>) {
    const finished = model.window.cutoff;
    const hrefFor = (patch: { tab?: CashTab; page?: number }) =>
      withCashState("/cash", { ...state, ...records, page: null, ...patch, ...(patch.tab ? { ptype: null, q: null, sort: null, dir: null } : {}) });

    const tenderStatus: SectionStatus = !finished ? { kind: "empty", message: NOT_FINISHED }
      : status(model.tenders, "payments", rows => rows.length ? null : "No payments in this period");
    const settledStatus: SectionStatus = !finished ? { kind: "empty", message: NOT_FINISHED } : status(model.settlement, "sales and payments");
    const series = model.mixByDay.kind === "ok" ? mixSeries(model.mixByDay.value.tenders) : [];

    const tabs = [
      { value: "days", label: "Days", href: hrefFor({ tab: "days" }) },
      { value: "closes", label: "Register closes", href: hrefFor({ tab: "closes" }) },
      { value: "payments", label: "Payments", href: hrefFor({ tab: "payments" }) },
    ];

    const recordsView = (() => {
      if (!finished) return <SectionStatusView status={{ kind: "empty", message: NOT_FINISHED }} />;
      if (records.tab === "closes") {
        return view(model.closes, "Lightspeed's closing reports", rows => rows.length ? null : "No register closes from Lightspeed in this period", rows => <ClosesTable rows={rows} />);
      }
      if (records.tab === "payments") {
        const payments = model.payments;
        if (!payments) return null;
        if (payments.kind !== "ok") return <SectionStatusView status={payments.kind === "denied" ? { kind: "denied", what: "payments" } : { kind: "error", what: "payments" }} />;
        const total = payments.value.total;
        if (!total && !records.ptype && !records.q) return <SectionStatusView status={{ kind: "empty", message: model.importIssues.length ? "No accepted payments in this period. Unmatched rows are listed in Data." : "No payments in this period" }} />;
        const first = total ? (page - 1) * PAYMENTS_PAGE_SIZE + 1 : 0;
        const pagination = {
          summary: total ? `${first.toLocaleString("en-AU")}–${Math.min(total, page * PAYMENTS_PAGE_SIZE).toLocaleString("en-AU")} of ${total.toLocaleString("en-AU")} payments` : "No payments match",
          previousHref: page > 1 ? hrefFor({ page: page - 1 }) : null,
          nextHref: page * PAYMENTS_PAGE_SIZE < total ? hrefFor({ page: page + 1 }) : null,
        };
        return <CashPaymentsTable rows={payments.value.items} pagination={pagination} paymentTypes={model.paymentTypes} sort={sort} />;
      }
      return view(model.days, "takings by day", rows => rows.length ? null : "No takings in this period", rows => <CashDaysTable rows={rows} />);
    })();

    const short = model.varianceCloses.filter(close => (close.variance ?? 0) < 0);
    const over = model.varianceCloses.filter(close => (close.variance ?? 0) > 0);
    const settled = model.settlement.kind === "ok" ? model.settlement.value : null;
    const problems = [
      short.length ? `${short.length === 1 ? "1 close was" : `${short.length} closes were`} short, ${formatValue(Math.abs(short.reduce((sum, close) => sum + (close.variance ?? 0), 0)), "currency", { cents: true })} in all.` : null,
      over.length ? `${over.length === 1 ? "1 close was" : `${over.length} closes were`} over.` : null,
      model.noClose.length ? `No register close is dated ${dayList(model.noClose)}, though payments were taken.` : null,
      model.importIssues.length ? `Some Lightspeed payments couldn't be matched to a sale on ${dayList(model.importIssues.map(day => day.date))}.` : null,
      settled?.hasConflict ? "Sources disagree on sales or payments for a day." : null,
      settled?.coverageGap.length ? `Sales or payments are missing on ${dayList(settled.coverageGap)}.` : null,
    ].filter(Boolean);

    return {
      verdict: <MetricGrid>{model.headlines.map(headline => tile(headline, state))}</MetricGrid>,
      chart: unsplit ? (
        <Notice tone="info">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>{unsplit}, so the trend and breakdowns show for Both only.</span>
            <Link href={withCashState("/cash", { ...state, ...records, scope: "both" })} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Show Both<RiArrowRightLine aria-hidden />
            </Link>
          </span>
        </Notice>
      ) : (
        <TakingsVarianceChart weeks={model.chart.kind === "ok" ? model.chart.value : []} from={model.chartFrom} status={status(model.chart, "Lightspeed's closing reports")} />
      ),
      drivers: unsplit ? false : (
        <div className="@container">
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
            <TabbedCard title="How guests paid" viewKey="mix" views={[
              {
                value: "types", label: "Payment types", description: "POS payments incl. GST. Tips are on top.",
                status: tenderStatus,
                content: <RankedList caption="POS payments by payment type" items={(model.tenders.kind === "ok" ? model.tenders.value : []).map(tender => ({
                  key: tender.name, label: tender.name, value: tender.amount ?? 0,
                  display: tender.amount === null ? "Missing" : formatValue(tender.amount, "currency"),
                  detail: `${tender.count.toLocaleString("en-AU")} payments${tender.tip ? `, ${formatValue(tender.tip, "currency")} tips` : ""}`,
                }))} />,
              },
              {
                value: "days", label: "By day", chart: true, description: "POS payments each day by payment type, incl. GST.",
                legend: series.length > 1 ? series : undefined, status: tenderStatus,
                content: model.mixByDay.kind === "ok" ? <PaymentMixChart {...model.mixByDay.value} /> : null,
              },
            ]} />
            <SectionCard title="Sales to payments" description="What was rung up against what was paid, and what staff counted at close.">
              {settledStatus.kind === "ready" && settled ? (
                <ul className="flex flex-col divide-y text-sm">
                  <Line label="Sales rung" detail="Items sold, incl. GST" value={money(settled.sales, "Needs every day's sales")} />
                  <Line label="POS payments" detail="Every payment type, incl. GST" value={money(settled.payments, "Needs every day's payments")} />
                  <Line label="Payments − sales" value={signed(settled.difference, "Needs sales and payments")} strong />
                  <Line label="Deleted orders" detail="Not in sales or payments" value={settled.deleted.count ? <>{settled.deleted.count} · {money(settled.deleted.value)}</> : "None"} />
                  <Line label="Recorded at close" detail={`Lightspeed's takings at each register close${model.noClose.length ? `, without ${dayList(model.noClose)}` : ""}`} value={money(model.takings.recorded, "No closes in this period")} />
                  <Line label="Counted at close" detail={`Counted by staff, entered in Lightspeed${model.noClose.length ? `, without ${dayList(model.noClose)}` : ""}`} value={money(model.takings.counted, "No closes in this period")} />
                </ul>
              ) : <SectionStatusView status={settledStatus as Exclude<SectionStatus, { kind: "ready" }>} />}
            </SectionCard>
          </div>
        </div>
      ),
      outOfTarget: problems.length ? (
        <Notice tone="caution">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>{problems.join(" ")}</span>
            <span className="flex flex-wrap gap-2">
              {model.varianceCloses.length ? (
                <Link href={hrefFor({ tab: "closes" })} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  See the closes<RiArrowRightLine aria-hidden />
                </Link>
              ) : null}
              {model.importIssues.length || settled?.hasConflict || model.noClose.length ? (
                <Link href={withUrlState(settled?.hasConflict ? "/data/conflicts" : "/data/sources", state)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Review in Data<RiArrowRightLine aria-hidden />
                </Link>
              ) : null}
            </span>
          </span>
        </Notice>
      ) : null,
      table: 
        <SectionCard title="Records"
          description={records.tab === "closes" ? `${COUNTED_SOURCE}. Each close is dated by when the register closed, so a close after midnight falls on the next day.`
            : records.tab === "payments" ? "Newest first, or by the column you sort. Every accepted Lightspeed payment." : undefined}>
          <div className="flex flex-col gap-4">
            <RecordTabs label="Cash and takings records" value={records.tab} tabs={tabs} />
            {recordsView}
          </div>
        </SectionCard>
      ,
    };
  }
}
