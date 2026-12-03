package com.goldys.platform.canonical;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record CtbRevenueCapture(List<Page> pages, LocalDate since) {
  public CtbRevenueCapture {
    pages = List.copyOf(pages);
  }

  public record Page(UUID rawId, List<Row> rows) {
    public Page {
      rows = List.copyOf(rows);
    }
  }

  public record Row(
      long revenueId, LocalDate date, BigDecimal total, BigDecimal gst, BigDecimal net) {}
}
