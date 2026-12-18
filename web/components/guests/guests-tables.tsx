"use client";

import { SelectControl } from "@/components/controls/select-control";
import { MissingValue } from "@/components/states/missing-value";
import { SectionStatusView } from "@/components/states/section-status";
import { StatusBadge } from "@/components/states/status-badge";
import { DataTable, type Column } from "@/components/tables/data-table";
import { RecordSheet, type RecordField } from "@/components/tables/record-sheet";
import type { ReviewView } from "@/lib/api/types";
import { formatAverage, formatValue } from "@/lib/format";
import { sourceName as dataSourceName } from "@/lib/data/sources";
import type { GuestDay } from "@/lib/guests/guests";
import { useOpenRecord, useReviewSentiment } from "@/lib/url-state/hooks";
import type { ReviewSentimentFilter } from "@/lib/url-state/parsers";
import { dayLabel } from "@/lib/url-state/period";

const OUTCOME_REASON = "Outcomes not yet captured from OpenTable";

function count(value: number | null, day: GuestDay, reason: string) {
  if (value !== null) return formatValue(value, "count");
  if (day.status === "ahead") return "—";
  return <MissingValue reason={day.status === "missing" ? "No data from OpenTable" : reason} />;
}

function outcome(value: number | null, day: GuestDay, format: (value: number) => string) {
  if (value !== null) return format(value);
  if (day.status === "ahead") return "—";
  return <MissingValue reason={day.status === "missing" ? "No data from OpenTable" : OUTCOME_REASON} />;
}

function arrived(day: GuestDay) {
  if (day.arrived === null) return outcome(null, day, String);
  return (
    <span className="inline-flex items-baseline gap-1.5">
      {formatValue(day.arrived, "count")}
      {day.arrivedShare === null ? null : <span className="text-muted-foreground" title="Share of bookings that arrived">{formatValue(day.arrivedShare, "percent")}<span className="sr-only"> of bookings</span></span>}
    </span>
  );
}

function coversSourceName(source: string) {
  return source.toLowerCase() === "manual" ? "Manual correction" : dataSourceName(source);
}

function coversSource(day: GuestDay) {
  if (day.coversSource) return coversSourceName(day.coversSource);
  if (day.status === "ahead") return "—";
  return <MissingValue reason={day.status === "missing" ? "No data from OpenTable" : "No covers recorded for this day"} />;
}

function status(day: GuestDay) {
  if (day.status === "missing") return <StatusBadge status="missing" label="No data" />;
  if (day.status === "awaiting") return <StatusBadge status="partial" label="Partial" />;
  if (day.hasConflict) return <StatusBadge status="conflict" />;
  return null;
}

const DAY_COLUMNS: Column<GuestDay>[] = [
  { id: "date", header: "Day", value: row => row.date, cell: row => <span className="inline-flex items-center gap-2">{dayLabel(row.date)}{status(row)}</span> },
  { id: "bookings", header: "Bookings", numeric: true, value: row => row.bookings, cell: row => count(row.bookings, row, "No data from OpenTable") },
  { id: "booked", header: "Booked covers", numeric: true, value: row => row.bookedCovers, cell: row => count(row.bookedCovers, row, "No data from OpenTable") },
  { id: "lastYear", header: "Last year", numeric: true, value: row => row.bookedCoversLastYear, cell: row => count(row.bookedCoversLastYear, row, "No bookings recorded last year") },
  { id: "cancelled", header: "Cancelled", numeric: true, value: row => row.cancelled, cell: row => count(row.cancelled, row, "No data from OpenTable") },
  { id: "noShows", header: "No-shows", numeric: true, value: row => row.noShows, cell: row => count(row.noShows, row, OUTCOME_REASON) },
  { id: "walkIns", header: "Walk-ins", numeric: true, value: row => row.walkIns, cell: row => count(row.walkIns, row, OUTCOME_REASON) },
  { id: "seated", header: "Seated covers", numeric: true, value: row => row.seated, cell: row => count(row.seated, row, OUTCOME_REASON) },
  { id: "arrived", header: "Arrived", numeric: true, value: row => row.arrived, cell: arrived },
  { id: "partySize", header: "Avg party", numeric: true, value: row => row.avgPartySize, cell: row => outcome(row.avgPartySize, row, formatAverage) },
  { id: "coversSource", header: "Covers from", value: row => row.coversSource, cell: coversSource },
];

export function GuestDaysTable({ rows }: { rows: readonly GuestDay[] }) {
  return <DataTable columns={DAY_COLUMNS} rows={rows} rowKey={row => row.date} caption="Bookings by day" density="compact"
    initialSort={{ column: "date", direction: "desc" }} columnMenu pageSize={14} noun="days" />;
}

const SENTIMENT_LABEL: Record<string, string> = { POSITIVE: "Positive", NEUTRAL: "Neutral", NEGATIVE: "Negative" };

function sentiment(review: ReviewView) {
  if (!review.sentiment) return <MissingValue reason="Not classified yet" />;
  const label = SENTIMENT_LABEL[review.sentiment] ?? review.sentiment;
  return review.sentiment === "NEGATIVE" ? <StatusBadge status="offTarget" label={label} /> : label;
}

function rating(value: number | null) {
  return value === null ? <MissingValue reason="No rating given" /> : formatValue(value, "count");
}

function reviewDate(review: ReviewView) {
  return new Intl.DateTimeFormat("en-AU", { timeZone: "Australia/Melbourne", weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date(review.reviewedAt));
}

function sourceName(source: string) {
  return source === "OPENTABLE" ? "OpenTable" : source;
}

const REVIEW_COLUMNS: Column<ReviewView>[] = [
  { id: "date", header: "Reviewed", value: row => row.reviewedAt, cell: row => reviewDate(row) },
  { id: "rating", header: "Rating", numeric: true, value: row => row.overallRating, cell: row => rating(row.overallRating) },
  { id: "sentiment", header: "Sentiment", value: row => row.sentiment, cell: sentiment },
  { id: "comment", header: "Comment", value: row => row.comment, sortable: false, cell: row => <span className="block max-w-md truncate" title={row.comment ?? undefined}>{row.comment ?? "—"}</span> },
  { id: "guest", header: "Guest", value: row => row.guestName, cell: row => row.guestName ?? "—" },
  { id: "source", header: "Source", value: row => row.source, cell: row => sourceName(row.source) },
];

const ALL = "all";
const SENTIMENT_OPTIONS: { value: ReviewSentimentFilter | typeof ALL; label: string }[] = [
  { value: ALL, label: "Every sentiment" },
  { value: "positive", label: "Positive" },
  { value: "neutral", label: "Neutral" },
  { value: "negative", label: "Negative" },
];

export function ReviewsTable({ rows }: { rows: readonly ReviewView[] }) {
  const [filter, setFilter] = useReviewSentiment();
  const { record, openRecord, closeRecord } = useOpenRecord();
  const open = rows.find(row => row.reviewId === record) ?? null;
  return (
    <div className="flex flex-col gap-4">
      <SelectControl id="review-sentiment" label="Sentiment" hideLabel size="sm" options={SENTIMENT_OPTIONS}
        value={filter ?? ALL} onValueChange={value => setFilter(value === ALL ? null : value)} />
      {rows.length ? (
        <DataTable columns={REVIEW_COLUMNS} rows={rows} rowKey={row => row.reviewId} caption="Reviews" density="compact"
          initialSort={{ column: "date", direction: "desc" }} pageSize={20} noun="reviews"
          onOpenRow={row => openRecord(row.reviewId)} openLabel={row => `Open the review from ${reviewDate(row)}`} />
      ) : (
        <SectionStatusView status={{ kind: "empty", message: `No ${filter ? `${filter} ` : ""}reviews in this period` }} />
      )}
      <ReviewSheet review={open} onClose={closeRecord} />
    </div>
  );
}

function ReviewSheet({ review, onClose }: { review: ReviewView | null; onClose: () => void }) {
  if (!review) return <RecordSheet open={false} onClose={onClose} title="" fields={[]} />;
  const fields: RecordField[] = [
    { label: "Overall", value: rating(review.overallRating) },
    { label: "Food", value: rating(review.foodRating) },
    { label: "Service", value: rating(review.serviceRating) },
    { label: "Ambience", value: rating(review.ambienceRating) },
    { label: "Value", value: rating(review.valueRating) },
    { label: "Sentiment", value: sentiment(review) },
  ];
  return (
    <RecordSheet open onClose={onClose} title={review.guestName ?? "Guest review"}
      description={`${sourceName(review.source)}, ${reviewDate(review)}`} fields={fields}>
      {review.comment ? <blockquote className="border-l-2 pl-3 text-sm">{review.comment}</blockquote> : null}
      {review.aspects.length ? (
        <section aria-label="Mentions" className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Mentions</h3>
          <ul className="flex flex-wrap gap-2 text-sm">
            {review.aspects.map(aspect => (
              <li key={aspect.aspect} className="rounded-md border px-2 py-1">
                {aspect.aspect}<span className="text-muted-foreground">, {(SENTIMENT_LABEL[aspect.label] ?? aspect.label).toLowerCase()}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </RecordSheet>
  );
}
