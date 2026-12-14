import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DemoModeProvider } from "@/lib/demo-mode";
import { DashboardCard } from "./dashboard-card";
import { DashboardEditor } from "./dashboard-editor";
import { DashboardWidgetSettings } from "./dashboard-widget-settings";
import { DashboardsPageView } from "./dashboards-page-view";
import type {
  Api,
  DashboardDocument,
  RenderedWidget,
  SaveDashboardInput,
  SavedDashboardSummary,
  SavedWidget,
} from "@/lib/api/types";
import type { WidgetSpec } from "@/components/widgets/types";

const spec: WidgetSpec = {
  schemaVersion: 2,
  id: "w1",
  type: "time-series",
  title: "Daily sales",
  series: [{ key: "grossSales", label: "Gross sales", points: [{ x: "2026-10-01", y: 1 }] }],
  yFormat: "currency",
};

function widget(): SavedWidget {
  return {
    id: "w1",
    renderType: "time-series",
    queries: [
      {
        metric: "sales.gross",
        range: { from: "2026-10-01", to: "2026-10-05", calendar: "CALENDAR" },
        grain: "DAY",
        dimensions: [],
        comparison: null,
      },
    ],
    layout: { w: 6, h: 2 },
  };
}

function document(): DashboardDocument {
  return {
    id: "d1",
    schemaVersion: 2,
    title: "Sales dashboard",
    description: "Gross and net sales",
    layout: "grid",
    widgets: [widget()],
    filters: { dateRange: null, comparison: null, dimensions: [] },
    visibility: "PRIVATE",
    pinned: false,
    createdBy: "You",
    createdAt: "2026-10-05T00:00:00Z",
    updatedAt: "2026-10-05T00:00:00Z",
  };
}

function rendered(): RenderedWidget[] {
  return [{ widgetId: "w1", widget: spec, deniedResource: null, trust: null }];
}

function saveResult(input: SaveDashboardInput): DashboardDocument {
  const base = document();
  return {
    ...base,
    title: input.title,
    description: input.description ?? null,
    widgets: input.widgets,
    filters: input.filters ?? base.filters,
    visibility: input.visibility ?? base.visibility,
  };
}

type UpdateDashboardMock = (id: string, input: SaveDashboardInput) => Promise<DashboardDocument>;

function updateMock() {
  return vi.fn<UpdateDashboardMock>(async (_id, input) => saveResult(input));
}

function editorApi(overrides: Partial<Api> = {}): Api {
  return {
    getDashboard: async () => document(),
    updateDashboard: async (_id: string, input: SaveDashboardInput) => saveResult(input),
    renderDashboard: async () => rendered(),
    listDashboardRevisions: async () => [
      { revision: 1, createdBy: "You", createdAt: "2026-10-05T00:00:00Z" },
    ],
    restoreDashboardRevision: async () => document(),
    listSavedQueries: async () => [],
    listDashboardTemplates: async () => [],
    listDashboardMetrics: async () => [{
      id: "sales.gross", name: "Gross sales (catalogue)", definition: "Resolved gross sales incl. GST",
      unit: "AUD", sourceDomain: "resolved_sales_day", dimensions: [], grains: ["DAY"],
      renderTypes: ["time-series", "table"], deniedResource: null,
    }],
    ...overrides,
  } as Api;
}

describe("DashboardEditor", () => {
  it("explains unsupported comparisons beside the None selection", async () => {
    render(<DashboardEditor api={editorApi()} dashboardId="d1" />);
    await screen.findByDisplayValue("Sales dashboard");
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByText(/Dashboard comparisons are not supported yet/)).toBeVisible();
    expect(screen.getByLabelText("Comparison")).toHaveTextContent("None");
  });
  it("loads the persisted document and saves edits through updateDashboard", async () => {
    const updateDashboard = updateMock();
    render(<DashboardEditor api={editorApi({ updateDashboard })} dashboardId="d1" />);

    expect(await screen.findByDisplayValue("Sales dashboard")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Gross and net sales")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "New title" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(updateDashboard).toHaveBeenCalled());
    expect(updateDashboard.mock.calls[0][0]).toBe("d1");
    expect(updateDashboard.mock.calls[0][1]).toMatchObject({ title: "New title" });
    expect(await screen.findByText("Saved.")).toBeInTheDocument();
  });

  it("shows the explicit comparison failure for an existing saved document", async () => {
    const notices = ["Dashboard period comparisons are not supported yet. Remove the comparison."];
    render(<DashboardEditor api={editorApi({ renderDashboard: async () => [
      { widgetId: "w1", widget: null, deniedResource: null, trust: null, notices },
    ] })} dashboardId="d1" />);
    expect(await screen.findByText(notices[0])).toBeVisible();
  });

  it("repairs a legacy per-widget comparison before saving without replacing the block", async () => {
    const legacy = document();
    legacy.widgets[0].queries[0].comparison = "PREVIOUS_WEEK";
    const updateDashboard = updateMock();
    render(<DashboardEditor api={editorApi({ getDashboard: async () => legacy, updateDashboard })} dashboardId="d1" />);
    await screen.findByDisplayValue("Sales dashboard");
    const actions = screen.getByRole("button", { name: "Block 1 actions" });
    actions.focus();
    fireEvent.keyDown(actions, { key: "Enter" });
    expect(actions).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(await screen.findByRole("menuitem", { name: "Configure widget" }));
    fireEvent.click(await screen.findByRole("button", { name: "Remove comparison" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateDashboard).toHaveBeenCalled());
    expect(updateDashboard.mock.calls[0][1].widgets).toEqual([
      { ...legacy.widgets[0], queries: [{ ...legacy.widgets[0].queries[0], comparison: null }] },
    ]);
  });

  it("names blocks and limits display choices from the metric catalogue", async () => {
    render(<DashboardEditor api={editorApi()} dashboardId="d1" />);
    await screen.findByDisplayValue("Sales dashboard");
    expect(await screen.findByText("Gross sales (catalogue)")).toBeInTheDocument();
    const actions = screen.getByRole("button", { name: "Block 1 actions" });
    actions.focus();
    fireEvent.keyDown(actions, { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Configure widget" }));
    expect(await screen.findByText("Resolved gross sales incl. GST")).toBeInTheDocument();
  });

  it("offers only the catalogue's display choices for a single-metric widget", async () => {
    const metrics = new Map([["sales.gross", {
      id: "sales.gross", name: "Gross sales", definition: "d", unit: "AUD", sourceDomain: "sales",
      dimensions: [], grains: ["DAY"], renderTypes: ["time-series", "table"], deniedResource: null,
    }]]);
    render(<DashboardWidgetSettings widget={widget()} metrics={metrics} onChange={() => {}} />);
    fireEvent.keyDown(screen.getByRole("combobox", { name: "Display" }), { key: "ArrowDown" });
    const options = await screen.findAllByRole("option");
    expect(options.map(o => o.textContent)).toEqual(["Line chart", "Table"]);
  });

  it("keeps raw metric ids readable when the catalogue fails", async () => {
    render(<DashboardEditor api={editorApi({ listDashboardMetrics: async () => { throw new Error("down"); } })} dashboardId="d1" />);
    await screen.findByDisplayValue("Sales dashboard");
    expect(await screen.findByText("sales gross")).toBeInTheDocument();
  });

  it("duplicates a widget with a fresh id and the same query/renderType/layout", async () => {
    const updateDashboard = updateMock();
    render(<DashboardEditor api={editorApi({ updateDashboard })} dashboardId="d1" />);
    await screen.findByDisplayValue("Sales dashboard");

    const actions = screen.getByRole("button", {name:"Block 1 actions"});
    actions.focus();
    fireEvent.keyDown(actions, {key:"Enter"});
    fireEvent.click(await screen.findByRole("menuitem", {name:"Duplicate block"}));
    expect(screen.getByRole("button", {name:"Block 2 actions"})).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(updateDashboard).toHaveBeenCalled());
    const widgets = updateDashboard.mock.calls[0][1].widgets;
    expect(widgets).toHaveLength(2);
    expect(widgets[1].id).not.toBe(widgets[0].id);
    expect(widgets[1].renderType).toBe(widgets[0].renderType);
    expect(widgets[1].queries).toEqual(widgets[0].queries);
    expect(widgets[1].layout).toEqual(widgets[0].layout);
  });

  it("renders a per-widget not-permitted placeholder for a denied resource", async () => {
    const denied: RenderedWidget[] = [{ widgetId: "w1", widget: null, deniedResource: "labour.hours", trust: null }];
    render(<DashboardEditor api={editorApi({ renderDashboard: async () => denied })} dashboardId="d1" />);

    expect(await screen.findByText(/don't have access to labour hours/i)).toBeInTheDocument();
  });

  it("restores a revision from the revisions panel", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const restoreDashboardRevision = vi.fn(async () => document());
    render(
      <DashboardEditor api={editorApi({ restoreDashboardRevision })} dashboardId="d1" />,
    );
    await screen.findByDisplayValue("Sales dashboard");

    fireEvent.click(screen.getByRole("button", { name: "Revisions" }));
    await screen.findByText(/revision 1/i);
    fireEvent.click(screen.getByRole("button", { name: "Restore" }));

    await waitFor(() => expect(restoreDashboardRevision).toHaveBeenCalledWith("d1", 1));
  });
});

describe("dashboard library", () => {
  it("renders empty state when there are no dashboards", async () => {
    const api = {
      listDashboards: async () => [],
      listDashboardTemplates: async () => [],
    } as unknown as Api;
    render(
      <DemoModeProvider>
        <DashboardsPageView api={api} />
      </DemoModeProvider>,
    );
    expect(await screen.findByText(/no saved dashboards/i)).toBeInTheDocument();
  });

  it("opens the template dialog from the empty state", async () => {
    const templates = [
      { id: "daily", name: "Daily Management", description: "Today's sales", widgets: [widget()] },
    ];
    const api = {
      listDashboards: async () => [],
      listDashboardTemplates: async () => templates,
    } as unknown as Api;
    render(
      <DemoModeProvider>
        <DashboardsPageView api={api} />
      </DemoModeProvider>,
    );
    expect(await screen.findByText(/no saved dashboards/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /new from template/i }));

    expect(await screen.findByText("Daily Management")).toBeInTheDocument();
  });

  it("shows a card's title, description, creator, visibility and pin toggle", () => {
    const summary: SavedDashboardSummary = {
      id: "d1",
      title: "Sales",
      updatedAt: "2026-10-05T00:00:00Z",
      description: "Gross and net",
      createdBy: "You",
      pinned: true,
      visibility: "SHARED",
    };
    const onTogglePin = vi.fn();
    render(<DashboardCard dashboard={summary} onTogglePin={onTogglePin} />);

    expect(screen.getByText("Sales")).toBeInTheDocument();
    expect(screen.getByText("Gross and net")).toBeInTheDocument();
    expect(screen.getByText("Shared")).toBeInTheDocument();
    expect(screen.getByText(/You · Updated/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /unpin dashboard/i }));
    expect(onTogglePin).toHaveBeenCalled();
  });
});

it("keeps edits made after a save starts and guards dirty exit", async () => {
  let complete!: (value: DashboardDocument) => void;
  const updateDashboard = vi.fn<UpdateDashboardMock>(() => new Promise(resolve => { complete = resolve; }));
  const onClose = vi.fn();
  vi.spyOn(window, "confirm").mockReturnValue(false);
  render(<DashboardEditor api={editorApi({ updateDashboard })} dashboardId="d1" onClose={onClose} />);
  await screen.findByDisplayValue("Sales dashboard");
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Submitted title" } });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(updateDashboard).toHaveBeenCalledTimes(1));
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "New unsaved title" } });
  complete(saveResult(updateDashboard.mock.calls[0][1]));
  await waitFor(() => expect(screen.getByRole("button", {name:"Save"})).toBeEnabled());
  expect(screen.getByLabelText("Title")).toHaveValue("New unsaved title");
  fireEvent.click(screen.getByRole("button", { name: "Library" }));
  expect(onClose).not.toHaveBeenCalled();
});

it("recovers from a failed document load without retaining the old error", async () => {
  const getDashboard = vi.fn().mockRejectedValueOnce(new Error("load failed")).mockResolvedValue(document());
  render(<DashboardEditor api={editorApi({ getDashboard })} dashboardId="d1" />);
  await screen.findByText("load failed");
  fireEvent.click(screen.getByRole("button", { name: /retry/i }));
  expect(await screen.findByDisplayValue("Sales dashboard")).toBeInTheDocument();
  expect(screen.queryByText("load failed")).not.toBeInTheDocument();
});

it("refreshes an open revision panel when saving and fetches changes when reopened", async () => {
  let revision = 1;
  const listDashboardRevisions = vi.fn(async () => [
    { revision, createdBy: "You", createdAt: "2026-10-05T00:00:00Z" },
  ]);
  const updateDashboard = vi.fn(async (_id: string, input: SaveDashboardInput) => {
    revision += 1;
    return saveResult(input);
  });
  render(<DashboardEditor api={editorApi({ listDashboardRevisions, updateDashboard })} dashboardId="d1" />);
  await screen.findByDisplayValue("Sales dashboard");
  expect(listDashboardRevisions).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Revisions" }));
  await screen.findByText("Revision 1");
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByText("Revision 2");
  await screen.findByRole("button", { name: "Save" });
  fireEvent.click(screen.getByRole("button", { name: "Revisions" }));
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(updateDashboard).toHaveBeenCalledTimes(2));
  await screen.findByRole("button", { name: "Save" });
  expect(listDashboardRevisions).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Revisions" }));
  await screen.findByText("Revision 3");
});
