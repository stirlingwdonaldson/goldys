import { isApiError } from "@/lib/api/errors";

export type Loaded<T> = { kind: "ok"; value: T } | { kind: "denied" } | { kind: "error" };

export async function settle<T>(load: Promise<T>): Promise<Loaded<T>> {
  try {
    return { kind: "ok", value: await load };
  } catch (error) {
    return isApiError(error) && error.status === 403 ? { kind: "denied" } : { kind: "error" };
  }
}
