"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/states/empty-state";
import { Badge } from "@/components/ui/badge";
import { AXIS_TICK, CHART_TOOLTIP_PROPS, formatXTick } from "@/components/widgets/chart-style";
import type { SentimentBucket } from "@/lib/api";

const SENTIMENT_COLORS = {
  positive: "var(--color-chart-1)",
  neutral: "var(--color-chart-4)",
  negative: "var(--color-chart-2)",
};

type NegativeTrend = "down" | "up" | "steady" | "insufficient";

function negativeShare(bucket: SentimentBucket): number | null {
  const total = bucket.positive + bucket.neutral + bucket.negative;
  if (total === 0) return null;
  return bucket.negative / total;
}

export function negativeTrendSignal(buckets: SentimentBucket[]): NegativeTrend {
  if (buckets.length < 2) return "insufficient";
  const previous = negativeShare(buckets[buckets.length - 2]);
  const latest = negativeShare(buckets[buckets.length - 1]);
  if (previous === null || latest === null) return "insufficient";
  if (latest < previous) return "down";
  if (latest > previous) return "up";
  return "steady";
}

const TREND_LABEL: Record<NegativeTrend, { text: string; variant?: "success" | "failed" | "neutral" }> = {
  down: { text: "Negative sentiment trending down", variant: "success" },
  up: { text: "Negative sentiment trending up", variant: "failed" },
  steady: { text: "Negative sentiment steady", variant: "neutral" },
  insufficient: { text: "Not enough data yet to compare trends" },
};

function NegativeTrendIndicator({ signal }: { signal: NegativeTrend }) {
  const { text, variant } = TREND_LABEL[signal];
  if (!variant) {
    return <p className="text-xs text-muted-foreground">{text}</p>;
  }
  return (
    <Badge variant={variant} className="self-start">
      <span aria-hidden>{signal === "down" ? "↓" : signal === "up" ? "↑" : "→"}</span>
      {text}
    </Badge>
  );
}

export function SentimentTrend({ buckets }: { buckets: SentimentBucket[] }) {
  if (buckets.length === 0) {
    return (
      <EmptyState
        title="No sentiment data"
        description="Sentiment counts appear once reviews are resolved."
      />
    );
  }
  const signal = negativeTrendSignal(buckets);
  return (
    <div className="flex flex-col gap-2">
      <NegativeTrendIndicator signal={signal} />
      <div role="img" aria-label="Sentiment trend over time" className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={buckets} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis
              dataKey="periodStart"
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              minTickGap={16}
              tickFormatter={formatXTick}
            />
            <YAxis
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={40}
              allowDecimals={false}
            />
            <Tooltip {...CHART_TOOLTIP_PROPS} labelFormatter={formatXTick} cursor={{ fill: "var(--color-muted)" }} />
            <Bar dataKey="positive" name="Positive" stackId="a" fill={SENTIMENT_COLORS.positive} maxBarSize={28} />
            <Bar dataKey="neutral" name="Neutral" stackId="a" fill={SENTIMENT_COLORS.neutral} maxBarSize={28} />
            <Bar
              dataKey="negative"
              name="Negative"
              stackId="a"
              fill={SENTIMENT_COLORS.negative}
              maxBarSize={28}
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
