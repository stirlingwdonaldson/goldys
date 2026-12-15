import { describe, expect, it } from "vitest";
import { createWeeklyReportArchiveDemo } from "./weekly-report-archive-demo";

describe("retained demo reports", () => {
  it("retains values and workbook bytes through edits, retries and linked corrections", async () => {
    const api = createWeeklyReportArchiveDemo(async () => {});
    const draft = await api.createWeeklyReportDraft("2026-10-19", 1);
    await expect(api.issueWeeklyReport({ draftId: draft.id, priorIssueId: null, correctionReason: "Invalid original reason" })).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    const original = structuredClone(draft.report);
    const file = await api.getWeeklyReportWorkbook("drafts", draft.id);
    draft.report.weeks[0].rows[0].total = 999999;
    const input = { draftId: draft.id, priorIssueId: null, correctionReason: null };
    const a = await api.issueWeeklyReport(input);
    expect(a.snapshot.report).toEqual(original);
    expect((await api.issueWeeklyReport(input)).id).toBe(a.id);
    const next = await api.createWeeklyReportDraft("2026-10-19", 1);
    await expect(api.issueWeeklyReport({ draftId: next.id, priorIssueId: a.id, correctionReason: " " })).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
    await expect(api.issueWeeklyReport({ draftId: next.id, priorIssueId: null, correctionReason: null })).rejects.toMatchObject({ code: "OVERRIDE_CONFLICT" });
    const b = await api.issueWeeklyReport({ draftId: next.id, priorIssueId: a.id, correctionReason: "Reviewed correction" });
    expect(b.priorIssueId).toBe(a.id);
    expect((await api.getIssuedWeeklyReport(a.id)).snapshot.report).toEqual(original);
    expect(await api.getWeeklyReportWorkbook("issued", a.id)).toEqual(file);
    expect((await api.listIssuedWeeklyReports("2026-10-19", 1)).items).toHaveLength(2);
    const stale = await api.createWeeklyReportDraft("2026-10-19", 1);
    await expect(api.issueWeeklyReport({ draftId: stale.id, priorIssueId: a.id, correctionReason: "Branch" })).rejects.toMatchObject({ code: "OVERRIDE_CONFLICT" });
  });
  it("allows one original when distinct previews are issued concurrently", async () => {
    const api = createWeeklyReportArchiveDemo(async () => {});
    const drafts = await Promise.all([api.createWeeklyReportDraft("2026-10-19", 1), api.createWeeklyReportDraft("2026-10-19", 1)]);
    const results = await Promise.allSettled(drafts.map(draft => api.issueWeeklyReport({ draftId: draft.id, priorIssueId: null, correctionReason: null })));
    expect(results.filter(result => result.status === "fulfilled")).toHaveLength(1);
    expect(results.filter(result => result.status === "rejected")).toHaveLength(1);
    expect((await api.listIssuedWeeklyReports("2026-10-19", 1)).items).toHaveLength(1);
  });
  it("keeps missing values and empty history explicit", async () => {
    const api = createWeeklyReportArchiveDemo(async () => {});
    expect(await api.listIssuedWeeklyReports("2026-10-19", 1)).toEqual({ items: [], hasMore: false });
    await expect(api.getIssuedWeeklyReport("absent")).rejects.toMatchObject({ code: "NOT_FOUND" });
    const draft = await api.createWeeklyReportDraft("2026-10-19", 1);
    expect(draft.report.weeks[0].rows.some(row => row.total === null)).toBe(true);
    expect(draft.report.weeks[0].rows.some(row => row.notes.length)).toBe(true);
  });
});
