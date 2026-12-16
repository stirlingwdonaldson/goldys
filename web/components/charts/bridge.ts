export interface BridgeStep {
  label: string;
  value: number;
}

export interface BridgeBar {
  label: string;
  base: number;
  size: number;
  value: number;
  kind: "total" | "increase" | "decrease";
}

export function bridgeBars({ start, steps, end }: {
  start: BridgeStep;
  steps: BridgeStep[];
  end: { label: string };
}): BridgeBar[] {
  const bars: BridgeBar[] = [{ label: start.label, base: 0, size: start.value, value: start.value, kind: "total" }];
  let running = start.value;
  for (const step of steps) {
    const next = running + step.value;
    bars.push({ label: step.label, base: Math.min(running, next), size: Math.abs(step.value), value: step.value, kind: step.value >= 0 ? "increase" : "decrease" });
    running = next;
  }
  bars.push({ label: end.label, base: 0, size: running, value: running, kind: "total" });
  return bars;
}

export function wrapLabel(label: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const word of label.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && `${last} ${word}`.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
