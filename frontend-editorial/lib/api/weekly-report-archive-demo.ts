import type { Api, IssuedWeeklyReport, WeeklyReportSnapshot, WeeklyReportWorkbook } from "./types";
import { ApiError } from "./errors";
import { demoWeeklyReport } from "./weekly-report-demo";
import { weeklyReportWorkbook } from "../weekly-report-export";

type ArchiveApi = Pick<Api, "createWeeklyReportDraft" | "getWeeklyReportDraft" | "getWeeklyReportWorkbook" | "issueWeeklyReport" | "getIssuedWeeklyReport" | "listIssuedWeeklyReports">;

export function createWeeklyReportArchiveDemo(pause: () => Promise<void>): ArchiveApi {
  const drafts = new Map<string, WeeklyReportSnapshot>();
  const workbooks = new Map<string, WeeklyReportWorkbook>();
  const issued = new Map<string, IssuedWeeklyReport>();
  const missing = () => new ApiError("NOT_FOUND", "This demo report is no longer available. Prepare a new preview.");
  return {
    async createWeeklyReportDraft(from, weeks) {
      await pause();
      const report = demoWeeklyReport(from, weeks);
      const bytes = weeklyReportWorkbook(report, true);
      const sha256 = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), b => b.toString(16).padStart(2, "0")).join("");
      const id = crypto.randomUUID();
      const draft = { id, report, definitionVersion: "demo-weekly-v1", calculationVersion: "demo-v1", workbookSha256: sha256 };
      let binary = "";
      for (const byte of new Uint8Array(bytes)) binary += String.fromCharCode(byte);
      drafts.set(id, structuredClone(draft));
      workbooks.set(id, { filename: `DEMO-Goldys-weekly-${report.from}-to-${report.to}.xlsx`, contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", base64: btoa(binary), sha256 });
      return structuredClone(draft);
    },
    async getWeeklyReportDraft(id, options) {
      await pause(); options?.signal?.throwIfAborted();
      const draft = drafts.get(id); if (!draft) throw missing();
      return structuredClone(draft);
    },
    async getWeeklyReportWorkbook(kind, id, options) {
      await pause(); options?.signal?.throwIfAborted();
      const key = kind === "drafts" ? id : issued.get(id)?.draftId;
      const file = key ? workbooks.get(key) : undefined; if (!file) throw missing();
      return { ...file };
    },
    async issueWeeklyReport(input) {
      await pause();
      const snapshot = drafts.get(input.draftId); if (!snapshot) throw missing();
      const reason = input.correctionReason?.trim() || null;
      const existing = [...issued.values()].find(item => item.draftId === input.draftId);
      if (existing) {
        if (existing.priorIssueId !== input.priorIssueId || existing.correctionReason !== reason) throw new ApiError("OVERRIDE_CONFLICT", "This preview has already been issued.");
        return structuredClone(existing);
      }
      if (!input.priorIssueId && [...issued.values()].some(item => item.snapshot.report.from === snapshot.report.from && item.snapshot.report.to === snapshot.report.to)) throw new ApiError("OVERRIDE_CONFLICT", "This report period is already issued; reopen history and prepare a linked correction.");
      if (!input.priorIssueId && reason) throw new ApiError("VALIDATION_FAILED", "An original issue cannot have a correction reason.");
      if (input.priorIssueId) {
        const prior = issued.get(input.priorIssueId); if (!prior) throw missing();
        if (!reason || reason.length > 2000) throw new ApiError("VALIDATION_FAILED", "Enter a correction reason of up to 2000 characters.");
        if (prior.snapshot.report.from !== snapshot.report.from || prior.snapshot.report.to !== snapshot.report.to || [...issued.values()].some(item => item.priorIssueId === prior.id)) throw new ApiError("OVERRIDE_CONFLICT", "Choose the latest issue with the same reporting period.");
      }
      const item: IssuedWeeklyReport = { ...input, correctionReason: reason, id: crypto.randomUUID(), issuedAt: new Date().toISOString(), issuedBy: "Demo owner", snapshot: structuredClone(snapshot) };
      issued.set(item.id, item);
      return structuredClone(item);
    },
    async getIssuedWeeklyReport(id, options) {
      await pause(); options?.signal?.throwIfAborted();
      const item = issued.get(id); if (!item) throw missing();
      return structuredClone(item);
    },
    async listIssuedWeeklyReports(from, weeks, offset = 0, options) {
      await pause(); options?.signal?.throwIfAborted();
      const report = demoWeeklyReport(from, weeks);
      const all = [...issued.values()].filter(item => item.snapshot.report.from === from && item.snapshot.report.to === report.to).reverse();
      return { items: all.slice(offset, offset + 25).map(({ snapshot, ...item }) => ({ ...item, from: snapshot.report.from, to: snapshot.report.to })), hasMore: all.length > offset + 25 };
    },
  };
}
