import { describe, expect, it } from "vitest";
import { createDemoCashApi } from "@/lib/api/demo-cash";
import { createDemoGuestsApi, demoGuestGaps, demoReservationDay } from "@/lib/api/demo-guests";
import { demoDataCompleteness } from "@/lib/api/demo-reporting";
import type { DataCompleteness, ReportingApi, ReservationSummary } from "@/lib/api/types";
import type { SalesWindow } from "@/lib/sales/sales";
import { addDays, weekOf } from "@/lib/url-state/period";
import { averageRating, GUESTS_SCOPE, guestDays, guestHeadlines, guestWeeks, loadGuests, missingDays, sentimentCounts } from "./guests";

const TODAY = "2026-12-17";
const WEEK: SalesWindow = { start: "2026-12-07", end: "2026-12-13", cutoff: "2026-12-13", complete: true };
const DATES = ["2026-12-07", "2026-12-08", "2026-12-09"];

function summary(date: string, patch: Partial<ReservationSummary> = {}): ReservationSummary {
  return {
    date, bookings: 10, attended: 8, covers: 30, cancelled: 1, noShows: 1, walkIns: 0, bookedCovers: 32, expectedBookings: 9,
    avgPartySize: null, noShowRate: null, bookingToCoverConversion: null, ...patch,
  };
}

function completeness(days: { date: string; status: "EMPTY" | "MISSING" }[]): DataCompleteness {
  return { from: DATES[0], to: DATES[2], timezone: "Australia/Melbourne", generatedAt: "", sources: [], salesAgreement: [], days: days.map(day => ({ source: "OPENTABLE", reason: "", ...day })) };
}

describe("guest days", () => {
  it("treats a day OpenTable sent nothing for as missing, but a confirmed empty day as no bookings", () => {
    const rows = new Map([[DATES[0], summary(DATES[0])]]);
    expect(missingDays(DATES, rows, completeness([{ date: DATES[1], status: "EMPTY" }]))).toEqual([DATES[2]]);
  });

  it("leaves a missing day's figures missing, never zero, and marks uncaptured outcomes as awaiting", () => {
    const days = guestDays(DATES, TODAY, [summary(DATES[0]), summary(DATES[1], { covers: null, noShows: null, walkIns: null, attended: null })], null, [], [DATES[2]]);
    expect(days.map(day => day.status)).toEqual(["complete", "awaiting", "missing"]);
    expect(days[2].bookedCovers).toBeNull();
    expect(days[1].noShows).toBeNull();
    expect(days[1].bookedCovers).toBe(32);
  });

  it("carries arrivals, party size and the covers source, leaving uncaptured outcomes and missing days missing", () => {
    const covers = [{ date: DATES[0], covers: 30, authoritativeSource: "OPENTABLE", hasConflict: false }];
    const days = guestDays(DATES, TODAY, [
      summary(DATES[0], { avgPartySize: "3.75", bookingToCoverConversion: 0.8 }),
      summary(DATES[1], { covers: null, noShows: null, walkIns: null, attended: null }),
    ], null, covers, [DATES[2]]);
    expect(days[0]).toMatchObject({ arrived: 8, arrivedShare: 80, avgPartySize: 3.75, coversSource: "OPENTABLE" });
    expect(days[1]).toMatchObject({ arrived: null, arrivedShare: null, avgPartySize: null, coversSource: null });
    expect(days[2]).toMatchObject({ arrived: null, arrivedShare: null, avgPartySize: null, coversSource: null });
  });
});

describe("guest headlines", () => {
  const ok = <T,>(value: T) => ({ kind: "ok" as const, value });
  const ratings = ok([{ stars: 5, given: 3, predicted: 3 }, { stars: 2, given: 1, predicted: 1 }]);
  const overview = ok({ total: 4, averageRating: 4.25, positive: 3, neutral: 0, negative: 1, wouldRecommendPct: 75 });

  it("says every tile isn't split under Food or Bev, without the target link", () => {
    const headlines = guestHeadlines({ window: WEEK, scope: "food", days: ok([]), lastYearDays: ok([]), ratings, ratingsLastYear: ok([]), overview });
    expect(headlines.map(headline => headline.figure)).toEqual(Array(5).fill({ kind: "missing", reason: GUESTS_SCOPE }));
    expect(headlines[0].note).toBeUndefined();
  });

  it("sums present days, marks the period partial and names the missing day", () => {
    const days = guestDays(DATES, TODAY, [summary(DATES[0]), summary(DATES[1])], [summary(addDays(DATES[0], -364), { bookedCovers: 20 }), summary(addDays(DATES[1], -364), { bookedCovers: 20 })], [], [DATES[2]]);
    const [covers, , noShows] = guestHeadlines({ window: WEEK, scope: "both", days: ok(days), lastYearDays: ok([]), ratings, ratingsLastYear: ok([]), overview });
    expect(covers.figure).toEqual({ kind: "value", value: 64, note: { kind: "partial", text: "No OpenTable data for Wed 9 Dec" } });
    expect(covers.comparisons).toEqual([{ kind: "lastYear", value: 40 }]);
    expect(covers.note).toEqual({ text: "No target set", href: "/plan/targets" });
    expect(noShows.figure.kind).toBe("value");
  });

  it("leaves the no-show rate missing until OpenTable outcomes are captured", () => {
    const days = guestDays(DATES.slice(0, 1), TODAY, [summary(DATES[0], { covers: null, noShows: null, walkIns: null, attended: null })], null, [], []);
    const [, , noShows] = guestHeadlines({ window: WEEK, scope: "both", days: ok(days), lastYearDays: ok([]), ratings, ratingsLastYear: ok([]), overview });
    expect(noShows.figure).toEqual({ kind: "missing", reason: "Outcomes not yet captured from OpenTable for Mon 7 Dec" });
  });

  it("averages given stars and shows reviews as denied for a 403", () => {
    expect(averageRating(ratings.value)).toBe(4.25);
    expect(averageRating([{ stars: 5, given: 0, predicted: 0 }])).toBeNull();
    const headlines = guestHeadlines({ window: WEEK, scope: "both", days: ok([]), lastYearDays: ok([]), ratings: { kind: "denied" }, ratingsLastYear: { kind: "denied" }, overview: { kind: "denied" } });
    expect(headlines[3].figure).toEqual({ kind: "denied", what: "reviews" });
  });
});

describe("would recommend and sentiment", () => {
  const ok = <T,>(value: T) => ({ kind: "ok" as const, value });
  const base = { total: 4, averageRating: 4, positive: 2, neutral: 1, negative: 0, wouldRecommendPct: 75 as number | null };
  const recommend = (overview: Parameters<typeof guestHeadlines>[0]["overview"]) =>
    guestHeadlines({ window: WEEK, scope: "both", days: ok([]), lastYearDays: ok([]), ratings: ok([]), ratingsLastYear: ok([]), overview })[4];

  it("shows the share that would recommend, and leaves it missing when no review answered or none came in", () => {
    expect(recommend(ok(base)).figure).toEqual({ kind: "value", value: 75 });
    expect(recommend(ok({ ...base, wouldRecommendPct: null })).figure).toEqual({ kind: "missing", reason: "No review in this period says whether they'd recommend" });
    expect(recommend(ok({ ...base, total: 0, positive: 0, neutral: 0, wouldRecommendPct: null })).figure).toEqual({ kind: "missing", reason: "No reviews in this period" });
    expect(recommend({ kind: "denied" }).figure).toEqual({ kind: "denied", what: "reviews" });
  });

  it("counts reviews by sentiment and names the ones not yet classified", () => {
    expect(sentimentCounts(base).map(entry => [entry.key, entry.count])).toEqual([["positive", 2], ["neutral", 1], ["negative", 0], ["unclassified", 1]]);
    expect(sentimentCounts({ ...base, total: 3 }).map(entry => entry.key)).not.toContain("unclassified");
  });
});

describe("guest weeks", () => {
  it("leaves a week with a missing day out of the chart", () => {
    const weeks = guestWeeks(["2026-12-07"], [summary("2026-12-07")], null, new Set(["2026-12-08"]));
    expect(weeks).toEqual([{ week: "2026-12-07", booked: null, lastYear: null }]);
  });

  it("leaves a last-year week out unless every day of it is known", () => {
    const partial = [summary(addDays("2026-12-07", -364))];
    expect(guestWeeks(["2026-12-07"], [], partial, new Set())[0].lastYear).toBeNull();
  });
});

describe("guests on demo data", () => {
  const api = {
    ...createDemoCashApi(TODAY),
    ...createDemoGuestsApi(TODAY),
    getDataCompleteness: async (from: string, to: string) => demoDataCompleteness(from, to, TODAY),
  } as unknown as ReportingApi;
  const lastWeek = { grain: "week" as const, start: addDays(weekOf(TODAY).start, -7) };

  it("names last week's missing day and conflict and never shows uncaptured outcomes as zero", async () => {
    const gaps = demoGuestGaps(TODAY);
    const model = await loadGuests(api, { period: lastWeek, scope: "both", today: TODAY, tab: "reviews", sentiment: "negative" });
    expect(model.missing).toEqual([gaps.missingDay]);
    expect(model.conflicts).toEqual([gaps.conflictDay]);
    expect(model.headlines[0].figure).toMatchObject({ kind: "value", note: { kind: "partial" } });
    expect(model.reviews?.kind === "ok" && model.reviews.value.every(review => review.sentiment === "NEGATIVE")).toBe(true);
    expect(demoReservationDay(addDays(TODAY, -1), TODAY)?.covers).toBeNull();
  });

  it("supplies arrivals, party size, covers sources and the review sentiment split", async () => {
    const gaps = demoGuestGaps(TODAY);
    const model = await loadGuests(api, { period: lastWeek, scope: "both", today: TODAY, tab: "days", sentiment: null });
    const days = model.days.kind === "ok" ? model.days.value : [];
    const complete = days.find(day => day.status === "complete");
    expect(complete?.arrived).toEqual(expect.any(Number));
    expect(complete?.avgPartySize).toEqual(expect.any(Number));
    expect(complete?.arrivedShare).toEqual(expect.any(Number));
    expect(days.find(day => day.date === gaps.correctedDay)?.coversSource).toBe("manual");
    expect(days.find(day => day.date === gaps.missingDay)).toMatchObject({ arrived: null, avgPartySize: null, coversSource: null });
    const overview = await api.getReviewOverview(model.window.start, model.window.cutoff!);
    const mix = model.reviewMix.kind === "ok" ? model.reviewMix.value : null;
    expect(model.headlines[4].figure.kind).toBe("value");
    expect(mix?.sentiment.reduce((total, entry) => total + entry.count, 0)).toBe(overview.total);
  });

  it("shows an empty review period before the review history starts", async () => {
    const early = { grain: "week" as const, start: weekOf(addDays(TODAY, -330)).start };
    const model = await loadGuests(api, { period: early, scope: "both", today: TODAY, tab: "days", sentiment: null });
    expect(model.headlines[3].figure).toEqual({ kind: "missing", reason: "No reviews in this period" });
  });

  it("shows every review figure as denied when the demo denies reviews", async () => {
    const denied = { ...api, ...createDemoGuestsApi(TODAY, { reviewsDenied: true }) } as ReportingApi;
    const model = await loadGuests(denied, { period: lastWeek, scope: "both", today: TODAY, tab: "reviews", sentiment: null });
    expect(model.headlines[3].figure.kind).toBe("denied");
    expect(model.reviewMix.kind).toBe("denied");
    expect(model.reviews?.kind).toBe("denied");
  });
});
