import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ApiError } from "@/lib/api/errors";
import { demoStockCover } from "@/lib/api/demo-stock-cover";
import StockCoverPage from "./page";

const api = vi.hoisted(() => ({ getTopItemStockCover: vi.fn() }));
vi.mock("@/lib/demo-mode", () => ({ useApi: () => api }));
vi.mock("@/components/inventory/stock-cover-chart", () => ({ StockCoverChart: () => null }));

const TODAY = new Date(2026, 11, 12);

describe("StockCoverPage", () => {
  beforeEach(() => { api.getTopItemStockCover.mockReset(); });

  it("states the 14-day limit, renders every notice, and flags shortfalls", async () => {
    const data = demoStockCover(14, TODAY);
    api.getTopItemStockCover.mockResolvedValue(data);
    render(<StockCoverPage />);
    expect(screen.getByText("Forecasts are limited to 2 weeks (14 days) ahead.")).toBeInTheDocument();
    await screen.findByText("Carlton Draught Keg");
    expect(api.getTopItemStockCover).toHaveBeenCalledWith(14, expect.anything());
    for (const notice of data.notices) expect(screen.getByText(notice)).toBeInTheDocument();
    expect(screen.getAllByText("Shortfall").length).toBeGreaterThan(0);
    expect(screen.getByText("Shortfall · order open")).toBeInTheDocument();
    expect(screen.getAllByText("quantity unknown").length).toBeGreaterThan(0);
    const brisket = screen.getByText("Beef Brisket").closest("tr")!;
    expect(within(brisket).getByText("Not available: not in the latest complete stocktake")).toBeInTheDocument();
    expect(within(brisket).queryByText("0")).not.toBeInTheDocument();
  });

  it("opens day-by-day detail for an item", async () => {
    api.getTopItemStockCover.mockResolvedValue(demoStockCover(14, TODAY));
    render(<StockCoverPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Day by day for Smirnoff Red Vodka" }));
    const sheet = await screen.findByRole("dialog");
    expect(within(sheet).getByText("Smirnoff Red Vodka")).toBeInTheDocument();
    expect(within(sheet).getAllByRole("row").length).toBe(15);
    expect(window.location.search).toContain("item=VOD700");
  });

  it("shows the denied state on 403", async () => {
    api.getTopItemStockCover.mockRejectedValue(new ApiError("NOT_PERMITTED", "Forbidden"));
    render(<StockCoverPage />);
    expect(await screen.findByText("You don't have access to stock cover")).toBeInTheDocument();
  });
});
