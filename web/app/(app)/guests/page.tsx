import { RiArrowRightLine } from "@remixicon/react";
import Link from "next/link";
import type { SearchParams } from "nuqs/server";
import { RankedList } from "@/components/charts/ranked-list";
import { BookedCoversByDay, BookedCoversTrend } from "@/components/guests/guests-charts";
import { GuestDaysTable, ReviewsTable } from "@/components/guests/guests-tables";
import { SectionCard } from "@/components/layout/section-card";
import { TabbedCard } from "@/components/layout/tabbed-card";
import { MetricGrid } from "@/components/metrics/metric-grid";
import { MetricTile } from "@/components/metrics/metric-tile";
import { Await } from "@/components/states/await";
import { Notice } from "@/components/states/notice";
import { SectionStatusView, type SectionStatus } from "@/components/states/section-status";
import { UnderDevelopment } from "@/components/states/under-development";
import { RecordTabs } from "@/components/tables/record-tabs";
import { AreaPage } from "@/components/templates/area-page";
import { buttonVariants } from "@/components/ui/button";
import { getApi } from "@/lib/api/server";
import { formatValue } from "@/lib/format";
import { GUESTS_SCOPE, loadGuests, type GuestHeadline } from "@/lib/guests/guests";
import { navItemFor } from "@/lib/nav";
import { dayList, type Loaded } from "@/lib/sales/sales";
import { loadGuestsRecords, loadUrlState, withGuestsState, withUrlState, type GuestsTab } from "@/lib/url-state/parsers";
import { venueToday, weekOf } from "@/lib/url-state/period";

const NOT_FINISHED = "No trading day in this period has finished yet";

function status<T>(loaded: Loaded<T>, what: string, empty?: (value: T) => string | null): SectionStatus {
  if (loaded.kind === "denied") return { kind: "denied", what };
  if (loaded.kind === "error") return { kind: "error", what };
  const message = empty?.(loaded.value);
  return message ? { kind: "empty", message } : { kind: "ready" };
}

function tile(headline: GuestHeadline, state: Parameters<typeof withUrlState>[1]) {
  const note = headline.note
    ? headline.note.href
      ? <Link href={withUrlState(headline.note.href, state)} className="text-primary underline-offset-4 hover:underline">{headline.note.text}</Link>
      : headline.note.text
    : undefined;
  return <MetricTile key={headline.label} size="md" label={headline.label} unit={headline.unit} polarity={headline.polarity}
    figure={headline.figure} comparisons={headline.comparisons} note={note} precise={headline.precise} />;
}

export default async function GuestsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [state, records] = await Promise.all([loadUrlState(searchParams), loadGuestsRecords(searchParams)]);
  const today = venueToday();
  const period = state.period ?? weekOf(today);
  const unsplit = state.scope === "both" ? undefined : GUESTS_SCOPE;
  const sections = loadGuests(await getApi(), { period, scope: state.scope, today, tab: records.tab, sentiment: records.sentiment }).then(guestsSections);
  const slot = (key: keyof Awaited<typeof sections>) => <Await promise={sections}>{section => section[key]}</Await>;

  return (
    <AreaPage
      title={navItemFor("/guests")!.label}
      verdict={slot("verdict")}
      chart={slot("chart")}
      drivers={unsplit ? false : slot("drivers")}
      outOfTarget={slot("outOfTarget")}
      table={slot("table")}
      underDevelopment={
        <>
          <UnderDevelopment title="Functions and events" description="The pipeline of enquiries, holds and confirmed functions." />
          <UnderDevelopment title="Marketing" description="Campaigns and what they brought in." />
        </>
      }
    />
  );

  function guestsSections(model: Awaited<ReturnType<typeof loadGuests>>) {
    const finished = model.window.cutoff;
    const hrefFor = (patch: { tab?: GuestsTab; sentiment?: "negative" | null }) =>
      withGuestsState("/guests", { ...state, ...records, record: null, ...(patch.tab ? { sentiment: null } : {}), ...patch });

    const tabs = [
      { value: "days", label: "Days", href: hrefFor({ tab: "days" }) },
      { value: "reviews", label: "Reviews", href: hrefFor({ tab: "reviews" }) },
    ];

    const reviewMixStatus: SectionStatus = !finished ? { kind: "empty", message: NOT_FINISHED }
      : status(model.reviewMix, "reviews", mix => mix.ratings.some(bucket => bucket.given) || mix.aspects.length ? null : "No reviews in this period");
    const mix = model.reviewMix.kind === "ok" ? model.reviewMix.value : { aspects: [], ratings: [], sentiment: [] };
    const reviewed = mix.sentiment.reduce((total, entry) => total + entry.count, 0);

    const recordsView = (() => {
      if (records.tab === "reviews") {
        if (!finished) return <SectionStatusView status={{ kind: "empty", message: NOT_FINISHED }} />;
        const reviews = model.reviews;
        if (!reviews) return null;
        if (reviews.kind !== "ok") return <SectionStatusView status={reviews.kind === "denied" ? { kind: "denied", what: "reviews" } : { kind: "error", what: "reviews" }} />;
        return <ReviewsTable rows={reviews.value} />;
      }
      const days = status(model.days, "OpenTable bookings");
      return days.kind === "ready" && model.days.kind === "ok" ? <GuestDaysTable rows={model.days.value} /> : <SectionStatusView status={days as Exclude<SectionStatus, { kind: "ready" }>} />;
    })();

    const negative = model.negativeReviews ?? 0;
    const problems = [
      model.missing.length ? `OpenTable sent nothing for ${dayList(model.missing)}.` : null,
      model.awaiting.length ? `No-shows and seated covers aren't captured yet for ${dayList(model.awaiting)}.` : null,
      model.conflicts.length ? `Sources disagree on covers for ${dayList(model.conflicts)}.` : null,
      negative ? `${negative === 1 ? "1 review was" : `${negative} reviews were`} negative.` : null,
    ].filter(Boolean);

    return {
      verdict: <MetricGrid columns={5}>{model.headlines.map(headline => tile(headline, state))}</MetricGrid>,
      chart: unsplit ? (
        <Notice tone="info">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>{unsplit}, so the trend and breakdowns show for Both only.</span>
            <Link href={withGuestsState("/guests", { ...state, ...records, scope: "both" })} className={buttonVariants({ variant: "outline", size: "sm" })}>
              Show Both<RiArrowRightLine aria-hidden />
            </Link>
          </span>
        </Notice>
      ) : (
        <BookedCoversTrend weeks={model.chart.kind === "ok" ? model.chart.value : []} from={model.chartFrom} status={status(model.chart, "OpenTable bookings")} />
      ),
      drivers: unsplit ? false : (
        <div className="@container">
          <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
            <BookedCoversByDay days={model.days.kind === "ok" ? model.days.value : []} today={today} status={status(model.days, "OpenTable bookings")} />
            <TabbedCard title="What reviewers say" viewKey="reviews" views={[
              {
                value: "mentions", label: "Mentions", description: "What reviews mention, with how many were negative.",
                status: reviewMixStatus,
                content: <RankedList caption="Review mentions" items={mix.aspects.map(aspect => ({
                  key: aspect.aspect, label: aspect.aspect, value: aspect.mentions,
                  display: aspect.mentions.toLocaleString("en-AU"),
                  detail: aspect.negative ? `${aspect.negative} negative` : undefined,
                }))} />,
              },
              {
                value: "stars", label: "Stars", description: "Overall rating given in each review.",
                status: reviewMixStatus,
                content: <RankedList caption="Reviews by star rating" items={[...mix.ratings].sort((a, b) => b.stars - a.stars).map(bucket => ({
                  key: String(bucket.stars), label: `${bucket.stars} ${bucket.stars === 1 ? "star" : "stars"}`, value: bucket.given,
                  display: bucket.given.toLocaleString("en-AU"),
                }))} />,
              },
              {
                value: "sentiment", label: "Sentiment", description: "How each review reads, as positive, neutral or negative.",
                status: reviewMixStatus,
                content: <RankedList caption="Reviews by sentiment" items={[...mix.sentiment].sort((a, b) => Number(a.key === "unclassified") - Number(b.key === "unclassified") || b.count - a.count).map(entry => ({
                  key: entry.key, label: entry.label, value: entry.count, muted: entry.key === "unclassified",
                  display: entry.count.toLocaleString("en-AU"),
                  detail: reviewed ? formatValue((entry.count / reviewed) * 100, "percent") : undefined,
                }))} />,
              },
            ]} />
          </div>
        </div>
      ),
      outOfTarget: problems.length ? (
        <Notice tone="caution">
          <span className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <span>{problems.join(" ")}</span>
            <span className="flex flex-wrap gap-2">
              {negative ? (
                <Link href={hrefFor({ tab: "reviews", sentiment: "negative" })} scroll={false} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Read them<RiArrowRightLine aria-hidden />
                </Link>
              ) : null}
              {model.missing.length || model.awaiting.length || model.conflicts.length ? (
                <Link href={withUrlState(model.conflicts.length ? "/data/conflicts" : "/data/sources", state)} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Review in Data<RiArrowRightLine aria-hidden />
                </Link>
              ) : null}
            </span>
          </span>
        </Notice>
      ) : null,
      table: 
        <SectionCard title="Records" description={records.tab === "reviews" ? "Newest first. Open a review to read it in full." : undefined}>
          <div className="flex flex-col gap-4">
            <RecordTabs label="Guest records" value={records.tab} tabs={tabs} />
            {recordsView}
          </div>
        </SectionCard>
      ,
    };
  }
}
