import { test, expect } from "@playwright/test";

test("invoice mismatches remain searchable and usable at desktop and narrow widths", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("goldys-demo-mode", "false"));
  await page.route("**/monitoring**", route => route.fulfill({ status: 204 }));
  await page.route("**/api/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/me") return route.fulfill({ json: { displayName: "Fixture Owner", department: "ALL", seniority: "OWNER" } });
    if (path === "/api/inventory/flags") return route.fulfill({ json: [
      { flagType: "PDF_ONLY_LINE", invoiceNumber: "INV-PDF", pdfFilename: "supplier-invoice.pdf", stockCode: "BEEF", detail: "PDF line has no matching export line", occurredAt: "2026-12-01T00:00:00Z" },
      { flagType: "CSV_ONLY_LINE", invoiceNumber: "INV-CSV", pdfFilename: null, stockCode: "FLOUR", detail: "Export line has no matching PDF line", occurredAt: "2026-12-02T00:00:00Z" },
    ] });
    if (path === "/api/invoices") return route.fulfill({ json: { items: [], total: 0, page: 0, size: 25 } });
    return route.fulfill({ status: 503, json: { code: "UNAVAILABLE", message: "Fixture unavailable" } });
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/invoices#mismatches");
  await expect(page.getByRole("heading", { name: "Invoice mismatches" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Invoice line only on the PDF", exact: true })).toBeVisible();
  const search = page.getByPlaceholder("Search mismatches, invoice, stock code or PDF");
  await search.focus();
  await expect(search).toBeFocused();
  await search.fill("BEEF");
  await expect(page.getByRole("cell", { name: "INV-PDF", exact: true })).toBeVisible();
  await expect(page.getByRole("cell", { name: "INV-CSV", exact: true })).toHaveCount(0);
  await search.fill("");
  await page.screenshot({ path: "/tmp/goldys-mismatches-desktop.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(search).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "/tmp/goldys-mismatches-mobile.png", fullPage: true });
});
