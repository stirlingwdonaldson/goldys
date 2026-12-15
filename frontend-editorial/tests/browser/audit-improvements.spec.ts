import { test, expect, type Page } from "@playwright/test";

const hours = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"].map((day, i) => ({ day, opensAt: i < 4 ? "15:00" : "12:00", closesAt: i === 6 ? "23:00" : "01:30", closesNextDay: i !== 6, closed: false }));

async function isolate(page: Page) {
  let venue = { address: "66 Goldys Street, Collingwood, VIC 3066", hours, revision: 0 };
  await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
  await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown = [];
    if (path === "/api/me") body = { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" };
    if (path === "/api/dashboard/summary") body = { ingestionCompleteness: 100, openConflicts: 0, timeToDetectFailure: "Unknown", overrideUsage: { count: 0, period: "this week" } };
    if (path === "/api/venue-settings") {
      if (route.request().method() === "PUT") venue = { ...route.request().postDataJSON(), revision: venue.revision + 1 };
      body = venue;
    }
    if (path === "/api/conversational/threads") body = [{ id: "one", title: "How much did we sell yesterday?", lastPreview: "A recorded answer with supporting evidence.", updatedAt: "2026-11-30T03:00:00Z", provider: "openai", model: "recorded-model" }];
    if (path === "/api/inventory/lines") body = { from: "2026-11-01", to: "2026-11-30", unitCostByUom: [], cogsBySupplier: [{ supplier: "Wine supplier", lineTotal: 100, wetAmount: null, wetApplicability: "APPLICABLE", wetLineCount: 1, wetLines: [{ invoiceId: "one", invoiceNumber: "INV1", product: "Wine", applicability: "APPLICABLE", amount: null }], notices: ["WET incomplete: applicable purchase lines lack a recorded amount. Inspect supplier purchase details."] }] };
    if (path === "/api/inventory/summary") body = { purchases: 100, wastage: null, foodCostPercent: null, notices: ["Food cost % unavailable: invoice purchases are not consumed cost; valuation evidence is required"] };
    if (path === "/api/inventory/observations") body = { observations: [], hasMore: false, notices: [] };
    await route.fulfill({ json: body });
  });
}

test("venue hours save with explicit overnight closing and accessible local help", async ({ page }) => {
  await isolate(page);
  await page.goto("/settings");
  await expect(page.getByLabel("Monday opens")).toHaveValue("15:00");
  await expect(page.getByLabel("Monday closes")).toHaveValue("01:30");
  await page.getByRole("button", { name: "About Venue", exact: true }).focus();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toContainText("Reporting-day attribution is managed separately");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "About Venue", exact: true })).toBeFocused();
  await page.getByLabel("Address", { exact: true }).fill("66 Goldys Street, Collingwood, VIC 3066");
  await page.getByRole("button", { name: "Save venue details" }).click();
  await expect(page.getByText("Venue details saved.")).toBeVisible();
  await page.screenshot({ path: "/tmp/goldys-audit-settings.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel("Monday opens")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "/tmp/goldys-audit-settings-narrow.png", fullPage: true });
});

test("conversations display recorded provider and kitchen keeps missing tax visible", async ({ page }) => {
  await isolate(page);
  await page.goto("/conversations");
  await expect(page.getByText("OpenAI · recorded-model")).toBeVisible();
  await page.screenshot({ path: "/tmp/goldys-audit-conversations.png", fullPage: true });
  await page.goto("/kitchen");
  await expect(page.getByText("WET amounts missing", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Wine supplier: WET purchase details" }).click();
  await expect(page.getByRole("dialog")).toContainText("Amount not recorded");
  await page.keyboard.press("Escape");
  await page.screenshot({ path: "/tmp/goldys-audit-kitchen.png", fullPage: true });
});
