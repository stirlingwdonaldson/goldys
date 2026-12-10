export type EntityGroupId = "commercial" | "money" | "stock" | "people" | "evidence";

export interface EntityGroup {
  id: EntityGroupId;
  label: string;
  colourVar: string;
}

export const ENTITY_GROUPS: readonly EntityGroup[] = [
  { id: "commercial", label: "Sales & guests", colourVar: "--chart-5" },
  { id: "money", label: "Money & purchasing", colourVar: "--chart-4" },
  { id: "stock", label: "Stock & recipes", colourVar: "--chart-1" },
  { id: "people", label: "People & labour", colourVar: "--chart-3" },
  { id: "evidence", label: "Evidence & reporting", colourVar: "--source-opentable" },
];

export interface Entity {
  id: string;
  ref?: string;
  label: string;
  group: EntityGroupId;
}

export interface EntityRelationship {
  source: string;
  target: string;
  label: string;
  cardinality: string;
}

const entity = (id: string, label: string, group: EntityGroupId, ref?: string): Entity => ({
  id,
  ref,
  label,
  group,
});

export const ENTITIES: readonly Entity[] = [
  entity("VENUE", "Venue", "commercial", "E01"),
  entity("LOCATION", "Operational location", "commercial", "E02"),
  entity("REPORTING_PERIOD", "Reporting period", "commercial", "E03"),
  entity("PRODUCT", "Product", "commercial", "E04"),
  entity("OFFERING_VERSION", "Menu offering version", "commercial", "E05"),
  entity("PRICE_TERM", "Price term", "commercial", "E06"),
  entity("CUSTOMER_CHECK", "Customer check", "commercial", "E07"),
  entity("SALE_LINE", "Sale line", "commercial", "E08"),
  entity("MODIFIER_SELECTION", "Modifier selection", "commercial", "E09"),
  entity("COMMERCIAL_ADJUSTMENT", "Commercial adjustment", "commercial", "E10"),
  entity("RESERVATION", "Reservation", "commercial", "E37"),
  entity("VISIT", "Visit and actual covers", "commercial", "E38"),
  entity("SERVICE_ALLOCATION", "Service allocation", "commercial", "E39"),

  entity("PAYMENT", "Money movement", "money", "E11"),
  entity("PAYMENT_ALLOCATION", "Payment allocation", "money", "E12"),
  entity("CUSTOMER_LIABILITY_ENTRY", "Customer liability entry", "money", "E13"),
  entity("CASH_OBSERVATION", "Cash reconciliation observation", "money", "E14"),
  entity("SETTLEMENT_COMPONENT", "Settlement component", "money", "E15"),
  entity("SUPPLIER", "Supplier", "money", "E16"),
  entity("SUPPLIER_ITEM", "Supplier item and pack term", "money", "E17"),
  entity("PURCHASE_DOCUMENT", "Purchase document", "money", "E18"),
  entity("PURCHASE_LINE", "Purchase document line", "money", "E19"),
  entity("PURCHASE_MATCH", "Purchase match allocation", "money", "E20"),

  entity("STOCK_ITEM", "Stock item", "stock", "E21"),
  entity("RECIPE_VERSION", "Recipe version", "stock", "E22"),
  entity("RECIPE_COMPONENT", "Recipe component", "stock", "E23"),
  entity("STOCK_MOVEMENT", "Stock movement", "stock", "E24"),
  entity("WASTAGE_OBSERVATION", "Wastage observation", "stock", "E25"),
  entity("STOCK_COUNT_SESSION", "Stock count session", "stock", "E26"),
  entity("STOCK_COUNT_OBSERVATION", "Stock count observation", "stock", "E27"),
  entity("CONSUMPTION_ASSESSMENT", "Consumption assessment", "stock", "E28"),

  entity("EMPLOYEE", "Employee", "people", "E29"),
  entity("POSITION_ROLE", "Position and work role", "people", "E30"),
  entity("EMPLOYMENT_ASSIGNMENT", "Employment assignment", "people", "E31"),
  entity("ROSTER_VERSION", "Roster version", "people", "E32"),
  entity("PLANNED_SHIFT", "Planned shift", "people", "E33"),
  entity("TIMESHEET", "Timesheet", "people", "E34"),
  entity("ACTUAL_INTERVAL", "Actual work and break interval", "people", "E35"),
  entity("LABOUR_COST_COMPONENT", "Labour cost and entitlement component", "people", "E36"),

  entity("METRIC_DEFINITION", "Metric definition", "evidence", "E40"),
  entity("MEASUREMENT", "Measurement", "evidence", "E41"),
  entity("PLAN_TARGET", "Plan and target value", "evidence", "E42"),
  entity("CONTROL_EVIDENCE", "Operational control evidence", "evidence", "E43"),
  entity("WORKLOAD_ASSERTION", "Workload assertion", "evidence", "DR-050"),
  entity("CONTEXT_EVIDENCE", "Context evidence", "evidence", "DR-045"),
  entity("FOLLOWUP_DECISION", "Follow-up decision", "evidence", "DR-046"),
  entity("LOCAL_ANNOTATION", "Local annotation", "evidence", "DR-047"),
  entity("REPORT_DEFINITION", "Report definition", "evidence", "DR-048"),
  entity("REPORT_INSTANCE", "Report instance", "evidence", "DR-048"),
];

const link = (source: string, target: string, label: string, cardinality = "one to many"): EntityRelationship => ({
  source,
  target,
  label,
  cardinality,
});

export const ENTITY_RELATIONSHIPS: readonly EntityRelationship[] = [
  link("VENUE", "LOCATION", "contains"),
  link("LOCATION", "LOCATION", "groups"),
  link("VENUE", "REPORTING_PERIOD", "defines"),
  link("VENUE", "PRODUCT", "offers"),
  link("PRODUCT", "OFFERING_VERSION", "presented as"),
  link("PRODUCT", "PRICE_TERM", "priced by"),
  link("VENUE", "CUSTOMER_CHECK", "trades"),
  link("CUSTOMER_CHECK", "SALE_LINE", "contains"),
  link("PRODUCT", "SALE_LINE", "identifies", "optional one to many"),
  link("SALE_LINE", "MODIFIER_SELECTION", "modified by"),
  link("CUSTOMER_CHECK", "COMMERCIAL_ADJUSTMENT", "adjusted by"),
  link("SALE_LINE", "COMMERCIAL_ADJUSTMENT", "optionally scopes", "optional one to many"),
  link("PAYMENT", "PAYMENT_ALLOCATION", "cash source", "optional one to many"),
  link("CUSTOMER_LIABILITY_ENTRY", "PAYMENT_ALLOCATION", "non-cash release source", "optional one to many"),
  link("CUSTOMER_CHECK", "PAYMENT_ALLOCATION", "customer target", "optional one to many"),
  link("PURCHASE_DOCUMENT", "PAYMENT_ALLOCATION", "supplier target", "optional one to many"),
  link("CUSTOMER_LIABILITY_ENTRY", "PAYMENT_ALLOCATION", "liability target", "optional one to many"),
  link("LABOUR_COST_COMPONENT", "PAYMENT_ALLOCATION", "pay target", "optional one to many"),
  link("SETTLEMENT_COMPONENT", "PAYMENT_ALLOCATION", "settlement target", "optional one to many"),
  link("PAYMENT", "SETTLEMENT_COMPONENT", "explained by", "optional one to many"),
  link("VENUE", "CASH_OBSERVATION", "counts money"),
  link("SUPPLIER", "SUPPLIER_ITEM", "supplies"),
  link("SUPPLIER", "PURCHASE_DOCUMENT", "counterparty to"),
  link("PURCHASE_DOCUMENT", "PURCHASE_LINE", "contains"),
  link("SUPPLIER_ITEM", "PURCHASE_LINE", "identifies", "optional one to many"),
  link("PURCHASE_DOCUMENT", "PURCHASE_MATCH", "document endpoint"),
  link("PURCHASE_LINE", "PURCHASE_MATCH", "optional line endpoint", "optional one to many"),
  link("STOCK_ITEM", "SUPPLIER_ITEM", "mapped from", "optional one to many"),
  link("STOCK_ITEM", "STOCK_MOVEMENT", "changes"),
  link("LOCATION", "STOCK_MOVEMENT", "holds"),
  link("PURCHASE_LINE", "STOCK_MOVEMENT", "receipt evidence", "optional one to many"),
  link("PRODUCT", "RECIPE_VERSION", "saleable output", "optional one to many"),
  link("STOCK_ITEM", "RECIPE_VERSION", "prepared output", "optional one to many"),
  link("RECIPE_VERSION", "RECIPE_COMPONENT", "specifies"),
  link("STOCK_ITEM", "RECIPE_COMPONENT", "mapped input", "optional one to many"),
  link("VENUE", "WASTAGE_OBSERVATION", "observes loss"),
  link("WASTAGE_OBSERVATION", "STOCK_MOVEMENT", "disposal evidence", "optional one to many"),
  link("STOCK_COUNT_SESSION", "STOCK_COUNT_OBSERVATION", "contains"),
  link("STOCK_ITEM", "STOCK_COUNT_OBSERVATION", "counted"),
  link("LOCATION", "STOCK_COUNT_OBSERVATION", "observed at"),
  link("STOCK_ITEM", "CONSUMPTION_ASSESSMENT", "assessed"),
  link("EMPLOYEE", "EMPLOYMENT_ASSIGNMENT", "engaged under"),
  link("POSITION_ROLE", "EMPLOYMENT_ASSIGNMENT", "assigned duties", "optional many to many"),
  link("ROSTER_VERSION", "PLANNED_SHIFT", "plans"),
  link("EMPLOYEE", "PLANNED_SHIFT", "assigned to", "optional one to many"),
  link("EMPLOYEE", "TIMESHEET", "attests"),
  link("EMPLOYEE", "ACTUAL_INTERVAL", "works or breaks"),
  link("TIMESHEET", "ACTUAL_INTERVAL", "collects", "optional one to many"),
  link("PLANNED_SHIFT", "ACTUAL_INTERVAL", "optionally fulfils", "optional one to many"),
  link("EMPLOYMENT_ASSIGNMENT", "LABOUR_COST_COMPONENT", "costed under"),
  link("RESERVATION", "VISIT", "results in", "optional one to many"),
  link("RESERVATION", "CUSTOMER_LIABILITY_ENTRY", "booking context", "optional one to many"),
  link("VISIT", "SERVICE_ALLOCATION", "attributed through"),
  link("CUSTOMER_CHECK", "SERVICE_ALLOCATION", "associated with"),
  link("METRIC_DEFINITION", "MEASUREMENT", "defines result"),
  link("METRIC_DEFINITION", "PLAN_TARGET", "defines comparator"),
  link("VENUE", "CONTROL_EVIDENCE", "retains"),
  link("EMPLOYEE", "CONTROL_EVIDENCE", "competency subject", "optional one to many"),
  link("PRODUCT", "WORKLOAD_ASSERTION", "workload context", "optional many to many"),
  link("RECIPE_VERSION", "WORKLOAD_ASSERTION", "preparation context", "optional many to many"),
  link("ACTUAL_INTERVAL", "WORKLOAD_ASSERTION", "observed effort evidence", "optional many to many"),
  link("PLAN_TARGET", "WORKLOAD_ASSERTION", "scenario assumption", "optional many to many"),
  link("CONTEXT_EVIDENCE", "FOLLOWUP_DECISION", "relevant context", "optional many to many"),
  link("FOLLOWUP_DECISION", "LOCAL_ANNOTATION", "decision target", "optional one to many"),
  link("REPORT_DEFINITION", "REPORT_INSTANCE", "prepares"),
  link("REPORT_INSTANCE", "MEASUREMENT", "includes", "optional many to many"),
  link("REPORT_DEFINITION", "METRIC_DEFINITION", "selects versions", "optional many to many"),
];

export type EntityNeighbour = { entity: Entity; relationship: EntityRelationship; outgoing: boolean };

export const DRAWABLE_RELATIONSHIPS: readonly EntityRelationship[] = ENTITY_RELATIONSHIPS.filter(
  (relationship) => relationship.source !== relationship.target,
);

export function neighboursOf(id: string): EntityNeighbour[] {
  const byId = new Map(ENTITIES.map((e) => [e.id, e]));
  return DRAWABLE_RELATIONSHIPS.flatMap((relationship) => {
    if (relationship.source === id) {
      const entity = byId.get(relationship.target);
      return entity ? [{ entity, relationship, outgoing: true }] : [];
    }
    if (relationship.target === id) {
      const entity = byId.get(relationship.source);
      return entity ? [{ entity, relationship, outgoing: false }] : [];
    }
    return [];
  }).sort((a, b) => a.entity.label.localeCompare(b.entity.label));
}

export function connectionCounts(): Map<string, number> {
  const counts = new Map(ENTITIES.map((e) => [e.id, 0]));
  for (const { source, target } of DRAWABLE_RELATIONSHIPS) {
    counts.set(source, (counts.get(source) ?? 0) + 1);
    counts.set(target, (counts.get(target) ?? 0) + 1);
  }
  return counts;
}

export function entityById(id: string): Entity | undefined {
  return ENTITIES.find((e) => e.id === id);
}

export function groupById(id: EntityGroupId): EntityGroup {
  return ENTITY_GROUPS.find((g) => g.id === id)!;
}
