export interface NoteGroup { title: string; notes: readonly string[] }

export const DATA_GAPS = "Data gaps";

const METRIC_NOTE = /^([a-z]+(?:\.[a-z_]+)+):\s+(.+)$/;

function humanise(metric: string): string {
  const name = (metric.split(".").at(-1) ?? metric).replace(/_/g, " ");
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function joinNames(names: readonly string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

export function noteGroups(sections: readonly NoteGroup[], labels: Readonly<Record<string, string>> = {}): NoteGroup[] {
  const gaps = new Map<string, string[]>();
  const grouped = sections.map(section => {
    const plain: string[] = [];
    for (const note of section.notes.map(text => text.trim()).filter(Boolean)) {
      const match = METRIC_NOTE.exec(note);
      if (!match) {
        if (!plain.includes(note)) plain.push(note);
        continue;
      }
      const names = gaps.get(match[2]) ?? [];
      const name = labels[match[1]] ?? humanise(match[1]);
      if (!names.includes(name)) names.push(name);
      gaps.set(match[2], names);
    }
    return { title: section.title, notes: plain };
  });
  const gapNotes = [...gaps].map(([text, names]) => `${joinNames(names)}: ${text}`);
  return [{ title: DATA_GAPS, notes: gapNotes }, ...grouped].filter(group => group.notes.length);
}

export function notesSummary(groups: readonly NoteGroup[]): string {
  const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const gaps = groups.find(group => group.title === DATA_GAPS)?.notes.length ?? 0;
  const rest = groups.reduce((total, group) => total + (group.title === DATA_GAPS ? 0 : group.notes.length), 0);
  return [gaps ? count(gaps, "data gap") : null, rest ? `${count(rest, "note")} on how they're measured` : null].filter(Boolean).join(" · ");
}
