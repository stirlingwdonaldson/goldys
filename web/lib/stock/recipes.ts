import type { RecipeCosting, RecipeDetails, RecipeField, RecipeSection } from "@/lib/api/types";
import { formatDay } from "@/lib/url-state/period";

export type SellingPrice =
  | { kind: "menu"; price: number }
  | { kind: "lastSold"; price: number; date: string | null }
  | { kind: "none" };

export function sellingPrice(recipe: RecipeCosting): SellingPrice {
  if (recipe.priceSource === "HISTORICAL" && recipe.lastSoldPrice !== null) {
    return { kind: "lastSold", price: recipe.lastSoldPrice, date: recipe.lastSoldDate };
  }
  if (recipe.menuPrice !== null) return { kind: "menu", price: recipe.menuPrice };
  return { kind: "none" };
}

export function hasNoMatchedPrice(recipe: RecipeCosting): boolean {
  return recipe.priceSource === "NONE";
}

const ISSUES: Record<string, (id: string | null) => string> = {
  COST_DISCREPANCY: () => "Ingredients don't add up to the cost Cooking the Books shows",
  CATALOG_NOT_RECEIVED: () => "The stock catalogue hasn't arrived, so ingredient costs can't be checked",
  STALE_CATALOG: () => "The stock catalogue is overdue for a refresh",
  MISSING_STOCK_COST: id => id ? `Stock item ${id} has no cost` : "An ingredient has no cost",
  MISSING_USAGE_COST: () => "A sub-recipe has no cost",
  RECIPE_CYCLE_OR_DEPTH_LIMIT: () => "Sub-recipes loop back on themselves or nest too deeply to cost",
  STALE_RECIPE: id => id ? `Recipe #${id} is overdue for a refresh from Cooking the Books` : "A recipe is overdue for a refresh",
  UNVERIFIED_STOCK_LINK: id => id ? `The link to stock item ${id} isn't verified` : "A stock item link isn't verified",
  MISSING_SUB_RECIPE: id => `Sub-recipe #${id ?? "?"} hasn't been received`,
  INCOMPATIBLE_SUB_RECIPE_YIELD: id => `Sub-recipe #${id ?? "?"} is measured in a unit that can't be converted`,
  SUB_RECIPE_COST_DISCREPANCY: id => `Sub-recipe #${id ?? "?"} costs differently here than on its own`,
  FOLDER_CYCLE: () => "The recipe's folders loop back on themselves",
  MISSING_FOLDER: id => id ? `Folder ${id} hasn't been received` : "A folder hasn't been received",
};

export function issueText(issue: string): string {
  const split = issue.indexOf(":");
  const code = split < 0 ? issue : issue.slice(0, split);
  const id = split < 0 ? null : issue.slice(split + 1);
  return ISSUES[code]?.(id) ?? issue;
}

export function sectionsNamed(details: RecipeDetails, name: string): RecipeSection[] {
  return details.sections.filter(section => section.section === name);
}

export function fieldValue(section: RecipeSection | undefined, path: string): string | null {
  return section?.fields.find(field => field.path === path)?.value ?? null;
}

const CHOICE_NAME = /^(dietaryRequirementName|allergenName|recipeFactDescription)$/;

export function selectedChoices(section: RecipeSection): string[] {
  const rows = new Map<string, { name?: string; selected?: boolean }>();
  for (const field of section.fields) {
    const match = /^(data\[\d+\])\.(\w+)$/.exec(field.path);
    if (!match) continue;
    const row = rows.get(match[1]) ?? {};
    if (CHOICE_NAME.test(match[2]) && field.value != null) row.name = field.value;
    if (match[2] === "isChecked") row.selected = field.value === "true";
    rows.set(match[1], row);
  }
  return [...rows.values()].filter(row => row.selected && row.name).map(row => row.name!);
}

export type Choices =
  | { kind: "selected"; names: string[] }
  | { kind: "noneSelected" }
  | { kind: "failed"; notice: string | null }
  | { kind: "notReceived" };

export function choicesOf(details: RecipeDetails, name: "ALLERGENS" | "DIETARY"): Choices {
  const section = sectionsNamed(details, name).at(-1);
  if (section) {
    const names = selectedChoices(section);
    return names.length ? { kind: "selected", names } : { kind: "noneSelected" };
  }
  const failed = details.latestAttempts.find(attempt => attempt.section === name && !attempt.successful);
  return failed ? { kind: "failed", notice: failed.notice } : { kind: "notReceived" };
}

const FIELD_LABELS: Record<string, string> = {
  costPerPortion: "Cost a portion",
  totalCost: "Total cost",
  menuPrice: "Menu price",
  actualCost: "Cost at sale",
  lastSoldPrice: "Last sold price",
  lastSoldDate: "Last sold",
  lastSoldCost: "Cost when last sold",
};

export function fieldLabel(field: RecipeField): string {
  return FIELD_LABELS[field.path] ?? field.path.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, char => char.toUpperCase());
}

const SECTION_LABELS: Record<string, string> = {
  HEADER: "Recipe and method",
  STOCKS: "Ingredients",
  USAGES: "Sub-recipes",
  EQUIPMENT: "Equipment",
  NUTRITION: "Nutrition",
  DIETARY: "Dietary",
  ALLERGENS: "Allergens",
  LEGACY_COST: "Recorded costs",
  POS_PRICE_INPUT: "POS prices",
  INGREDIENT_METHODS: "Ingredient methods",
};

export function sectionLabel(section: string): string {
  if (section.startsWith("LEGACY_INGREDIENT_")) return "Recorded ingredient";
  return SECTION_LABELS[section] ?? section.toLowerCase().replace(/_/g, " ").replace(/^./, char => char.toUpperCase());
}

const VENUE_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Melbourne" });
const VENUE_TIME = new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit", timeZone: "Australia/Melbourne" });

export function capturedLabel(iso: string): string {
  const instant = new Date(iso);
  if (Number.isNaN(instant.getTime())) return iso;
  return `${formatDay(VENUE_DATE.format(instant), true)}, ${VENUE_TIME.format(instant).replace(" ", "").toLowerCase()}`;
}

const COST_SOURCES: Record<string, string> = {
  "CTB complete refresh": "Full recipe from Cooking the Books",
  "CTB legacy import": "Older Cooking the Books import",
  "CTB catalogue only": "Catalogue only, no cost",
  CTB: "Cooking the Books",
};

export function costSourceLabel(recipe: RecipeCosting): string | null {
  if (!recipe.costSource) return null;
  return COST_SOURCES[recipe.costSource] ?? recipe.costSource;
}
