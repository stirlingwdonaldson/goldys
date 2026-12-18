"use client";

import { StatCard, type StatDelta } from "@/components/data-display/stat-card";
import { formatNumber } from "@/lib/format";
import type { RatingTrendBucket, ReviewOverview } from "@/lib/api";

export function trendDelta(buckets: RatingTrendBucket[], key: "avgRating" | "recommendPercent"): StatDelta | undefined {
  const known = buckets.filter(bucket => bucket[key] != null);
  if (known.length < 2) return undefined;
  const [before, latest] = known.slice(-2);
  const change = latest[key]! - before[key]!;
  const days = Math.round((Date.parse(latest.periodStart) - Date.parse(before.periodStart)) / 86_400_000);
  const previous = days === 7 ? "the week before" : days >= 28 && days <= 31 ? "the month before" : "the period before";
  const amount = key === "avgRating" ? formatNumber(Math.abs(change), 1) : `${formatNumber(Math.abs(change), 0)} pts`;
  if (Math.abs(change) < (key === "avgRating" ? 0.05 : 0.5)) return { label: `Same as ${previous}`, direction: "flat", tone: "neutral" };
  return { label: `${change > 0 ? "Up" : "Down"} ${amount} on ${previous}`, direction: change > 0 ? "up" : "down", tone: change > 0 ? "good" : "bad" };
}

export function OverviewStrip({ overview, ratingTrend = [] }: { overview: ReviewOverview | null; ratingTrend?: RatingTrendBucket[] }) {
  if (!overview) return null;
  const none = overview.total === 0;
  const share = (n: number) => none ? undefined : `${formatNumber((n / overview.total) * 100, 0)}% of reviews`;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard label="Average rating" value={none ? "—" : `${formatNumber(overview.averageRating, 1)} / 5`} delta={none ? undefined : trendDelta(ratingTrend, "avgRating")} hint={none ? "No reviews in this period" : undefined} />
      <StatCard label="Would recommend" value={none || overview.wouldRecommendPct == null ? "—" : `${formatNumber(overview.wouldRecommendPct, 1)}%`} hint={!none && overview.wouldRecommendPct == null ? "No review said whether they'd recommend" : undefined} delta={none || overview.wouldRecommendPct == null ? undefined : trendDelta(ratingTrend, "recommendPercent")} />
      <StatCard label="Total reviews" value={formatNumber(overview.total)} hint={none ? undefined : `${formatNumber(overview.positive)} positive, ${formatNumber(overview.neutral)} neutral`} />
      <StatCard label="Negative reviews" value={formatNumber(overview.negative)} hint={share(overview.negative)} />
    </div>
  );
}
