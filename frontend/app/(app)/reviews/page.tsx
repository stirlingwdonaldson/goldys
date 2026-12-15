"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useApi } from "@/lib/demo-mode";
import { useQuery } from "@tanstack/react-query";
import type { ReviewFilter } from "@/lib/api";
import { QueryRegion } from "@/components/states/query-region";
import { PageHeader } from "@/components/layout/page-header";
import { Section } from "@/components/layout/section";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TimeRangeSelector, defaultRange } from "@/components/ui/time-range-selector";
import { humanizeKey } from "@/lib/format";
import { OverviewStrip } from "@/components/reviews/overview-strip";
import { SentimentTrend } from "@/components/reviews/sentiment-trend";
import { RatingTrend } from "@/components/reviews/rating-trend";
import { AspectBreakdown } from "@/components/reviews/aspect-breakdown";
import { RatingDistribution } from "@/components/reviews/rating-distribution";
import { SourceComparison, reviewSourceLabel } from "@/components/reviews/source-comparison";
import { ReviewExplorer, sentimentLabel } from "@/components/reviews/review-explorer";

const SENTIMENTS = ["POSITIVE", "NEUTRAL", "NEGATIVE"] as const;

export default function ReviewsPage() {
  const queryApi = useApi();
  const [range, setRange] = useState(defaultRange);
  const [source, setSource] = useState("");
  const [sentiment, setSentiment] = useState("");
  const [aspect, setAspect] = useState("");
  const [query, setQuery] = useState("");

  const overview = useQuery({ queryKey: ["getReviewOverview", range.from, range.to], queryFn: ({ signal }) => queryApi.getReviewOverview(range.from, range.to, { signal }) });
  const trend = useQuery({ queryKey: ["getReviewSentimentTrend", range.from, range.to], queryFn: ({ signal }) => queryApi.getReviewSentimentTrend(range.from, range.to, { signal }) });
  const ratingTrend = useQuery({ queryKey: ["getReviewRatingTrend", range.from, range.to], queryFn: ({ signal }) => queryApi.getReviewRatingTrend(range.from, range.to, { signal }) });
  const aspects = useQuery({ queryKey: ["getReviewAspects", range.from, range.to], queryFn: ({ signal }) => queryApi.getReviewAspects(range.from, range.to, { signal }) });
  const ratings = useQuery({ queryKey: ["getReviewRatings", range.from, range.to], queryFn: ({ signal }) => queryApi.getReviewRatings(range.from, range.to, { signal }) });
  const sources = useQuery({ queryKey: ["getReviewSources", range.from, range.to], queryFn: ({ signal }) => queryApi.getReviewSources(range.from, range.to, { signal }) });

  const reviewFilter = useMemo<ReviewFilter>(
    () => ({
      from: range.from || undefined,
      to: range.to || undefined,
      source: source || undefined,
      sentiment: sentiment || undefined,
      aspect: aspect || undefined,
      query: query || undefined,
    }),
    [range.from, range.to, source, sentiment, aspect, query],
  );
  const reviews = useQuery({ queryKey: ["getReviews", reviewFilter], queryFn: ({ signal }) => queryApi.getReviews(reviewFilter, { signal }) });

  const sourceOptions = sources.data ?? [];
  const aspectOptions = aspects.data ?? [];

  const header = (
    <PageHeader
      title="Reviews"
      description="How guests rate us, and what they're saying."
      help="Reviews from OpenTable, Google and TripAdvisor. Sentiment and themes are classified automatically from each comment."
      actions={<TimeRangeSelector value={range} onChange={setRange} />}
    />
  );

  const filterBar = (
    <div className="flex flex-wrap items-end gap-4">
      <Field label="Source" htmlFor="reviews-source">
        <Select value={source || "all"} onValueChange={(v) => setSource(v === "all" ? "" : v)}>
          <SelectTrigger id="reviews-source" aria-label="Source" className="w-44">
            <SelectValue placeholder="All sources" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sources</SelectItem>
            {sourceOptions.map((s) => (
              <SelectItem key={s.source} value={s.source}>
                {reviewSourceLabel(s.source)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Sentiment" htmlFor="reviews-sentiment">
        <Select value={sentiment || "all"} onValueChange={(v) => setSentiment(v === "all" ? "" : v)}>
          <SelectTrigger id="reviews-sentiment" aria-label="Sentiment" className="w-44">
            <SelectValue placeholder="All sentiments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sentiments</SelectItem>
            {SENTIMENTS.map((s) => (
              <SelectItem key={s} value={s}>
                {sentimentLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Theme" htmlFor="reviews-aspect">
        <Select value={aspect || "all"} onValueChange={(v) => setAspect(v === "all" ? "" : v)}>
          <SelectTrigger id="reviews-aspect" aria-label="Theme" className="w-44">
            <SelectValue placeholder="All themes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All themes</SelectItem>
            {aspectOptions.map((a) => (
              <SelectItem key={a.aspect} value={a.aspect}>
                {humanizeKey(a.aspect)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <Field label="Search" htmlFor="reviews-search">
        <Input
          id="reviews-search"
          aria-label="Search reviews"
          placeholder="Search comments or guests"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-56"
        />
      </Field>
    </div>
  );

  return (
    <div className="flex flex-col gap-8">
      {header}

      <QueryRegion query={overview} subject="Review overview"><OverviewStrip overview={overview.data ?? null} ratingTrend={ratingTrend.data ?? []} /></QueryRegion>

      <div className="grid gap-8 lg:grid-cols-5">
        <Section className="lg:col-span-3" title="Average rating and recommend share, week by week">
          <QueryRegion query={ratingTrend} subject="Rating trend"><RatingTrend buckets={ratingTrend.data ?? []} /></QueryRegion>
        </Section>
        <Section className="lg:col-span-2" title="What guests are saying" help="Themes are picked out of each comment. Bars show the share of positive, neutral and negative mentions.">
          <QueryRegion query={aspects} subject="Aspects and filter options"><AspectBreakdown aspects={aspectOptions} /></QueryRegion>
        </Section>
      </div>

      <Tabs defaultValue="reviews" className="flex flex-col gap-4">
        <TabsList className="h-auto flex-wrap justify-start" aria-label="Review details">
          <TabsTrigger value="reviews">Review explorer</TabsTrigger>
          <TabsTrigger value="sentiment">Sentiment trend</TabsTrigger>
          <TabsTrigger value="ratings">Ratings</TabsTrigger>
          <TabsTrigger value="sources">Sources</TabsTrigger>
        </TabsList>
        <TabsContent value="reviews" className="flex flex-col gap-4">
          {filterBar}
          <QueryRegion query={reviews} subject="Review explorer"><ReviewExplorer key={JSON.stringify(reviewFilter)} reviews={reviews.data ?? []} /></QueryRegion>
        </TabsContent>
        <TabsContent value="sentiment">
          <Section title="Positive, neutral and negative reviews by week">
            <QueryRegion query={trend} subject="Sentiment trend"><SentimentTrend buckets={trend.data ?? []} /></QueryRegion>
          </Section>
        </TabsContent>
        <TabsContent value="ratings">
          <Section title="Stars guests gave, against the stars their comments suggest">
            <QueryRegion query={ratings} subject="Ratings"><RatingDistribution buckets={ratings.data ?? []} /></QueryRegion>
          </Section>
        </TabsContent>
        <TabsContent value="sources">
          <Section title="Reviews and average rating by site">
            <QueryRegion query={sources} subject="Sources and filter options"><SourceComparison sources={sourceOptions} /></QueryRegion>
          </Section>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </label>
      {children}
    </div>
  );
}
