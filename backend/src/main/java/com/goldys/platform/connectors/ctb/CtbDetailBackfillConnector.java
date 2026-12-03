package com.goldys.platform.connectors.ctb;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;
import java.io.IOException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class CtbDetailBackfillConnector implements SourceConnector {
  private static final Logger log = LoggerFactory.getLogger(CtbDetailBackfillConnector.class);
  private static final ObjectMapper MAPPER = new ObjectMapper();
  private static final int HEADER_PAGE_SIZE = 200;
  private static final int DETAIL_PAGE_SIZE = 1000;
  private static final int MAX_PAGES = 250;
  private static final long INTER_REQUEST_DELAY_MS = 250;

  private final CtbClient client;
  private final String email;
  private final String password;

  public CtbDetailBackfillConnector(CtbClient client, String email, String password) {
    this.client = client;
    this.email = email;
    this.password = password;
  }

  @Override
  public String sourceSystem() {
    return "CTB";
  }

  @Override
  public String connectorName() {
    return "ctb-detail-backfill";
  }

  @Override
  public void fetch(String watermark, IngestionSink sink) {
    client.login(email, password);

    Map<String, ConnectorFetchException> failures = new LinkedHashMap<>();

    List<Integer> stocktakeIds =
        collectIds("stocktake-headers", failures, () -> stocktakeIds(sink));
    List<Integer> wastageIds = collectIds("wastage-headers", failures, () -> wastageIds(sink));
    List<Integer> recipeIds = collectIds("recipe-headers", failures, () -> recipeIds(sink));

    for (int id : stocktakeIds) {
      pull("ctb-stocktake-detail#" + id, failures, () -> pullStocktakeDetail(id, sink));
      politeDelay();
    }
    for (int id : wastageIds) {
      pull("ctb-wastage-detail#" + id, failures, () -> pullWastageDetail(id, sink));
      politeDelay();
    }
    for (int id : recipeIds) {
      pull("ctb-recipe-ingredients#" + id, failures, () -> pullRecipeIngredients(id, sink));
      politeDelay();
    }
    if (!recipeIds.isEmpty()) {
      pull("ctb-recipe-cost", failures, () -> pullRecipeCost(recipeIds, sink));
    }

    if (!failures.isEmpty()) {
      throw aggregate(failures);
    }
  }

  private static void pull(
      String key, Map<String, ConnectorFetchException> failures, Runnable attempt) {
    try {
      attempt.run();
    } catch (ConnectorFetchException e) {
      log.warn("CTB detail backfill {} failed; inspect the ingestion run diagnostics", key);
      failures.put(key, e);
    }
  }

  private static List<Integer> collectIds(
      String key, Map<String, ConnectorFetchException> failures, Supplier<List<Integer>> ids) {
    try {
      return ids.get();
    } catch (ConnectorFetchException e) {
      log.warn("CTB detail backfill {} failed; inspect the ingestion run diagnostics", key);
      failures.put(key, e);
      return List.of();
    }
  }

  static ConnectorFetchException aggregate(Map<String, ConnectorFetchException> failures) {
    var first = failures.values().iterator().next();
    var scopes =
        failures.entrySet().stream()
            .flatMap(
                entry ->
                    entry.getValue().failureScopes().isEmpty()
                        ? java.util.stream.Stream.of(
                            new com.goldys.platform.ingestion.port.ConnectorFailureScope(
                                entry.getKey(),
                                entry.getValue().failureType(),
                                entry.getValue().retainedRawIds()))
                        : entry.getValue().failureScopes().stream())
            .toList();
    return new ConnectorFetchException(
        first.failureType(),
        "CTB datasets failed: " + scopes,
        null,
        failures.values().stream().flatMap(f -> f.retainedRawIds().stream()).distinct().toList(),
        scopes);
  }

  private List<Integer> stocktakeIds(IngestionSink sink) {
    return pages(
        sink, "ctb-stocktakes", null, HEADER_PAGE_SIZE, client::searchStocktakes, "stocktakeId");
  }

  private List<Integer> wastageIds(IngestionSink sink) {
    return pages(
        sink,
        "ctb-wastage",
        null,
        HEADER_PAGE_SIZE,
        client::searchWastageRecords,
        "wastageRecordId");
  }

  private List<Integer> recipeIds(IngestionSink sink) {
    var page = client.getAllRecipes();
    var raw = page.persist(sink, "ctb-recipes", null);
    return ids(page.bytes(), "recipeId", raw);
  }

  private void pullStocktakeDetail(int id, IngestionSink sink) {
    pages(
        sink,
        "ctb-stocktake-detail",
        "stocktake:" + id,
        DETAIL_PAGE_SIZE,
        (start, size) -> client.getStocktakeDetail(id, start, size),
        null);
  }

  private void pullWastageDetail(int id, IngestionSink sink) {
    pages(
        sink,
        "ctb-wastage-detail",
        "wastage:" + id,
        DETAIL_PAGE_SIZE,
        (start, size) -> client.getWastageRecordDetail(id, start, size),
        null);
  }

  private static List<Integer> pages(
      IngestionSink sink,
      String fetcher,
      String ref,
      int size,
      java.util.function.BiFunction<Integer, Integer, CtbClient.CtbPage> fetch,
      String idField) {
    List<Integer> ids = new ArrayList<>();
    int expected = -1;
    int received = 0;
    java.util.UUID raw = null;
    for (int index = 0; index < MAX_PAGES; index++) {
      var page = fetch.apply(index * size, size);
      raw = page.persist(sink, fetcher, ref);
      JsonNode data = rows(page.bytes(), raw);
      int total = page.totalCount();
      if (total < 0
          || (expected >= 0 && total != expected)
          || data.size() != Math.min(size, total - received)) throw truncated(raw);
      expected = total;
      received += data.size();
      if (idField != null) {
        ids.addAll(ids(page.bytes(), idField, raw));
        if (new java.util.HashSet<>(ids).size() != ids.size()) throw truncated(raw);
      }
      if (received == total) return ids;
    }
    throw truncated(raw);
  }

  private static ConnectorFetchException truncated(java.util.UUID raw) {
    return new ConnectorFetchException(
        "CONNECTOR_TRUNCATED",
        "CTB backfill page population changed or is incomplete; raw record " + raw,
        null,
        List.of(raw));
  }

  private static JsonNode rows(byte[] bytes, java.util.UUID raw) {
    try {
      JsonNode root = MAPPER.readTree(bytes);
      JsonNode data = root == null ? null : root.get("data");
      if (data == null || !data.isArray()) throw new IllegalArgumentException();
      return data;
    } catch (IOException | RuntimeException failure) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH",
          "Invalid CTB backfill data; raw record " + raw,
          null,
          List.of(raw));
    }
  }

  private static List<Integer> ids(byte[] bytes, String field, java.util.UUID raw) {
    List<Integer> ids = new ArrayList<>();
    for (JsonNode row : rows(bytes, raw)) {
      JsonNode id = row.get(field);
      if (id == null || !id.isIntegralNumber() || !id.canConvertToInt() || id.intValue() <= 0)
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "Invalid CTB backfill identity; raw record " + raw,
            null,
            List.of(raw));
      ids.add(id.intValue());
    }
    if (new java.util.HashSet<>(ids).size() != ids.size()) throw truncated(raw);
    return ids;
  }

  private void pullRecipeIngredients(int recipeId, IngestionSink sink) {
    client
        .getIngredientsIncludingSubRecipeIngredients(recipeId)
        .persist(sink, "ctb-recipe-ingredients", "recipe:" + recipeId);
  }

  private void pullRecipeCost(List<Integer> recipeIds, IngestionSink sink) {
    client
        .getSelectedRecipeFullRecords(jsonArray(recipeIds))
        .persist(sink, "ctb-recipe-cost", null);
  }

  private static String jsonArray(List<Integer> ids) {
    try {
      return MAPPER.writeValueAsString(ids);
    } catch (JsonProcessingException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "Failed to encode recipe ids", e);
    }
  }

  private static void politeDelay() {
    try {
      Thread.sleep(INTER_REQUEST_DELAY_MS);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new ConnectorFetchException(
          "CONNECTOR_FETCH_FAILED", "Interrupted during backfill delay", e);
    }
  }
}
