import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { SankeyChart, type SankeyFlow } from "./sankey-chart";

const flow: SankeyFlow = {
  stages: ["In", "Out"],
  nodes: [
    { id: "a", label: "Food", stage: 0, valueLabel: "$10" },
    { id: "b", label: "Total", stage: 1, valueLabel: "$10" },
  ],
  links: [{ source: "a", target: "b", value: 10 }],
};

describe("SankeyChart", () => {
  it("labels the chart and lists every flow in a data table", () => {
    render(<SankeyChart flow={flow} ariaLabel="Food to total" formatValue={(v) => `$${v}`} />);
    expect(screen.getByRole("img", { name: "Food to total" })).toBeInTheDocument();
    const row = screen.getAllByRole("row")[1];
    expect(within(row).getAllByRole("cell").map((c) => c.textContent)).toEqual(["Food", "Total", "$10"]);
  });

  it("renders nothing when there is no flow to draw", () => {
    const { container } = render(<SankeyChart flow={{ ...flow, links: [] }} ariaLabel="Empty" formatValue={String} />);
    expect(container).toBeEmptyDOMElement();
  });
});
