"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useApi, useDemoMode } from "@/lib/demo-mode";
import { useCurrentUser } from "@/components/app-shell/current-user-provider";
import { useWorkQueue } from "@/components/my-work/use-work-queue";
import { DataQualifications } from "@/components/data-display/data-qualifications";
import { EmptyState } from "@/components/states/empty-state";
import { InlineError } from "@/components/states/inline-error";
import { QueryRegion } from "@/components/states/query-region";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AskPrompt } from "@/components/editorial/ask-prompt";
import { FigureRow, FigureStat } from "@/components/editorial/figure";
import { LeadChart } from "@/components/editorial/lead-chart";
import { BriefList, MoreLink, RankedBars } from "@/components/editorial/lists";
import { Story } from "@/components/editorial/story";
import { Byline, Headline, Kicker, Rule } from "@/components/editorial/type";
import { frontPageHeadline, sameDayLastWeek } from "@/lib/front-page";
import { formatAgo, formatCurrency, formatDay, formatNumber, formatPercent, toNumber } from "@/lib/format";
import { downloadWeeklyReport } from "@/lib/weekly-report-download";
import type { ApiError } from "@/lib/api/errors";
import type { DashboardBootstrap, LabourSummary, WeeklyReport, WeeklyReportWeek } from "@/lib/api/types";

const DATELINE = new Intl.DateTimeFormat("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Australia/Melbourne" });

const QUESTIONS = ["Why were sales down last Tuesday?", "Which products are growing this month?", "How did food cost track against purchases?"];

function rowTotal(week: WeeklyReportWeek | undefined, id: string): number | null {
  return week?.rows.find((r) => r.id === id)?.total ?? null;
}

/** Today: the front page. Answers "how did we go", "what needs me" and "send the report" without a click. */
export default function TodayPage() {
  const api = useApi();
  const { demo } = useDemoMode();
  const { user } = useCurrentUser();
  const boot = useQuery({ queryKey: ["getDashboardBootstrap"], queryFn: ({ signal }) => api.getDashboardBootstrap({ signal }) });
  const queue = useWorkQueue();
  const report = useQuery({ queryKey: ["weeklyReport", undefined, 2, demo], queryFn: ({ signal }) => api.getWeeklyReport(undefined, 2, { signal }) });
  // A denied refresh must not keep driving labour reads from the cached range.
  const range = boot.error?.code === "NOT_PERMITTED" ? undefined : boot.data?.topSellers.coverage;
  const canSeeLabour = ["OWNER", "MANAGER"].includes(user?.seniority?.trim().toUpperCase() ?? "");
  const labour = useQuery({
    queryKey: ["getLabourSummary", range?.from, range?.to],
    queryFn: ({ signal }) => api.getLabourSummary(range!.from, range!.to, { signal }),
    enabled: !!range && canSeeLabour,
  });
  return (
    <QueryRegion query={boot} subject="dashboard data">
      {boot.data ? (
        <FrontPage
          data={boot.data}
          queue={queue}
          report={report}
          labour={labour}
          canSeeLabour={canSeeLabour}
          range={range}
          demo={demo}
        />
      ) : (
        <EmptyState title="Nothing to report yet" description="Figures appear once the first sources have been collected." />
      )}
    </QueryRegion>
  );
}

function FrontPage({
  data,
  queue,
  report,
  labour,
  canSeeLabour,
  range,
  demo,
}: {
  data: DashboardBootstrap;
  queue: ReturnType<typeof useWorkQueue>;
  report: UseQueryResult<WeeklyReport, ApiError>;
  labour: UseQueryResult<LabourSummary, ApiError>;
  canSeeLabour: boolean;
  range: { from: string; to: string } | undefined;
  demo: boolean;
}) {
  const [exportError, setExportError] = useState<string | null>(null);
  const delta = sameDayLastWeek(data.latestSales, data.salesTrend.points);
  const items = queue.data?.items ?? [];
  const needs = queue.data ? { total: items.length, urgent: items.filter((i) => i.severity === "high").length } : null;
  const trend = data.salesTrend.points.map((p) => ({ date: p.date, value: toNumber(p.total) }));
  const weeks = report.data?.weeks ?? [];
  const thisWeek = weeks.at(-1);
  const lastWeek = weeks.at(-2);
  const weekSales = rowTotal(thisWeek, "net_sales");
  const priorSales = rowTotal(lastWeek, "net_sales");
  const weekChange = weekSales !== null && priorSales ? (weekSales - priorSales) / priorSales : null;
  const salesTarget = thisWeek?.targets.find((t) => t.id === "sales_target")?.value ?? null;
  const topAmount = Math.max(0, ...data.topSellers.items.map((i) => toNumber(i.amount) ?? 0));

  function exportReport() {
    if (!report.data) return;
    setExportError(null);
    try {
      downloadWeeklyReport(report.data, demo);
    } catch {
      setExportError("Couldn't create the spreadsheet. Try again from The week.");
    }
  }

  return (
    <article className="flex flex-col gap-8">
      {/* Masthead */}
      <header className="flex flex-col gap-4 pt-2">
        <div className="flex flex-wrap items-center gap-3">
          <Kicker tone="ink">{DATELINE.format(new Date())}</Kicker>
          <span className="text-kicker text-muted-foreground">Melbourne edition</span>
        </div>
        <Rule weight="double" />
        <Headline as="h1" size="display" className="max-w-5xl">
          {frontPageHeadline(data.latestSales, delta, needs)}
        </Headline>
        <Byline
          items={[
            data.latestSales.date ? `Sales to close of ${formatDay(data.latestSales.date)}, ex GST` : "No completed trading day yet",
            data.latestSales.authoritativeSource ? `Source: ${data.latestSales.authoritativeSource}` : null,
            "Today's bookings shown separately",
          ]}
        />
      </header>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Lead story */}
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <Story kicker="The lead" title="Takings, day by day" dek="Net sales for recent completed days. Gaps are days without a value, not quiet days." actions={<MoreLink href="/sales">Sales desk</MoreLink>} size="headline">
            <LeadChart points={trend} label="Net sales ex GST" />
            <DataQualifications
              label="Net sales coverage"
              scope={data.salesTrend.provenance ? `${data.salesTrend.provenance.range.from} to ${data.salesTrend.provenance.range.to}` : undefined}
              notices={data.salesTrend.notices}
              recovery={{ href: "/reconciliation", label: "Review reconciliation" }}
            />
          </Story>

          <Story kicker="By the numbers" title="Where things stand">
            <FigureRow>
              <FigureStat
                label="Latest day"
                value={toNumber(data.latestSales.total) === null ? null : formatCurrency(data.latestSales.total, { cents: false })}
                missingReason="Not yet collected for this day"
                delta={delta ?? undefined}
                note={data.latestSales.date ? formatDay(data.latestSales.date) : undefined}
              />
              <FigureStat
                label="Booked today"
                value={data.coversToday.covers === null ? null : formatNumber(data.coversToday.covers)}
                missingReason="No bookings feed today"
                note={[
                  data.coversToday.bookings !== null ? `${formatNumber(data.coversToday.bookings)} bookings` : null,
                  data.coversToday.noShows !== null ? `${formatNumber(data.coversToday.noShows)} no-shows` : null,
                ].filter(Boolean).join(" · ") || "Booked party size, not verified attendance"}
              />
              <FigureStat
                label="Food cost"
                value={data.foodCost.foodCostPercent === null ? null : formatPercent(data.foodCost.foodCostPercent)}
                missingReason="Needs verified purchases and sales"
                note={data.foodCost.purchases !== null ? `${formatCurrency(data.foodCost.purchases, { cents: false })} purchases` : undefined}
              />
              <FigureStat
                label="Labour cost"
                value={labour.data?.labourCost == null ? null : formatCurrency(labour.data.labourCost, { cents: false })}
                missingReason={!canSeeLabour ? "Owners and managers only" : labour.isPending ? "Loading…" : labour.error ? "Couldn't load labour" : "No labour data for this range"}
                note={labour.data?.hoursPerCover != null ? `${formatNumber(labour.data.hoursPerCover, 2)} hours per cover` : undefined}
              />
            </FigureRow>
          </Story>
        </div>

        {/* Right column */}
        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <Story
            kicker="Act"
            title="Needs you"
            actions={needs ? <Badge variant={needs.urgent ? "failed" : "neutral"}>{needs.urgent ? `${needs.urgent} urgent` : `${needs.total} open`}</Badge> : null}
          >
            {queue.isPending ? (
              <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}</div>
            ) : queue.error ? (
              <InlineError>The queue couldn&apos;t be checked. Open Needs you to retry.</InlineError>
            ) : (
              <>
                <BriefList
                  items={items.slice(0, 5).map((i) => ({ id: i.id, title: i.title, detail: i.detail, href: i.href, severity: i.severity, meta: i.at ? formatAgo(i.at) : undefined }))}
                  empty="Nothing needs you. Every source agrees and all feeds ran."
                />
                {queue.data?.unavailable.length ? <p className="text-xs text-status-missing">Not checked: {queue.data.unavailable.join(", ")}.</p> : null}
                {items.length > 5 ? <MoreLink href="/my-work">{items.length - 5} more in Needs you</MoreLink> : null}
              </>
            )}
          </Story>

          <Story kicker="The week" title={thisWeek ? `${formatDay(thisWeek.start)} – ${formatDay(thisWeek.end)}` : "Weekly report"} rule="heavy">
            {report.isPending ? (
              <Skeleton className="h-24" />
            ) : report.error ? (
              <InlineError>The weekly report couldn&apos;t be loaded.</InlineError>
            ) : (
              <div className="flex flex-col gap-4">
                <FigureStat
                  label="Sales ex GST"
                  value={weekSales === null ? null : formatCurrency(weekSales, { cents: false })}
                  missingReason="Not enough qualified days"
                  delta={weekChange === null ? undefined : { label: `${Math.round(Math.abs(weekChange) * 100)}% ${weekChange >= 0 ? "up on" : "down on"} the week before`, direction: weekChange > 0 ? "up" : weekChange < 0 ? "down" : "flat", tone: weekChange >= 0 ? "good" : "bad" }}
                  note={salesTarget !== null ? `Target ${formatCurrency(salesTarget, { cents: false })}` : "No sales target set"}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="brand" onClick={exportReport} disabled={!report.data}>
                    <Download aria-hidden="true" />
                    Download Excel
                  </Button>
                  <MoreLink href="/weekly-report">Read the report</MoreLink>
                </div>
                {exportError ? <p role="alert" className="text-sm text-destructive">{exportError}</p> : null}
              </div>
            )}
          </Story>
        </aside>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Story
          kicker="What sold"
          title="Best sellers"
          dek={range ? `${formatDay(range.from)} – ${formatDay(range.to)}, ranked by known sales.` : "Ranked by known sales."}
          className="lg:col-span-8"
          actions={<MoreLink href="/products">Products</MoreLink>}
        >
          <RankedBars
            rows={data.topSellers.items.slice(0, 8).map((i) => {
              const amount = toNumber(i.amount);
              return {
                label: i.name,
                value: amount === null ? null : formatCurrency(amount, { cents: false }),
                share: amount === null || topAmount === 0 ? null : amount / topAmount,
                secondary: toNumber(i.quantitySold) === null ? undefined : `${formatNumber(i.quantitySold)} sold`,
                flag: i.hasConflict ? <Badge variant="conflict">Sources disagree</Badge> : undefined,
              };
            })}
          />
          <DataQualifications label="Best sellers" notices={data.topSellers.notices} />
        </Story>

        <Story kicker="Ask Goldy's" title="Ask the data" className="lg:col-span-4">
          <AskPrompt questions={QUESTIONS} />
          <p className="text-xs text-muted-foreground">
            Answers cite their sources. <Link href="/conversations" className="underline underline-offset-4">Earlier conversations</Link>
          </p>
        </Story>
      </div>
    </article>
  );
}
