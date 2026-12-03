package com.goldys.platform.semantic;

import java.time.Instant;
import java.util.List;

public record RecipeCatalog(
    List<RecipeFolder> folders, List<RecipeOutletAllocation> allocations, Instant observedAt) {
  public RecipeCatalog {
    folders = List.copyOf(folders);
    allocations = List.copyOf(allocations);
  }
}
