import { test, expect } from "@playwright/test";
import type { DashboardDocument, SaveDashboardInput, SavedWidget } from "../../lib/api/types";

const widget: SavedWidget = {id:"sales",renderType:"time-series",queries:[{metric:"sales.net",range:{from:"2026-11-16",to:"2026-11-22",calendar:"CALENDAR"},grain:"DAY",dimensions:[],comparison:null}],layout:{w:6,h:2}};
const dashboardDocument = (input: SaveDashboardInput): DashboardDocument => ({id:"browser-dashboard",schemaVersion:2,title:input.title,description:input.description ?? null,layout:"grid",widgets:input.widgets,filters:input.filters ?? {dateRange:null,comparison:null,dimensions:[]},visibility:input.visibility ?? "PRIVATE",pinned:false,createdBy:"fixture@example.test",createdAt:"2026-11-30T00:00:00Z",updatedAt:"2026-11-30T00:00:00Z",canEdit:true});

for (const width of [1440,390]) test(`dashboard composition, retry, reload and keyboard at ${width}px`, async ({page}) => {
  await page.setViewportSize({width,height:1000});
  let saved: DashboardDocument | null = null;
  let failSave = false;
  let readOnly = false;
  await page.addInitScript(() => {localStorage.setItem("goldys-demo-mode","false");localStorage.setItem("goldys-show-incomplete-notices","true");});
  await page.route("**/monitoring**", r=>r.fulfill({status:204}));
  await page.route("**/api/**", async route => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    if(path === "/api/me") return route.fulfill({json:{displayName:"Browser fixture",department:"ALL",seniority:"OWNER"}});
    if(path === "/api/dashboards/metrics") return route.fulfill({json:[{id:"sales.net",name:"Net sales",definition:"Resolved net sales excl. GST",unit:"AUD",sourceDomain:"resolved_sales_day",dimensions:[],grains:["DAY","WEEK","MONTH","TOTAL"],renderTypes:["stat","time-series","bar-chart","table"],deniedResource:null}]});
    if(path === "/api/dashboards/templates") return route.fulfill({json:[{id:"sales",name:"Sales",description:"Sales reporting",widgets:[widget]}]});
    if(path === "/api/query/saved" || path === "/api/connectors") return route.fulfill({json:[]});
    if(path === "/api/dashboards" && method === "GET") return route.fulfill({json:saved?[saved]:[]});
    if(path === "/api/dashboards" && method === "POST") {saved=dashboardDocument(route.request().postDataJSON());return route.fulfill({json:saved});}
    if(path.endsWith("/revisions")) return route.fulfill({json:[]});
    if(path.endsWith("/render")) return route.fulfill({json:(saved?.widgets ?? []).filter(w=>w.queries.length).map((w,index)=>({widgetId:w.id,deniedResource:index===1?"reservations.metrics":null,widget:index===1?null:{schemaVersion:2,id:w.id,type:"stat",title:"Net sales",value:null,format:"currency",hint:"No sales received for this period."},trust:null,notices:["Browser fixture only"]}))});
    if(path === "/api/dashboards/browser-dashboard" && method === "PUT") {
      if(failSave) return route.fulfill({status:503,json:{code:"UNAVAILABLE",message:"Save temporarily unavailable"}});
      saved=dashboardDocument(route.request().postDataJSON()); return route.fulfill({json:saved});
    }
    if(path === "/api/dashboards/browser-dashboard") return route.fulfill({json:{...saved,canEdit:!readOnly}});
    return route.fulfill({status:503,json:{code:"UNAVAILABLE",message:"Outside this browser fixture"}});
  });
  await page.goto("/dashboards");
  await page.getByRole("button",{name:"New dashboard",exact:true}).click();
  await page.getByLabel("Title",{exact:true}).fill("Weekly trading review");
  await page.getByLabel("Description",{exact:true}).fill("Sales, bookings and notes for the Monday review.");
  await page.getByRole("button",{name:/Add block/}).focus();
  await page.keyboard.press("/");
  await expect(page.getByRole("dialog",{name:"Add a block"})).toBeVisible();
  await page.getByRole("combobox",{name:"Search blocks"}).fill("heading");
  await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
  await page.getByLabel("Heading 1",{exact:true}).fill("This week at the pub");
  await page.getByRole("button",{name:/Add block/}).click();
  await page.getByRole("option",{name:/Text · notes/}).click();
  await page.getByLabel("Text 2").fill("Check missing inputs before sharing the weekly figures.");
  await page.getByRole("button",{name:/Add block/}).click();
  await page.getByRole("combobox",{name:"Search blocks"}).fill("net sales");
  await page.getByRole("option",{name:/Net sales/}).first().click();
  await page.getByRole("button",{name:"Configure",exact:true}).click();
  await page.getByRole("combobox",{name:"Display",exact:true}).click();
  await page.getByRole("option",{name:"Single figure"}).click();
  await page.getByRole("combobox",{name:"Width",exact:true}).click();
  await page.getByRole("option",{name:"Full page"}).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog",{name:"Configure widget"})).not.toBeVisible();
  await page.getByRole("button",{name:"Block 3 actions"}).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem",{name:"Duplicate block"}).click();
  await page.getByRole("button",{name:"Block 4 actions"}).click();
  await page.getByRole("menuitem",{name:"Move up"}).click();
  await expect(page.getByRole("menu")).toHaveCount(0);

  await page.getByRole("button",{name:"Block 2 actions"}).click();
  await page.getByRole("menuitem",{name:"Delete block"}).click();
  await page.getByLabel("Heading 1",{exact:true}).fill("Trading and source coverage");
  await page.getByRole("button",{name:"Undo delete"}).click();
  await expect(page.getByLabel("Heading 1",{exact:true})).toHaveValue("Trading and source coverage");
  await expect(page.getByText("Saved.",{exact:true})).toBeVisible();
  failSave = true;
  await page.getByLabel("Description",{exact:true}).fill("Sales, bookings and notes for Monday.");
  await expect(page.getByText("Your edits are still here. Try saving again.")).toBeVisible();
  failSave = false;
  await page.getByRole("button",{name:"Retry save"}).click();
  await expect(page.getByText("Saved.",{exact:true})).toBeVisible();
  await expect(page.getByText(/don't have access to reservations metrics/)).toBeVisible();
  await expect(page.getByText("No sales received for this period.")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Title",{exact:true})).toHaveValue("Weekly trading review");
  await expect(page.getByLabel("Heading 1",{exact:true})).toHaveValue("Trading and source coverage");
  await page.getByRole("button",{name:"Settings",exact:true}).click();
  await page.goBack();
  await expect(page.getByRole("dialog",{name:"Dashboard settings"})).not.toBeVisible();
  await expect(page.getByLabel("Title",{exact:true})).toHaveValue("Weekly trading review");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const canvasWidth = await page.getByRole("list",{name:"Dashboard blocks"}).evaluate(el=>el.getBoundingClientRect().width);
  const headingWidth = await page.getByLabel("Heading 1",{exact:true}).evaluate(el=>el.getBoundingClientRect().width);
  expect(headingWidth).toBeGreaterThan(canvasWidth * 0.9);
  await page.screenshot({path:`test-results/dashboard-editor-${width}.png`,fullPage:true});
  await page.getByRole("tab",{name:"View",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Trading and source coverage"})).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:`test-results/dashboard-view-${width}.png`,fullPage:true});
  readOnly = true; await page.reload();
  await expect(page.getByRole("tab",{name:"Edit",exact:true})).toBeDisabled();
  await expect(page.getByRole("button",{name:"Save version",exact:true})).toHaveCount(0);
});

test("demo dashboards retain page content after a browser reload", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("goldys-demo-mode","true"));
  await page.route("**/monitoring**", r=>r.fulfill({status:204}));
  await page.route("**/api/me", r=>r.fulfill({json:{displayName:"Demo browser fixture",department:"ALL",seniority:"OWNER"}}));
  await page.goto("/dashboards");
  await page.getByRole("button",{name:"New dashboard",exact:true}).click();
  await page.getByLabel("Title",{exact:true}).fill("Demo weekly notes");
  await page.getByRole("button",{name:/Add block/}).click();
  await page.getByRole("option",{name:/Text · notes/}).click();
  await expect(page.getByLabel("Text 1",{exact:true})).toBeFocused();
  await page.keyboard.type("Keep this context after reopening.");
  await expect(page.getByText("Saved.",{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Title",{exact:true})).toHaveValue("Demo weekly notes");
  await expect(page.getByLabel("Text 1",{exact:true})).toHaveValue("Keep this context after reopening.");
  await expect(page.getByText("Demo data",{exact:false}).first()).toBeVisible();
});

test("blocks reorder by dragging the handle and resize by dragging the edge", async ({page}) => {
  await page.setViewportSize({width:1440,height:1000});
  await page.addInitScript(() => localStorage.setItem("goldys-demo-mode","true"));
  await page.route("**/monitoring**", r=>r.fulfill({status:204}));
  await page.route("**/api/me", r=>r.fulfill({json:{displayName:"Demo browser fixture",department:"ALL",seniority:"OWNER"}}));
  await page.goto("/dashboards");
  await page.getByRole("button",{name:"New dashboard",exact:true}).click();
  await page.getByLabel("Title",{exact:true}).fill("Drag and resize");
  await page.getByRole("button",{name:/Add block/}).click();
  await page.getByRole("option",{name:"Heading"}).click();
  await expect(page.getByLabel("Heading 1",{exact:true})).toBeFocused();
  await page.keyboard.type("Opening notes");
  await page.getByRole("button",{name:/Add block/}).click();
  await page.getByRole("combobox",{name:"Search blocks"}).fill("gross sales");
  await page.getByRole("option",{name:/Resolved gross sales incl\. GST/}).click();

  const handle = page.getByRole("button",{name:"Block 2 actions"});
  const target = await page.getByLabel("Heading 1",{exact:true}).boundingBox();
  const start = await handle.boundingBox();
  await page.mouse.move(start!.x + start!.width / 2, start!.y + start!.height / 2);
  await page.mouse.down();
  for (let step = 1; step <= 10; step++) await page.mouse.move(start!.x + 8, start!.y - ((start!.y - target!.y + 20) * step) / 10);
  await page.mouse.up();
  await expect(page.getByRole("slider",{name:"Block 1 width"})).toBeVisible();
  await expect(page.getByLabel("Heading 2",{exact:true})).toHaveValue("Opening notes");

  const edge = page.getByRole("slider",{name:"Block 1 width"});
  await page.getByRole("listitem").first().hover();
  const box = await edge.boundingBox();
  const grid = await page.getByRole("list",{name:"Dashboard blocks"}).boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2 + grid!.width / 4, box!.y + box!.height / 2, {steps:8});
  await page.mouse.up();
  await expect(edge).toHaveAttribute("aria-valuenow","9");

  await expect(page.getByText("Saved.",{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Heading 2",{exact:true})).toHaveValue("Opening notes");
  await expect(page.getByRole("slider",{name:"Block 1 width"})).toHaveAttribute("aria-valuenow","9");
});
