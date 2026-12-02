import { describe,it,expect } from "vitest";
import { demoSourceProductRankings } from "./api/demo";
import { productRankingCsv } from "./product-ranking-export";
import type { ProductRankingSelection } from "./api/types";
const selection: ProductRankingSelection = {source:"LIGHTSPEED",from:"2025-01-01",to:"2026-12-02",name:null,order:"REVENUE",page:0,limit:1};
describe("qualified source ranking exports",()=>{
  it("exports all pages with qualifications, signed returns and missing values",()=>{
    expect(demoSourceProductRankings(selection).items).toHaveLength(1);
    const result=demoSourceProductRankings(selection,true);
    const csv=productRankingCsv(result);
    expect(result.items).toHaveLength(4); expect(result.allGroups).toBe(true);
    expect(csv).toContain("LIGHTSPEED"); expect(csv).toContain("GROSS_REVENUE");
    expect(csv).toContain("2025-01-01"); expect(csv).toContain("2026-12-02");
    expect(csv).toContain(",-2,-50,"); expect(csv).toContain("partial history can change rank");
    expect(csv.split("\r\n")).toHaveLength(5);
  });
  it("keeps pre-CTB empty and units as their own order",()=>{
    expect(demoSourceProductRankings({...selection,source:"CTB",to:"2025-12-31"}).items).toEqual([]);
    expect(demoSourceProductRankings({...selection,order:"SIGNED_UNITS"}).items[0].name).toBe("No sauce");
    expect(demoSourceProductRankings({...selection,name:"sauce"}).matchingGroups).toBe(1);
  });
  it("calculates one-day, empty, sparse-range and return-only coverage/basis",()=>{
    const oneDay=demoSourceProductRankings({...selection,from:"2026-12-02",to:"2026-12-02",limit:100});
    expect(oneDay.observedDays).toBe(1); expect(oneDay.items).toHaveLength(2);
    expect(oneDay.items.every(row=>row.observedDays===1)).toBe(true);
    expect(oneDay.basis).toBe("NET_REVENUE");
    expect(demoSourceProductRankings({...selection,from:"2030-01-01",to:"2030-12-31"}).items).toEqual([]);
    expect(demoSourceProductRankings({...selection,from:"2026-01-01",to:"2026-01-01"}).observedDays).toBe(0);
    const returns=demoSourceProductRankings({...selection,name:"Return",limit:100});
    expect(returns.observedDays).toBe(1); expect(returns.items[0].observations).toBe(1);
    expect(returns.basis).toBe("NET_REVENUE"); expect(returns.items[0].revenue).toBe(-45.45);
    expect(returns.items[0].signedUnits).toBe(-2);
    expect(demoSourceProductRankings({...selection,limit:100}).observedDays).toBe(3);
  });
  it("escapes formula source text and quoted names, preserving missing figures",()=>{
    const result=demoSourceProductRankings(selection);
    result.items[0]={...result.items[0],name:'=HYPERLINK("x")',revenue:null,signedUnits:null};
    const csv=productRankingCsv(result);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain(",,,2,2,");
  });
});
