import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { DemoModeProvider } from "@/lib/demo-mode";
import { ApiError, type Api } from "@/lib/api";
import { PaymentsTab } from "./payments-tab";

const ROWS = [
  {
    tradingDate: "2026-10-04",
    saleNumber: "SALE-1001",
    paymentTypeName: "Tyro",
    paymentTypeCode: "4",
    paymentSourceType: "EFTPOS",
    lspayPaymentMode: "Tyro",
    clearingAccount: "Westpac 123",
    amount: 45.5,
    tip: 2,
    tendered: 47.5,
    surcharge: 0.35,
    paymentCount: 1,
    tipCount: 1,
    reconciled: "Yes",
    registerCode: "REG-1",
    registerName: "Main Bar",
    staffName: "Stirling Donaldson",
    staffCode: "S-1",
    siteId: "SITE-1",
    customerName: null,
  },
  {
    tradingDate: "2026-10-05",
    saleNumber: "SALE-1002",
    paymentTypeName: "Visa",
    paymentTypeCode: "VISA",
    paymentSourceType: "EFTPOS",
    lspayPaymentMode: null,
    clearingAccount: "Westpac 123",
    amount: 30,
    tip: 0,
    tendered: 30,
    surcharge: 0.45,
    paymentCount: 2,
    tipCount: 0,
    reconciled: "Yes",
    registerCode: null,
    registerName: null,
    staffName: null,
    staffCode: null,
    siteId: "SITE-1",
    customerName: null,
  },
];

const MIX = [
  { tradingDate: "2026-10-04", paymentTypeName: "Tyro", amount: 45.5, tip: 2, count: 1, hasConflict: false },
  { tradingDate: "2026-10-05", paymentTypeName: "Visa", amount: 30, tip: 0, count: 1, hasConflict: false },
];

function fakeApi(): Api {
  return {
    getPaymentImportQualification: async () => ({ unresolvedRows: 0, affectedDates: [], hasUndatedRows: false, notices: [], days: [], undatedRows: 0 }),
    getPaymentMix: async () => MIX,
    listPayments: async (filter: { paymentType?: string }) => {
      const items = ROWS.filter(
        (r) => !filter.paymentType || r.paymentTypeName === filter.paymentType,
      );
      return { items, total: items.length, page: 0, size: 50 };
    },
  } as unknown as Api;
}

function deniedApi(): Api {
  const fail = async () => {
    throw new ApiError("NOT_PERMITTED", "Not permitted");
  };
  return { getPaymentImportQualification: fail, getPaymentMix: fail, listPayments: fail } as unknown as Api;
}

describe("PaymentsTab", () => {
  it("does not show payment rows when only the qualification request is denied", async () => {
    const api = { ...fakeApi(), getPaymentImportQualification: async () => { throw new ApiError("NOT_PERMITTED", "Not permitted"); } } as Api;
    render(<DemoModeProvider><PaymentsTab from="2026-10-01" to="2026-10-05" apiOverride={api} /></DemoModeProvider>);
    expect(await screen.findByText(/have access to payments/i)).toBeInTheDocument();
    expect(screen.queryByText("SALE-1001")).not.toBeInTheDocument();
  });

  it("shows unresolved imports even when no accepted rows exist", async () => {
    const api = { ...fakeApi(), getPaymentMix: async () => [],
      listPayments: async () => ({ items: [], total: 0, page: 0, size: 50 }),
      getPaymentImportQualification: async () => ({ unresolvedRows: 1, affectedDates: [], hasUndatedRows: true,
        notices: ["Incomplete payment subtotal: a rejected observation has no reliable date."], days: [], undatedRows: 1 }) } as Api;
    render(<DemoModeProvider><PaymentsTab from="2026-10-01" to="2026-10-05" apiOverride={api} /></DemoModeProvider>);
    expect(await screen.findByRole("button", { name: "Payments: incomplete — view issue" })).toBeInTheDocument();
    expect(await screen.findByText(/No accepted payment tenders/)).toBeInTheDocument();
  });

  it("shows qualification failure rather than implying complete payment imports", async () => {
    const api = { ...fakeApi(), getPaymentImportQualification: async () => { throw new ApiError("NETWORK_ERROR", "Unavailable"); } } as Api;
    render(<DemoModeProvider><PaymentsTab from="2026-10-01" to="2026-10-05" apiOverride={api} /></DemoModeProvider>);
    expect(await screen.findByText(/Payment import completeness unavailable/)).toBeInTheDocument();
    expect(screen.queryByText("Payment mix")).not.toBeInTheDocument();
  });

  it("renders the resolved mix chart and the payment rows with formatted currency", async () => {
    render(
      <DemoModeProvider>
        <PaymentsTab from="2026-10-01" to="2026-10-05" apiOverride={fakeApi()} />
      </DemoModeProvider>,
    );

    expect(await screen.findByText("SALE-1001")).toBeInTheDocument();
    expect(screen.getByText("Payment mix")).toBeInTheDocument();
    expect(await screen.findByText("SALE-1002")).toBeInTheDocument();
    expect(screen.getByText("Main Bar")).toBeInTheDocument();
    expect(screen.getByText("Stirling Donaldson")).toBeInTheDocument();

    const transaction = screen.getByText("SALE-1001").closest("tr")!;

    expect(within(transaction).getByText("$45.50")).toBeInTheDocument();
    expect(within(transaction).getByText("$2.00")).toBeInTheDocument();
    expect(within(transaction).getByText("$0.35")).toBeInTheDocument();
    expect(within(transaction).getByText("$47.50")).toBeInTheDocument();

    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  it("filters the table by payment type from the mix", async () => {
    render(
      <DemoModeProvider>
        <PaymentsTab from="2026-10-01" to="2026-10-05" apiOverride={fakeApi()} />
      </DemoModeProvider>,
    );

    await screen.findByText("SALE-1001");
    fireEvent.click(screen.getByLabelText("Payment type"));
    fireEvent.click(await screen.findByRole("option", { name: "Visa" }));

    await waitFor(() => expect(screen.queryByText("SALE-1001")).not.toBeInTheDocument());
    expect(await screen.findByText("SALE-1002")).toBeInTheDocument();
  });

  it("calls onViewSale with the row's sale number", async () => {
    const onViewSale = vi.fn();
    render(
      <DemoModeProvider>
        <PaymentsTab
          from="2026-10-01"
          to="2026-10-05"
          apiOverride={fakeApi()}
          onViewSale={onViewSale}
        />
      </DemoModeProvider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "View sale SALE-1001" }));
    expect(onViewSale).toHaveBeenCalledWith("SALE-1001");
  });

  it("resets the page when the date range changes", async () => {
    const listPayments = vi.fn(
      async (_filter: { paymentType?: string }, page: number) => {
        const items = Array.from({ length: 60 }, (_, i) => ({
          ...ROWS[0],
          saleNumber: `SALE-${i}`,
        }));
        return { items, total: items.length, page, size: 50 };
      },
    );
    const api = { ...fakeApi(), getPaymentMix: async () => MIX, listPayments } as unknown as Api;

    const { rerender } = render(
      <DemoModeProvider>
        <PaymentsTab from="2026-10-01" to="2026-10-05" apiOverride={api} />
      </DemoModeProvider>,
    );

    await screen.findByText("SALE-0");
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() =>
      expect(listPayments).toHaveBeenLastCalledWith(expect.anything(), 1, expect.anything(), expect.objectContaining({ signal: expect.any(AbortSignal) })),
    );

    rerender(
      <DemoModeProvider>
        <PaymentsTab from="2026-11-01" to="2026-11-05" apiOverride={api} />
      </DemoModeProvider>,
    );
    await waitFor(() =>
      expect(listPayments).toHaveBeenLastCalledWith(expect.anything(), 0, expect.anything(), expect.objectContaining({ signal: expect.any(AbortSignal) })),
    );
  });

  it("shows the permission-denied state for a NOT_PERMITTED failure", async () => {
    render(
      <DemoModeProvider>
        <PaymentsTab from="2026-10-01" to="2026-10-05" apiOverride={deniedApi()} />
      </DemoModeProvider>,
    );

    expect(await screen.findByText(/don.t have access to payments/i)).toBeInTheDocument();
  });
});
