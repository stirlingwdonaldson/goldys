import { demoWeeklyReport } from "../../lib/api/weekly-report-demo";
import { test, expect, type Route } from "@playwright/test";
import { demoActualObservationReport } from "../../lib/actual-observation-report";

function fulfillOtherApi(route: Route) {
  const url = new URL(route.request().url());
  if (url.pathname === "/api/reports/actual-observations") {
    return route.fulfill({ json: demoActualObservationReport(url.searchParams.get("from")!, url.searchParams.get("to")!) });
  }
  return route.fulfill({ json: [] });
}

for (const width of [1280, 800, 390]) {
  test(`weekly report and Excel download at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "true"));
    await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
    await page.route("**/api/**", route => route.fulfill({ json:
      new URL(route.request().url()).pathname === "/api/me"
        ? { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" }
        : [] }));
    await page.goto("/weekly-report?from=2026-10-19&weeks=2");
    await expect(page.getByRole("heading", { name: "Weekly report", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Mon 26 Oct – Sun 1 Nov 2026", exact: true })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath("weekly-report-overview.png"), fullPage: false });
    await page.screenshot({ path: test.info().outputPath("weekly-report-collapsed.png"), fullPage: true });
    const summary = page.getByRole("region", { name: "Selected week summary" });
    await expect(summary.getByText("$97,000.00", { exact: true })).toBeVisible();
    await expect(summary.getByText("4.5 stars", { exact: true })).toBeVisible();
    const targets = page.getByRole("table", { name: "Effective weekly targets", exact: true });
    await expect(targets.getByText("Below target", { exact: true })).toHaveCount(3);
    await expect(targets.getByText("Incomplete comparison evidence", { exact: true })).toHaveCount(3);
    await page.getByRole("button", { name: "Previous week", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Mon 19 – Sun 25 Oct 2026", exact: true })).toBeVisible();
    await expect(summary.getByText("$90,000.00", { exact: true })).toBeVisible();
    await expect(targets.getByText("Below target", { exact: true })).toHaveCount(0);
    await expect(targets.getByText("Incomplete comparison evidence", { exact: true })).toHaveCount(4);

    await expect(page.getByRole("dialog", { name: "Report detail", exact: true })).not.toBeVisible();
    const reportViews = page.getByRole("tablist", { name: "Report detail", exact: true });
    await reportViews.getByRole("tab", { name: "Any date range", exact: true }).click();
    const actualDisclosure = page.getByRole("region", { name: "Actual observations for any date range" }).locator("details");
    await expect(actualDisclosure).toHaveCount(1);
    await expect(actualDisclosure).not.toHaveAttribute("open");
    await reportViews.getByRole("tab", { name: "Targets", exact: true }).click();
    await page.getByRole("button", { name: /Wastage reasons.*recorded lines/ }).click();
    let detail = page.getByRole("dialog", { name: "Report detail", exact: true });
    await expect(detail.getByRole("cell", { name: /^No reason recorded/ })).toBeVisible();
    await detail.getByRole("tab", { name: /^Stock counts/ }).click();
    await expect(detail.getByRole("heading", { name: "Stock counts", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(detail).not.toBeVisible();
    const browse = page.getByRole("button", { name: /^All report fields/ });
    await browse.click();
    detail = page.getByRole("dialog", { name: "Report detail", exact: true });
    let fieldCount = 0;
    for (const section of ["Sales", "Cash and takings", "Stock variances", "Wastage", "Cost of goods", "Reviews"]) {
      await detail.getByRole("tab", { name: new RegExp(`^${section} [0-9]+$`) }).click();
      const fields = detail.getByRole("table", { name: `${section} report fields`, exact: true });
      await expect(fields).toBeVisible();
      fieldCount += await fields.getByRole("rowheader").count();
    }
    expect(fieldCount).toBe(85);
    await detail.getByRole("tab", { name: /^Cost of goods/ }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get("reportTab")).toBe("Cost of goods");
    await page.reload();
    await expect(detail.getByText("Food COGS YTD %", { exact: true })).toBeVisible();
    const notes = detail.getByRole("button", { name: "Source notes for Food COGS YTD %, week of Mon 19 – Sun 25 Oct 2026", exact: true });
    await notes.hover();
    await expect(page.getByRole("tooltip")).toBeVisible();
    await notes.focus();
    await notes.press("Enter");
    const source = page.getByRole("dialog", { name: "Food COGS YTD % source notes", exact: true });
    await expect(source).toContainText("verified costs, classification and cumulative coverage");
    expect(await source.evaluate(el => el.getBoundingClientRect().right <= innerWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await expect(notes).toBeFocused();
    await page.screenshot({ path: test.info().outputPath("weekly-report-fields.png"), fullPage: false });
    await detail.getByRole("button", { name: "Close", exact: true }).click();
    await expect(detail).not.toBeVisible();
    await page.getByRole("button", { name: "Edit weekly targets", exact: true }).click();
    const editor = page.getByRole("dialog", { name: "Weekly targets", exact: true });
    await expect(page).toHaveURL(/reportPanel=targets/);
    await editor.getByLabel("Beverage wastage target % (%)", { exact: true }).fill("0.5");
    await editor.getByRole("button", { name: "Save targets", exact: true }).click();
    await expect(editor.getByText("Targets saved.", { exact: true })).toBeVisible();
    await expect(editor.getByLabel("Beverage wastage target % (%)", { exact: true })).toHaveValue("0.5");
    await page.screenshot({ path: test.info().outputPath("weekly-report-targets.png"), fullPage: false });
    await page.goBack();
    await expect(editor).not.toBeVisible();
    await expect(page.getByRole("button", { name: "Edit weekly targets", exact: true })).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download Excel", exact: true }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe("DEMO-Goldys-weekly-2026-10-19-to-2026-11-01.xlsx");
    await download.saveAs(test.info().outputPath("weekly-report.xlsx"));
    await page.screenshot({ path: test.info().outputPath("weekly-report.png"), fullPage: true });
  });
}

test("live weekly-report permission denial cannot produce a download", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
  await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/me") return route.fulfill({ json: { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" } });
    if (path === "/api/reports/weekly" || path === "/api/reports/actual-observations") return route.fulfill({ status: 403, json: { code: "NOT_PERMITTED", message: "Inventory cost access required" } });
    return fulfillOtherApi(route);
  });
  await page.goto("/weekly-report");
  await expect(page.getByText("You don't have access to the weekly report", { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("weekly-report-denied.png"), fullPage: true });
  await expect(page.getByRole("button", { name: "Download Excel", exact: true })).toBeDisabled();
});

test("retained real completed week matches API snapshot and Excel download", async ({
  page,
}) => {
  test.skip(
    !process.env.GOLDYS_REAL_WEEK_REPORT,
    "Run ReportingRealWeekIntegrationTest and supply its JSON artifact.",
  );
  const { readFileSync } = await import("node:fs");
  const snapshot = JSON.parse(
    readFileSync(process.env.GOLDYS_REAL_WEEK_REPORT!, "utf8"),
  );
  await page.addInitScript(() =>
    localStorage.setItem("goldys-demo-mode", "false"),
  );
  await page.route("**/monitoring**", (route) =>
    route.fulfill({ status: 204 }),
  );
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/me")
      return route.fulfill({
        json: {
          displayName: "Fixture Owner",
          department: "ALL",
          seniority: "OWNER",
        },
      });
    if (path === "/api/reports/weekly")
      return route.fulfill({ json: snapshot });
    return fulfillOtherApi(route);
  });
  await page.goto("/weekly-report?from=2026-10-26&weeks=1");
  await expect(
    page.getByRole("heading", { name: "Mon 26 Oct – Sun 1 Nov 2026", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^All report fields/ }).click();
  const detail = page.getByRole("dialog", { name: "Report detail", exact: true });
  async function reportRow(label: string) {
    const section = snapshot.weeks[0].rows.find((row: { label: string }) => row.label.toLowerCase() === label.toLowerCase())?.section;
    if (!section) throw new Error(`No report section for ${label}`);
    await detail.getByRole("tab", { name: new RegExp(`^${section} [0-9]+$`) }).click();
    return detail.getByRole("rowheader", { name: label, exact: true }).locator("..");
  }
  await expect(
    (await reportRow("Known product sales ex GST")),
  ).toContainText("$141,527.41");
  await expect(
    (await reportRow("Food sales ex GST")),
  ).toContainText("$48,442.78");
  await expect(
    (await reportRow("Beverage recorded wastage")),
  ).toContainText("$535.86");
  await expect(
    (await reportRow("Unclassified recorded wastage")),
  ).toContainText("$0.00");
  for (const [label, value] of [
    ["food sales versus target", "$2,842.78"],
    ["Beverage recorded wastage / matching sales", "0.58%"],
    ["Food recorded wastage / matching sales", "0.05%"],
  ]) {
    await expect((await reportRow(label))).toContainText(value);
  }
  for (const [label, value] of [
    ["Food known CTB theoretical cost subtotal", "$14,143.34"],
    ["Beverage known CTB theoretical cost subtotal", "$4,771.40"],
    ["Total known CTB theoretical cost subtotal", "$18,914.74"],
  ]) {
    await expect((await reportRow(label))).toContainText(value);
  }
  await expect((await reportRow("Food theoretical COGS (CTB estimate)"))).toContainText("Unavailable");
  await detail.getByRole("button", { name: "Close", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download Excel", exact: true })
    .click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe(
    "Goldys-weekly-2026-10-26-to-2026-11-01.xlsx",
  );
  await download.saveAs(test.info().outputPath("real-week-report.xlsx"));
  await page.screenshot({
    path: test.info().outputPath("real-week-report.png"),
    fullPage: true,
  });
});

test("loading, request failure, retry and refresh use only the loaded snapshot", async ({ page }) => {
  const snapshot = demoWeeklyReport("2026-10-26", 1);
  let requests = 0;
  let release: () => void = () => {};
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
  await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/me") return route.fulfill({ json: { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" } });
    if (path === "/api/reports/weekly") {
      requests++;
      if (requests === 1) {
        await pending;
        return route.fulfill({ status: 500, json: { code: "INTERNAL_ERROR", message: "Fixture report temporarily unavailable" } });
      }
      return route.fulfill({ json: snapshot });
    }
    return fulfillOtherApi(route);
  });
  await page.goto("/weekly-report?from=2026-10-26&weeks=1");
  await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Download Excel", exact: true })).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath("weekly-report-loading.png"), fullPage: true });
  release();
  await expect(page.getByRole("alert").filter({ hasText: "Couldn't load weekly report" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download Excel", exact: true })).toBeDisabled();
  await page.screenshot({ path: test.info().outputPath("weekly-report-error.png"), fullPage: true });
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mon 26 Oct – Sun 1 Nov 2026", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "More report actions", exact: true }).click();
  await page.getByRole("menuitem", { name: "Refresh figures", exact: true }).click();
  await expect.poll(() => requests).toBe(3);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Excel", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("Goldys-weekly-2026-10-26-to-2026-11-01.xlsx");
  expect(requests).toBe(3);
});

test("missing values remain explicit and URL week controls still select the report range", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const snapshot = demoWeeklyReport("2026-10-26", 1);
  for (const row of snapshot.weeks[0].rows) {
    row.total = null;
    row.days = Array(7).fill(null);
    row.status = "UNAVAILABLE";
    snapshot.weeks[0].assessments[row.id] = { outcome: "UNAVAILABLE", reason: null };
  }
  snapshot.weeks[0].targets = [];
  snapshot.weeks[0].wastage = { lines: 0, valuedLines: 0, value: null, reasonCoverageLines: null, reasonCoverageValue: null, reasons: [] };
  snapshot.weeks[0].stockCounts = [];
  await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
  await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/me") return route.fulfill({ json: { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" } });
    if (path === "/api/reports/weekly") return route.fulfill({ json: snapshot });
    return fulfillOtherApi(route);
  });
  await page.goto("/weekly-report?from=2026-10-26&weeks=1");
  await expect(page.getByRole("heading", { name: "85 of 85 figures have no value this week", exact: true })).toBeVisible();
  const summary = page.getByRole("region", { name: "Selected week summary" });
  await expect(summary.getByText("—", { exact: true })).toHaveCount(4);
  await expect(summary.getByText("$0.00", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("table", { name: "Effective weekly targets", exact: true }).locator("tbody tr > td:nth-child(4)").getByText("Unavailable", { exact: true })).toHaveCount(6);
  await page.getByRole("button", { name: /Wastage reasons.*recorded lines/ }).click();
  await expect(page.getByText("No wastage observations received for this week. This does not establish zero wastage.", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: /^Stock counts/ }).click();
  await expect(page.getByText("No stock-count observations received for this week.", { exact: true })).toBeVisible();
  await page.getByRole("dialog", { name: "Report detail", exact: true }).getByRole("button", { name: "Close", exact: true }).click();
  await page.screenshot({ path: test.info().outputPath("weekly-report-missing.png"), fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "1 week from 26 Oct", exact: true }).click();
  await page.getByLabel("First week (Monday)", { exact: true }).click();
  await page.getByRole("button", { name: /October 19th, 2026/ }).click();
  await expect(page).toHaveURL(/from=2026-10-19&weeks=1/);
  await page.getByLabel("Number of weeks", { exact: true }).click();
  await page.getByRole("option", { name: "2 weeks", exact: true }).click();
  await expect(page).toHaveURL(/from=2026-10-19&weeks=2/);
});
