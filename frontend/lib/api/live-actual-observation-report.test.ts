// @vitest-environment node
import { expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { server, setupApiServer } from "@/tests/api-server";
import { liveApi } from "./live";
import { demoActualObservationReport } from "@/lib/actual-observation-report";

setupApiServer();
it("sends exact inclusive scope and retains the full qualified observation response",async()=>{
  const result=demoActualObservationReport("2026-11-29","2026-12-02");
  server.use(http.get("http://localhost:3000/api/reports/actual-observations",({request})=>{
    expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({from:"2026-11-29",to:"2026-12-02"});
    return HttpResponse.json(result);
  }));
  expect(await liveApi.getActualObservationReport("2026-11-29","2026-12-02",{signal:new AbortController().signal})).toEqual(result);
});
