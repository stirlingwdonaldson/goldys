package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CanonicalStockOrderIngest;
import com.goldys.platform.canonical.StockOrderInput;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.IngestionSink;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Component;

/**
 * Captures every stock-order header page raw, then publishes the complete header population.
 * Header-only: CTB exposes no order lines. A partial or shifting population publishes nothing; the
 * next scheduled pull re-fetches all orders.
 */
@Component
public class CtbStockOrderRefresh {
  private static final int PAGE_SIZE = 200;
  private static final int MAX_PAGES = 250;
  private final CtbStockOrderParser parser;
  private final CanonicalStockOrderIngest orders;

  public CtbStockOrderRefresh(CtbStockOrderParser parser, CanonicalStockOrderIngest orders) {
    this.parser = parser;
    this.orders = orders;
  }

  public void fetch(CtbClient client, IngestionSink sink) {
    Map<Integer, StockOrderInput> headers = new LinkedHashMap<>();
    List<UUID> captured = new ArrayList<>();
    int total = -1;
    for (int pageIndex = 0; pageIndex < MAX_PAGES; pageIndex++) {
      int start = pageIndex * PAGE_SIZE;
      var page = client.searchStockOrders(start, PAGE_SIZE);
      UUID raw = page.persist(sink, "ctb-stock-orders", null);
      captured.add(raw);
      var parsed = parser.parse(page.bytes(), raw);
      if (page.totalCount() < 0
          || (total >= 0 && total != page.totalCount())
          || parsed.size() != Math.max(0, Math.min(PAGE_SIZE, page.totalCount() - start)))
        throw incomplete(
            "Stock-order page count changed or differs from advertised population", captured);
      total = page.totalCount();
      for (var header : parsed)
        if (headers.putIfAbsent(header.stockOrderId(), header) != null)
          throw incomplete("Stock-order pages repeat a header", captured);
      if (start + PAGE_SIZE >= total) break;
    }
    if (headers.size() != total)
      throw incomplete("Stock-order header population is incomplete", captured);
    orders.recordAll(List.copyOf(headers.values()));
  }

  private static ConnectorFetchException incomplete(String message, List<UUID> captured) {
    return new ConnectorFetchException("CONNECTOR_TRUNCATED", message, null, List.copyOf(captured));
  }
}
