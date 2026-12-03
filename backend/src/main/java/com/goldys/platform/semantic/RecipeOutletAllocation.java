package com.goldys.platform.semantic;

public record RecipeOutletAllocation(
    String entityType, int entityId, int outletId, boolean deallocated) {}
