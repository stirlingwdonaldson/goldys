package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.util.UUID;

public record AssignmentView(
    String productNameKey,
    UUID categoryId,
    String categoryName,
    String groupName,
    BigDecimal confidence,
    String source,
    String status) {}
