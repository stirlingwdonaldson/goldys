import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ProductRankingExplorer } from "./product-ranking-explorer";
import type { ProductRankingSelection } from "@/lib/api/types";
const state = vi.hoisted(() => ({ demo: true, request: vi.fn() }));
vi.mock("@/lib/demo-mode", () => ({ useDemoMode: () => ({ demo: state.demo }), useApi: () => ({ getProductRankings: state.request }) }));
afterEach(() => { cleanup(); state.demo=true; state.request.mockReset(); });
function view() {
  const client = new QueryClient({defaultOptions:{queries:{retry:false}}});
  const wrapper = ({children}:{children:React.ReactNode}) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  return render(<ProductRankingExplorer />, {wrapper});
}
function result(selection:ProductRankingSelection) {
  return {selection,generatedAt:"2026-12-02T00:00:00Z",basis:"GROSS_REVENUE",items:[],matchingGroups:0,observedDays:0,allGroups:false,notices:["Partial history can change rank"]};
}
describe("source ranking explorer",()=>{
  it("isolates modes and sources and applies literal filters explicitly",async()=>{
    state.request.mockImplementation(async(selection:ProductRankingSelection)=>result(selection));
    const {rerender}=view();
    await screen.findByText(/No matching retained observations/);
    const initial=state.request.mock.calls.length;
    fireEvent.change(screen.getByLabelText("Product name contains"),{target:{value:"parma"}});
    expect(state.request).toHaveBeenCalledTimes(initial);
    fireEvent.click(screen.getByRole("button",{name:"Apply name filter"}));
    await waitFor(()=>expect(state.request.mock.calls.at(-1)?.[0].name).toBe("parma"));
    fireEvent.click(screen.getByRole("radio",{name:"Cooking the Books"}));
    await waitFor(()=>expect(state.request.mock.calls.at(-1)?.[0].source).toBe("CTB"));
    const count=state.request.mock.calls.length;
    state.demo=false; rerender(<ProductRankingExplorer />);
    await waitFor(()=>expect(state.request.mock.calls.length).toBeGreaterThan(count));
  });
  it("renders source identity and keeps missing figures distinct from known zero",async()=>{
    state.request.mockImplementation(async(selection:ProductRankingSelection)=>({...result(selection),matchingGroups:2,observedDays:1,items:[
      {identity:'[96181, null, "A", "Parma", "Food"]',name:"Parma",signedUnits:0,revenue:0,observedDays:1,observations:1},
      {identity:'[96181, null, "B", "Parma", "Food"]',name:"Parma",signedUnits:null,revenue:null,observedDays:1,observations:1},
    ]}));
    view();
    await screen.findByText("Site 96181 · SKU A · Food");
    expect(screen.getByText("$0.00")).toBeTruthy();
    expect(screen.getAllByText("—")).toHaveLength(2);
    expect(screen.getByText(/Gross revenue · Generated/)).toBeTruthy();
  });
  it("keeps permission denial visible and offers no stale export",async()=>{
    state.request.mockRejectedValue(Object.assign(new Error("No grant"),{code:"NOT_PERMITTED"}));
    view();
    await screen.findByText(/don.t have access/i);
    expect(screen.queryByRole("button",{name:/Export fresh/})).toBeNull();
  });
  it("shows request failures without zero-valued ranking rows",async()=>{
    state.request.mockRejectedValue(new Error("Feed unavailable"));
    view();
    await screen.findByText(/Feed unavailable/);
    expect(screen.queryByText(/0 observed dates/)).toBeNull();
  });
});
