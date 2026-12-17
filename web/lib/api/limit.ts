export type Limiter = <T>(task: () => Promise<T>) => Promise<T>;

export const DEFAULT_BACKEND_CONCURRENCY = 4;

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

const SHARED = Symbol.for("goldys.backendLimiter");

export function sharedBackendLimiter(): Limiter {
  const holder = globalThis as typeof globalThis & { [SHARED]?: Limiter };
  holder[SHARED] ??= createLimiter(backendConcurrency(process.env.BACKEND_MAX_CONCURRENCY));
  return holder[SHARED];
}
