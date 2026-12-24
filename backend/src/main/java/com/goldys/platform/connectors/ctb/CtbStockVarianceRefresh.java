package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CanonicalStockVarianceIngest;
import com.goldys.platform.canonical.StockVarianceInput;
import com.goldys.platform.canonical.StockVarianceInput.Line;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.semantic.StocktakeIntervalsQuery;
import com.goldys.platform.semantic.StocktakeIntervalsQuery.Interval;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

@Component
public class CtbStockVarianceRefresh {
  static final String FETCHER = "ctb-stock-variance";
  static final int PAGE_SIZE = 1000;
  static final int RECENT_DAYS = 35;
  private static final int MAX_PAGES = 10;
  private static final BigDecimal MAX_QUANTITY_DIFFERENCE = new BigDecimal("0.0001");
  private static final BigDecimal MAX_AMOUNT_DIFFERENCE = new BigDecimal("0.01");
  private static final BigDecimal MAX_TOTAL_DIFFERENCE = new BigDecimal("0.05");

  private final CtbStockVarianceParser parser;
  private final CanonicalStockVarianceIngest reports;
  private final StocktakeIntervalsQuery stocktakes;
  private final VenueClock clock;

  public CtbStockVarianceRefresh(
      CtbStockVarianceParser parser,
      CanonicalStockVarianceIngest reports,
      StocktakeIntervalsQuery stocktakes,
      VenueClock clock) {
    this.parser = parser;
    this.reports = reports;
    this.stocktakes = stocktakes;
    this.clock = clock;
  }

  public void fetch(CtbClient client, IngestionSink sink) {
    LocalDate today = clock.today();
    List<ConnectorFetchException> failures = new ArrayList<>();
    for (Interval interval : stocktakes.usableIntervals(today.minusDays(RECENT_DAYS), today)) {
      try {
        report(client, sink, interval);
      } catch (ConnectorFetchException e) {
        failures.add(
            new ConnectorFetchException(
                e.failureType(),
                interval.openingDate() + " to " + interval.closingDate() + ": " + e.getMessage(),
                e,
                e.retainedRawIds()));
      }
    }
    if (!failures.isEmpty())
      throw new ConnectorFetchException(
          failures.getFirst().failureType(),
          failures.stream()
              .map(ConnectorFetchException::getMessage)
              .collect(Collectors.joining("; ")),
          failures.getFirst(),
          failures.stream().flatMap(f -> f.retainedRawIds().stream()).distinct().toList());
  }

  private void report(CtbClient client, IngestionSink sink, Interval interval) {
    Map<Integer, Line> lines = new LinkedHashMap<>();
    List<UUID> captured = new ArrayList<>();
    BigDecimal summary = null;
    int total = -1;
    for (int pageIndex = 0; pageIndex < MAX_PAGES; pageIndex++) {
      int start = pageIndex * PAGE_SIZE;
      var page =
          client.getVarianceReport(
              interval.openingDate(), interval.closingDate(), start, PAGE_SIZE);
      UUID raw =
          page.persist(
              sink,
              FETCHER,
              "stock-variance:" + interval.openingDate() + ":" + interval.closingDate());
      captured.add(raw);
      var parsed = parser.parse(page.bytes(), raw);
      if (page.totalCount() < 0
          || (total >= 0 && total != page.totalCount())
          || parsed.lines().size() != Math.max(0, Math.min(PAGE_SIZE, page.totalCount() - start)))
        throw failure(
            "CONNECTOR_TRUNCATED",
            "Stock variance rows differ from the advertised count",
            captured);
      total = page.totalCount();
      summary = parsed.varianceTotal();
      for (Line line : parsed.lines())
        if (lines.putIfAbsent(line.stockSupplierId(), line) != null)
          throw failure("CONNECTOR_TRUNCATED", "Stock variance report repeats an item", captured);
      if (start + PAGE_SIZE >= total) break;
    }
    if (lines.size() != total)
      throw failure("CONNECTOR_TRUNCATED", "Stock variance report is incomplete", captured);
    if (!agrees(lines.values(), summary))
      throw failure(
          "CONNECTOR_SCHEMA_MISMATCH",
          "Stock variance rows do not agree with CTB's own sums",
          captured);
    if (lines.isEmpty()) return;
    reports.record(
        new StockVarianceInput(
            "CTB",
            interval.openingDate(),
            interval.closingDate(),
            summary,
            List.copyOf(lines.values()),
            captured.getFirst()));
  }

  static boolean agrees(java.util.Collection<Line> lines, BigDecimal summary) {
    for (Line line : lines) {
      if (differs(
              line.variance(),
              line.closingCount().subtract(line.expectedCount()),
              MAX_QUANTITY_DIFFERENCE)
          || differs(
              line.varianceAmount(),
              line.variance().multiply(line.unitCost()),
              MAX_AMOUNT_DIFFERENCE)) return false;
    }
    return !differs(
        summary,
        lines.stream().map(Line::varianceAmount).reduce(BigDecimal.ZERO, BigDecimal::add),
        MAX_TOTAL_DIFFERENCE);
  }

  private static boolean differs(BigDecimal reported, BigDecimal computed, BigDecimal tolerance) {
    return reported.subtract(computed).abs().compareTo(tolerance) > 0;
  }

  private static ConnectorFetchException failure(String type, String message, List<UUID> captured) {
    return new ConnectorFetchException(type, message, null, List.copyOf(captured));
  }
}
