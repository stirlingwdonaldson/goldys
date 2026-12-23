package com.goldys.platform.connectors.ctb;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.CanonicalProductSalesIngest;
import com.goldys.platform.canonical.CanonicalWastageIngest;
import com.goldys.platform.canonical.CtbRevenueCapture;
import com.goldys.platform.canonical.ProductMappingIngest;
import com.goldys.platform.canonical.SaleRecipeLinkIngest;
import com.goldys.platform.canonical.SaleRecipeLinkInput;
import com.goldys.platform.canonical.SourceProductInput;
import com.goldys.platform.canonical.SourceProductSaleFactIngest;
import com.goldys.platform.canonical.SourceProductSaleFactInput;
import com.goldys.platform.canonical.WastageInput;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.FetchedPayload;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class CtbConnector implements SourceConnector {
  private static final Logger log = LoggerFactory.getLogger(CtbConnector.class);
  private static final int PAGE_SIZE = 200;
  private static final int MAX_PAGES = 250;
  private static final ObjectMapper MAPPER = new ObjectMapper();

  static final int RECENT_WASTAGE_RECORDS = 60;

  private final CtbClient client;
  private final String email;
  private final String password;
  private final CtbRevenueParser parser;
  private final CanonicalDailySalesIngest canonical;
  private final CtbSaleItemParser saleItemParser;
  private final CanonicalProductSalesIngest productSales;
  private final CtbSaleRecipeLinkParser saleRecipeLinkParser;
  private final SaleRecipeLinkIngest saleRecipeLinkIngest;
  private final ProductMappingIngest productMapping;
  private final SourceProductSaleFactIngest sourceSaleFact;
  private final CtbStocktakeRefresh stocktakes;
  private final CtbStockOrderRefresh stockOrders;
  private final CtbWastageParser wastageParser;
  private final CanonicalWastageIngest wastageIngest;
  private final VenueClock venueClock;
  private CtbRecipeRefresh recipeRefresh;
  private CtbStockVarianceRefresh stockVariance;

  public CtbConnector(
      CtbClient client,
      String email,
      String password,
      CtbRevenueParser parser,
      CanonicalDailySalesIngest canonical,
      CtbSaleItemParser saleItemParser,
      CanonicalProductSalesIngest productSales,
      CtbSaleRecipeLinkParser saleRecipeLinkParser,
      SaleRecipeLinkIngest saleRecipeLinkIngest,
      ProductMappingIngest productMapping,
      SourceProductSaleFactIngest sourceSaleFact,
      CtbWastageParser wastageParser,
      CanonicalWastageIngest wastageIngest,
      VenueClock venueClock,
      CtbStocktakeRefresh stocktakes,
      CtbStockOrderRefresh stockOrders) {
    this.stocktakes = stocktakes;
    this.stockOrders = stockOrders;
    this.client = client;
    this.email = email;
    this.password = password;
    this.parser = parser;
    this.canonical = canonical;
    this.saleItemParser = saleItemParser;
    this.productSales = productSales;
    this.saleRecipeLinkParser = saleRecipeLinkParser;
    this.saleRecipeLinkIngest = saleRecipeLinkIngest;
    this.productMapping = productMapping;
    this.sourceSaleFact = sourceSaleFact;
    this.wastageParser = wastageParser;
    this.wastageIngest = wastageIngest;
    this.venueClock = venueClock;
  }

  @org.springframework.beans.factory.annotation.Autowired(required = false)
  void setRecipeRefresh(CtbRecipeRefresh recipeRefresh) {
    this.recipeRefresh = recipeRefresh;
  }

  @org.springframework.beans.factory.annotation.Autowired(required = false)
  void setStockVariance(CtbStockVarianceRefresh stockVariance) {
    this.stockVariance = stockVariance;
  }

  @Override
  public String sourceSystem() {
    return "CTB";
  }

  @Override
  public String connectorName() {
    return "ctb-revenue";
  }

  @Override
  public void fetch(String watermark, IngestionSink sink) {
    client.login(email, password);

    Map<String, ConnectorFetchException> failures = new LinkedHashMap<>();

    pull("daily-sales", failures, () -> pullRevenue(watermark, sink));
    pullSaleItems(watermark, sink, failures);

    pull(
        "ctb-invoices-ajax",
        failures,
        () -> pullRaw("ctb-invoices-ajax", client::searchInvoices, sink));
    pull("ctb-sale-recipe-links", failures, () -> pullSaleRecipeLinks(sink));
    if (recipeRefresh == null)
      pull("ctb-recipes", failures, () -> pullSingle("ctb-recipes", client::getAllRecipes, sink));
    pull("ctb-stocks", failures, () -> pullRaw("ctb-stocks", client::searchStocks, sink));
    pull(
        "ctb-suppliers",
        failures,
        () -> pullSingle("ctb-suppliers", client::getAllSuppliers, sink));
    pull("ctb-stocktakes", failures, () -> stocktakes.fetch(client, sink));
    if (stockVariance != null)
      pull(CtbStockVarianceRefresh.FETCHER, failures, () -> stockVariance.fetch(client, sink));
    pull("ctb-wastage", failures, () -> pullWastage(sink, failures));
    pull("ctb-stock-orders", failures, () -> stockOrders.fetch(client, sink));
    pull("ctb-statements", failures, () -> pullStatements(sink));
    pull("ctb-reference-data", failures, () -> pullReferenceData(sink));

    if (recipeRefresh != null) {
      pull("ctb-recipe-refresh", failures, () -> recipeRefresh.fetch(client, sink));
    }

    if (!failures.isEmpty()) {
      throw aggregate(failures);
    }
  }

  private static void pull(
      String dataset, Map<String, ConnectorFetchException> failures, Runnable attempt) {
    try {
      attempt.run();
    } catch (ConnectorFetchException e) {
      log.warn("CTB dataset {} failed; inspect the ingestion run diagnostics", dataset);
      failures.put(dataset, e);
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
        failures.size() == 1 ? first : null,
        failures.values().stream().flatMap(f -> f.retainedRawIds().stream()).distinct().toList(),
        scopes);
  }

  private void pullRevenue(String watermark, IngestionSink sink) {
    LocalDate since = watermark == null || watermark.isBlank() ? null : LocalDate.parse(watermark);

    int start = 0;
    int pages = 0;
    int total = -1;
    int received = 0;
    UUID lastRaw = null;
    var revenueIds = new HashSet<Long>();
    List<CtbRevenueCapture.Page> captured = new ArrayList<>();

    while (pages < MAX_PAGES) {
      CtbClient.CtbPage page = client.searchRevenues(start, PAGE_SIZE);
      UUID rawId = page.persist(sink, "ctb-revenue", null);

      List<CtbRevenue> revenues;
      try {
        revenues = parser.parse(page.bytes());
      } catch (RuntimeException failure) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "Invalid CTB revenue evidence; raw record " + rawId,
            null,
            List.of(rawId));
      }
      int advertised = page.totalCount();
      if (advertised < 0
          || (total >= 0 && advertised != total)
          || revenues.size() != Math.min(PAGE_SIZE, advertised - received))
        throw incompleteRevenue(rawId);
      total = advertised;
      received += revenues.size();
      lastRaw = rawId;
      for (CtbRevenue revenue : revenues) {
        if (!revenueIds.add(revenue.revenueId())) throw incompleteRevenue(rawId);
      }
      captured.add(
          new CtbRevenueCapture.Page(
              rawId,
              revenues.stream()
                  .map(
                      revenue ->
                          new CtbRevenueCapture.Row(
                              revenue.revenueId(),
                              revenue.revenueDate(),
                              revenue.totalSales(),
                              revenue.gstTotal(),
                              revenue.kitchenRevenueTotal()))
                  .toList()));

      pages++;
      if (received == total) {
        break;
      }
      start += PAGE_SIZE;
    }

    if (received != total) throw incompleteRevenue(lastRaw);

    canonical.publishCtbRevenue(new CtbRevenueCapture(captured, since));
  }

  private static ConnectorFetchException incompleteRevenue(UUID raw) {
    return new ConnectorFetchException(
        "CONNECTOR_TRUNCATED",
        "CTB revenue population changed or is incomplete; raw record " + raw,
        null,
        List.of(raw));
  }

  private void pullSaleItems(
      String watermark, IngestionSink sink, Map<String, ConnectorFetchException> failures) {
    LocalDate to = watermarkDate(watermark);
    LocalDate from = to.minusDays(90);
    for (LocalDate day = from; !day.isAfter(to); day = day.plusDays(1)) {
      LocalDate requestedDay = day;
      pull("sale-items:" + day, failures, () -> pullSaleItemsForDay(requestedDay, sink));
    }
  }

  private void pullSaleItemsForDay(LocalDate day, IngestionSink sink) {
    int start = 0;
    int pages = 0;
    int total = -1;
    List<SaleItemPage> captured = new ArrayList<>();
    UUID lastRawId = null;
    while (pages < MAX_PAGES) {
      CtbClient.CtbPage page =
          client.searchSaleItems(day.toString(), day.toString(), start, PAGE_SIZE);
      UUID rawId = page.persist(sink, "ctb-revenue", "sale-items:" + day);
      List<CtbSaleItem> items =
          CtbEvidenceParsing.parse(rawId, () -> saleItemParser.parse(page.bytes()));
      writeRaw(
          MAPPER
              .valueToTree(
                  Map.of(
                      "endpoint", "Sale/SearchSaleItemsByDateRange",
                      "fromDate", day.toString(),
                      "toDate", day.toString(),
                      "searchType", CtbClient.SALE_ITEMS_SEARCH_TYPE,
                      "start", start,
                      "limit", PAGE_SIZE,
                      "responseRawId", rawId.toString(),
                      "returnedRows", items.size(),
                      "totalCount", page.totalCount()))
              .toString(),
          "ctb-sale-items-request",
          "sale-items:" + day,
          sink);
      if (page.totalCount() < 0 || (total >= 0 && total != page.totalCount()))
        throw new ConnectorFetchException(
            "CONNECTOR_TRUNCATED", "Sale-item total changed within the fetched day");
      total = page.totalCount();
      if (items.size() != Math.min(PAGE_SIZE, total - start))
        throw new ConnectorFetchException(
            "CONNECTOR_TRUNCATED", "Sale-item returned count differs from the advertised page");
      captured.add(new SaleItemPage(items, rawId));
      lastRawId = rawId;
      pages++;
      if (start + PAGE_SIZE >= total) break;
      start += PAGE_SIZE;
    }
    throwIfTruncated("sale-items for " + day, pages, total);

    CtbProductSalesBatch batch = new CtbProductSalesBatch(day);
    for (SaleItemPage page : captured)
      for (CtbSaleItem item : page.items()) batch.add(item, page.rawId());
    List<SourceProductSaleFactInput> facts = batch.sourceFacts();
    if (batch.rowCount() != total)
      throw new ConnectorFetchException(
          "CONNECTOR_TRUNCATED", "Sale-item pages repeat observations; report is incomplete");
    if (batch.rowCount() > facts.size())
      log.info(
          "CTB sale-items {} retained {} uncoded free modifiers in raw evidence",
          day,
          batch.rowCount() - facts.size());
    if (!facts.isEmpty()) {
      if (facts.stream().allMatch(f -> f.sourceRecordRef().startsWith("ctb-row:")))
        sourceSaleFact.recordReport(facts, lastRawId);
      else sourceSaleFact.recordAll(facts);
      for (SourceProductSaleFactInput fact : facts)
        productMapping.mapSourceProduct(
            new SourceProductInput(
                "CTB", fact.stockCode(), null, fact.productName(), null, null, fact.rawRecordId()));
    }
    productSales.recordAll(batch.totals());
  }

  private void pullSaleRecipeLinks(IngestionSink sink) {
    List<SaleRecipeLinkInput> all = new ArrayList<>();
    int start = 0;
    int pages = 0;
    int total = -1;
    var identities = new HashSet<Integer>();
    Map<Integer, List<String>> unlinked = new HashMap<>();
    while (pages < MAX_PAGES) {
      CtbClient.CtbPage page = client.searchDistinctSaleItemsForLinking(start, PAGE_SIZE);
      UUID rawId = page.persist(sink, "ctb-sale-recipe-links", null);
      List<SaleRecipeLinkInput> links = saleRecipeLinkParser.parse(page.bytes(), rawId);
      int advertised = page.totalCount();
      if (advertised < 0
          || (total >= 0 && advertised != total)
          || links.size() != Math.min(PAGE_SIZE, advertised - start)
          || links.stream()
              .anyMatch(
                  link ->
                      link.saleItemRecipeId() > 0
                          ? !identities.add(link.saleItemRecipeId())
                          : conflictingUnlinked(unlinked, link))) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "Incomplete or inconsistent CTB sale-recipe links; raw record " + rawId,
            null,
            List.of(rawId));
      }
      all.addAll(links);
      total = advertised;
      pages++;
      if (start + PAGE_SIZE >= total) {
        break;
      }
      start += PAGE_SIZE;
    }
    throwIfTruncated("ctb-sale-recipe-links", pages, total);
    saleRecipeLinkIngest.recordAll(
        all.stream().filter(link -> link.saleItemRecipeId() > 0).toList());
    for (SaleRecipeLinkInput link : all) {
      if (link.saleItemStockCode() != null && !link.saleItemStockCode().isBlank()) {
        productMapping.mapSourceProduct(
            new SourceProductInput(
                "CTB",
                link.saleItemStockCode(),
                null,
                link.saleItemStockDescription(),
                null,
                null,
                link.rawRecordId()));
      }
    }
  }

  private static boolean conflictingUnlinked(
      Map<Integer, List<String>> seen, SaleRecipeLinkInput link) {
    var observed = Arrays.asList(link.saleItemStockCode(), link.saleItemStockDescription());
    var prior = seen.putIfAbsent(link.saleItemRecipeId(), observed);
    return prior != null && !prior.equals(observed);
  }

  private void pullWastage(IngestionSink sink, Map<String, ConnectorFetchException> failures) {
    List<Integer> ids = new ArrayList<>();
    int start = 0;
    int pages = 0;
    int total = -1;
    while (pages < MAX_PAGES) {
      CtbClient.CtbPage page = client.searchWastageRecords(start, PAGE_SIZE);
      page.persist(sink, "ctb-wastage", null);
      JsonNode data = CtbWastageParser.data(page.bytes());
      validateWastePage(page, data.size(), start, total);
      List<Integer> pageIds = new ArrayList<>();
      for (JsonNode row : data)
        pageIds.add(CtbWastageParser.requiredInt(row.get("wastageRecordId"), "wastageRecordId"));
      if (pageIds.size() != data.size() || pageIds.stream().anyMatch(id -> id <= 0))
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH", "Invalid wastage header identity");
      ids.addAll(pageIds);
      total = page.totalCount();
      pages++;
      if (start + PAGE_SIZE >= total) {
        break;
      }
      start += PAGE_SIZE;
    }
    throwIfTruncated("ctb-wastage", pages, total);

    if (ids.stream().distinct().count() != ids.size())
      throw new ConnectorFetchException(
          "CONNECTOR_TRUNCATED", "Wastage headers repeat identities; population is incomplete");

    List<Integer> recent =
        ids.stream()
            .distinct()
            .sorted(Comparator.reverseOrder())
            .limit(RECENT_WASTAGE_RECORDS)
            .toList();
    for (int id : recent) {
      pull("ctb-wastage-detail#" + id, failures, () -> pullWastageDetail(id, sink));
    }
  }

  private void pullWastageDetail(int wastageRecordId, IngestionSink sink) {
    List<WastePage> captured = new ArrayList<>();
    int start = 0;
    int pages = 0;
    int total = -1;
    while (pages < MAX_PAGES) {
      CtbClient.CtbPage page = client.getWastageRecordDetail(wastageRecordId, start, PAGE_SIZE);
      UUID rawId = page.persist(sink, "ctb-wastage-detail", "wastage:" + wastageRecordId);
      JsonNode data = CtbWastageParser.data(page.bytes());
      validateWastePage(page, data.size(), start, total);
      captured.add(new WastePage(data, rawId));
      total = page.totalCount();
      pages++;
      if (start + PAGE_SIZE >= total) {
        break;
      }
      start += PAGE_SIZE;
    }
    throwIfTruncated("ctb-wastage-detail for " + wastageRecordId, pages, total);
    Map<Integer, JsonNode> observations = new LinkedHashMap<>();
    List<WastageInput> lines = new ArrayList<>();
    for (WastePage page : captured) {
      for (JsonNode row : page.data()) {
        List<WastageInput> parsed =
            wastageParser.parse(
                MAPPER
                    .createObjectNode()
                    .set("data", MAPPER.createArrayNode().add(row))
                    .toString()
                    .getBytes(StandardCharsets.UTF_8),
                page.rawId());
        WastageInput line = parsed.getFirst();
        if (line.wastageRecordId() != wastageRecordId || line.lineId() <= 0)
          throw new ConnectorFetchException(
              "CONNECTOR_SCHEMA_MISMATCH",
              "Wastage detail identity differs from its requested parent");
        JsonNode previous = observations.putIfAbsent(line.lineId(), row);
        if (previous != null && !previous.equals(row))
          throw new ConnectorFetchException(
              "CONNECTOR_SCHEMA_MISMATCH",
              "Conflicting observations for one wastage detail identity");
        if (previous == null) lines.add(line);
      }
    }
    wastageIngest.publishParent(
        wastageRecordId, lines, captured.stream().map(WastePage::rawId).toList());
  }

  private static void validateWastePage(CtbClient.CtbPage page, int rows, int start, int total) {
    if (page.totalCount() < 0
        || (total >= 0 && total != page.totalCount())
        || rows != Math.min(PAGE_SIZE, page.totalCount() - start))
      throw new ConnectorFetchException(
          "CONNECTOR_TRUNCATED", "Wastage page differs from its advertised population");
  }

  private record WastePage(JsonNode data, UUID rawId) {}

  private void pullStatements(IngestionSink sink) {
    LocalDate end = venueClock.today();
    LocalDate start = end.minusMonths(12);
    pullSingle(
        "ctb-statements", () -> client.getStatements(start.toString(), end.toString()), sink);
  }

  private void pullReferenceData(IngestionSink sink) {
    pullSingle("ctb-reference-data", client::getAllDepartments, sink);
    pullSingle("ctb-reference-data", client::getAllActivities, sink);
    pullSingle("ctb-reference-data", client::getAllStockCategories, sink);
    pullSingle("ctb-reference-data", client::getAllUoms, sink);
    pullSingle("ctb-reference-data", client::getAllSupplierMeasurements, sink);
    pullSingle("ctb-reference-data", client::getAllMeasurementConversions, sink);
  }

  private void pullRaw(
      String fetcherIdentity,
      BiFunction<Integer, Integer, CtbClient.CtbPage> pageFn,
      IngestionSink sink) {
    int start = 0;
    int pages = 0;
    int total = -1;
    while (pages < MAX_PAGES) {
      CtbClient.CtbPage page = pageFn.apply(start, PAGE_SIZE);
      page.persist(sink, fetcherIdentity, null);
      total = page.totalCount();
      pages++;
      if (start + PAGE_SIZE >= total) {
        break;
      }
      start += PAGE_SIZE;
    }

    throwIfTruncated(fetcherIdentity, pages, total);
  }

  private void pullSingle(
      String fetcherIdentity, Supplier<CtbClient.CtbPage> pageFn, IngestionSink sink) {
    pageFn.get().persist(sink, fetcherIdentity, null);
  }

  private static void throwIfTruncated(String dataset, int pages, int total) {
    if (pages >= MAX_PAGES && (long) pages * PAGE_SIZE < total) {
      throw new ConnectorFetchException(
          "CONNECTOR_TRUNCATED",
          dataset + " truncated after " + MAX_PAGES + " pages (" + total + " rows reported)");
    }
  }

  private UUID writeRaw(String json, String fetcherIdentity, IngestionSink sink) {
    return writeRaw(json, fetcherIdentity, null, sink);
  }

  private UUID writeRaw(
      String json, String fetcherIdentity, String sourceRecordRef, IngestionSink sink) {
    byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
    return sink.accept(
        new FetchedPayload(
            FetchMethod.API,
            "application/json",
            bytes,
            StandardCharsets.UTF_8.name(),
            fetcherIdentity,
            sourceRecordRef));
  }

  private LocalDate watermarkDate(String watermark) {
    if (watermark != null && !watermark.isBlank()) return LocalDate.parse(watermark);
    return venueClock.today();
  }

  private record SaleItemPage(List<CtbSaleItem> items, UUID rawId) {}
}
