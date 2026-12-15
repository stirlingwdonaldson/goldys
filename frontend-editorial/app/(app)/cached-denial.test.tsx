import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { TestNavigation } from "@/tests/navigation";
import DashboardPage from "./dashboard/page";
import DataHealthPage from "./data-health/page";
import DataPage from "./data/page";

const api = vi.hoisted(() => ({
  getDashboardBootstrap: vi.fn(), getLabourSummary: vi.fn(), getWeeklyReport: vi.fn(),
  listConnectorStatuses: vi.fn(), getDashboardSummary: vi.fn(), getDashboardActivity: vi.fn(),
  listRawRecords: vi.fn(), getRawRecord: vi.fn(),
  listCanonicalEntities: vi.fn(), listCanonicalRows: vi.fn(),
  listResolvedDomains: vi.fn(), listResolvedRows: vi.fn(),
  runConnector: vi.fn(), retryInvoiceFiles: vi.fn(), uploadConnectorCsv: vi.fn(),
}));
vi.mock("@/lib/demo-mode", () => ({ useApi: () => api, useDemoMode: () => ({ demo: false }) }));
vi.mock("@/components/app-shell/current-user-provider", () => ({ useCurrentUser: () => ({ user: { seniority: "OWNER" } }) }));
vi.mock("@/components/my-work/use-work-queue", () => ({ useWorkQueue: () => ({ data: null, isPending: false }), useFocus: () => ["all", vi.fn()] }));
vi.mock("@/components/my-work/work-list", () => ({ FocusSwitcher: () => null }));
vi.mock("@/components/dashboard/attention-panel", () => ({ AttentionPanel: () => null }));
vi.mock("@/components/dashboard/focus-shortcuts", () => ({ FocusShortcuts: () => null }));
vi.mock("@/components/dashboard/business-kpi-grid", () => ({ BusinessKpiGrid: ({ latestSales }: { latestSales: { total: number } }) => <p>Sensitive total: {latestSales.total}</p> }));
vi.mock("@/components/dashboard/top-sellers", () => ({ TopSellers: () => null }));
vi.mock("@/components/dashboard/sales-trend", () => ({ SalesTrend: () => null }));
vi.mock("@/components/dashboard/activity-chart", () => ({ ActivityChart: () => null }));
vi.mock("@/components/connectors/lightspeed-receipt-import", () => ({ LightspeedReceiptImport: () => null }));
vi.mock("@/components/connectors/opentable-sync-dialog", () => ({ OpenTableSyncDialog: () => null }));
vi.mock("@/components/pipeline/pipeline-map", () => ({ PipelineMap: () => null }));
vi.mock("@/components/platform-map/dependencies-section", () => ({ DependenciesSection: () => null }));
vi.mock("@/components/query-builder/query-builder", () => ({ QueryBuilder: () => null }));

let client: QueryClient;
const raw = { id: "raw-1", sourceSystem: "CTB", fetcherIdentity: "Private source delivery", fetchMethod: "API", contentType: "application/json", characterEncoding: "UTF-8", fetchedAt: "2026-11-30T00:00:00Z", byteLength: 5, sha256: "abc" };
const page = { items: [{ id: "row-1", columns: { value: "Private reporting row" } }], total: 1, page: 0, size: 25 };
const denied = () => new ApiError("NOT_PERMITTED", "Access has been revoked");
function mount(node: ReactNode, url = "/") {
  window.history.replaceState(null, "", url);
  return render(node, { wrapper: ({ children }: { children: ReactNode }) => <TestNavigation><QueryClientProvider client={client}>{children}</QueryClientProvider></TestNavigation> });
}
async function refetch(key: string) {
  await act(async () => { await client.refetchQueries({ queryKey: [key] }); });
}
async function expectDenied(subject: string) {
  await waitFor(() => expect(screen.getByRole("heading", { name: `You don't have access to ${subject}` })).toBeInTheDocument());
}
beforeEach(() => {
  vi.resetAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  api.getDashboardBootstrap.mockResolvedValue({ summary: { openConflicts: 0 }, latestSales: { date: "2026-11-30", total: 777, authoritativeSource: null }, salesTrend: { points: [], notices: [] }, topSellers: { items: [], notices: [], coverage: { from: "2026-11-01", to: "2026-11-30" } }, coversToday: { covers: null, bookings: null, noShows: null }, foodCost: { from: "2026-11-01", to: "2026-11-30", notices: [], foodCostPercent: null, purchases: null, wastage: null } });
  api.listConnectorStatuses.mockResolvedValue([{ source: "CTB", connectorName: "ctb-invoices", lastRunAt: "2026-11-30T00:00:00Z", status: "success", failureCount: 0, runnable: true }]);
  api.getDashboardSummary.mockResolvedValue({ ingestionCompleteness: 91 });
  api.getDashboardActivity.mockResolvedValue([]);
  api.listRawRecords.mockResolvedValue({ items: [raw], total: 1, page: 0, size: 25 });
  api.getRawRecord.mockResolvedValue({ summary: raw, sha256: "abc", isJson: true, payload: '{"secret":"Private raw payload"}' });
  api.listCanonicalEntities.mockResolvedValue([{ id: "canonical_sale", label: "Private canonical entity", placeholder: false }]);
  api.listResolvedDomains.mockResolvedValue([{ id: "resolved_daily_sales", label: "Private resolved domain", placeholder: false }]);
  api.listCanonicalRows.mockResolvedValue(page);
  api.listResolvedRows.mockResolvedValue(page);
});
afterEach(() => { cleanup(); client.clear(); });

describe("retained data after a denied refresh", () => {
  it("replaces dashboard figures and attention actions with a denial", async () => {
    mount(<DashboardPage />);
    expect((await screen.findAllByText(/\$777/)).length).toBeGreaterThan(0);
    api.getDashboardBootstrap.mockRejectedValue(denied());
    await refetch("getDashboardBootstrap");
    await expectDenied("dashboard data");
    expect(client.getQueryData(["getDashboardBootstrap"])).toBeDefined();
    expect(screen.queryByText(/\$777/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View attention work" })).not.toBeInTheDocument();
  });

  it("keeps a dashboard result with an explicit qualification after an ordinary refresh failure", async () => {
    mount(<DashboardPage />);
    await screen.findAllByText(/\$777/);
    api.getDashboardBootstrap.mockRejectedValue(new ApiError("UNEXPECTED_STATUS", "Service unavailable"));
    await refetch("getDashboardBootstrap");
    expect(screen.getAllByText(/\$777/).length).toBeGreaterThan(0);
    expect(await screen.findByText(/Showing the last successful result/)).toBeInTheDocument();
  });

  it("removes connector status, summary figures and run actions", async () => {
    mount(<DataHealthPage />);
    expect(await screen.findByRole("button", { name: "Run now" })).toBeInTheDocument();
    expect(await screen.findByText("91%")).toBeInTheDocument();
    api.listConnectorStatuses.mockRejectedValue(denied());
    await refetch("listConnectorStatuses");
    await expectDenied("connector status");
    expect(screen.queryByText("91%")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Run now" })).not.toBeInTheDocument();
  });

  it("hides a retained raw payload and its digest", async () => {
    mount(<DataPage />, "/data?id=raw-1");
    expect(await screen.findByText(/Private raw payload/)).toBeInTheDocument();
    api.getRawRecord.mockRejectedValue(denied());
    await refetch("getRawRecord");
    await expectDenied("raw payload");
    expect(screen.queryByText(/Private raw payload/)).not.toBeInTheDocument();
    expect(screen.queryByText(/sha256 abc/)).not.toBeInTheDocument();
  });

  it("hides retained raw rows, expanded payloads and record actions", async () => {
    mount(<DataPage />, "/data?id=raw-1");
    await screen.findByText(/Private raw payload/);
    api.listRawRecords.mockRejectedValue(denied());
    await refetch("listRawRecords");
    await expectDenied("raw records");
    expect(screen.queryByText("Private source delivery")).not.toBeInTheDocument();
    expect(screen.queryByText(/Private raw payload/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Raw record raw-1/ })).not.toBeInTheDocument();
  });

  it.each([
    { layer: "canonical", request: "listCanonicalEntities" as const, subject: "entities", label: "Entity" },
    { layer: "canonical", request: "listCanonicalRows" as const, subject: "canonical rows", label: "Entity" },
    { layer: "resolved", request: "listResolvedDomains" as const, subject: "domains", label: "Domain" },
    { layer: "resolved", request: "listResolvedRows" as const, subject: "resolved rows", label: "Domain" },
  ])("hides $layer rows and actions after $request is denied", async ({ layer, request, subject, label }) => {
    mount(<DataPage />, `/data?layer=${layer}&size=25`);
    await screen.findByText("Private reporting row");
    expect(screen.getByRole("combobox", { name: "Rows per page" })).toBeInTheDocument();
    api[request].mockRejectedValue(denied());
    await refetch(request);
    await expectDenied(subject);
    expect(screen.queryByText("Private reporting row")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: label })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Open in screen" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Rows per page" })).not.toBeInTheDocument();
  });
});
