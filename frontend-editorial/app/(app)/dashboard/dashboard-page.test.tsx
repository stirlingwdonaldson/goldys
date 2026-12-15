import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import DashboardPage from "./page";

vi.mock("@tanstack/react-query", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-query")>(),
  useQuery: ({ queryFn: fetcher }: { queryFn: (context: unknown) => Promise<unknown> }) => {
    const src = String(fetcher);
    if (src.includes("getDashboardBootstrap")) {
      return {
        data: {
          summary: {
            ingestionCompleteness: 92,
            openConflicts: 1,
            timeToDetectFailure: "42m avg",
            overrideUsage: { count: 3, period: "this week" },
          },
          latestSales: { date: "2026-10-05", total: 10865.72, authoritativeSource: "agreed" },
          salesTrend: { points: [], notices: ["Incomplete sales subtotal"] },
          activity: [],
          topSellers: { items: [], notices: ["Incomplete product subtotal"], coverage: { from: "2026-09-06", to: "2026-10-05" } },
          coversToday: { covers: 132, bookings: 98, noShows: 4 },
          foodCost: { from: "2026-09-25", to: "2026-10-24", notices: [], foodCostPercent: 0.3125, purchases: 15842.6, wastage: 214.5 },
        },
        isPending: false,
        error: null,
        refetch: async () => {},
      };
    }
    return { data: null, isPending: false, error: null, refetch: async () => {} };
  },
}));

vi.mock("@/components/app-shell/current-user-provider", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/components/app-shell/current-user-provider")>(),
  useCurrentUser: () => ({ user: { seniority: "OWNER" } }),
}));

describe("DashboardPage", () => {
  it("renders the resolved latest-sales total rather than summing per-source rows", () => {
    render(<DashboardPage />);

    // Whole dollars on the front page; the resolved total, not a per-source sum.
    expect(screen.getByText("$10,866")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: /Monday took \$10,866/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Net sales coverage: incomplete/ })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Best sellers: incomplete/ }).length).toBeGreaterThan(0);
    expect(screen.queryByText("Connector activity")).not.toBeInTheDocument();
  });
});

vi.mock("@/lib/demo-mode", () => ({ useApi: () => ({}), useDemoMode: () => ({ demo: true }) }));
