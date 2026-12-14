package com.goldys.platform.reconciliation;

import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.IngestionDayActivity;
import com.goldys.platform.semantic.InventoryMetric;
import com.goldys.platform.semantic.InventoryMetricsQuery;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class ResolvedInventoryQuery implements InventoryMetricsQuery {
  static final String CTB_REVENUE_CONNECTOR = "ctb-revenue";
  static final String CTB_INVOICE_DATASET_IN_REVENUE_RUN = "ctb-invoices-ajax";

  private final ResolvedInventoryDayRepository repository;
  private final IngestionDayActivity ingestion;
  private final VenueClock clock;

  public ResolvedInventoryQuery(
      ResolvedInventoryDayRepository repository, IngestionDayActivity ingestion, VenueClock clock) {
    this.repository = repository;
    this.ingestion = ingestion;
    this.clock = clock;
  }

  @Override
  public Optional<LocalDate> purchasesRecordedThrough() {
    return ingestion
        .lastCleanDatasetPull("CTB", CTB_REVENUE_CONNECTOR, CTB_INVOICE_DATASET_IN_REVENUE_RUN)
        .map(at -> at.atZone(clock.zone()).toLocalDate());
  }

  @Override
  public List<InventoryMetric> dailyInventory(LocalDate from, LocalDate to) {
    return rows(from, to).stream().map(this::toMetric).toList();
  }

  @Override
  public BigDecimal purchases(LocalDate from, LocalDate to) {
    BigDecimal total = BigDecimal.ZERO;
    for (ResolvedInventoryDay r : rows(from, to)) {
      if (r.purchases() != null) {
        total = total.add(r.purchases());
      }
    }
    return total;
  }

  @Override
  public BigDecimal wastage(LocalDate from, LocalDate to) {
    BigDecimal total = BigDecimal.ZERO;
    boolean any = false;
    for (ResolvedInventoryDay r : rows(from, to)) {
      if (r.wastage() != null) {
        total = total.add(r.wastage());
        any = true;
      }
    }
    return any ? total : null;
  }

  private List<ResolvedInventoryDay> rows(LocalDate from, LocalDate to) {
    return repository.findByTradingDateBetweenOrderByTradingDateAsc(from, to);
  }

  private InventoryMetric toMetric(ResolvedInventoryDay r) {
    return new InventoryMetric(
        r.tradingDate(),
        r.purchases(),
        r.wastage(),
        r.stockOnHand(),
        r.authoritativeSource(),
        r.hasConflict());
  }
}
