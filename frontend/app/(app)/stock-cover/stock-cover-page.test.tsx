import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ApiError } from "@/lib/api/errors";
import { demoStockCover } from "@/lib/api/demo-stock-cover";
import { runOuts } from "@/components/inventory/stock-cover-runout";
import StockCoverPage from "./page";

const api = vi.hoisted(() => ({ getTopItemStockCover: vi.fn() }));
vi.mock("@/lib/demo-mode", () => ({ useApi: () => api }));
vi.mock("@/components/inventory/stock-cover-chart", () => ({ StockCoverChart: () => null }));

const TODAY = new Date(2026, 11, 12);

describe("StockCoverPage", () => {
  beforeEach(() => { api.getTopItemStockCover.mockReset(); });

  it("leads with what runs out, states the 14-day limit, renders every notice, and flags shortfalls", async () => {
    const data = demoStockCover(14, TODAY);
    api.getTopItemStockCover.mockResolvedValue(data);
    render(<StockCoverPage />);
    await screen.findAllByText("Carlton Draught Keg");
    expect(screen.getByText("Forecasts are limited to 2 weeks (14 days) ahead.")).toBeInTheDocument();
    const lead = screen.getByRole("heading", { name: /run short in the next 14 days/ }).closest("section")!;
    expect(within(lead).getAllByRole("listitem").length).toBe(runOuts(data.items).length);
    expect(screen.getByText("Run out before the next delivery")).toBeInTheDocument();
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

  it("calls out a missing stocktake instead of inventing stock on hand", async () => {
    api.getTopItemStockCover.mockResolvedValue({ ...demoStockCover(14, TODAY), stocktakeDate: null, stocktakeId: null });
    render(<StockCoverPage />);
    expect(await screen.findByRole("region", { name: "No complete stocktake to start from" })).toBeInTheDocument();
  });

  it("shows the denied state on 403", async () => {
    api.getTopItemStockCover.mockRejectedValue(new ApiError("NOT_PERMITTED", "Forbidden"));
    render(<StockCoverPage />);
    expect(await screen.findByText("You don't have access to stock cover")).toBeInTheDocument();
  });
});
