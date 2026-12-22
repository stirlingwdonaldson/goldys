package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.*;
import com.goldys.platform.ingestion.port.*;
import java.time.LocalDate;
import java.util.*;
import org.springframework.stereotype.Component;

@Component
public class CtbStocktakeRefresh {
  private static final int PAGE_SIZE = 200;
  private static final int MAX_PAGES = 250;
  private final CtbStocktakeParser parser;
  private final CanonicalStockCountIngest counts;

  public CtbStocktakeRefresh(CtbStocktakeParser parser, CanonicalStockCountIngest counts) {
    this.parser = parser;
    this.counts = counts;
  }

  public void fetch(CtbClient client, IngestionSink sink) {
    fetchSince(client, sink, LocalDate.MIN);
  }

  void fetchSince(CtbClient client, IngestionSink sink, LocalDate since) {
    Map<Integer, StocktakeInput> stocktakes = new LinkedHashMap<>();
    int total = -1;
    for (int pageIndex = 0; pageIndex < MAX_PAGES; pageIndex++) {
      int start = pageIndex * PAGE_SIZE;
      var page = client.searchStocktakes(start, PAGE_SIZE);
      UUID raw = write(sink, page, "ctb-stocktakes", null);
      var parsed = parser.parseStocktakes(page.bytes(), raw);
      checkPage(page, total, start, parsed.size());
      total = page.totalCount();
      for (var header : parsed) {
        if (stocktakes.putIfAbsent(header.stocktakeId(), header) != null)
          throw new ConnectorFetchException(
              "CONNECTOR_TRUNCATED", "Stocktake pages repeat a header");
      }
      if (start + PAGE_SIZE >= total) break;
    }
    if (stocktakes.size() != total)
      throw new ConnectorFetchException(
          "CONNECTOR_TRUNCATED", "Stocktake header population is incomplete");
    List<ConnectorFetchException> failures = new ArrayList<>();
    for (var header : stocktakes.values()) {
      if (header.stocktakeDate().isBefore(since)) continue;
      try {
        detail(client, sink, header);
      } catch (ConnectorFetchException e) {
        failures.add(
            new ConnectorFetchException(
                e.failureType(),
                "stocktake:" + header.stocktakeId() + ": " + e.getMessage(),
                e,
                e.retainedRawIds()));
      }
    }
    if (!failures.isEmpty())
      throw new ConnectorFetchException(
          failures.getFirst().failureType(),
          failures.stream()
              .map(ConnectorFetchException::getMessage)
              .collect(java.util.stream.Collectors.joining("; ")),
          failures.getFirst(),
          failures.stream().flatMap(f -> f.retainedRawIds().stream()).distinct().toList());
  }

  private void detail(CtbClient client, IngestionSink sink, StocktakeInput header) {
    Map<Integer, CtbStocktakeParser.CountLine> lines = new LinkedHashMap<>();
    List<UUID> captured = new ArrayList<>();
    int received = 0;
    int total = -1;
    for (int pageIndex = 0; pageIndex < MAX_PAGES; pageIndex++) {
      int start = pageIndex * PAGE_SIZE;
      var page = client.getStocktakeDetail(header.stocktakeId(), start, PAGE_SIZE);
      UUID raw = write(sink, page, "ctb-stocktake-detail", "stocktake:" + header.stocktakeId());
      captured.add(raw);
      var parsed =
          parser.parseStocktakeLineOccurrences(
              page.bytes(), raw, header.stocktakeId(), header.stocktakeDate());
      checkPage(page, total, start, parsed.size());
      total = page.totalCount();
      received += parsed.size();
      for (var line : parsed) {
        var existing = lines.putIfAbsent(line.value().lineId(), line);
        if (existing != null && !existing.sourceText().equals(line.sourceText()))
          throw new ConnectorFetchException(
              "CONNECTOR_SCHEMA_MISMATCH",
              "Stocktake repeats a count identity with different contents");
      }
      if (start + PAGE_SIZE >= total) break;
    }
    if (received != total)
      throw new ConnectorFetchException(
          "CONNECTOR_TRUNCATED", "Stocktake detail population is incomplete");
    counts.publishStocktake(
        header,
        lines.values().stream().map(CtbStocktakeParser.CountLine::value).toList(),
        captured);
  }

  private static void checkPage(CtbClient.CtbPage page, int total, int start, int size) {
    if (page.totalCount() < 0
        || (total >= 0 && total != page.totalCount())
        || size != Math.min(PAGE_SIZE, page.totalCount() - start))
      throw new ConnectorFetchException(
          "CONNECTOR_TRUNCATED",
          "Stocktake page count changed or differs from advertised population");
  }

  private static UUID write(
      IngestionSink sink, CtbClient.CtbPage page, String fetcher, String ref) {
    return page.persist(sink, fetcher, ref);
  }
}
