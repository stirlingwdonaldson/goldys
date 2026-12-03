import { sourceIdentity } from "@/lib/sources";

export type RuleStrategy = "priority" | "manual" | "custom";
export type CustomLogic = "flag" | "highest" | "lowest" | "newest";

export const ENTITY_TYPES = ["daily_sales", "product_sales"] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export const SOURCES = ["LIGHTSPEED", "CTB"] as const;

export function sourceLabel(code: string): string {
  return sourceIdentity(code).label;
}

export interface ResolutionRule {
  id: string;
  entityType: string;
  fieldKey: string;
  strategy: RuleStrategy;
  sourcePriority?: string[];
  agreementTolerance?: number | null;
  customLogic?: CustomLogic;
  updatedAt: string;
  updatedBy: string;
}

const CUSTOM_LABEL: Record<CustomLogic, string> = {
  flag: "Flag unresolved",
  highest: "Pick highest",
  lowest: "Pick lowest",
  newest: "Pick newest",
};

export function entityLabel(entityType: string): string {
  switch (entityType) {
    case "daily_sales":
      return "Daily sales";
    case "product_sales":
      return "Product sales";
    default:
      return entityType;
  }
}

export function fieldLabel(entityType: string, fieldKey: string): string {
  if (fieldKey === "*") return "All products";
  if (entityType === "daily_sales") return "Daily sales total";
  return fieldKey;
}

export function buildKnownFields(products: string[]): Record<string, string[]> {
  return {
    daily_sales: ["daily_sales"],
    product_sales: ["*", ...products],
  };
}

export function summarizeRule(rule: ResolutionRule): string {
  if (rule.strategy === "priority")
    return `${sourceLabel(rule.sourcePriority?.[0] ?? "") || "First source"} wins`;
  if (rule.strategy === "manual") return "Manual override — always ask";
  return rule.customLogic ? CUSTOM_LABEL[rule.customLogic] : "Flag unresolved";
}

export function ruleDetail(rule: ResolutionRule): string {
  if (rule.strategy === "priority" && rule.sourcePriority && rule.sourcePriority.length > 0) {
    return `priority: ${rule.sourcePriority.map(sourceLabel).join(" > ")}`;
  }
  return "";
}

export function matchingRule(
  rules: ResolutionRule[],
  entityType: string,
  fieldKey: string,
): ResolutionRule | null {
  const inEntity = rules.filter((r) => r.entityType === entityType);
  return (
    inEntity.find((r) => r.fieldKey === fieldKey) ??
    inEntity.find((r) => r.fieldKey === "*") ??
    null
  );
}

export interface RuleRow {
  entityType: string;
  fieldKey: string;
  rule: ResolutionRule | null;
}

export function buildRuleRows(
  rules: ResolutionRule[],
  knownFields: Record<string, string[]>,
): RuleRow[] {
  const byKey = new Map(rules.map((r) => [`${r.entityType}:${r.fieldKey}`, r]));
  const rows: RuleRow[] = [];
  for (const entityType of Object.keys(knownFields).sort()) {
    for (const fieldKey of [...knownFields[entityType]].sort()) {
      rows.push({
        entityType,
        fieldKey,
        rule: byKey.get(`${entityType}:${fieldKey}`) ?? null,
      });
    }
  }
  return rows;
}
