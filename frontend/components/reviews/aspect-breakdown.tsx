"use client";

import { EmptyState } from "@/components/states/empty-state";
import { humanizeKey } from "@/lib/format";
import type { AspectSentimentSummary } from "@/lib/api";

const SENTIMENT_COLORS = {
  positive: "var(--color-chart-1)",
  neutral: "var(--color-chart-4)",
  negative: "var(--color-chart-2)",
};

/** One sentence on what guests praise and complain about most. An aspect counts only where that side outweighs the other. */
export function themeSummary(aspects: AspectSentimentSummary[]): string | null {
  const other = { positive: "negative", negative: "positive" } as const;
  const top = (key: "positive" | "negative") => [...aspects].filter(a => a[key] > a[other[key]]).sort((a, b) => b[key] - a[key] || b.mentions - a.mentions)[0];
  const praised = top("positive");
  const complained = top("negative");
  const name = (a: AspectSentimentSummary) => humanizeKey(a.aspect).toLowerCase();
  const parts = [
    praised ? `Guests praise ${name(praised)} most (${praised.positive} positive)` : null,
    complained ? `${praised ? "the" : "The"} most complaints are about ${name(complained)} (${complained.negative} negative)` : null,
  ].filter(Boolean);
  return parts.length ? `${parts.join("; ")}.` : null;
}

export function AspectBreakdown({ aspects }: { aspects: AspectSentimentSummary[] }) {
  if (aspects.length === 0) {
    return (
      <EmptyState
        title="No aspect data"
        description="Aspect sentiment appears once reviews are classified."
      />
    );
  }
  const summary = themeSummary(aspects);
  return (
    <div className="flex flex-col gap-4">
    {summary ? <p className="text-body-regular text-text-primary">{summary}</p> : null}
    <ul data-testid="aspect-breakdown" className="flex flex-col gap-2" aria-label="Review aspects">
      {aspects.map((a) => {
        const total = a.positive + a.neutral + a.negative;
        const pct = (n: number) => `${total === 0 ? 0 : (n / total) * 100}%`;
        return (
          <li key={a.aspect} className="flex items-center gap-4 text-sm">
            <span className="w-24 shrink-0 font-medium">{humanizeKey(a.aspect)}</span>
            <span className="flex h-2 min-w-0 flex-1 overflow-hidden rounded-full" aria-hidden="true">
              <span style={{ width: pct(a.positive), backgroundColor: SENTIMENT_COLORS.positive }} />
              <span style={{ width: pct(a.neutral), backgroundColor: SENTIMENT_COLORS.neutral }} />
              <span style={{ width: pct(a.negative), backgroundColor: SENTIMENT_COLORS.negative }} />
            </span>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              {a.positive} positive · {a.neutral} neutral · {a.negative} negative
            </span>
          </li>
        );
      })}
    </ul>
    </div>
  );
}
