import { fireEvent, render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { flattenSeries } from "./flatten";
import { ChartDataTable } from "./chart-data-table";
import type { TimeSeriesWidget } from "./types";

const widget: TimeSeriesWidget = {
  schemaVersion: 2, id: "chart", type: "time-series", title: "Resolved sales", yFormat: "currency",
  series: [
    { key: "net", label: "Net sales", points: [{ x: "2026-10-01", y: 0 }, { x: "2026-10-02", y: null }] },
    { key: "prior", label: "Prior sales", points: [{ x: "2026-10-01", y: 12.5 }] },
  ],
};

it("exposes full date labels, both series, real zero and unavailable gaps", () => {
  render(<ChartDataTable widget={widget} />);
  fireEvent.click(screen.getByText("View chart data"));
  const table = screen.getByRole("table", { name: "Resolved sales — data" });
  expect(within(table).getByText("2026-10-01")).toBeInTheDocument();
  expect(within(table).getByText("2026-10-02")).toBeInTheDocument();
  expect(within(table).getByText("Net sales")).toBeInTheDocument();
  expect(within(table).getByText("Prior sales")).toBeInTheDocument();
  expect(within(table).getByText("$0.00")).toBeInTheDocument();
  expect(within(table).getByText("$12.50")).toBeInTheDocument();
  expect(within(table).getAllByText("Unavailable")).toHaveLength(2);
});

it("keeps composite metric and period identities through flattening and accessible data", () => {
  const composite: TimeSeriesWidget = { ...widget, series: [
    { key: "result:0:SALES_GROSS:series:0", label: "Gross current", points: [{ x: "2026-10-01", y: 110 }, { x: "2026-10-02", y: null }] },
    { key: "result:1:SALES_NET:series:0", label: "Net current", points: [{ x: "2026-10-01", y: 100 }] },
    { key: "result:2:SALES_GROSS:series:0", label: "Gross reference", points: [{ x: "2026-09-01", y: 90 }] },
  ] };
  expect(flattenSeries(composite.series)).toEqual([
    { x: "2026-10-01", "result:0:SALES_GROSS:series:0": 110, "result:1:SALES_NET:series:0": 100 },
    { x: "2026-10-02", "result:0:SALES_GROSS:series:0": null },
    { x: "2026-09-01", "result:2:SALES_GROSS:series:0": 90 },
  ]);
  render(<ChartDataTable widget={composite} />);
  fireEvent.click(screen.getByText("View chart data"));
  const table = screen.getByRole("table", { name: "Resolved sales — data" });
  for (const text of ["Gross current", "Net current", "Gross reference", "$110.00", "$100.00", "$90.00"]) {
    expect(within(table).getByText(text)).toBeInTheDocument();
  }
  expect(within(table).getAllByText("Unavailable")).toHaveLength(6);
});
