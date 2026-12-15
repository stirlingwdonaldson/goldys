import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { demoStocktakeLines, demoStocktakes, demoWastage } from "@/lib/api/demo-stock-wastage";
import type { StocktakeHeader, StocktakeLine } from "@/lib/api";
import { WastageExplorer, previousRange, wasteDelta } from "./wastage-explorer";
import { StocktakeExplorer, previousStocktake } from "./stocktake-explorer";
import { StocktakeDetail } from "./stocktake-detail";

const lines: Record<number, StocktakeLine[]> = {};
vi.mock("@/lib/demo-mode", () => ({
  useDemoMode: () => ({ demo: true }),
  useApi: () => ({
    getStocktakeLines: async (id: number) => ({ stocktakeId: id, lines: lines[id] ?? demoStocktakeLines(id).lines, truncated: false, notices: [] }),
  }),
}));

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe("WastageExplorer", () => {
  it("compares waste value with the previous period of the same length, in words", () => {
    expect(previousRange("2026-11-01", "2026-11-30")).toEqual({ from: "2026-10-02", to: "2026-10-31", days: 30 });
    expect(wasteDelta(120, 100, 30)).toEqual({ label: "Up 20% on the previous 30 days", direction: "up", tone: "bad" });
    expect(wasteDelta(80, 100, 7)?.tone).toBe("good");
    expect(wasteDelta(null, 100, 7)).toBeUndefined();
    expect(wasteDelta(50, null, 7)).toBeUndefined();
  });

  it("leads the shape with the main reasons", () => {
    const page = demoWastage("2026-11-01", "2026-11-30");
    render(<WastageExplorer lines={page.lines} from={page.from} to={page.to} view="items" onViewChange={() => {}} onOpenItem={() => {}} onOpenRecord={() => {}} />);
    expect(screen.getByRole("heading", { name: /was the main reason/ })).toBeInTheDocument();
    expect(screen.getByText("Main reason")).toBeInTheDocument();
  });

  it("leads with value, records and the costliest item, and opens item history", () => {
    const page = demoWastage("2026-11-01", "2026-11-30");
    const onOpenItem = vi.fn();
    render(<WastageExplorer lines={page.lines} from={page.from} to={page.to} view="items" onViewChange={() => {}} onOpenItem={onOpenItem} onOpenRecord={() => {}} />);
    expect(screen.getAllByText("Waste value").length).toBeGreaterThan(0);
    expect(screen.getByText("Costliest item")).toBeInTheDocument();
    expect(screen.getByText(/lines? without a cost not included/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /View waste history for beef brisket/ })[0]);
    expect(onOpenItem).toHaveBeenCalledWith({ name: "beef brisket", unit: "kilograms" });
  });

  it("shows unrecorded reasons explicitly in the reasons view", () => {
    const page = demoWastage("2026-11-01", "2026-11-30");
    render(<WastageExplorer lines={page.lines} from={page.from} to={page.to} view="reasons" onViewChange={() => {}} onOpenItem={() => {}} onOpenRecord={() => {}} />);
    expect(within(screen.getByRole("table")).getByText("No reason recorded")).toBeInTheDocument();
  });
});

describe("StocktakeExplorer", () => {
  it("compares the latest complete count with the previous complete one", () => {
    const list = demoStocktakes("2026-09-01", "2026-12-12").stocktakes;
    const onOpen = vi.fn();
    render(<StocktakeExplorer stocktakes={list} onOpen={onOpen} />);
    expect(screen.getByText("Change since previous complete count")).toBeInTheDocument();
    expect(screen.getAllByText("Looks incomplete").length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole("button", { name: /View stocktake/ })[0]);
    expect(onOpen).toHaveBeenCalledWith(list[0].stocktakeId);
  });

  it("prefers an earlier complete count over one CTB calls full but valued at $0", () => {
    const base = demoStocktakes("2026-11-01", "2026-12-12").stocktakes[0];
    const make = (id: number, date: string, lineCount: number, knownLineValue: number): StocktakeHeader => ({ ...base, stocktakeId: id, date, lineCount, knownLineValue, partial: false });
    const all = [make(3, "2026-12-08", 470, 42_000), make(2, "2026-12-05", 470, 0), make(1, "2026-12-01", 460, 40_000)];
    expect(previousStocktake(all, all[0])?.stocktakeId).toBe(1);
    expect(previousStocktake(all, all[2])).toBeNull();
  });
});

describe("StocktakeDetail", () => {
  it("lists what changed against the previous count by default", async () => {
    const base = demoStocktakes("2026-11-01", "2026-12-12").stocktakes[0];
    const now: StocktakeHeader = { ...base, stocktakeId: 902, date: "2026-12-08", partial: false };
    const before: StocktakeHeader = { ...base, stocktakeId: 901, date: "2026-12-01", partial: false };
    const line = (over: Partial<StocktakeLine>): StocktakeLine => ({ sourceRecordRef: "r", lineId: 1, area: "Cool room", stockId: 1, stockCode: "BRISK",
      productName: "beef brisket", supplierName: null, quantity: 10, unit: "kilograms", unitCost: 20, lineValue: 200, ...over });
    lines[901] = [line({}), line({ sourceRecordRef: "f", stockId: 2, stockCode: "FLOUR", productName: "plain flour", quantity: 5, lineValue: 7 })];
    lines[902] = [line({ quantity: 6, lineValue: 120 })];
    wrap(<StocktakeDetail stocktake={now} all={[now, before]} compareId={null} onCompareChange={() => {}} />);
    const table = await screen.findByRole("table");
    expect(within(table).getByText("beef brisket")).toBeInTheDocument();
    expect(within(table).getByText("-4")).toBeInTheDocument();
    expect(within(table).getByText("Not counted this time")).toBeInTheDocument();
  });
});
