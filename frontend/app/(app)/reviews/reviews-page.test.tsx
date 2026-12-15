import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import ReviewsPage from "./page";
import type {
  AspectSentimentSummary,
  RatingBucket,
  ReviewOverview,
  ReviewView,
  SentimentBucket,
  SourceSummary,
} from "@/lib/api";

const mocks = vi.hoisted(() => {
  const api = {
    getReviewOverview: vi.fn(),
    getReviewSentimentTrend: vi.fn(),
    getReviewRatingTrend: vi.fn().mockResolvedValue([]),
    getReviewAspects: vi.fn(),
    getReviewRatings: vi.fn(),
    getReviewSources: vi.fn(),
    getReviews: vi.fn(),
  };
  return { api };
});

vi.mock("@/lib/demo-mode", () => ({
  useApi: () => mocks.api,
}));

const overview: ReviewOverview = {
  total: 6,
  averageRating: 3.6,
  positive: 3,
  neutral: 1,
  negative: 2,
  wouldRecommendPct: 83.3,
};

const trend: SentimentBucket[] = [
  { periodStart: "2026-09-29", positive: 2, neutral: 1, negative: 1 },
  { periodStart: "2026-10-06", positive: 1, neutral: 0, negative: 1 },
];

const aspects: AspectSentimentSummary[] = [
  { aspect: "service", mentions: 3, positive: 1, neutral: 0, negative: 2 },
  { aspect: "food", mentions: 2, positive: 0, neutral: 2, negative: 0 },
  { aspect: "value", mentions: 1, positive: 0, neutral: 0, negative: 1 },
];

const ratings: RatingBucket[] = [
  { stars: 1, given: 0, predicted: 0 },
  { stars: 2, given: 1, predicted: 0 },
  { stars: 3, given: 1, predicted: 1 },
  { stars: 4, given: 2, predicted: 3 },
  { stars: 5, given: 1, predicted: 1 },
];

const sources: SourceSummary[] = [
  { source: "OPENTABLE", total: 3, averageRating: 4.0, positive: 1, negative: 1 },
  { source: "GOOGLE", total: 2, averageRating: 2.0, positive: 1, negative: 1 },
];

const reviews: ReviewView[] = [
  {
    reviewId: "rv-1004",
    source: "OPENTABLE",
    reviewedAt: "2026-10-02T18:45:00Z",
    overallRating: 3,
    foodRating: 4,
    serviceRating: 2,
    ambienceRating: 3,
    valueRating: 3,
    sentiment: "NEGATIVE",
    sentimentConfidence: 0.84,
    predictedRating: 3.1,
    comment: "Slow service and a long wait for mains.",
    guestName: "Dave R.",
    aspects: [{ aspect: "service", label: "NEGATIVE", confidence: 0.85 }],
  },
  {
    reviewId: "rv-1002",
    source: "OPENTABLE",
    reviewedAt: "2026-10-04T19:10:00Z",
    overallRating: 5,
    foodRating: 5,
    serviceRating: 5,
    ambienceRating: 5,
    valueRating: 4,
    sentiment: "POSITIVE",
    sentimentConfidence: 0.97,
    predictedRating: 4.8,
    comment: "Faultless service from start to finish.",
    guestName: "James T.",
    aspects: [
      { aspect: "service", label: "POSITIVE", confidence: 0.96 },
      { aspect: "ambience", label: "POSITIVE", confidence: 0.88 },
    ],
  },
];

describe("ReviewsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.api.getReviewOverview.mockResolvedValue(overview);
    mocks.api.getReviewSentimentTrend.mockResolvedValue(trend);
    mocks.api.getReviewAspects.mockResolvedValue(aspects);
    mocks.api.getReviewRatings.mockResolvedValue(ratings);
    mocks.api.getReviewSources.mockResolvedValue(sources);
    mocks.api.getReviews.mockResolvedValue(reviews);
  });

  it("leads with rating and themes, and keeps every analytics view one tab away", async () => {
    render(<ReviewsPage />);

    expect(await screen.findByText("Total reviews")).toBeInTheDocument();
    expect(screen.getByText("Average rating")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What guests are saying" })).toBeInTheDocument();
    expect(await screen.findByText(/most complaints are about service \(2 negative\)/)).toBeInTheDocument();

    for (const name of ["Review explorer", "Sentiment trend", "Ratings", "Sources"]) {
      expect(screen.getByRole("tab", { name })).toBeInTheDocument();
    }
  });

  it("shows no average rating, not zero, when there are no reviews", async () => {
    mocks.api.getReviewOverview.mockResolvedValue({ ...overview, total: 0, averageRating: 0 });
    render(<ReviewsPage />);
    expect(await screen.findByText("No reviews in this period")).toBeInTheDocument();
    expect(screen.queryByText("0 / 5")).not.toBeInTheDocument();
  });

  it("shows the service aspect row with its negative count", async () => {
    render(<ReviewsPage />);

    const breakdown = await screen.findByTestId("aspect-breakdown");
    expect(within(breakdown).getByText("Service")).toBeInTheDocument();
    expect(within(breakdown).getByText("1 positive · 0 neutral · 2 negative")).toBeInTheDocument();
  });

  it("lists a review whose sentiment is NEGATIVE in the explorer", async () => {
    render(<ReviewsPage />);

    const explorer = await screen.findByTestId("review-explorer");
    expect((await within(explorer).findAllByText("Negative")).length).toBeGreaterThan(0);
    expect(within(explorer).getByText("Dave R.")).toBeInTheDocument();
  });

  it("shows an empty state when the overview total is zero", async () => {
    mocks.api.getReviewOverview.mockResolvedValue({ ...overview, total: 0 });
    render(<ReviewsPage />);

    expect(await screen.findByText("Total reviews")).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
  });

  it("returns to the first review page when the search filter changes", async () => {
    mocks.api.getReviews.mockResolvedValue(Array.from({ length: 12 }, (_, index) => ({
      ...reviews[0], reviewId: `review-${String(index).padStart(2, "0")}`, guestName: `Guest ${index}`,
    })));
    render(<ReviewsPage />);
    const explorer = await screen.findByTestId("review-explorer");
    await within(explorer).findByText("Guest 0");
    fireEvent.click(within(explorer).getByRole("button", { name: "Next page" }));
    expect(within(explorer).getByText("Guest 11")).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Search reviews" }), {
      target: { value: "service" },
    });
    const filteredExplorer = await screen.findByTestId("review-explorer");
    expect(await within(filteredExplorer).findByText("Guest 0")).toBeInTheDocument();
    expect(within(filteredExplorer).getByRole("button", { name: "Previous page" })).toBeDisabled();
    expect(mocks.api.getReviews).toHaveBeenLastCalledWith(
      expect.objectContaining({ query: "service" }), expect.anything(),
    );
  });
});
