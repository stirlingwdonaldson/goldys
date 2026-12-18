import { describe, expect, it } from "vitest";
import type { RecipeCosting, RecipeDetails, RecipeSection } from "@/lib/api/types";
import { choicesOf, costSourceLabel, hasNoMatchedPrice, issueText, sellingPrice } from "./recipes";

const costing = (patch: Partial<RecipeCosting>) => ({
  menuPrice: null, lastSoldPrice: null, lastSoldDate: null, priceSource: "NONE", ...patch,
} as RecipeCosting);

const evidence = { rawRecordId: null, sourceSystem: "CTB", fetcher: "f", endpoint: "/e", sourceRecordRef: null, capturedAt: "2026-12-01T00:00:00Z", ingestionRunId: null, sha256: null };

const section = (name: string, fields: RecipeSection["fields"], successful = true): RecipeSection =>
  ({ recipeId: 1, section: name, successful, notice: successful ? null : "Timed out", fields, evidence });

const details = (sections: RecipeSection[], latestAttempts: RecipeSection[] = []): RecipeDetails =>
  ({ recipeId: 1, name: "Parma", costSelection: "", sections, latestAttempts, usedIn: [], uses: [], compositionSources: [] });

describe("sellingPrice", () => {
  it("uses the menu price, falls back to the last sold price, and never invents one", () => {
    expect(sellingPrice(costing({ priceSource: "CURRENT", menuPrice: 29 }))).toEqual({ kind: "menu", price: 29 });
    expect(sellingPrice(costing({ priceSource: "HISTORICAL", lastSoldPrice: 34, lastSoldDate: "2026-11-01" })))
      .toEqual({ kind: "lastSold", price: 34, date: "2026-11-01" });
    expect(sellingPrice(costing({}))).toEqual({ kind: "none" });
    expect(hasNoMatchedPrice(costing({}))).toBe(true);
    expect(hasNoMatchedPrice(costing({ priceSource: "HISTORICAL", lastSoldPrice: 34 }))).toBe(false);
  });
});

describe("choicesOf", () => {
  it("lists ticked choices and keeps none-ticked, failed and not-received apart", () => {
    const allergens = section("ALLERGENS", [
      { path: "data[0].allergenName", value: "Gluten", type: "TEXT" }, { path: "data[0].isChecked", value: "true", type: "BOOLEAN" },
      { path: "data[1].allergenName", value: "Milk", type: "TEXT" }, { path: "data[1].isChecked", value: "false", type: "BOOLEAN" },
    ]);
    expect(choicesOf(details([allergens]), "ALLERGENS")).toEqual({ kind: "selected", names: ["Gluten"] });
    expect(choicesOf(details([section("DIETARY", [{ path: "data[0].isChecked", value: "false", type: "BOOLEAN" }])]), "DIETARY")).toEqual({ kind: "noneSelected" });
    expect(choicesOf(details([], [section("DIETARY", [], false)]), "DIETARY")).toEqual({ kind: "failed", notice: "Timed out" });
    expect(choicesOf(details([]), "ALLERGENS")).toEqual({ kind: "notReceived" });
  });
});

describe("wording", () => {
  it("names known costing checks and passes unknown ones through", () => {
    expect(issueText("STALE_RECIPE:42")).toBe("Recipe #42 is overdue for a refresh from Cooking the Books");
    expect(issueText("SOMETHING_NEW")).toBe("SOMETHING_NEW");
    expect(costSourceLabel(costing({ costSource: "CTB complete refresh" }))).toBe("Full recipe from Cooking the Books");
    expect(costSourceLabel(costing({}))).toBeNull();
  });
});
