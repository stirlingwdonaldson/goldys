import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { OverviewStrip } from "./overview-strip";

it("shows would-recommend as missing, not 0%, when no review answered it", () => {
  render(<OverviewStrip overview={{ total: 3, averageRating: 4, positive: 2, neutral: 1, negative: 0, wouldRecommendPct: null }} />);
  expect(screen.getByText("No review said whether they'd recommend")).toBeInTheDocument();
  expect(screen.queryByText(/^0(\.0)?%$/)).not.toBeInTheDocument();
});
