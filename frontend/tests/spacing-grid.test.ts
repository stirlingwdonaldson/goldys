import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Layout spacing sits on an 8px grid: padding, margin, gap and space utilities
// use even Tailwind steps (1 step = 4px). 0.5 (a 2px optical nudge) is allowed.
const SPACING =
  /(?<![\w\-[])-?(?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y)-(\d+(?:\.\d+)?)(?![\w.\-/%\]])/g;

function offGrid(source: string): string[] {
  return [...source.matchAll(SPACING)]
    .filter((m) => {
      const step = Number(m[1]);
      return step !== 0 && step !== 0.5 && (step * 4) % 8 !== 0;
    })
    .map((m) => m[0]);
}

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(tsx?|css)$/.test(name) && !name.includes(".test.") ? [path] : [];
  });
}

describe("8px spacing grid", () => {
  it("flags off-grid steps and accepts on-grid ones", () => {
    expect(offGrid('className="p-3 gap-1.5 mt-0.5 px-4 -mx-2 md:py-5"')).toEqual(["p-3", "gap-1.5", "py-5"]);
  });

  it("keeps app, component and style spacing on the grid", () => {
    const files = ["app", "components", "styles"].flatMap((dir) => sourceFiles(join(process.cwd(), dir)));
    const problems = files.flatMap((file) => offGrid(readFileSync(file, "utf8")).map((u) => `${file}: ${u}`));
    expect(problems).toEqual([]);
  });
});
