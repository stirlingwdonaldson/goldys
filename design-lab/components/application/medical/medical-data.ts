export const YEAR = 2026;

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function hash(seed: number) {
  let h = Math.imul(seed ^ 0x9e3779b9, 2654435761);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const BASE_WEEK_START = new Date(YEAR, 5, 29);

export function weekStart(offset: number) {
  const start = new Date(BASE_WEEK_START);
  start.setDate(start.getDate() + offset * 7);
  return start;
}

export function weekLabel(offset: number) {
  const start = weekStart(offset);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const abbr = (d: Date) => MONTHS[d.getMonth()].slice(0, 3);
  if (start.getMonth() === end.getMonth()) return `${start.getDate()} - ${end.getDate()} ${abbr(end)}`;
  return `${start.getDate()} ${abbr(start)} - ${end.getDate()} ${abbr(end)}`;
}

export function ringPct(month: number, day: number, ring: number) {
  const h = hash(month * 1000 + day * 10 + ring);
  if (ring === 0) return 0.18 + h * h * 0.77;
  return 0.3 + h * 0.66;
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export interface DayActivity {
  move: { pct: number; value: string };
  exercise: { pct: number; value: string };
  running: { pct: number; value: string };
}

export function dayActivity(month: number, day: number): DayActivity {
  const movePct = ringPct(month, day, 0);
  const exercisePct = ringPct(month, day, 1);
  const runningPct = ringPct(month, day, 2);
  return {
    move: { pct: movePct, value: `${Math.round(500 + movePct * 1500).toLocaleString()} kcal` },
    exercise: { pct: exercisePct, value: formatDuration(Math.round(20 + exercisePct * 130)) },
    running: { pct: runningPct, value: `${(1 + runningPct * 5.5).toFixed(1)} km` },
  };
}

export interface SelectedDay {
  month: number;
  day: number;
}
