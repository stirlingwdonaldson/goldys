import { describe, expect, it } from "vitest";
import {
  DRAWABLE_RELATIONSHIPS,
  ENTITIES,
  ENTITY_GROUPS,
  ENTITY_RELATIONSHIPS,
  connectionCounts,
  neighboursOf,
} from "./entity-model";

describe("conceptual entity model", () => {
  it("references only known entities", () => {
    const ids = new Set(ENTITIES.map((entity) => entity.id));
    for (const relationship of ENTITY_RELATIONSHIPS) {
      expect(ids.has(relationship.source), relationship.source).toBe(true);
      expect(ids.has(relationship.target), relationship.target).toBe(true);
    }
  });

  it("keeps entity ids and labels unique and every entity grouped", () => {
    expect(new Set(ENTITIES.map((entity) => entity.id)).size).toBe(ENTITIES.length);
    expect(new Set(ENTITIES.map((entity) => entity.label)).size).toBe(ENTITIES.length);
    const groups = new Set(ENTITY_GROUPS.map((group) => group.id));
    for (const entity of ENTITIES) expect(groups.has(entity.group), entity.id).toBe(true);
  });

  it("covers the documented recipe connections", () => {
    const recipeInputs = neighboursOf("RECIPE_COMPONENT").map((neighbour) => neighbour.entity.id);
    expect(recipeInputs).toContain("RECIPE_VERSION");
    expect(recipeInputs).toContain("STOCK_ITEM");
    expect(neighboursOf("RECIPE_VERSION").map((neighbour) => neighbour.entity.id)).toContain("PRODUCT");
  });

  it("draws every relationship except self-loops", () => {
    expect(ENTITY_RELATIONSHIPS.length).toBe(67);
    expect(DRAWABLE_RELATIONSHIPS.length).toBe(66);
    expect(DRAWABLE_RELATIONSHIPS.every((relationship) => relationship.source !== relationship.target)).toBe(true);
  });

  it("counts both ends of each drawable relationship", () => {
    const counts = connectionCounts();
    expect([...counts.values()].reduce((total, count) => total + count, 0)).toBe(132);
    expect(Math.max(...counts.values())).toBeGreaterThan(5);
  });
});
