import type {
  ReconciliationException,
  ReconciliationField,
  ReconciliationRecord,
} from "@/lib/api";

export function needsDecision(field: ReconciliationField): boolean {
  if (field.overridden) return false;

  if (field.sources.length < 2) return false;
  const values = field.sources.map((s) => s.value);
  const anyMissing = field.sources.some((s) => s.value === null);
  const allEqual = values.every((v) => v === values[0]);
  return anyMissing || !allEqual;
}

export function deriveExceptions(
  records: Record<string, ReconciliationRecord>,
): ReconciliationException[] {
  const result: ReconciliationException[] = [];
  for (const record of Object.values(records)) {
    for (const field of record.fields) {
      if (!needsDecision(field)) continue;
      const anyMissing = field.sources.some((s) => s.value === null);
      result.push({
        id: `${record.id}:${field.name}`,
        recordId: record.id,
        entity: record.entity,
        field: field.name,
        sources: field.sources,
        status: anyMissing ? "missing" : "conflict",
      });
    }
  }
  return result;
}
