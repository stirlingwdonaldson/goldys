import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DataQualifications, splitNotice } from "./data-qualifications";

afterEach(() => { vi.restoreAllMocks(); });

describe("DataQualifications", () => {
  it("always renders known values and tags incomplete data with a small label", () => {
    render(<DataQualifications label="Net sales" notices={["Incomplete subtotal: 1 day(s) without a resolved record"]}><span>$1,234</span></DataQualifications>);
    expect(screen.getByText("$1,234")).toBeVisible();
    expect(screen.getByRole("button", { name: "Net sales: incomplete — view issue" })).toHaveTextContent("Partial data");
  });

  it("renders values without a tag when nothing is missing", () => {
    render(<DataQualifications label="Net sales" notices={[]}><span>$1,234</span></DataQualifications>);
    expect(screen.getByText("$1,234")).toBeVisible();
    expect(screen.queryByText("Partial data")).not.toBeInTheDocument();
  });

  it("keeps other qualification cards visible", () => {
    render(<DataQualifications notices={["Wages only"]} />);
    fireEvent.click(screen.getByRole("button", { name: "Data quality: source notes" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Wages only");
    expect(screen.queryByText(/Incomplete/)).not.toBeInTheDocument();
  });
});

it("deduplicates mixed notices", () => {
  render(<DataQualifications notices={["Partial coverage", "Wages only", "Wages only"]} />);
  expect(screen.getByRole("button", { name: /Data quality: incomplete/ })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Data quality: source notes" }));
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
});

it("renders nothing for empty notices", () => {
  render(<DataQualifications notices={[]} />);
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});

it("keeps mixed interpretation notices visible alongside partial content", () => {
  render(<DataQualifications label="Invoice subtotal" scope="INV-1 · 1 November 2026" notices={["Incomplete: missing invoice lines", "Excludes GST", "Identity needs review", "Filtered to CTB"]}><span>$123 partial</span></DataQualifications>);
  expect(screen.getByText("$123 partial")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Invoice subtotal: source notes" }));
  expect(screen.getByText("Excludes GST")).toBeVisible();
  expect(screen.getByText("Identity needs review")).toBeVisible();
  expect(screen.getByRole("button", { name: /Invoice subtotal: incomplete/ })).toBeInTheDocument();
});

it("opens scoped evidence directly by keyboard-equivalent button activation", async () => {
  render(<DataQualifications label="Invoice subtotal" scope="INV-1 · 1 November 2026" notices={["Incomplete: missing invoice lines"]}><span>$123 partial</span></DataQualifications>);
  fireEvent.click(screen.getByRole("button", { name: /Invoice subtotal: incomplete/ }));
  expect(await screen.findByRole("dialog")).toHaveTextContent("INV-1 · 1 November 2026");
  expect(screen.getByRole("dialog")).toHaveTextContent("$123 partial");
  expect(new URLSearchParams(window.location.search).get("issue")).toBe("Invoice subtotal:INV-1 · 1 November 2026");
});

it("keeps complete zero values and access warnings visible", () => {
  render(<DataQualifications notices={["Permission denied for wages"]}><span>$0.00</span></DataQualifications>);
  expect(screen.getByText("$0.00")).toBeVisible();
  expect(screen.getByText("Permission denied for wages")).toBeVisible();
});

it("classifies metric-prefixed coverage independently of tax and identity evidence", () => {
  render(<DataQualifications label="Labour" notices={["labour.hours.actual: Incomplete subtotal: missing dates", "labour.cost: Wages only", "Supplier relationship unresolved; no number-only attribution applied"]}><span>Partial labour total</span></DataQualifications>);
  expect(screen.getByText("Partial labour total")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Labour: source notes" }));
  expect(screen.getByText("labour.cost: Wages only")).toBeInTheDocument();
  expect(screen.getByText("Supplier relationship unresolved; no number-only attribution applied")).toBeInTheDocument();
});

it("keeps a long rounding-tolerance qualification visible", () => {
  const notice = "2026-10-01: rounding tolerance 0.010000000 applied; retained LIGHTSPEED amounts unchanged. Original source observations remain available in provenance.";
  render(<DataQualifications notices={[notice]} />);
  expect(screen.getByRole("status")).toHaveTextContent("Rounding tolerance applied");
  fireEvent.click(screen.getByRole("button", { name: "Data quality: source notes" }));
  expect(screen.getByRole("dialog")).toHaveTextContent(notice);
});

it("splits a long notice into a heading and one line per sentence, dropping dates the heatmap shows", () => {
  const notice = "payments.amount: Incomplete payment subtotal: 7 payment import issues are awaiting recovery. Displayed amounts include $12.50 of accepted rows only. Affected dates: 2026-11-12, 2026-11-13.";
  expect(splitNotice(notice, true)).toEqual({
    title: "Incomplete payment subtotal",
    sentences: ["7 payment import issues are awaiting recovery.", "Displayed amounts include $12.50 of accepted rows only."],
  });
  expect(splitNotice("2 day(s) unresolved").title).toBeNull();
});
