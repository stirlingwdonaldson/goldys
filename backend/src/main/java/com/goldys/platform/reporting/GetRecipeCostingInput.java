package com.goldys.platform.reporting;

public record GetRecipeCostingInput(int limit) implements ToolInput {
  public GetRecipeCostingInput {
    if (limit < 0 || limit > 500) {
      throw new IllegalArgumentException("limit must be between 0 and 500");
    }
    if (limit == 0) limit = 50;
  }
}
