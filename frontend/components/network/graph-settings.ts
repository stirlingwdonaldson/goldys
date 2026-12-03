

export interface DisplaySettings {

  textFade: number;

  nodeSize: number;

  linkThickness: number;
}

export interface ForceSettings {

  center: number;

  repel: number;

  link: number;
}

export interface GraphSettings {
  display: DisplaySettings;
  forces: ForceSettings;
}

export const DEFAULT_SETTINGS: GraphSettings = {
  display: { textFade: 0, nodeSize: 1, linkThickness: 1 },
  forces: { center: 0.3, repel: 8, link: 0.5 },
};

export function nodeSize(degree: number, size: number, scale: number): number {
  return scale * (3.5 + 1.6 * Math.sqrt(Math.max(0, degree)) + 0.35 * size);
}

export function labelThreshold(textFade: number): number {
  return 8 + 6 * Math.max(-1, Math.min(1, textFade));
}

export function fa2Settings(forces: ForceSettings) {
  return {
    gravity: 0.05 + forces.center,
    scalingRatio: 2 + forces.repel * 2,
    edgeWeightInfluence: forces.link * 2,
    strongGravityMode: true,
    adjustSizes: true,
    linLogMode: false,
    barnesHutOptimize: false,
    slowDown: 2,
  };
}

export function readSettings(key: string): GraphSettings {
  try {
    const raw = window.localStorage.getItem(`graph-settings:${key}`);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GraphSettings>;
    return {
      display: pickNumbers(DEFAULT_SETTINGS.display, parsed.display),
      forces: pickNumbers(DEFAULT_SETTINGS.forces, parsed.forces),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function writeSettings(key: string, settings: GraphSettings): void {
  try {
    window.localStorage.setItem(`graph-settings:${key}`, JSON.stringify(settings));
  } catch {

  }
}

function pickNumbers<T extends object>(defaults: T, saved: unknown): T {
  const result = { ...defaults };
  if (saved && typeof saved === "object") {
    for (const key of Object.keys(defaults) as (keyof T)[]) {
      const value = (saved as Record<string, unknown>)[key as string];
      if (typeof value === "number" && Number.isFinite(value)) result[key] = value as T[keyof T];
    }
  }
  return result;
}
