package com.goldys.platform.reporting;

public record GetRecipeCostingInput(int limit) implements ToolInput {
  public GetRecipeCostingInput {
    if (limit < 0) {
      throw new IllegalArgumentException("limit must be non-negative");
    }
  }
}
