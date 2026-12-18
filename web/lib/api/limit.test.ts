import { describe, expect, it } from "vitest";
import { backendConcurrency, createLimiter, DEFAULT_BACKEND_CONCURRENCY, laneFor, sharedBackendLimiter } from "./limit";

function deferred() {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

describe("createLimiter", () => {
  it("runs at most max tasks at once and starts queued tasks first in, first out", async () => {
    const limit = createLimiter(2);
    const gates = Array.from({ length: 5 }, deferred);
    const started: number[] = [];
    let running = 0;
    let peak = 0;
    const results = gates.map((gate, index) => limit(async () => {
      started.push(index);
      running += 1;
      peak = Math.max(peak, running);
      await gate.promise;
      running -= 1;
      return index;
    }));
    await tick();
    expect(started).toEqual([0, 1]);
    gates[1].resolve();
    await tick();
    expect(started).toEqual([0, 1, 2]);
    gates[0].resolve();
    await tick();
    expect(started).toEqual([0, 1, 2, 3]);
    gates.forEach(gate => gate.resolve());
    expect(await Promise.all(results)).toEqual([0, 1, 2, 3, 4]);
    expect(started).toEqual([0, 1, 2, 3, 4]);
    expect(peak).toBe(2);
  });

  it("frees the slot when a task rejects", async () => {
    const limit = createLimiter(1);
    const failing = limit(async () => { throw new Error("boom"); });
    const next = limit(async () => "ran");
    await expect(failing).rejects.toThrow("boom");
    expect(await next).toBe("ran");
    expect(await limit(async () => "still free")).toBe("still free");
  });
});

describe("backendConcurrency", () => {
  it("reads a positive whole number and otherwise falls back to the default", () => {
    expect(backendConcurrency("8")).toBe(8);
    expect(backendConcurrency(undefined)).toBe(DEFAULT_BACKEND_CONCURRENCY);
    expect(backendConcurrency("0")).toBe(DEFAULT_BACKEND_CONCURRENCY);
    expect(backendConcurrency("2.5")).toBe(DEFAULT_BACKEND_CONCURRENCY);
    expect(backendConcurrency("many")).toBe(DEFAULT_BACKEND_CONCURRENCY);
  });
});

describe("laneFor", () => {
  it("keeps session checks and sign-in out of the data queue", () => {
    expect(laneFor("/api/me")).toBe("session");
    expect(laneFor("/api/auth/login")).toBe("session");
    expect(laneFor("/api/auth/change-password")).toBe("session");
    expect(laneFor("/api/reports/weekly?from=2026-12-14&weeks=1")).toBe("data");
    expect(laneFor("/api/media?x=/api/me")).toBe("data");
  });

  it("gives each lane its own slots, so a full data queue never delays a session check", async () => {
    const data = sharedBackendLimiter("data");
    const session = sharedBackendLimiter("session");
    const held = Array.from({ length: DEFAULT_BACKEND_CONCURRENCY + 2 }, deferred);
    const queued = held.map(gate => data(() => gate.promise));
    expect(await session(async () => "signed in")).toBe("signed in");
    held.forEach(gate => gate.resolve());
    await Promise.all(queued);
  });
});
