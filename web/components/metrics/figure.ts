export type Figure =
  | { kind: "value"; value: number; note?: { kind: "partial" | "conflict"; text: string } }
  | { kind: "missing"; reason: string }
  | { kind: "notYetAvailable"; needs: string }
  | { kind: "denied"; what: string }
  | { kind: "loading" };
