import { describe, it, expect } from "vitest";
import { connectorDisplayName, connectorDisplayStatus, groupConnectors, isLegacyCsvDrop, sourceIdentity, uploadTargetFor } from "./sources";
import type { ConnectorStatus } from "@/lib/api";

describe("sourceIdentity", () => {
  it("recognises each Phase 1 source however it is spelled", () => {
    expect(sourceIdentity("LIGHTSPEED").initials).toBe("LS");
    expect(sourceIdentity("CTB").label).toBe("Cooking the Books");
    expect(sourceIdentity("Cooking the Books").initials).toBe("CB");
    expect(sourceIdentity("opentable").label).toBe("OpenTable");
    expect(sourceIdentity("deputy").initials).toBe("DP");
    expect(sourceIdentity("TANDA").initials).toBe("TA");
  });
  it("falls back to initials and a neutral tile for unknown sources", () => {
    const s = sourceIdentity("Square POS");
    expect(s.initials).toBe("SP");
    expect(s.className).toContain("bg-muted");
  });
});

describe("connectorDisplayName", () => {
  it("names the four OpenTable exports distinctly", () => {
    expect(connectorDisplayName("OPENTABLE", "opentable-reservations")).toBe("OpenTable reservations");
    expect(connectorDisplayName("OPENTABLE", "opentable-reviews")).toBe("OpenTable reviews");
    expect(connectorDisplayName("OPENTABLE", "opentable-menu-items")).toBe("OpenTable menu");
    expect(connectorDisplayName("OPENTABLE", "opentable-csv-drop")).toBe("OpenTable legacy CSV");
  });
  it("falls back to the source label for non-OpenTable sources", () => {
    expect(connectorDisplayName("CTB", "ctb-revenue")).toBe("Cooking the Books");
    expect(connectorDisplayName("DEPUTY", "deputy-api")).toBe("Deputy");
  });
});

describe("uploadTargetFor / isLegacyCsvDrop", () => {
  it("marks only the three rich exports as upload targets", () => {
    expect(uploadTargetFor("opentable-reservations")).toBe("opentable-reservations");
    expect(uploadTargetFor("opentable-reviews")).toBe("opentable-reviews");
    expect(uploadTargetFor("opentable-menu-items")).toBe("opentable-menu-items");
    expect(uploadTargetFor("opentable-csv-drop")).toBeNull();
    expect(uploadTargetFor("ctb-revenue")).toBeNull();
  });
  it("recognises the deprecated thin CSV drop", () => {
    expect(isLegacyCsvDrop("opentable-csv-drop")).toBe(true);
    expect(isLegacyCsvDrop("opentable-reservations")).toBe(false);
  });
});

function connector(overrides: Partial<ConnectorStatus> & { source: string; connectorName: string }): ConnectorStatus {
  return { lastRunAt: null, status: "never_run", failureCount: 0, failure: null, runnable: false, ...overrides };
}

describe("groupConnectors", () => {
  it("collapses each source to one group and drops the legacy CSV drop", () => {
    const groups = groupConnectors([
      connector({ source: "LIGHTSPEED", connectorName: "lightspeed-insights", status: "success" }),
      connector({ source: "LIGHTSPEED", connectorName: "lightspeed-product-catalog", status: "success" }),
      connector({ source: "OPENTABLE", connectorName: "opentable-csv-drop" }),
      connector({ source: "OPENTABLE", connectorName: "opentable-reservations" }),
      connector({ source: "OPENTABLE", connectorName: "opentable-reviews" }),
      connector({ source: "OPENTABLE", connectorName: "opentable-menu-items" }),
      connector({ source: "CTB", connectorName: "ctb-revenue" }),
    ]);

    expect(groups.map((g) => g.source)).toEqual(["LIGHTSPEED", "OPENTABLE", "CTB"]);
    expect(groups.find((g) => g.source === "LIGHTSPEED")!.connectors).toHaveLength(2);

    expect(groups.find((g) => g.source === "OPENTABLE")!.connectors).toHaveLength(3);
  });

  it("aggregates status to the worst member and takes the latest run", () => {
    const groups = groupConnectors([
      connector({ source: "LIGHTSPEED", connectorName: "a", status: "success", lastRunAt: "2026-10-01T00:00:00Z" }),
      connector({ source: "LIGHTSPEED", connectorName: "b", status: "failed", lastRunAt: "2026-10-03T00:00:00Z" }),
    ]);

    expect(groups[0].status).toBe("failed");
    expect(groups[0].lastRunAt).toBe("2026-10-03T00:00:00Z");
  });

  it("flags OpenTable as syncable and any runnable member as runnable", () => {
    const opentable = groupConnectors([
      connector({ source: "OPENTABLE", connectorName: "opentable-reservations" }),
    ])[0];
    expect(opentable.syncable).toBe(true);
    expect(opentable.runnable).toBe(false);

    const ctb = groupConnectors([
      connector({ source: "CTB", connectorName: "ctb-revenue", runnable: true }),
    ])[0];
    expect(ctb.syncable).toBe(false);
    expect(ctb.runnable).toBe(true);
  });
});

describe("coverage note presentation", () => {
  const note = connector({ source: "LIGHTSPEED", connectorName: "mapping", status: "partial", failureCount: 1,
    failure: { type: "RECEIPT_EVIDENCE_UNVERIFIED", message: "Coverage unverified", at: "2026-11-30T00:00:00Z" } });

  it("keeps qualification evidence without marking the source as failing", () => {
    const [group] = groupConnectors([note]);
    expect(group.status).toBe("notes");
    expect(group.connectors[0]).toBe(note);
    expect(note.status).toBe("partial");
  });

  it.each(["INVOICE_IDENTITY_WITHHELD", "INVOICE_REVISION_WITHHELD", "PROCESSING_CANONICALIZED_FAILED", "UNKNOWN_FAILURE", "TANDA_MAPPING_PENDING"])("keeps %s actionable", (type) => {
    expect(connectorDisplayStatus({ ...note, failure: { ...note.failure!, type } })).toBe("partial");
  });

  it("never downgrades outright failures or multiple issues from the last message alone", () => {
    expect(connectorDisplayStatus({ ...note, status: "failed" })).toBe("failed");
    expect(connectorDisplayStatus({ ...note, failureCount: 2 })).toBe("partial");
    expect(connectorDisplayStatus({ ...note, failure: null })).toBe("partial");
    expect(connectorDisplayStatus({ ...note, status: "running" })).toBe("running");
  });

  it("keeps another failed or partial feed prominent in a mixed source", () => {
    const failure = connector({ source: "LIGHTSPEED", connectorName: "sales", status: "failed" });
    expect(groupConnectors([note, failure])[0].status).toBe("failed");
    expect(groupConnectors([note, { ...failure, status: "partial" }])[0].status).toBe("partial");
  });
});

it("keeps qualified success separate from unresolved historical incidents", () => {
  const c = connector({ source: "LIGHTSPEED", connectorName: "lightspeed-sale-items", status: "success",
    evidence: { runId: "current", recordedStatus: "PARTIAL", qualifications: [{ type: "SALE_ITEM_METADATA_UNOBSERVED", message: "2165 lines without receipt numbers", at: "2026-12-04T00:00:00Z" }], unresolvedRuns: 14, oldestUnresolvedRunId: "old", oldestFailureAt: "2026-10-28T00:00:00Z", heldDeliveries: [] } });
  expect(connectorDisplayStatus(c)).toBe("notes");
  expect(c.status).toBe("success");
  expect(c.evidence?.unresolvedRuns).toBe(14);
  expect(groupConnectors([c])[0].failureCount).toBe(0);
});
