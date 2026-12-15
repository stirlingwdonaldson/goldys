import { describe, expect, it } from "vitest";
import { actualObservationCsv, demoActualObservationReport } from "./actual-observation-report";

describe("actual observation report snapshots",()=>{
  it("retains sparse dates, zero, unresolved values, signed-independent totals and source qualifications",()=>{
    const report=demoActualObservationReport("2026-11-29","2026-12-02");
    expect(report.rows).toHaveLength(5);
    const row=report.rows[0];
    expect(row.daily.series[0].points.map(point=>[point.value,point.status])).toEqual([[null,"NOT_RECEIVED"],[0,"ZERO"],[null,"UNRESOLVED"],[11,null]]);
    expect(row.total.series[0].points[0].value).toBe(11);
    expect(row.total.provenance.coverage?.observedDates).toEqual(["2026-11-30","2026-12-02"]);
    expect(row.total.provenance.trust?.state).toBe("CONFLICTED");
    const csv=actualObservationCsv(report);
    expect(csv.split("\r\n")).toHaveLength(1+5*5);
    expect(csv).toContain(report.generatedAt);
    expect(csv).toContain('"TOTAL","2026-11-29",11');
    expect(csv).toContain('"DAY","2026-11-29",,"NOT_RECEIVED"');
    expect(csv).toContain('"DAY","2026-11-30",0,"ZERO"');
    expect(csv).toContain('""expectedTradingPopulationKnown"":false');
    expect(csv).toContain("purchases are not COGS");
  });
  it("filters before aggregation and returns absent rather than zeros outside retained dates",()=>{
    expect(demoActualObservationReport("2026-11-30","2026-11-30").rows[0].total.series[0].points[0]).toMatchObject({value:0,status:"ZERO"});
    expect(demoActualObservationReport("2026-12-01","2026-12-01").rows[0].total.series[0].points[0]).toMatchObject({value:null,status:"UNRESOLVED"});
    const empty=demoActualObservationReport("2020-01-01","2020-01-01");
    expect(empty.rows[0].total.series[0].points[0]).toMatchObject({value:null,status:"NOT_RECEIVED"});
    expect(actualObservationCsv(empty)).toContain('"TOTAL","2020-01-01",,"NOT_RECEIVED"');
  });
  it("accepts arbitrary boundaries through366 days and rejects invalid or excessive windows",()=>{
    expect(demoActualObservationReport("2024-01-01","2024-12-31").rows[0].daily.series[0].points).toHaveLength(366);
    for(const [from,to] of [["2024-01-01","2025-01-01"],["2026-12-02","2026-12-01"],["2026-02-30","2026-03-02"]]) expect(()=>demoActualObservationReport(from,to)).toThrow(/1–366/);
    for(const from of ["2024-02-29","2026-04-05","2026-10-04","2026-12-31"]) expect(demoActualObservationReport(from,from).rows[0].daily.series[0].points[0].bucketStart).toBe(from);
  });
  it("exports the supplied totals unchanged and escapes formula text and quotes",()=>{
    const report=demoActualObservationReport("2026-12-02","2026-12-02");
    report.rows[0].label='=HYPERLINK("unsafe")';
    report.rows[0].total.series[0].points[0].value="-987.6543";
    const csv=actualObservationCsv(report);
    expect(csv).toContain(`"'=HYPERLINK(""unsafe"")"`);
    expect(csv).toContain('"TOTAL","2026-12-02",-987.6543');
    expect(report.rows[0].total.series[0].points[0].value).toBe("-987.6543");
  });
});
