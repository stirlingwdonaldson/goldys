import { test, expect } from "@playwright/test";

for (const denied of [false, true]) {
  test(`retained connector failures ${denied ? "denied" : "paged"}`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
    await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
    await page.route("**/api/**", route => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/me") return route.fulfill({ json: { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" } });
      if (url.pathname === "/api/connectors/failures") {
        if (denied) return route.fulfill({ status: 403, json: { code: "NOT_PERMITTED", message: "Denied" } });
        const older = url.searchParams.get("page") === "1";
        return route.fulfill({ json: { items: [{ runId: older ? "older-run" : "recent-run", source: "CTB", connectorName: "ctb-api", status: "PARTIAL", startedAt: "2026-10-20T17:00:00Z", completedAt: null, failureAt: "2026-10-20T17:01:00Z", failureType: "CONNECTOR_FETCH_FAILED", failureCount: 1, scope: "UNKNOWN", failureScopeCount: older ? 0 : 1, failureScopes: older ? [] : [{ scope: "sale-items:2026-10-21", failureType: "CONNECTOR_SCHEMA_MISMATCH", retainedRawIds: ["00000000-0000-0000-0000-000000000001"] }] }], hasMore: !older } });
      }
      return route.fulfill({ json: [] });
    });
    await page.goto("/logs");
    const history = page.getByRole("region", { name: "Retained failure evidence", exact: true });
    if (denied) {
      await expect(history.getByText("You don't have access to retained failure evidence", { exact: true })).toBeVisible();
      await expect(history.getByRole("table")).toHaveCount(0);
    } else {
      await expect(history.getByText("recent-run", { exact: true })).toBeVisible();
      await expect(history.getByText("1 recorded scope", { exact: true })).toBeVisible();
      const scopeButton = history.getByRole("button", { name: "Failed scopes for run recent-run" });
      await scopeButton.click();
      await expect(page.getByText("sale-items:2026-10-21", { exact: true })).toBeVisible();
      await expect(page.getByText("00000000-0000-0000-0000-000000000001", { exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(scopeButton).toBeFocused();
      await history.getByRole("button", { name: "Older failures" }).click();
      await expect(history.getByText("older-run", { exact: true })).toBeVisible();
      await expect(history.getByText("Unverified", { exact: true })).toBeVisible();
      await page.goBack();
      await expect(history.getByText("recent-run", { exact: true })).toBeVisible();
      await page.screenshot({ path: test.info().outputPath("retained-failures.png"), fullPage: true });
    }
  });
}
