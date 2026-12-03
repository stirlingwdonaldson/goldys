package com.goldys.platform.semantic.catalog;

record DerivedFormula(Operation operation, MetricId left, MetricId right) {
  enum Operation {
    RATIO,
    DIFFERENCE
  }
}
