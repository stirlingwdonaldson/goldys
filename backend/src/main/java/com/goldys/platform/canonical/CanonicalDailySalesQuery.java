package com.goldys.platform.canonical;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

@Service
public class CanonicalDailySalesQuery {
  private final CanonicalDailySalesRepository repository;

  public CanonicalDailySalesQuery(CanonicalDailySalesRepository repository) {
    this.repository = repository;
  }

  public List<DailySalesView> currentDailySales() {
    return repository.findAllCurrent().stream().map(this::toView).toList();
  }

  public List<DailySalesView> currentDailySalesForDate(LocalDate date) {
    return repository.findCurrentByDate(date).stream().map(this::toView).toList();
  }

  public List<DailySalesView> currentDailySalesForDates(Collection<LocalDate> dates) {
    return repository.findCurrentByDates(dates).stream().map(this::toView).toList();
  }

  public List<DailySalesView> currentDailySalesBetween(LocalDate from, LocalDate to) {
    LocalDate lower = from != null ? from : LocalDate.of(1, 1, 1);
    LocalDate upper = to != null ? to : LocalDate.of(9999, 12, 31);
    return repository.findCurrentBetween(lower, upper).stream().map(this::toView).toList();
  }

  public Optional<LocalDate> latestTradingDate() {
    return repository.findLatestTradingDate();
  }

  public List<UUID> rawRecordIdsForDate(LocalDate date) {
    return repository.findCurrentByDate(date).stream()
        .map(CanonicalDailySales::rawRecordId)
        .toList();
  }

  private DailySalesView toView(CanonicalDailySales s) {
    return new DailySalesView(
        s.sourceSystem(),
        s.tradingDate(),
        s.totalSales(),
        s.gstTotal(),
        s.netTotal(),
        s.recordedAt());
  }
}
