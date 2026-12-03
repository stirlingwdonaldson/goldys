package com.goldys.platform.connectors.opentable;

import java.math.BigDecimal;

public record OpenTableMenuItem(String invariantId, String itemId, String name, BigDecimal price) {}
