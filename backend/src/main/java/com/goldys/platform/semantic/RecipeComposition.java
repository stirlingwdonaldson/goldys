package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.util.List;

public record RecipeComposition(
    RecipeDefinition definition,
    List<String> folderPath,
    List<RecipeOutletAllocation> outlets,
    BigDecimal sourceComponentTotal,
    BigDecimal calculatedTotal,
    BigDecimal difference,
    List<String> issues,
    boolean stale) {}
