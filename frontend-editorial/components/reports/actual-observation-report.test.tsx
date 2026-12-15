import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ActualObservationReportPanel } from "./actual-observation-report";
import { demoActualObservationReport } from "@/lib/actual-observation-report";

const state=vi.hoisted(()=>({request:vi.fn(),replace:vi.fn(),demo:true}));
vi.mock("@/lib/demo-mode",()=>({useApi:()=>({getActualObservationReport:state.request}),useDemoMode:()=>({demo:state.demo})}));
vi.mock("next/navigation",()=>({useSearchParams:()=>new URLSearchParams("from=2026-11-23&weeks=2&actualFrom=2026-11-29&actualTo=2026-12-02"),useRouter:()=>({replace:state.replace})}));
afterEach(()=>{cleanup();vi.restoreAllMocks();state.request.mockReset();state.replace.mockReset();state.demo=true;});
function view(){return render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><ActualObservationReportPanel /></QueryClientProvider>);}

describe("actual observations panel",()=>{
  it("uses URL scope, renders missing versus zero, and exports without a second request",async()=>{
    state.request.mockResolvedValue(demoActualObservationReport("2026-11-29","2026-12-02"));
    const create=vi.fn(()=>"blob:actual-report");
    vi.stubGlobal("URL",Object.assign(URL,{createObjectURL:create,revokeObjectURL:vi.fn()}));
    const click=vi.spyOn(HTMLAnchorElement.prototype,"click").mockImplementation(()=>{});
    view();
    await screen.findAllByText("Invoice purchases (not COGS)");
    expect(state.request.mock.calls[0].slice(0,2)).toEqual(["2026-11-29","2026-12-02"]);
    expect(state.request.mock.calls[0][2].signal).toBeInstanceOf(AbortSignal);
    expect(screen.getAllByText("$0.00").length).toBeGreaterThan(0);
    expect(screen.getAllByText("UNRESOLVED").length).toBeGreaterThan(0);
    const before=state.request.mock.calls.length;
    fireEvent.click(screen.getByRole("button",{name:"Download selected observations CSV"}));
    expect(create).toHaveBeenCalledWith(expect.any(Blob));expect(click).toHaveBeenCalledOnce();
    expect(state.request).toHaveBeenCalledTimes(before);
    fireEvent.click(screen.getByRole("button",{name:"Past week"}));
    expect(state.replace).toHaveBeenCalledWith(expect.stringMatching(/from=2026-11-23&weeks=2&actualFrom=/));
  });
  it("keeps denials explicit and offers no export",async()=>{
    state.request.mockRejectedValue(Object.assign(new Error("No grant"),{code:"NOT_PERMITTED"}));view();
    await screen.findByText(/don.t have access/i);
    expect(screen.queryByRole("button",{name:/Download selected/})).toBeNull();
  });
  it("shows invalid-range failures without report totals",async()=>{
    state.request.mockRejectedValue(new Error("Select at most366 days"));view();
    await screen.findByText(/Select at most366 days/);
    expect(screen.queryByText("Known subtotal (AUD)")).toBeNull();
  });
  it("isolates demo and live caches",async()=>{
    state.request.mockResolvedValue(demoActualObservationReport("2026-11-29","2026-12-02"));
    const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
    const content=()=> <QueryClientProvider client={client}><ActualObservationReportPanel /></QueryClientProvider>;
    const {rerender}=render(content());await screen.findAllByText("Invoice purchases (not COGS)");
    const before=state.request.mock.calls.length;state.demo=false;rerender(content());
    await waitFor(()=>expect(state.request.mock.calls.length).toBeGreaterThan(before));
  });
});
