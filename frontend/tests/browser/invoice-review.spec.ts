import { test, expect } from "@playwright/test";

for (const width of [1440, 390]) {
  test(`invoice check drill-in, review and retry at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
    let accepted = false;
    let retries = 0;
    const flag = { id: "00000000-0000-0000-0000-000000000001", flagType: "LLM_EXTRACTION_FAILED", invoiceNumber: "INV-1", pdfFilename: "invoice.pdf", stockCode: null, detail: "Invoice extraction failed", occurredAt: "2026-12-01T00:00:00Z" };
    await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
    await page.route("**/api/**", route => {
      const path = new URL(route.request().url()).pathname;
      const reviewed = { ...flag, acceptedAt: accepted ? "2026-12-15T00:00:00Z" : null, acceptedBy: accepted ? "Owner audit ID" : null, acceptanceReason: accepted ? "Checked the original PDF" : null };
      if (path === "/api/me") return route.fulfill({ json: { displayName: "Fixture owner", department: "ALL", seniority: "OWNER" } });
      if (path === "/api/inventory/flags") return route.fulfill({ json: [reviewed, { ...flag, id: "00000000-0000-0000-0000-000000000002", invoiceNumber: "INV-2", flagType: "MISSING_PDF" }] });
      if (path === "/api/invoices") return route.fulfill({ json: { items: [], total: 0, page: 0, size: 25 } });
      if (path.endsWith("/accept")) {
        expect(route.request().headers()["content-type"]).toContain("application/json");
        expect(route.request().postDataJSON()).toEqual({ reason: "Checked the original PDF" });
        accepted = true; return route.fulfill({ status: 200, body: "" });
      }
      if (path.endsWith("/retry")) {
        expect(route.request().postDataJSON()).toEqual({ reason: "Checked the original PDF", documentId: "pdf-1" });
        retries++; return route.fulfill({ json: { applied: false, message: "Extraction did not resolve this document." } });
      }
      if (path.startsWith("/api/invoice-checks/")) return route.fulfill({ json: { flag: reviewed, invoiceId: "invoice-1", documents: [{ documentId: "pdf-1", filename: "invoice.pdf", linkedAt: flag.occurredAt }], canAccept: !accepted, canRetry: true, sourceAccess: true } });
      return route.fulfill({ status: 503, json: { code: "UNAVAILABLE", message: "Fixture unavailable" } });
    });
    await page.goto("/invoices?from=2026-01-01&to=2026-12-31");
    const card = page.getByRole("button", { name: "Review Invoice extraction failed" });
    await card.focus(); await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/check=LLM_EXTRACTION_FAILED/);
    await expect(page.getByRole("cell", { name: "INV-2", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Review check", exact: true }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.reload();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/check=LLM_EXTRACTION_FAILED/);
    await page.getByRole("button", { name: "Review check", exact: true }).click();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.getByRole("button", { name: "Review check", exact: true }).click();
    await expect(page.getByRole("button", { name: "Accept documented exception" })).toBeDisabled();
    await page.getByLabel("Reason and evidence checked").fill("Checked the original PDF");
    await page.getByRole("combobox", { name: "PDF evidence" }).click();
    await page.getByRole("option", { name: "invoice.pdf" }).click();
    await page.getByRole("button", { name: "Rerun invoice LLM" }).click();
    await expect(page.getByText("Extraction did not resolve this document.", { exact: true })).toBeVisible();
    expect(retries).toBe(1);
    await page.screenshot({ path: `/tmp/goldys-invoice-review-${width}.png`, fullPage: true });
    await page.getByRole("button", { name: "Accept documented exception" }).click();
    await expect(page.getByText(/Accepted exception ·/)).toBeVisible();
    await expect(page.getByText("Underlying data qualifications and holds remain in effect.")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await page.getByRole("combobox", { name: "Review status" }).click();
    await page.getByRole("option", { name: "Accepted exceptions" }).click();
    await expect(page.getByRole("cell", { name: "INV-1", exact: true })).toBeVisible();
  });
}
