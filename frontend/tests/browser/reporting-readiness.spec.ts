import { test, expect } from "@playwright/test";

test("dashboard wages use the displayed completed-day range and keep denial local", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
  let denyWages = false;
  const requests: string[] = [];
  await page.route("**/api/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/me") return route.fulfill({ json: { displayName: "Fixture owner", department: "ALL", seniority: "OWNER" } });
    if (url.pathname === "/api/dashboard/bootstrap") return route.fulfill({ json: {
      summary: { openConflicts: 0 }, latestSales: { date: "2026-11-30", total: 1234.56 },
      salesTrend: { points: [], notices: [] }, activity: [],
      topSellers: { items: [], notices: [], coverage: { from: "2026-11-01", to: "2026-11-30" } },
      coversToday: { covers: null, bookings: null, noShows: null }, foodCost: { purchases: null, wastage: null, foodCostPercent: null },
    } });
    if (url.pathname === "/api/labour/summary") {
      requests.push(url.search);
      return denyWages
        ? route.fulfill({ status: 403, json: { code: "NOT_PERMITTED", message: "Wage access denied" } })
        : route.fulfill({ json: { from: "2026-11-01", to: "2026-11-30", labourCost: 321.09, notices: [] } });
    }
    return route.fulfill({ status: 503, json: { code: "UNAVAILABLE", message: "Fixture endpoint unavailable" } });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/dashboard");
  await expect(page.getByText("$321.09", { exact: true })).toBeVisible();
  await expect(page.getByText("$1,234.56", { exact: true })).toBeVisible();
  expect(requests).toContain("?from=2026-11-01&to=2026-11-30");
  await expect(page.getByText(/Awaiting Tanda reporting/)).toHaveCount(0);
  await page.screenshot({ path: "/tmp/goldys-readiness-dashboard-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "/tmp/goldys-readiness-dashboard-mobile.png", fullPage: true });
  denyWages = true;
  await page.reload();
  await expect(page.getByText("Not permitted", { exact: true })).toBeVisible();
  await expect(page.getByText("$321.09", { exact: true })).toHaveCount(0);
  await expect(page.getByText("$1,234.56", { exact: true })).toBeVisible();
});
