export type Limiter = <T>(task: () => Promise<T>) => Promise<T>;

export type BackendLane = "session" | "data";

export const DEFAULT_BACKEND_CONCURRENCY = 4;
export const SESSION_CONCURRENCY = 2;

export function backendConcurrency(value: string | undefined): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_BACKEND_CONCURRENCY;
}

export function createLimiter(max: number): Limiter {
  let active = 0;
  const waiting: (() => void)[] = [];

  function release() {
    const next = waiting.shift();
    if (next) next();
    else active -= 1;
  }

  return async task => {
    if (active < max) active += 1;
    else await new Promise<void>(resolve => waiting.push(resolve));
    try {
      return await task();
    } finally {
      release();
    }
  };
}

export function laneFor(path: string): BackendLane {
  const pathname = path.split("?")[0];
  return pathname === "/api/me" || pathname.startsWith("/api/auth/") ? "session" : "data";
}

const SHARED = Symbol.for("goldys.backendLimiters");

export function sharedBackendLimiter(lane: BackendLane): Limiter {
  const holder = globalThis as typeof globalThis & { [SHARED]?: Record<BackendLane, Limiter> };
  holder[SHARED] ??= {
    session: createLimiter(SESSION_CONCURRENCY),
    data: createLimiter(backendConcurrency(process.env.BACKEND_MAX_CONCURRENCY)),
  };
  return holder[SHARED][lane];
}
