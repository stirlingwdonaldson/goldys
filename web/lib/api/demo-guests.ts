import "server-only";
import { ApiError } from "./errors";
import { addDays, venueToday, weekOf } from "@/lib/url-state/period";
import type {
  AspectSentimentSummary,
  CoversMetric,
  GuestsApi,
  RatingBucket,
  ReservationSummary,
  ReviewFilter,
  ReviewOverview,
  ReviewView,
} from "./types";

const WEEKDAY_BOOKED_COVERS = [38, 44, 61, 72, 138, 186, 112];
const HISTORY_DAYS = 420;
const REVIEW_HISTORY_DAYS = 300;
const OUTCOMES_LAG_DAYS = 2;

const ASPECTS = ["Food", "Service", "Ambience", "Value", "Drinks", "Wait time"];
const GUESTS = ["Priya S", "Tom W", "Mel K", "Ahmed R", "Jo L", "Sam B", "Ruth D", null];
const COMMENTS: Record<"POSITIVE" | "NEUTRAL" | "NEGATIVE", string[]> = {
  POSITIVE: [
    "Parma was huge and the staff couldn't do enough for us.",
    "Great Sunday roast, quick service even though it was packed.",
    "Lovely beer garden and the kids' menu was spot on.",
    "Steak cooked exactly as asked. We'll be back for trivia.",
  ],
  NEUTRAL: [
    "Food was fine, a bit loud in the front bar.",
    "Decent pub meal. Took a while to get a table despite booking.",
  ],
  NEGATIVE: [
    "Waited 50 minutes for mains and the chips were cold.",
    "Booked for 7 but weren't seated until 7:40. Staff seemed stretched.",
    "Overpriced for what it was and the parma was dry.",
  ],
};

function hash(text: string): number {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

function weekday(iso: string): number {
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

function datesOf(from: string, to: string): string[] {
  const dates: string[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) dates.push(date);
  return dates;
}

export interface DemoGuestGaps { missingDay: string; conflictDay: string; correctedDay: string; outcomesFrom: string; firstDay: string; firstReviewDay: string }

export function demoGuestGaps(today = venueToday()): DemoGuestGaps {
  const lastMonday = addDays(weekOf(today).start, -7);
  return {
    missingDay: addDays(lastMonday, 1),
    conflictDay: addDays(lastMonday, 4),
    correctedDay: addDays(lastMonday, 2),
    outcomesFrom: addDays(today, -OUTCOMES_LAG_DAYS),
    firstDay: addDays(today, -HISTORY_DAYS),
    firstReviewDay: addDays(today, -REVIEW_HISTORY_DAYS),
  };
}

export function demoReservationDay(date: string, today = venueToday()): ReservationSummary | null {
  const gaps = demoGuestGaps(today);
  if (date < gaps.firstDay || date === gaps.missingDay || date > addDays(today, 60)) return null;
  const trend = date < addDays(today, -300) ? 0.94 : 1;
  const ahead = date >= today ? Math.max(0.35, 1 - (Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000) * 0.09)) : 1;
  const bookedCovers = Math.round(WEEKDAY_BOOKED_COVERS[weekday(date)] * trend * ahead * (0.88 + hash(`c${date}`) * 0.24));
  const bookings = Math.max(1, Math.round(bookedCovers / 3.1));
  const cancelled = Math.round(bookings * hash(`x${date}`) * 0.12);
  const walkIns = Math.round(bookings * hash(`w${date}`) * 0.08);
  const expectedBookings = bookings - cancelled - walkIns;
  if (date >= gaps.outcomesFrom) {
    return {
      date, bookings, attended: null, covers: null, cancelled, noShows: null, walkIns: null, bookedCovers, expectedBookings,
      avgPartySize: null, noShowRate: null, bookingToCoverConversion: null,
    };
  }
  const noShows = Math.round(expectedBookings * (weekday(date) === 4 ? 0.11 : 0.02 + hash(`n${date}`) * 0.05));
  const attended = bookings - cancelled - noShows;
  const covers = Math.round(attended * 3.05);
  return {
    date, bookings, attended, covers, cancelled, noShows, walkIns, bookedCovers, expectedBookings,
    avgPartySize: attended ? Math.round((covers / attended) * 10_000) / 10_000 : null,
    noShowRate: expectedBookings ? Math.round((noShows / expectedBookings) * 10_000) / 10_000 : null,
    bookingToCoverConversion: bookings ? Math.round((attended / bookings) * 10_000) / 10_000 : null,
  };
}

export function demoReservationDays(from: string, to: string, today = venueToday()): ReservationSummary[] {
  return datesOf(from, to).flatMap(date => demoReservationDay(date, today) ?? []);
}

export function demoReservationCovers(from: string, to: string, today = venueToday()): CoversMetric[] {
  const { conflictDay, correctedDay } = demoGuestGaps(today);
  return demoReservationDays(from, to, today).map(day => ({
    date: day.date, covers: day.covers, authoritativeSource: day.date === correctedDay ? "manual" : "OPENTABLE", hasConflict: day.date === conflictDay,
  }));
}

type Sentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE";

function reviewsOn(date: string, today: string): ReviewView[] {
  if (date < demoGuestGaps(today).firstReviewDay || date >= today) return [];
  const count = Math.floor(hash(`r${date}`) * (weekday(date) >= 4 ? 4 : 2.2));
  return Array.from({ length: count }, (_, index) => {
    const roll = hash(`s${date}${index}`);
    const sentiment: Sentiment = roll < 0.7 ? "POSITIVE" : roll < 0.84 ? "NEUTRAL" : "NEGATIVE";
    const overall = sentiment === "POSITIVE" ? (hash(`o${date}${index}`) < 0.6 ? 5 : 4) : sentiment === "NEUTRAL" ? 3 : (hash(`o${date}${index}`) < 0.5 ? 1 : 2);
    const comments = COMMENTS[sentiment];
    const first = ASPECTS[Math.floor(hash(`a${date}${index}`) * ASPECTS.length)];
    const second = ASPECTS[Math.floor(hash(`b${date}${index}`) * ASPECTS.length)];
    const aspects = [...new Set([first, second])].map(aspect => ({ aspect, label: sentiment, confidence: 0.8 }));
    const unrated = hash(`u${date}${index}`) < 0.05;
    const sub = (key: string) => unrated ? null : Math.max(1, Math.min(5, overall + Math.round((hash(`${key}${date}${index}`) - 0.5) * 2)));
    return {
      reviewId: `ot-${date}-${index}`,
      source: "OPENTABLE",
      reviewedAt: `${addDays(date, 1)}T0${index + 1}:15:00Z`,
      overallRating: unrated ? null : overall,
      foodRating: sub("f"),
      serviceRating: sub("v"),
      ambienceRating: sub("m"),
      valueRating: sub("l"),
      sentiment,
      sentimentConfidence: 0.86,
      predictedRating: overall,
      comment: comments[Math.floor(hash(`t${date}${index}`) * comments.length)],
      guestName: GUESTS[Math.floor(hash(`g${date}${index}`) * GUESTS.length)],
      aspects,
    };
  });
}

export function demoReviews(filter: ReviewFilter, today = venueToday()): ReviewView[] {
  return datesOf(filter.from, filter.to)
    .flatMap(date => reviewsOn(addDays(date, -1), today))
    .filter(review => !filter.sentiment || review.sentiment === filter.sentiment)
    .sort((a, b) => b.reviewedAt.localeCompare(a.reviewedAt));
}

function wouldRecommend(review: ReviewView): boolean | null {
  const roll = hash(`rec${review.reviewId}`);
  if (roll < 0.2) return null;
  if (review.sentiment === "POSITIVE") return true;
  if (review.sentiment === "NEGATIVE") return false;
  return roll < 0.6;
}

export function demoReviewOverview(from: string, to: string, today = venueToday()): ReviewOverview {
  const reviews = demoReviews({ from, to }, today);
  const rated = reviews.filter(review => review.overallRating !== null);
  const count = (sentiment: Sentiment) => reviews.filter(review => review.sentiment === sentiment).length;
  const answers = reviews.map(wouldRecommend).filter(answer => answer !== null);
  return {
    total: reviews.length,
    averageRating: rated.length ? rated.reduce((sum, review) => sum + (review.overallRating ?? 0), 0) / rated.length : 0,
    positive: count("POSITIVE"),
    neutral: count("NEUTRAL"),
    negative: count("NEGATIVE"),
    wouldRecommendPct: answers.length ? (answers.filter(Boolean).length / answers.length) * 100 : null,
  };
}

export function demoReviewRatings(from: string, to: string, today = venueToday()): RatingBucket[] {
  const reviews = demoReviews({ from, to }, today);
  return [1, 2, 3, 4, 5].map(stars => ({
    stars,
    given: reviews.filter(review => review.overallRating === stars).length,
    predicted: reviews.filter(review => review.predictedRating === stars).length,
  }));
}

export function demoReviewAspects(from: string, to: string, today = venueToday()): AspectSentimentSummary[] {
  const counts = new Map<string, AspectSentimentSummary>();
  for (const review of demoReviews({ from, to }, today)) {
    for (const aspect of review.aspects) {
      const entry = counts.get(aspect.aspect) ?? { aspect: aspect.aspect, mentions: 0, positive: 0, neutral: 0, negative: 0 };
      entry.mentions += 1;
      if (aspect.label === "POSITIVE") entry.positive += 1;
      if (aspect.label === "NEUTRAL") entry.neutral += 1;
      if (aspect.label === "NEGATIVE") entry.negative += 1;
      counts.set(aspect.aspect, entry);
    }
  }
  return [...counts.values()].sort((a, b) => b.mentions - a.mentions);
}

function denied(): ApiError {
  return new ApiError("NOT_PERMITTED", "You don't have access to reviews.", undefined, undefined, { status: 403, kind: "http" });
}

export function createDemoGuestsApi(today = venueToday(), { reviewsDenied = false }: { reviewsDenied?: boolean } = {}): GuestsApi {
  const reviews = <T,>(value: () => T) => async () => {
    if (reviewsDenied) throw denied();
    return value();
  };
  return {
    async getReservationDays(from, to) {
      return demoReservationDays(from, to, today);
    },
    async getReservationCovers(from, to) {
      return demoReservationCovers(from, to, today);
    },
    getReviewOverview: (from, to) => reviews(() => demoReviewOverview(from, to, today))(),
    getReviewRatings: (from, to) => reviews(() => demoReviewRatings(from, to, today))(),
    getReviewAspects: (from, to) => reviews(() => demoReviewAspects(from, to, today))(),
    listReviews: filter => reviews(() => demoReviews(filter, today))(),
  };
}
