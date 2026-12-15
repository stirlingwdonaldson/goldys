import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import SalesPage from "./page";

const navigation = vi.hoisted(() => ({ query: "" }));
beforeEach(() => { navigation.query = ""; });

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-query")>(),
  useQuery: ({ queryFn: fetcher }: { queryFn: (context: unknown) => Promise<unknown> }) => {
    const src = String(fetcher);
    if (src.includes("listDailySales")) {
      return {
        data: {
          items: [
            { date: "2026-10-05", source: "CTB", totalSales: 12000, gst: 1000, net: 11000 },
            { date: "2026-10-05", source: "Lightspeed", totalSales: 8000, gst: 700, net: 7300 },
          ].filter(row => !navigation.query.includes("source=CTB") || row.source === "CTB"),
          total: navigation.query.includes("source=CTB") ? 1 : 2,
          page: 0,
          size: 10,
        },
        isPending: false,
        error: null,
        refetch: async () => {},
      };
    }
    if (src.includes("getSalesTrend")) {
      return { data: { points: [{ date: "2026-10-05", total: 12000 }], notices: ["Incomplete subtotal"] }, isPending: false, error: null, refetch: async () => {} };
    }
    return { data: null, isPending: false, error: null, refetch: async () => {} };
  },
}));

describe("SalesPage", () => {
  it("leads with takings from the resolved daily trend rather than summing per-source rows", () => {
    render(<SalesPage />);
    const summary = within(screen.getByRole("region", { name: "Sales summary" }));
    expect(summary.getAllByText("$12,000.00").length).toBeGreaterThan(0);
    expect(summary.queryByText("$20,000.00")).not.toBeInTheDocument();
    expect(summary.getByText(/Mon,? 5 Oct 2026/)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Some days' sales are incomplete" })).toHaveTextContent("Incomplete subtotal");
  });

  it("matches a familiar source abbreviation as well as its display name", () => {
    navigation.query = "source=CTB";
    render(<SalesPage />);
    const table = within(screen.getAllByRole("table").at(-1)!);
    expect(table.getByText("$12,000.00")).toBeInTheDocument();
    expect(table.queryByText("$8,000.00")).not.toBeInTheDocument();
  });

  it("still renders the per-source breakdown table for comparison", () => {
    render(<SalesPage />);
    const table = within(screen.getAllByRole("table").at(-1)!);
    expect(table.getAllByText(/5 Oct/)).toHaveLength(2);
    expect(table.getByText("$12,000.00")).toBeInTheDocument();
    expect(table.getByText("$8,000.00")).toBeInTheDocument();
  });
});

vi.mock("@/lib/demo-mode", () => ({ useApi: () => ({}), useDemoMode: () => ({ demo: true }) }));

vi.mock("next/navigation", () => ({ usePathname: () => "/sales", useSearchParams: () => new URLSearchParams(navigation.query), useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }) }));
