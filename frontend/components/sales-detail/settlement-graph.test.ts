import balancedDay from "../../../docs/audits/sales-payment-2026-11-12/balanced-day.json";
import { describe, it, expect } from "vitest";
import { buildSettlementSankey, buildSettlementInput, type SettlementSources, type SettlementInput } from "./settlement-graph";

const input = (overrides: Partial<SettlementInput> = {}): SettlementInput => ({
  itemsRung: [
    { id: "drinks", label: "Drinks", value: 11050 },
    { id: "food", label: "Food", value: 6630 },
    { id: "other", label: "Other", value: 740 },
  ],
  deletedOrders: { count: 14, value: 612 },
  tenders: [
    { id: "tyro", label: "Tyro", value: 11900 },
    { id: "cash", label: "Cash", value: 2310 },
    { id: "lspayments", label: "LS Payments", value: 3580 },
    { id: "mryum", label: "Mr Yum, me&u", value: 588 },
  ],
  ...overrides,
});

describe("buildSettlementSankey", () => {
  it("lays out four staged columns in input order and keeps deleted orders out of the flow", () => {
    const { flow } = buildSettlementSankey(input());
    expect(flow.stages).toEqual(["Merchandise", "Sales", "Tenders", "POS payments"]);
    expect(flow.nodes.map((n) => [n.stage, n.id])).toEqual([
      [0, "items:drinks"], [0, "items:food"], [0, "items:other"],
      [1, "sales"],
      [2, "tender:tyro"], [2, "tender:cash"], [2, "tender:lspayments"], [2, "tender:mryum"],
      [3, "settled"],
    ]);
    expect(flow.nodes.some((n) => n.id === "deleted")).toBe(false);
  });

  it("derives gross sales, settled payments, and the difference from the inputs", () => {
    const { summary, flow } = buildSettlementSankey(input());
    expect(summary.sales).toBe("$18,420.00 incl. GST");
    expect(summary.payments).toBe("$18,378.00");
    expect(summary.difference).toBe("−$42.00");
    expect(flow.nodes.find((n) => n.id === "settled")?.valueLabel).toBe("$18,378.00");
  });

  it("carries the transaction value on each link between adjacent stages", () => {
    const { flow } = buildSettlementSankey(input());
    const link = (s: string, t: string) => flow.links.find((e) => e.source === s && e.target === t);
    expect(link("items:drinks", "sales")?.value).toBe(11050);
    expect(link("items:other", "sales")?.value).toBe(740);
    expect(link("sales", "tender:tyro")?.value).toBe(11900);
    expect(link("tender:cash", "settled")?.value).toBe(2310);
    const stage = new Map(flow.nodes.map((n) => [n.id, n.stage]));
    for (const l of flow.links) expect(stage.get(l.target)! - stage.get(l.source)!).toBe(1);
  });

  it("summarises deleted orders as a count plus value and flags an unbalanced settlement", () => {
    const { summary } = buildSettlementSankey(input());
    expect(summary.deletedOrders).toBe("14 orders · $612.00");
    expect(summary.tone).toBe("warn");
  });

  it("marks a balanced settlement as ok", () => {
    const { summary } = buildSettlementSankey(
      input({
        itemsRung: [{ id: "food", label: "Food", value: 100 }],
        deletedOrders: { count: 0, value: 0 },
        tenders: [{ id: "cash", label: "Cash", value: 100 }],
      }),
    );
    expect(summary.tone).toBe("ok");
    expect(summary.difference).toBe("$0.00");
  });

  it("signs a positive difference with a plus", () => {
    const { summary } = buildSettlementSankey(
      input({
        itemsRung: [{ id: "food", label: "Food", value: 100 }],
        deletedOrders: { count: 0, value: 0 },
        tenders: [{ id: "cash", label: "Cash", value: 150 }],
      }),
    );
    expect(summary.difference).toBe("+$50.00");
  });

  it("lists negative and missing amounts instead of drawing them, without zero links", () => {
    const { flow, undrawn, summary } = buildSettlementSankey(input({
      itemsRung: [{ id: "food", label: "Food", value: 80 }, { id: "gap", label: "Gap", value: null }],
      tenders: [{ id: "cash", label: "Cash", value: 90 }, { id: "refund", label: "Me&U Refunds", value: -10 }],
    }));
    expect(undrawn).toEqual([
      { label: "Gap", amount: "—", reason: "missing" },
      { label: "Me&U Refunds", amount: "-$10.00", reason: "negative" },
    ]);
    expect(flow.nodes.map((n) => n.id)).not.toContain("items:gap");
    expect(flow.nodes.map((n) => n.id)).not.toContain("tender:refund");
    expect(flow.links.every((l) => l.value > 0)).toBe(true);
    expect(summary.payments).toBe("$80.00");
  });
});

describe("buildSettlementInput", () => {
  it("aggregates mix rows into period totals, largest first, and sums deleted orders", () => {
    const settlement = buildSettlementInput({
      saleItemMix: [
        { tradingDate: "2026-10-04", categoryName: "Beer", quantity: 3, amount: 35, hasConflict: false },
        { tradingDate: "2026-10-05", categoryName: "Beer", quantity: 2, amount: 20, hasConflict: false },
        { tradingDate: "2026-10-05", categoryName: "Food", quantity: 2, amount: 54.5, hasConflict: false },
      ],
      paymentMix: [
        { tradingDate: "2026-10-04", paymentTypeName: "Tyro", amount: 40, tip: 2, count: 1, hasConflict: false },
        { tradingDate: "2026-10-04", paymentTypeName: "Cash", amount: 10, tip: 0, count: 1, hasConflict: false },
      ],
      deletedSaleTotals: [
        { tradingDate: "2026-10-04", count: 1, totalIncTax: 120, totalTax: 10.91, hasConflict: false },
        { tradingDate: "2026-10-05", count: 2, totalIncTax: 30, totalTax: 2.73, hasConflict: false },
      ],
    });

    expect(settlement.itemsRung).toEqual([
      { id: "Beer", label: "Beer", value: 55 },
      { id: "Food", label: "Food", value: 54.5 },
    ]);
    expect(settlement.tenders).toEqual([
      { id: "Tyro", label: "Tyro", value: 40 },
      { id: "Cash", label: "Cash", value: 10 },
    ]);
    expect(settlement.deletedOrders).toEqual({ count: 3, value: 150 });
  });
});


describe("sales/payment comparison regressions", () => {
  it("balances the actual 11 November aggregate fixture without a floating-point warning", () => {
    const g = buildSettlementSankey(buildSettlementInput(balancedDay as unknown as SettlementSources));
    expect(g.summary.sales).toBe("$13,075.07 incl. GST");
    expect(g.summary.difference).toBe("$0.00");
    expect(g.summary.tone).toBe("ok");
  });

  it.each([0.01, -0.01])("keeps a real %s difference visible", (difference) => {
    const g = buildSettlementSankey(input({
      itemsRung: [{ id: "food", label: "Food", value: 100 }],
      tenders: [{ id: "cash", label: "Cash", value: 100 + difference }],
    }));
    expect(g.summary.difference).toBe(`${difference > 0 ? "+" : "−"}$0.01`);
    expect(g.summary.tone).toBe("warn");
  });

  it.each([1, -1])("rounds half-cent totals consistently for sign %s", (sign) => {
    const g = buildSettlementSankey(input({
      itemsRung: [{ id: "food", label: "Food", value: sign * 1.005 }],
      tenders: [{ id: "cash", label: "Cash", value: sign * 1.01 }],
    }));
    expect(g.summary.tone).toBe("ok");
    expect(g.summary.difference).toBe("$0.00");
  });

  it("includes gift cards, manual payments, refunds and already-adjusted merchandise once", () => {
    const g = buildSettlementSankey(input({
      itemsRung: [{ id: "food", label: "Food", value: 80 }, { id: "refund", label: "Refund", value: -10 }],
      tenders: [
        { id: "gift", label: "Gift Cards", value: 30 },
        { id: "manual", label: "MANUAL Lightspeed Payments", value: 50 },
        { id: "refund", label: "Me&U Refunds", value: -10 },
      ],
      deletedOrders: { count: 2, value: 532 },
    }));
    expect(g.summary.sales).toBe("$70.00 incl. GST");
    expect(g.summary.payments).toBe("$70.00");
    expect(g.summary.tone).toBe("ok");
  });

  it("preserves the screenshot's real $378 gap", () => {
    const g = buildSettlementSankey(input({
      itemsRung: [{ id: "all", label: "Merchandise", value: 674088.8 }],
      tenders: [{ id: "all", label: "POS payments", value: 673710.8 }],
    }));
    expect(g.summary.difference).toBe("−$378.00");
    expect(g.summary.tone).toBe("warn");
  });

  it.each([{ itemsRung: [] }, { itemsRung: [{ id: "food", label: "Food", value: null }] }])("withholds a difference when sales are missing: %j", ({ itemsRung }) => {
    const g = buildSettlementSankey(input({ itemsRung }));
    expect(g.summary.sales).toBe("— incl. GST");
    expect(g.summary.difference).toBe("Unavailable");
    expect(g.summary.tone).toBe("missing");
    expect(g.flow.links.filter((link) => link.source.startsWith("items:"))).not.toContainEqual(expect.objectContaining({ value: 0 }));
  });

  it("withholds missing payment totals rather than substituting zero", () => {
    const g = buildSettlementSankey(input({ tenders: [] }));
    expect(g.summary.payments).toBe("—");
    expect(g.summary.tone).toBe("missing");
  });

  it.each(["hasConflict", "hasCoverageGap"] as const)("does not mark equal totals healthy with %s", (qualification) => {
    const g = buildSettlementSankey(input({
      itemsRung: [{ id: "food", label: "Food", value: 10 }],
      tenders: [{ id: "cash", label: "Cash", value: 10 }],
      [qualification]: true,
    }));
    expect(g.summary.tone).toBe("warn");
  });

  it("keeps a category's missing daily amount missing and flags different source dates", () => {
    const settlement = buildSettlementInput({
      saleItemMix: [
        { tradingDate: "2026-11-01", categoryName: "Food", quantity: 1, amount: 12, hasConflict: false },
        { tradingDate: "2026-11-02", categoryName: "Food", quantity: 1, amount: null as unknown as number, hasConflict: true },
      ],
      paymentMix: [{ tradingDate: "2026-11-01", paymentTypeName: "Cash", amount: 12, tip: 0, count: 1, hasConflict: false }],
      deletedSaleTotals: [],
    });
    expect(settlement.itemsRung[0].value).toBeNull();
    expect(settlement.hasCoverageGap).toBe(true);
    expect(settlement.hasConflict).toBe(true);
    expect(settlement.deletedOrders.value).toBeNull();
  });

  it("sums sub-cent source amounts before rounding period totals", () => {
    const g = buildSettlementSankey(input({
      itemsRung: [{ id: "food", label: "Food", value: 0.004 }, { id: "beer", label: "Beer", value: 0.004 }],
      tenders: [{ id: "cash", label: "Cash", value: 0.01 }],
    }));
    expect(g.summary.sales).toBe("$0.01 incl. GST");
    expect(g.summary.tone).toBe("ok");
  });
});
