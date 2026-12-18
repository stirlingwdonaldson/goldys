import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { GlobalRuleAction } from "./global-rule-action";

const api = vi.hoisted(() => ({ saveResolutionRule: vi.fn() }));
vi.mock("@/lib/demo-mode", () => ({ useApi: () => api }));
beforeEach(() => { api.saveResolutionRule.mockReset().mockResolvedValue({}); });

const props = {
  entityType: "product_sales", fieldKey: "garlic aioli", source: "LIGHTSPEED",
  sources: ["LIGHTSPEED", "CTB"], disabled: false,
  rules: [{ id: "global", entityType: "product_sales", fieldKey: "*", strategy: "priority" as const,
    sourcePriority: ["CTB", "LIGHTSPEED", "LIGHTSPEED_PAYMENTS"], updatedAt: "", updatedBy: "" }],
};

describe("GlobalRuleAction", () => {
  it("creates a product-specific rule without replacing the inherited rule and retains absent fallbacks", async () => {
    render(<GlobalRuleAction {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Save global rule" }));
    await vi.waitFor(() => expect(api.saveResolutionRule).toHaveBeenCalledWith({
      entityType: "product_sales", fieldKey: "garlic aioli", strategy: "priority",
      sourcePriority: ["LIGHTSPEED", "CTB", "LIGHTSPEED_PAYMENTS"],
    }));
  });

  it("updates the catch-all when all products is selected", async () => {
    render(<GlobalRuleAction {...props} />);
    fireEvent.click(screen.getByLabelText("All products, across all dates"));
    fireEvent.click(screen.getByRole("button", { name: "Save global rule" }));
    await vi.waitFor(() => expect(api.saveResolutionRule).toHaveBeenCalledWith(expect.objectContaining({ id: "global", fieldKey: "*" })));
  });

  it("keeps permission failures visible and permits a retry", async () => {
    api.saveResolutionRule.mockRejectedValueOnce(new Error("Not permitted"));
    render(<GlobalRuleAction {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "Save global rule" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Not permitted");
    expect(screen.getByRole("button", { name: "Save global rule" })).toBeEnabled();
  });

  it("prevents saving while existing rules are unavailable", () => {
    render(<GlobalRuleAction {...props} disabled />);
    expect(screen.getByRole("button", { name: "Save global rule" })).toBeDisabled();
  });
});
