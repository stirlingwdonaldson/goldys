import { test, expect } from "@playwright/test";
for (const width of [1440, 390]) {
  test(`staff analysis filters and charts at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
    const ranges: string[] = [];
    await page.route("**/api/**", route => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/me") return route.fulfill({ json: { displayName: "Test manager", department: "ALL", seniority: "MANAGER" } });
      if (url.pathname === "/api/labour/summary") {
        ranges.push(url.search);
        const from = url.searchParams.get("from")!;
        const to = url.searchParams.get("to")!;
        return route.fulfill({ json: { from, to, scheduledHours: 24, actualHours: 23, labourCost: 800, variance: -1,
          hoursPerCover: null, labourCostPerCover: null, fohLabourCostPercent: null, bohLabourCostPercent: null,
          days: [{ date: from, department: "Bar", scheduledHours: 16, actualHours: 18, scheduledCost: 500, actualCost: 600, hasConflict: false, authoritativeSource: "TANDA" },
            { date: to, department: "Kitchen", scheduledHours: 8, actualHours: 5, scheduledCost: 300, actualCost: 200, hasConflict: false, authoritativeSource: "TANDA" }] } });
      }
      return route.fulfill({ status: 503, json: { code: "UNAVAILABLE", message: "Fixture endpoint unavailable" } });
    });
    await page.goto("/staff");
    await expect(page.getByText("Rostered and worked hours", { exact: true })).toBeVisible();
    await page.getByRole("combobox", { name: "Measure", exact: true }).click();
    await page.getByRole("option", { name: "Wages", exact: true }).click();
    await page.getByRole("tab", { name: "By team", exact: true }).click();
    await expect(page.getByText("Wage cost by team", { exact: true })).toBeVisible();
    await page.screenshot({ path: `/tmp/staff-teams-${width}.png`, fullPage: true });
    await page.getByRole("tab", { name: "Roster waterfall", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: "From rostered to worked hours" })).toBeVisible();
    await page.screenshot({ path: `/tmp/staff-waterfall-${width}.png`, fullPage: true });
    await page.getByRole("combobox", { name: "Team", exact: true }).click();
    await page.getByRole("option", { name: "Bar", exact: true }).click();
    await expect(page.getByText(/Compared on 1 matching team-days/)).toBeVisible();
    await page.getByRole("tab", { name: "Within the day" }).click();
    await expect(page.getByText(/Hourly coverage is unavailable/)).toBeVisible();
    await page.getByRole("button", { name: "Today", exact: true }).click();
    await expect.poll(() => ranges.length).toBeGreaterThan(1);
    const range = new URLSearchParams(ranges.at(-1));
    expect(range.get("from")).toBe(range.get("to"));
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
