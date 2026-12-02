import { expect, test } from "@playwright/test";

for (const width of [1536, 1280, 768, 390]) {
  test(`qualified KPI cards stay contained at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1100 });
    await page.addInitScript(() => {
      localStorage.setItem("goldys-demo-mode", "false");
      localStorage.setItem("goldys-show-incomplete-notices", "false");
    });
    await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
    await page.route("**/api/**", route => {
      const path = new URL(route.request().url()).pathname;
      let json: unknown = [];
      if (path === "/api/me") json = { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" };
      if (path === "/api/dashboard/bootstrap") json = {
        summary: { ingestionCompleteness: null, openConflicts: 0, timeToDetectFailure: null, overrideUsage: null },
        latestSales: { date: "2026-12-01", total: 8868.6 },
        salesTrend: { points: [{ date: "2026-11-24", total: 8600 }, { date: "2026-12-01", total: 8868.6 }], notices: [] },
        activity: [], coversToday: { covers: 42, bookings: 12, noShows: 0 },
        topSellers: { coverage: { from: "2026-11-02", to: "2026-12-01" }, items: [{ name: "pint carlton draught", quantitySold: 100, amount: 79259.5, hasConflict: false }], notices: ["Ranked by known sales; full-period ranking unverified.", "An absent product row does not imply zero sales; product identity remains name-based and revenue tax basis is source-qualified."] },
        foodCost: { purchases: 161712.83, wastage: null },
      };
      if (path === "/api/labour/summary") json = {
        from: "2026-11-02", to: "2026-12-01", labourCost: 12345.67,
        notices: ["labour.cost: Incomplete subtotal: 9 observed day(s), 12 unresolved day(s), 9 day(s) without a resolved record"], days: [],
      };
      if (path.includes("/exceptions")) json = { items: [], total: 0, page: 0, size: 25 };
      return route.fulfill({ json });
    });
    await page.goto("/dashboard");
    const wages = page.getByRole("button", { name: "Recorded wages: incomplete — view issue" });
    await expect(wages).toBeVisible();
    await expect(page.getByText("$12,345.67", { exact: true })).toHaveCount(0);
    const grid = page.locator("div.grid").filter({ has: wages }).last();
    const tiles = grid.locator(":scope > div");
    await expect(tiles).toHaveCount(5);
    await expect(grid.getByText("Ranking unverified · Source qualifications apply")).toBeVisible();
    expect(await tiles.evaluateAll(elements => elements.every(el => el.scrollWidth <= el.clientWidth))).toBe(true);
    if (width === 1536) {
      const boxes = await tiles.evaluateAll(elements => elements.map(el => ({ y: el.getBoundingClientRect().y, height: el.getBoundingClientRect().height })));
      expect(new Set(boxes.map(box => box.y)).size).toBe(1);
      expect(new Set(boxes.map(box => box.height)).size).toBe(1);
    }
    await grid.screenshot({ path: `/tmp/goldys-kpi-${width}.png` });
    await wages.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toContainText("$12,345.67");
    await page.keyboard.press("Escape");
    await expect(wages).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
