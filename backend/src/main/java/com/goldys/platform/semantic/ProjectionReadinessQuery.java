package com.goldys.platform.semantic;

import java.time.LocalDate;

public interface ProjectionReadinessQuery {
  enum Kind {
    PAYMENTS,
    SALE_ITEMS,
    DELETED_SALES,
    RESERVATIONS,
    RECEIPT_EVIDENCE
  }

  void requirePublished(Kind kind, LocalDate from, LocalDate to);
}
