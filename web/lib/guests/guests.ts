import type { Comparison } from "@/components/metrics/comparisons";
import type { Figure } from "@/components/metrics/figure";
import type {
  AspectSentimentSummary,
  CoversMetric,
  DataCompleteness,
  RatingBucket,
  ReportingApi,
  ReservationSummary,
  ReviewOverview,
  ReviewSentiment,
  ReviewView,
} from "@/lib/api/types";
import { amount, chartWeeks, datesOf, dayList, load, map, salesWindow, type Loaded, type SalesWindow } from "@/lib/sales/sales";
import { addDays, rangeDays, weekOf, type Period } from "@/lib/url-state/period";
import type { GuestsTab, ReviewSentimentFilter, Scope } from "@/lib/url-state/parsers";

export const GUESTS_SCOPE = "Guests aren't split by Food and Bev";
export const OPENTABLE = "OPENTABLE";
const COMPLETENESS_MAX_DAYS = 92;
const LAST_YEAR = -364;

export interface GuestHeadline {
  label: string;
  unit: "count" | "percent" | "rating";
  polarity: "higherIsBetter" | "lowerIsBetter";
  figure: Figure;
  comparisons: Comparison[];
  note?: { text: string; href?: string };
  precise?: boolean;
}

export type GuestDayStatus = "complete" | "awaiting" | "missing" | "ahead";

export interface GuestDay {
  date: string;
  status: GuestDayStatus;
  bookings: number | null;
  bookedCovers: number | null;
  bookedCoversLastYear: number | null;
  cancelled: number | null;
  noShows: number | null;
  walkIns: number | null;
  seated: number | null;
  arrived: number | null;
  arrivedShare: number | null;
  avgPartySize: number | null;
  coversSource: string | null;
  hasConflict: boolean;
}

export interface GuestWeek { week: string; booked: number | null; lastYear: number | null }

export interface SentimentCount { key: ReviewSentimentFilter | "unclassified"; label: string; count: number }

export interface ReviewMix { aspects: AspectSentimentSummary[]; ratings: RatingBucket[]; sentiment: SentimentCount[] }

export interface GuestsModel {
  window: SalesWindow;
  headlines: GuestHeadline[];
  chart: Loaded<GuestWeek[]>;
  chartFrom: string;
  days: Loaded<GuestDay[]>;
  missing: string[];
  awaiting: string[];
  conflicts: string[];
  reviewMix: Loaded<ReviewMix>;
  negativeReviews: number | null;
  reviews: Loaded<ReviewView[]> | null;
}

function byDate<T extends { date: string }>(rows: readonly T[]): Map<string, T> {
  return new Map(rows.map(row => [row.date, row]));
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function percentOf(ratio: ReservationSummary["bookingToCoverConversion"]): number | null {
  const value = amount(ratio);
  return value === null ? null : value * 100;
}

export function sentimentCounts(overview: ReviewOverview): SentimentCount[] {
  const counts: SentimentCount[] = [
    { key: "positive", label: "Positive", count: overview.positive },
    { key: "neutral", label: "Neutral", count: overview.neutral },
    { key: "negative", label: "Negative", count: overview.negative },
  ];
  const unclassified = overview.total - overview.positive - overview.neutral - overview.negative;
  return unclassified > 0 ? [...counts, { key: "unclassified", label: "Not classified yet", count: unclassified }] : counts;
}

export function missingDays(dates: readonly string[], summaries: ReadonlyMap<string, ReservationSummary>, completeness: DataCompleteness | null): string[] {
  const quiet = new Set((completeness?.days ?? [])
    .filter(day => day.source === OPENTABLE && (day.status === "EMPTY" || day.status === "NOT_EXPECTED"))
    .map(day => day.date));
  return dates.filter(date => !summaries.has(date) && !quiet.has(date));
}

export function guestDays(dates: readonly string[], today: string, summaries: readonly ReservationSummary[], lastYear: readonly ReservationSummary[] | null,
  covers: readonly CoversMetric[], missing: readonly string[]): GuestDay[] {
  const now = byDate(summaries);
  const before = lastYear ? byDate(lastYear) : null;
  const conflicts = new Set(covers.filter(day => day.hasConflict).map(day => day.date));
  const sources = new Map(covers.map(day => [day.date, day.authoritativeSource || null]));
  return dates.map(date => {
    const day = now.get(date);
    const previous = before?.get(addDays(date, LAST_YEAR));
    const bookedCoversLastYear = before ? previous?.bookedCovers ?? null : null;
    if (missing.includes(date)) {
      return {
        date, status: "missing", bookings: null, bookedCovers: null, bookedCoversLastYear, cancelled: null, noShows: null, walkIns: null, seated: null,
        arrived: null, arrivedShare: null, avgPartySize: null, coversSource: null, hasConflict: false,
      };
    }
    const status: GuestDayStatus = date >= today ? "ahead" : day && day.covers === null ? "awaiting" : "complete";
    return {
      date,
      status,
      bookings: day?.bookings ?? 0,
      bookedCovers: day?.bookedCovers ?? 0,
      bookedCoversLastYear,
      cancelled: day?.cancelled ?? 0,
      noShows: day ? day.noShows : null,
      walkIns: day ? day.walkIns : null,
      seated: day ? day.covers : null,
      arrived: day ? day.attended : null,
      arrivedShare: percentOf(day?.bookingToCoverConversion ?? null),
      avgPartySize: amount(day?.avgPartySize ?? null),
      coversSource: sources.get(date) ?? null,
      hasConflict: conflicts.has(date),
    };
  });
}

function partial(missing: readonly string[]): { kind: "partial"; text: string } | undefined {
  return missing.length ? { kind: "partial", text: `No OpenTable data for ${dayList(missing)}` } : undefined;
}

function lastYearTotal(days: readonly GuestDay[], pick: (day: GuestDay) => number | null): number | null {
  const values = days.map(pick);
  return values.length && values.every(value => value !== null) ? sum(values as number[]) : null;
}

export function averageRating(ratings: readonly RatingBucket[]): number | null {
  const given = sum(ratings.map(bucket => bucket.given));
  return given ? sum(ratings.map(bucket => bucket.stars * bucket.given)) / given : null;
}

export function guestHeadlines({ window, scope, days, lastYearDays, ratings, ratingsLastYear, overview }: {
  window: SalesWindow;
  scope: Scope;
  days: Loaded<GuestDay[]>;
  lastYearDays: Loaded<ReservationSummary[]>;
  ratings: Loaded<RatingBucket[]>;
  ratingsLastYear: Loaded<RatingBucket[]>;
  overview: Loaded<ReviewOverview>;
}): GuestHeadline[] {
  const covers: GuestHeadline = { label: "Booked covers", unit: "count", polarity: "higherIsBetter", figure: { kind: "loading" }, comparisons: [], note: { text: "No target set", href: "/plan/targets" } };
  const bookings: GuestHeadline = { label: "Bookings", unit: "count", polarity: "higherIsBetter", figure: { kind: "loading" }, comparisons: [] };
  const noShows: GuestHeadline = { label: "No-show rate", unit: "percent", polarity: "lowerIsBetter", figure: { kind: "loading" }, comparisons: [] };
  const rating: GuestHeadline = { label: "Review rating", unit: "rating", polarity: "higherIsBetter", figure: { kind: "loading" }, comparisons: [] };
  const recommend: GuestHeadline = { label: "Would recommend", unit: "percent", polarity: "higherIsBetter", figure: { kind: "loading" }, comparisons: [] };
  const all = [covers, bookings, noShows, rating, recommend];
  if (scope !== "both") return all.map(headline => ({ ...headline, note: undefined, figure: { kind: "missing", reason: GUESTS_SCOPE } }));
  if (!window.cutoff) return all.map(headline => ({ ...headline, note: undefined, figure: { kind: "missing", reason: "No trading day has finished yet" } }));

  if (days.kind !== "ok") {
    const figure: Figure = days.kind === "denied" ? { kind: "denied", what: "bookings" } : { kind: "missing", reason: "OpenTable bookings couldn't be loaded" };
    covers.figure = figure;
    bookings.figure = figure;
    noShows.figure = figure;
  } else {
    const finished = days.value.filter(day => day.status !== "ahead");
    const missing = finished.filter(day => day.status === "missing").map(day => day.date);
    const present = finished.filter(day => day.status !== "missing");
    const note = partial(missing);
    if (!present.length) {
      const figure: Figure = { kind: "missing", reason: missing.length ? `No OpenTable data for ${dayList(missing)}` : "No bookings in this period" };
      covers.figure = figure;
      bookings.figure = figure;
    } else {
      covers.figure = { kind: "value", value: sum(present.map(day => day.bookedCovers ?? 0)), note };
      bookings.figure = { kind: "value", value: sum(present.map(day => day.bookings ?? 0)), note };
      const cancelled = sum(present.map(day => day.cancelled ?? 0));
      if (cancelled) bookings.note = { text: `${cancelled.toLocaleString("en-AU")} cancelled` };
      if (lastYearDays.kind === "ok") {
        covers.comparisons = [{ kind: "lastYear", value: lastYearTotal(present, day => day.bookedCoversLastYear) }];
        const before = byDate(lastYearDays.value);
        bookings.comparisons = [{ kind: "lastYear", value: lastYearTotal(present, day => before.get(addDays(day.date, LAST_YEAR))?.bookings ?? null) }];
      }
    }
    const settled = present.filter(day => day.noShows !== null);
    const awaiting = present.filter(day => day.noShows === null).map(day => day.date);
    const expected = sum(settled.map(day => (day.bookings ?? 0) - (day.cancelled ?? 0) - (day.walkIns ?? 0)));
    if (!settled.length || !expected) {
      noShows.figure = { kind: "missing", reason: awaiting.length ? `Outcomes not yet captured from OpenTable for ${dayList(awaiting)}` : "No bookings in this period" };
    } else {
      const gaps = [...missing, ...awaiting].sort();
      noShows.figure = {
        kind: "value",
        value: (sum(settled.map(day => day.noShows ?? 0)) / expected) * 100,
        note: gaps.length ? { kind: "partial", text: awaiting.length && !missing.length ? `Outcomes not yet captured for ${dayList(awaiting)}` : `Without ${dayList(gaps)}` } : undefined,
      };
    }
  }

  if (ratings.kind !== "ok") {
    rating.figure = ratings.kind === "denied" ? { kind: "denied", what: "reviews" } : { kind: "missing", reason: "Reviews couldn't be loaded" };
  } else {
    const average = averageRating(ratings.value);
    const count = overview.kind === "ok" ? overview.value.total : sum(ratings.value.map(bucket => bucket.given));
    rating.figure = average === null ? { kind: "missing", reason: count ? "No review in this period has a rating" : "No reviews in this period" } : { kind: "value", value: average };
    rating.precise = true;
    if (average !== null) rating.note = { text: `${count.toLocaleString("en-AU")} ${count === 1 ? "review" : "reviews"}` };
    if (average !== null && ratingsLastYear.kind === "ok") rating.comparisons = [{ kind: "lastYear", value: averageRating(ratingsLastYear.value) }];
  }
  recommend.figure = recommendFigure(overview);
  return all;
}

function recommendFigure(overview: Loaded<ReviewOverview>): Figure {
  if (overview.kind === "denied") return { kind: "denied", what: "reviews" };
  if (overview.kind !== "ok") return { kind: "missing", reason: "Reviews couldn't be loaded" };
  if (!overview.value.total) return { kind: "missing", reason: "No reviews in this period" };
  const value = overview.value.wouldRecommendPct;
  return value === null ? { kind: "missing", reason: "No review in this period says whether they'd recommend" } : { kind: "value", value };
}

export function guestWeeks(weeks: readonly string[], summaries: readonly ReservationSummary[], lastYear: readonly ReservationSummary[] | null, missing: ReadonlySet<string>): GuestWeek[] {
  const now = byDate(summaries);
  const before = lastYear ? byDate(lastYear) : null;
  return weeks.map(monday => {
    const dates = datesOf(monday, addDays(monday, 6));
    const gap = dates.some(date => missing.has(date));
    const lastYearDates = dates.map(date => addDays(date, LAST_YEAR));
    const lastYearRows = before ? lastYearDates.map(date => before.get(date)) : [];
    return {
      week: monday,
      booked: gap ? null : sum(dates.map(date => now.get(date)?.bookedCovers ?? 0)),
      lastYear: before && lastYearRows.every(Boolean) ? sum(lastYearRows.map(row => row?.bookedCovers ?? 0)) : null,
    };
  });
}

const SENTIMENT: Record<ReviewSentimentFilter, ReviewSentiment> = { positive: "POSITIVE", neutral: "NEUTRAL", negative: "NEGATIVE" };

export async function loadGuests(api: ReportingApi, { period, scope, today, tab, sentiment }: {
  period: Period; scope: Scope; today: string; tab: GuestsTab; sentiment: ReviewSentimentFilter | null;
}): Promise<GuestsModel> {
  const window = salesWindow(period, today);
  const cutoff = window.cutoff;
  const weeks = chartWeeks(window, today).filter(monday => addDays(monday, 6) < today);
  const chartFrom = weeks[0] ?? weekOf(today).start;
  const chartTo = weeks.length ? addDays(weeks[weeks.length - 1], 6) : addDays(today, -1);
  const from = window.start < chartFrom ? window.start : chartFrom;
  const to = window.end > chartTo ? window.end : chartTo;
  const reviewTo = cutoff ?? window.start;
  const completenessFrom = rangeDays({ start: window.start, end: cutoff ?? window.start }) > COMPLETENESS_MAX_DAYS ? addDays(cutoff ?? window.start, 1 - COMPLETENESS_MAX_DAYS) : window.start;
  const [summaries, lastYear, covers, completeness, overview, ratings, ratingsLastYear, aspects, reviews] = await Promise.all([
    load(api.getReservationDays(from, to)),
    load(api.getReservationDays(addDays(from, LAST_YEAR), addDays(to, LAST_YEAR))),
    cutoff ? load(api.getReservationCovers(window.start, cutoff)) : Promise.resolve(null),
    cutoff ? load(api.getDataCompleteness(completenessFrom, cutoff)) : Promise.resolve(null),
    cutoff ? load(api.getReviewOverview(window.start, cutoff)) : Promise.resolve(null),
    cutoff ? load(api.getReviewRatings(window.start, cutoff)) : Promise.resolve(null),
    cutoff ? load(api.getReviewRatings(addDays(window.start, LAST_YEAR), addDays(cutoff, LAST_YEAR))) : Promise.resolve(null),
    cutoff ? load(api.getReviewAspects(window.start, cutoff)) : Promise.resolve(null),
    tab === "reviews" && cutoff ? load(api.listReviews({ from: window.start, to: reviewTo, ...(sentiment ? { sentiment: SENTIMENT[sentiment] } : {}) })) : Promise.resolve(null),
  ]);
  const none = <T,>(value: T): Loaded<T> => ({ kind: "ok", value });
  const finishedDates = cutoff ? datesOf(window.start, cutoff) : [];
  const periodDates = datesOf(window.start, window.end);
  const known = summaries.kind === "ok" ? byDate(summaries.value) : new Map<string, ReservationSummary>();
  const audit = completeness?.kind === "ok" ? completeness.value : null;
  const missing = summaries.kind === "ok" ? missingDays(finishedDates, known, audit) : [];
  const chartMissing = summaries.kind === "ok"
    ? new Set(missingDays(weeks.flatMap(monday => datesOf(monday, addDays(monday, 6))), known, audit))
    : new Set<string>();
  const lastYearRows = lastYear.kind === "ok" ? lastYear.value : null;
  const coverRows = covers?.kind === "ok" ? covers.value : [];
  const days = map(summaries, rows => guestDays(periodDates, today, rows, lastYearRows, coverRows, missing));
  const ratingsLoaded = ratings ?? none<RatingBucket[]>([]);
  const reviewMix: Loaded<ReviewMix> = !aspects || !ratings || !overview ? none({ aspects: [], ratings: [], sentiment: [] })
    : aspects.kind !== "ok" ? aspects : ratings.kind !== "ok" ? ratings : overview.kind !== "ok" ? overview
    : { kind: "ok", value: { aspects: aspects.value, ratings: ratings.value, sentiment: sentimentCounts(overview.value) } };
  return {
    window,
    headlines: guestHeadlines({
      window,
      scope,
      days,
      lastYearDays: lastYear,
      ratings: ratingsLoaded,
      ratingsLastYear: ratingsLastYear ?? none<RatingBucket[]>([]),
      overview: overview ?? none<ReviewOverview>({ total: 0, averageRating: 0, positive: 0, neutral: 0, negative: 0, wouldRecommendPct: null }),
    }),
    chart: map(summaries, rows => guestWeeks(weeks, rows, lastYearRows, chartMissing)),
    chartFrom,
    days,
    missing,
    awaiting: days.kind === "ok" ? days.value.filter(day => day.status === "awaiting").map(day => day.date) : [],
    conflicts: coverRows.filter(day => day.hasConflict).map(day => day.date),
    reviewMix,
    negativeReviews: overview?.kind === "ok" ? overview.value.negative : null,
    reviews,
  };
}
