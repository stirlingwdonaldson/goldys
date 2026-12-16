export type ApiMode = "live" | "demo";

export function apiMode(env: { GOLDYS_API_MODE?: string; NODE_ENV?: string }): ApiMode {
  const value = env.GOLDYS_API_MODE?.trim();
  if (value === "live" || value === "demo") return value;
  if (value) throw new Error(`GOLDYS_API_MODE must be "live" or "demo", not "${value}".`);
  return env.NODE_ENV === "production" ? "live" : "demo";
}
