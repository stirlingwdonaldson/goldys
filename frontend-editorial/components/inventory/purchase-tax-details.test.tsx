import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { PurchaseTaxDetails } from "./purchase-tax-details";

it("keeps non-applicable purchases separate from unknown applicability and recorded zero", () => {
  const { rerender } = render(<PurchaseTaxDetails supplier={{ supplier: "Food", lineTotal: 10, wetAmount: null, wetLines: [{ invoiceId: "1", invoiceNumber: "INV1", product: "Food", applicability: "NOT_APPLICABLE", amount: null }] }} />);
  expect(screen.getByText("WET not applicable")).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  rerender(<PurchaseTaxDetails supplier={{ supplier: "Mixed", lineTotal: 10, wetAmount: 0, wetLines: [{ invoiceId: "1", invoiceNumber: "INV1", product: "Unclassified", applicability: "UNKNOWN", amount: 0 }] }} />);
  expect(screen.getByText("Applicability unknown")).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Mixed: Purchase tax details" }));
  expect(screen.getByRole("dialog")).toHaveTextContent("$0.00");
  expect(screen.getByRole("dialog")).not.toHaveTextContent("Amount not recorded");
});
