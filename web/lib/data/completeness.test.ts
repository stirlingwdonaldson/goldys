import { describe, expect, it } from "vitest";
import type { CompletenessSourceDay } from "@/lib/api/types";
import { undelivered } from "./completeness";

const day = (status: CompletenessSourceDay["status"], missing?: boolean): CompletenessSourceDay => ({
  source: "TANDA", date: "2026-12-18", status, reason: "",
  ...(missing === undefined ? {} : { datasets: [{ dataset: "labour", records: missing ? 0 : 30, expected: true, missing }] }),
});

describe("undelivered", () => {
  it("counts a day with a failed run as delivered once its data arrived", () => {
    expect(undelivered(day("FAILED", false))).toBe(false);
  });

  it("counts a day as undelivered when nothing arrived", () => {
    expect(undelivered(day("FAILED", true))).toBe(true);
    expect(undelivered(day("FAILED"))).toBe(true);
    expect(undelivered(day("MISSING", true))).toBe(true);
    expect(undelivered(day("NEEDS_REVIEW", false))).toBe(false);
  });
});
