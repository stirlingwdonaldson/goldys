"use client";

// Home, ordered by the owner's jobs: how last week went and the report action, what
// blocks the report, the week's shape, then the other areas (docs/design/information-architecture.md).
import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/data-display/stat-card";
import { useShellStatus } from "@/components/app-shell/shell-status";
import { formatCurrency } from "@/lib/format";
import { rowTotal, useLastWeek, weekDelta, weekRange } from "./use-last-week";
import type { DashboardData } from "./use-dashboard-data";
import { dayNum, titleCase, weekday } from "./use-dashboard-data";
import { formatNumber } from "@/lib/format";
import { EditorialSections } from "./editorial-sections";
import { cn } from "@/lib/utils";

const ORANGE = "#f07a3a";
const TEAL = "#12b3ad";

export function EditorialDashboard({ data }: { data: DashboardData }) {
  const { d, trend, coverage, topSellers } = data;
  const last = useLastWeek();
  const sales = rowTotal(last.week, "net_sales");
  const salesBefore = rowTotal(last.prior, "net_sales");
  const wastage = rowTotal(last.week, "total_wastage");
  const rating = rowTotal(last.week, "review_average");
  const salesDelta = weekDelta(sales, salesBefore, true);
  return (
    <div className="flex flex-col gap-12">
      {/* 1. The answer to "how did last week go?", and the report action it leads to. */}
      <header className="flex flex-wrap items-end justify-between gap-8">
        <div className="min-w-0">
          <p className="text-body-medium text-text-secondary">{new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1 className="mt-4 max-w-[18ch] text-5xl font-light leading-[1.05] tracking-[-0.03em] text-text-primary 2xl:text-6xl">
            {last.loading ? "Loading last week…" : sales == null ? "Last week’s sales aren’t complete yet." : `Last week took ${formatCurrency(sales, { cents: false })}.`}
          </h1>
          <p className="mt-4 max-w-[60ch] text-lg font-light text-text-secondary">
            {weekRange(last.week)}, net of GST.{" "}
            {salesDelta ? `${salesDelta.label}.` : "No comparable figure for the week before."}
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="lg" asChild>
              <Link href="/weekly-report">Open weekly report</Link>
            </Button>
            <Button variant="brand" size="lg" onClick={last.downloadExcel} disabled={!last.canDownload}>
              <Download aria-hidden="true" />
              Download last week’s Excel
            </Button>
          </div>
          {last.exportError ? <p role="alert" className="text-body-regular text-destructive">{last.exportError}</p> : null}
          {last.failed ? <p className="text-body-regular text-text-secondary">The weekly report couldn’t load. Open it to retry.</p> : null}
        </div>
      </header>

      {/* 2. What needs the owner before the report goes out, then the week's shape. */}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <NeedsYou data={data} />
        <SalesPanel trend={trend} known={coverage.known} total={coverage.total} />
      </div>

      {/* 3. Last week's other headline figures and today. */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Wastage last week" value={formatCurrency(wastage)} delta={weekDelta(wastage, rowTotal(last.prior, "total_wastage"), false)} hint={wastage == null ? "Not recorded" : "Recorded in Cooking the Books"} footer={<CardLink href="/wastage">See what was wasted</CardLink>} />
        <StatCard label="Review rating last week" value={rating == null ? "—" : `${formatNumber(rating, 1)} stars`} delta={weekDelta(rating, rowTotal(last.prior, "review_average"), true)} hint={rating == null ? "No reviews that week" : undefined} footer={<CardLink href="/reviews">Read reviews</CardLink>} />
        <StatCard label="Bookings today" value={d?.coversToday.bookings == null ? "—" : formatNumber(d.coversToday.bookings)} hint={d?.coversToday.covers == null ? "Covers not available" : `${formatNumber(d.coversToday.covers)} covers booked`} footer={<CardLink href="/reservations">See bookings</CardLink>} />
        <StatCard label="Wages this fortnight" value={data.wages === undefined ? "—" : formatCurrency(data.wages, { cents: false })} hint={data.wages === undefined ? "Owners and managers only" : "Recorded wages, before super"} footer={<CardLink href="/staff">See hours and roster</CardLink>} />
      </div>

      <TopSellers items={topSellers.slice(0, 5)} />
      <EditorialSections data={data} />
    </div>
  );
}

function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-body-medium text-accent-600 hover:text-accent-700 hover:underline">
      {children}
    </Link>
  );
}

/** Everything blocking a trustworthy weekly report, each with the one place to fix it. */
function NeedsYou({ data }: { data: DashboardData }) {
  const { openConflicts } = useShellStatus();
  const failing = data.sources.filter((s) => s.status !== "success");
  const rows: { href: string; count: number; title: string; detail: string }[] = [];
  if (openConflicts) rows.push({ href: "/reconciliation", count: openConflicts, title: `Resolve ${openConflicts} conflicting figure${openConflicts === 1 ? "" : "s"}`, detail: "Sources disagree, so these stay out of the report until you decide." });
  if (failing.length) rows.push({ href: "/data-health", count: failing.length, title: `Check ${failing.length} source${failing.length === 1 ? "" : "s"} not delivering`, detail: failing.slice(0, 3).map((s) => s.name).join(", ") + (failing.length > 3 ? " and more" : "") });
  const tasks = data.attention.filter((a) => a.href !== "/reconciliation" && !a.href.startsWith("/reconciliation?"));
  if (tasks.length) rows.push({ href: "/my-work", count: tasks.length, title: `Follow up ${tasks.length} task${tasks.length === 1 ? "" : "s"}`, detail: tasks[0].title });
  return (
    <section aria-labelledby="needs-you" className="flex flex-col rounded-card bg-ink p-8 text-stone shadow-panel">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="needs-you" className="text-xl font-medium">Before the report goes out</h2>
        <span className={cn("rounded-full px-4 py-1 text-body-medium", rows.length ? "bg-brand text-white" : "bg-[#12b3ad] text-white")}>
          {rows.length ? `${rows.length} to do` : "All clear"}
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="mt-6 text-body-regular text-stone/70">No conflicts, every source is delivering and you have no open tasks.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.href}>
              <Link href={r.href} className="group flex items-center gap-4 rounded-2xl p-4 transition-colors hover:bg-white/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                <span className="w-10 shrink-0 text-3xl font-light tabular-nums">{r.count}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-body-medium">{r.title}</span>
                  <span className="block truncate text-body-regular text-stone/60">{r.detail}</span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-stone/50 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SalesPanel({ trend, known, total }: { trend: DashboardData["trend"]; known: number; total: number }) {
  const max = Math.max(...trend.map((p) => p.value ?? 0), 1);
  return (
    <section aria-labelledby="sales-by-day" className="flex flex-col rounded-card p-8 text-white shadow-[0_24px_64px_-24px_rgba(240,122,58,0.8)]" style={{ background: `linear-gradient(135deg, #f59a5e, ${ORANGE} 56%, #e8682a)` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="sales-by-day" className="text-xl font-medium">Net sales by day</h2>
        <Link href="/sales" className="text-body-medium text-white/90 hover:text-white hover:underline">Open sales</Link>
      </div>
      <p className="mt-2 text-body-regular text-white/80">
        {known} of {total} days have resolved figures. A dashed mark means that day&apos;s sales aren&apos;t available.
      </p>
      <div className="mt-8 flex h-40 flex-1 items-end gap-2" role="img" aria-label={`Net sales for ${total} days, ${known} available`}>
        {trend.map((p) => (
          <div key={p.date} className="flex flex-1 flex-col items-center gap-2">
            <div className="relative flex h-32 w-full items-end justify-center">
              {p.value == null ? (
                <span className="h-6 w-1 rounded-full border border-dashed border-white/80" title={`${weekday(p.date)} ${dayNum(p.date)}: unavailable`} />
              ) : (
                <span className="w-2 rounded-full bg-white" style={{ height: `${Math.max(6, (p.value / max) * 100)}%` }} title={`${weekday(p.date)} ${dayNum(p.date)}: $${formatNumber(p.value)}`} />
              )}
            </div>
            <span className="text-caption-1-regular tabular-nums text-white/80">{dayNum(p.date)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Ranked bars: easier to compare than columns, and names stay readable. */
function TopSellers({ items }: { items: DashboardData["topSellers"] }) {
  const max = Math.max(...items.map((i) => i.amount ?? 0), 1);
  return (
    <section aria-labelledby="top-sellers" className="rounded-card bg-card p-8 ring-1 ring-ink/8">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h2 id="top-sellers" className="text-xl font-medium text-text-primary">What sold best this fortnight</h2>
          <p className="mt-2 text-body-regular text-text-secondary">Net sales by product. An asterisk means the sources disagree on that product.</p>
        </div>
        <Link href="/products" className="text-body-medium text-accent-600 hover:underline">All products</Link>
      </div>
      {items.length === 0 ? <p className="mt-6 text-body-regular text-text-secondary">No product sales in this period.</p> : (
        <ol className="mt-6 flex flex-col gap-4">
          {items.map((it, i) => (
            <li key={it.name} className="grid grid-cols-[minmax(8rem,14rem)_1fr_6rem] items-center gap-4">
              <span className="truncate text-body-medium text-text-primary">{titleCase(it.name)}{it.conflict ? " *" : ""}</span>
              <span className="h-4 overflow-hidden rounded-full bg-background-tertiary-default">
                {it.amount == null ? null : <span className="block h-full rounded-full" style={{ width: `${(it.amount / max) * 100}%`, background: i === 0 ? TEAL : "#7fd3cf" }} />}
              </span>
              <span className="text-right text-body-medium tabular-nums text-text-primary">{it.amount == null ? "—" : `$${formatNumber(it.amount)}`}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
