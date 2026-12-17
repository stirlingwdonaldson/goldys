export interface TimeOption {
  value: string;
  label: string;
}

export function timeLabel(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);
  const suffix = hours < 12 ? "am" : "pm";
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

export function timeOptions(stepMinutes: number, current?: string | null): TimeOption[] {
  const values: string[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += stepMinutes) {
    values.push(`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
  }
  if (current && /^\d{2}:\d{2}$/.test(current) && !values.includes(current)) {
    values.push(current);
    values.sort();
  }
  return values.map(value => ({ value, label: timeLabel(value) }));
}
