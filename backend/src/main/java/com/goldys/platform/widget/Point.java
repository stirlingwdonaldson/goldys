package com.goldys.platform.widget;

import java.math.BigDecimal;
import java.util.Objects;

public record Point(String x, BigDecimal y) {
  public Point {
    Objects.requireNonNull(x, "x");
  }
}
