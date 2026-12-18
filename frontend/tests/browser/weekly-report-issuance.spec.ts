import { test, expect } from "@playwright/test";
import { demoActualObservationReport } from "../../lib/actual-observation-report";
import { demoWeeklyReport } from "../../lib/api/weekly-report-demo";

for (const width of [1280, 390]) {
  test(`retain and correct report at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "true"));
    await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
    await page.route("**/api/**", route => route.fulfill({ json: new URL(route.request().url()).pathname === "/api/me" ? { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" } : [] }));
    await page.goto("/weekly-report?from=2026-10-19&weeks=1");
    await page.getByRole("button", { name: "More report actions", exact: true }).click();
    await page.getByRole("menuitem", { name: "Prepare issue", exact: true }).click();
    const draft = page.getByRole("dialog", { name: "Review frozen report", exact: true });
    await expect(draft.getByText("Frozen preview, not issued", { exact: true })).toBeVisible();
    const download = page.waitForEvent("download");
    await draft.getByRole("button", { name: "Download retained Excel" }).click();
    await (await download).saveAs(test.info().outputPath("preview.xlsx"));
    await draft.getByRole("button", { name: "Issue this report", exact: true }).click();
    await page.getByRole("dialog", { name: "Issue this report?", exact: true }).getByRole("button", { name: "Confirm issue" }).click();
    const issued = page.getByRole("dialog", { name: "Issued report", exact: true });
    await expect(issued.getByText("Issued and retained", { exact: true })).toBeVisible();
    const originalId = new URL(page.url()).searchParams.get("reportSnapshot");
    const retained = page.waitForEvent("download");
    await issued.getByRole("button", { name: "Download retained Excel" }).click();
    await (await retained).saveAs(test.info().outputPath("issued.xlsx"));
    const { readFile } = await import("node:fs/promises");
    expect(await readFile(test.info().outputPath("issued.xlsx"))).toEqual(await readFile(test.info().outputPath("preview.xlsx")));
    await issued.getByRole("button", { name: "Prepare correction" }).click();
    await expect(draft.getByRole("button", { name: "Issue this report", exact: true })).toBeDisabled();
    await draft.getByLabel("Correction reason").fill("Source correction reviewed");
    await draft.getByRole("button", { name: "Issue this report", exact: true }).click();
    await page.getByRole("dialog", { name: "Issue this correction?", exact: true }).getByRole("button", { name: "Confirm issue" }).click();
    await expect(issued.getByText("Correction reason: Source correction reviewed", { exact: true })).toBeVisible();
    await issued.getByRole("button", { name: "Open previous issue" }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("reportSnapshot")).toBe(originalId);
    await expect(issued.getByText("Issued and retained", { exact: true })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("retained-report.png"), fullPage: false });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(issued).not.toBeVisible();
    await page.getByRole("button", { name: "More report actions", exact: true }).click();
    await page.getByRole("menuitem", { name: "Report history", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Issued reports", exact: true }).getByRole("button", { name: "Open retained report", exact: true })).toHaveCount(2);
  });
}

test("revoked retained access hides figures and download", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
  await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/me") return route.fulfill({ json: { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" } });
    if (path === "/api/reports/actual-observations") return route.fulfill({ json: demoActualObservationReport("2026-10-19", "2026-10-25") });
    if (path === "/api/reports/weekly") return route.fulfill({ json: demoWeeklyReport("2026-10-19", 1) });
    if (path.startsWith("/api/reports/weekly/issued/")) return route.fulfill({ status: 403, json: { code: "NOT_PERMITTED", message: "Permission revoked" } });
    return route.fulfill({ json: [] });
  });
  await page.goto("/weekly-report?from=2026-10-19&weeks=1&reportArchive=issued&reportSnapshot=revoked");
  const issued = page.getByRole("dialog", { name: "Issued report", exact: true });
  await expect(issued.getByText("You don't have access to retained report", { exact: true })).toBeVisible();
  await expect(issued.getByRole("button", { name: "Download retained Excel" })).toHaveCount(0);
  await expect(issued.getByRole("table")).toHaveCount(0);
});
