import { describe, expect, it } from "vitest";
import { buildRunProblems, buildRunSteps } from "./run-flow";
import type { IngestionRunEvidence } from "./api/types";

function evidence(overrides: Partial<IngestionRunEvidence> = {}): IngestionRunEvidence {
  return {
    runId: "run-1",
    source: "CTB",
    connectorName: "ctb-revenue",
    recordedStatus: "PARTIAL",
    startedAt: "2026-12-10T00:00:00Z",
    reasons: [],
    failures: [],
    stages: [],
    rawRecords: [],
    moreRawRecords: false,
    companionRunIds: [],
    recoveryRunId: null,
    acquired: 0,
    processed: 0,
    deferred: 0,
    ...overrides,
  };
}

describe("buildRunProblems", () => {
  it("turns every failure scope into its own problem and attributes it to the failed step", () => {
    const problems = buildRunProblems(evidence({
      failures: [{
        type: "PROCESSING_CANONICALIZED_FAILED",
        message: "Two source rows failed canonicalization.",
        at: "2026-12-10T00:01:00Z",
        scopes: [
          { scope: "ctb-wastage", failureType: "CONNECTOR_SCHEMA_MISMATCH", retainedRawIds: ["raw-1"] },
          { scope: "ctb-stocktakes", failureType: "CONNECTOR_SCHEMA_MISMATCH", retainedRawIds: [] },
        ],
        note: false,
      }],
    }));
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatchObject({ stepId: "canonicalize", scope: "ctb-wastage", severity: "fail" });
    expect(problems[0].retainedRawIds).toEqual(["raw-1"]);
    expect(problems[1].scope).toBe("ctb-stocktakes");
  });

  it("shows a hold recorded as a run note as a warning, not a failure", () => {
    const problems = buildRunProblems(evidence({
      failures: [{
        type: "INVOICE_IDENTITY_WITHHELD",
        message: "Invoice 1 of 2 held for source identity review.",
        at: "2026-12-10T00:01:00Z",
        scopes: [],
        note: true,
      }],
    }));
    expect(problems).toEqual([expect.objectContaining({ failureType: "INVOICE_IDENTITY_WITHHELD", severity: "warn" })]);
  });

  it("keeps an unscoped failure visible instead of dropping it", () => {
    const problems = buildRunProblems(evidence({
      reasons: [{ type: "CONNECTOR_FETCH_FAILED", message: "Sign-in rejected", at: "2026-12-10T00:01:00Z" }],
    }));
    expect(problems).toEqual([expect.objectContaining({ stepId: "fetch", scope: "Not attributed", failureType: "CONNECTOR_FETCH_FAILED" })]);
  });
});

describe("buildRunSteps", () => {
  it("marks a failed stage red and keeps its logs separate from the other stages", () => {
    const steps = buildRunSteps(evidence({
      failures: [{
        type: "PROCESSING_PARSED_FAILED",
        message: "Header mismatch",
        at: "2026-12-10T00:01:00Z",
        scopes: [{ scope: "sale-items:2026-12-09", failureType: "CONNECTOR_SCHEMA_MISMATCH", retainedRawIds: [] }],
        note: false,
      }],
      stages: [
        { stage: "PARSED", outcome: "FAILED", dataset: "sale-items:2026-12-09", at: "2026-12-10T00:01:00Z" },
        { stage: "CANONICALIZED", outcome: "SUCCESS", dataset: "daily-sales", at: "2026-12-10T00:02:00Z" },
      ],
      rawRecords: [{ rawId: "raw-1", sha256: "0".repeat(64), deliveryRef: "sale-items:2026-12-09", fetcherIdentity: "ctb-revenue", parentRawId: null }],
    }));
    const parse = steps.find((step) => step.id === "parse");
    const canonicalize = steps.find((step) => step.id === "canonicalize");
    expect(parse).toMatchObject({ tone: "fail", subtitle: "1 entry" });
    expect(parse?.problems).toHaveLength(1);
    expect(parse?.logs).toEqual([expect.objectContaining({ title: "sale-items:2026-12-09 · failed" })]);
    expect(canonicalize).toMatchObject({ tone: "ok", subtitle: "1 entry" });
    expect(canonicalize?.problems).toHaveLength(0);
  });

  it("labels an empty stage as not recorded rather than failed", () => {
    const enrich = buildRunSteps(evidence()).find((step) => step.id === "enrich");
    expect(enrich).toMatchObject({ tone: "neutral", subtitle: "Not recorded" });
  });
});
