// Screenshot routes from a running dev server into .shots/<timestamp>/ with an
// index.html contact sheet for side-by-side comparison. See docs/design/ideation-loop.md.
//
//   bun run shots                                  # default key screens
//   bun run shots /sales /weekly-report            # chosen routes
//   bun run shots /design/example --variants A,B,C # one shot per ?variant=
//   bun run shots /sales --widths 1440,1024 --base http://localhost:3000
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const DEFAULT_ROUTES = ["/", "/sales", "/weekly-report", "/reconciliation", "/staff", "/reservations", "/data-health", "/design"];

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return undefined;
  const value = args[i + 1];
  args.splice(i, 2);
  return value;
};
const base = flag("base") ?? process.env.SHOTS_BASE ?? "http://localhost:3000";
const variants = flag("variants")?.split(",").filter(Boolean) ?? [null];
const widths = (flag("widths") ?? "1440").split(",").map(Number);
const fullPage = flag("full") !== "false";
const routes = args.length ? args : DEFAULT_ROUTES;

const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const outDir = join(process.cwd(), ".shots", stamp);
mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
const shots: { route: string; variant: string | null; width: number; file: string }[] = [];

for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
  for (const route of routes) {
    for (const variant of variants) {
      const url = new URL(route, base);
      if (variant) url.searchParams.set("variant", variant);
      await page.goto(url.toString(), { waitUntil: "networkidle" }).catch(() => {});
      await page.addStyleTag({ content: "[data-prototype-bar], nextjs-portal { display: none !important; }" });
      // Demo data resolves on timers, not network: wait for loading text and skeletons to clear.
      await page.waitForFunction(() => !/Loading…|Checking your sign-in/.test(document.body.innerText) && !document.querySelector("[aria-busy='true']"), null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(600);
      const file = `${route.replace(/^\//, "").replace(/[^a-z0-9]+/gi, "_") || "home"}${variant ? `.${variant}` : ""}.${width}.png`;
      await page.screenshot({ path: join(outDir, file), fullPage });
      shots.push({ route, variant, width, file });
      console.log(`✓ ${url.pathname}${url.search} @${width}`);
    }
  }
  await page.close();
}
await browser.close();

const cards = shots
  .map((s) => `<figure><figcaption>${s.route}${s.variant ? ` · variant ${s.variant}` : ""} · ${s.width}px</figcaption><a href="${s.file}"><img src="${s.file}" loading="lazy"></a></figure>`)
  .join("\n");
writeFileSync(join(outDir, "index.html"), `<!doctype html><meta charset="utf-8"><title>Shots ${stamp}</title>
<style>body{font:13px system-ui;margin:16px;background:#f4f4f2}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(${variants.length > 1 ? 560 : 420}px,1fr));gap:16px}
figure{margin:0;background:#fff;border:1px solid #ddd;border-radius:8px;overflow:hidden}figcaption{padding:6px 10px;font-weight:600}img{width:100%;display:block;border-top:1px solid #eee}</style>
<h1>Shots · ${stamp}</h1><main>${cards}</main>`);
console.log(`\n${shots.length} screenshots → ${join(outDir, "index.html")}`);
