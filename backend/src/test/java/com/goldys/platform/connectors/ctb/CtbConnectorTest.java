package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.CanonicalProductSalesIngest;
import com.goldys.platform.canonical.CanonicalWastageIngest;
import com.goldys.platform.canonical.ProductMappingIngest;
import com.goldys.platform.canonical.SaleRecipeLinkIngest;
import com.goldys.platform.canonical.SaleRecipeLinkInput;
import com.goldys.platform.canonical.SourceProductSaleFactIngest;
import com.goldys.platform.canonical.WastageInput;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.FetchedPayload;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class CtbConnectorTest {
  @Test
  void datasetFailureLogsNeverIncludeParserPayloadOrNestedExceptionMessages() {
    var client = emptyClient();
    when(client.searchRevenues(anyInt(), anyInt()))
        .thenThrow(
            new ConnectorFetchException(
                "CONNECTOR_SCHEMA_MISMATCH",
                "PRIVATE_MARKER arbitrary text",
                new IllegalArgumentException("token=PRIVATE_MARKER")));
    var logger =
        (ch.qos.logback.classic.Logger) org.slf4j.LoggerFactory.getLogger(CtbConnector.class);
    var logs =
        new ch.qos.logback.core.read.ListAppender<ch.qos.logback.classic.spi.ILoggingEvent>();
    logs.start();
    logger.addAppender(logs);
    try {
      assertThatThrownBy(
              () ->
                  connector(client, emptyRevenueParser(), emptySaleItemParser())
                      .fetch(null, payload -> UUID.randomUUID()))
          .isInstanceOf(ConnectorFetchException.class);
      assertThat(logs.list).isNotEmpty();
      for (var event : logs.list) {
        assertThat(event.getFormattedMessage()).doesNotContain("PRIVATE_MARKER", "arbitrary text");
        assertThat(event.getThrowableProxy()).isNull();
      }
    } finally {
      logger.detachAppender(logs);
      logs.stop();
    }
  }

  @Test
  void capturesBothRealPagesAndRecoversCodedProductsDespiteFreeModifier() throws Exception {
    var client = emptyClient();
    String first = evidencePage(1), second = evidencePage(2);
    when(client.searchSaleItems("2026-09-05", "2026-09-05", 0, 200))
        .thenReturn(new CtbClient.CtbPage(first, 206));
    when(client.searchSaleItems("2026-09-05", "2026-09-05", 200, 200))
        .thenReturn(new CtbClient.CtbPage(second, 206));
    var products = mock(CanonicalProductSalesIngest.class);
    var facts = mock(SourceProductSaleFactIngest.class);
    var connector =
        connector(
            client,
            emptyRevenueParser(),
            new CtbSaleItemParser(),
            mock(CtbSaleRecipeLinkParser.class),
            mock(SaleRecipeLinkIngest.class),
            products,
            facts);
    List<FetchedPayload> raw = new ArrayList<>();
    connector.fetch(
        "2026-10-24",
        payload -> {
          raw.add(payload);
          return UUID.randomUUID();
        });
    verify(client).searchSaleItems("2026-09-05", "2026-09-05", 200, 200);
    assertThat(raw)
        .anySatisfy(
            p ->
                assertThat(new String(p.bytes(), java.nio.charset.StandardCharsets.UTF_8))
                    .isEqualTo(second));
    var requests =
        raw.stream()
            .filter(
                p ->
                    p.fetcherIdentity().equals("ctb-sale-items-request")
                        && "sale-items:2026-09-05".equals(p.sourceRecordRef()))
            .toList();
    assertThat(requests).hasSize(2);
    var metadata =
        new com.fasterxml.jackson.databind.ObjectMapper().readTree(requests.get(1).bytes());
    assertThat(metadata.path("start").asInt()).isEqualTo(200);
    assertThat(metadata.path("returnedRows").asInt()).isEqualTo(6);
    assertThat(metadata.path("searchType").asText()).isEqualTo("-1");
    verify(facts).recordReport(org.mockito.ArgumentMatchers.argThat(v -> v.size() == 205), any());
    verify(products)
        .recordAll(
            org.mockito.ArgumentMatchers.argThat(
                v ->
                    v.size() == 205
                        && v.stream()
                                .map(t -> t.amount())
                                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add)
                                .compareTo(new java.math.BigDecimal("49115.2799"))
                            == 0));
  }

  @Test
  void complete206RowReportPublishesOnlyAfterBothPages() throws Exception {
    var client = emptyClient();
    String first = identifiedEvidencePage();
    when(client.searchSaleItems("2026-09-05", "2026-09-05", 0, 200))
        .thenReturn(new CtbClient.CtbPage(first, 206));
    when(client.searchSaleItems("2026-09-05", "2026-09-05", 200, 200))
        .thenReturn(new CtbClient.CtbPage(evidencePage(2), 206));
    var facts = mock(SourceProductSaleFactIngest.class);
    var connector =
        connector(
            client,
            emptyRevenueParser(),
            new CtbSaleItemParser(),
            mock(CtbSaleRecipeLinkParser.class),
            mock(SaleRecipeLinkIngest.class),
            mock(CanonicalProductSalesIngest.class),
            facts);
    connector.fetch("2026-10-24", p -> UUID.randomUUID());
    var order = org.mockito.Mockito.inOrder(client, facts);
    order.verify(client).searchSaleItems("2026-09-05", "2026-09-05", 200, 200);
    order
        .verify(facts)
        .recordReport(org.mockito.ArgumentMatchers.argThat(v -> v.size() == 206), any());
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {"empty", "short", "changed-total", "repeated", "overlong"})
  void incompleteOrRepeatedSecondPagesNeverPublishAReport(String scenario) throws Exception {
    var mapper = new com.fasterxml.jackson.databind.ObjectMapper();
    var second = (com.fasterxml.jackson.databind.node.ObjectNode) mapper.readTree(evidencePage(2));
    var data = (com.fasterxml.jackson.databind.node.ArrayNode) second.path("data");
    if (scenario.equals("empty")) data.removeAll();
    if (scenario.equals("short")) data.remove(5);
    if (scenario.equals("overlong")) data.add(data.get(0).deepCopy());
    if (scenario.equals("repeated")) {
      var first = mapper.readTree(identifiedEvidencePage()).path("data");
      for (int n = 0; n < 6; n++) data.set(n, first.get(n).deepCopy());
    }
    var client = emptyClient();
    when(client.searchSaleItems("2026-09-05", "2026-09-05", 0, 200))
        .thenReturn(new CtbClient.CtbPage(identifiedEvidencePage(), 206));
    when(client.searchSaleItems("2026-09-05", "2026-09-05", 200, 200))
        .thenReturn(
            new CtbClient.CtbPage(second.toString(), scenario.equals("changed-total") ? 207 : 206));
    var facts = mock(SourceProductSaleFactIngest.class);
    var connector =
        connector(
            client,
            emptyRevenueParser(),
            new CtbSaleItemParser(),
            mock(CtbSaleRecipeLinkParser.class),
            mock(SaleRecipeLinkIngest.class),
            mock(CanonicalProductSalesIngest.class),
            facts);
    assertThatThrownBy(() -> connector.fetch("2026-10-24", p -> UUID.randomUUID()))
        .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_TRUNCATED");
    verify(facts, never()).recordReport(any(), any());
  }

  private static String evidencePage(int page) throws Exception {
    return Files.readString(
        Path.of("src/test/resources/fixtures/ctb/sale-items-206-page" + page + ".json"));
  }

  private static String identifiedEvidencePage() throws Exception {
    var json = new com.fasterxml.jackson.databind.ObjectMapper().readTree(evidencePage(1));
    ((com.fasterxml.jackson.databind.node.ObjectNode) json.path("data").get(6))
        .put("stockCode", "TEST-KNOWN-IDENTITY");
    return json.toString();
  }

  @Test
  void conflictingDayDoesNotBlockLaterDaysAndFailureIncludesItsDate() {
    CtbClient client = emptyClient();
    when(client.searchSaleItems(eq("2026-07-25"), eq("2026-07-25"), anyInt(), anyInt()))
        .thenReturn(
            new CtbClient.CtbPage(
                "{\"data\":[{\"uniqueId\":0,\"stockCode\":\"A\",\"quantitySold\":1,\"amount\":10},{\"uniqueId\":0,\"stockCode\":\"A\",\"quantitySold\":2,\"amount\":20}]}",
                2));
    var products = mock(CanonicalProductSalesIngest.class);
    var facts = mock(SourceProductSaleFactIngest.class);
    var connector =
        connector(
            client,
            emptyRevenueParser(),
            new CtbSaleItemParser(),
            mock(CtbSaleRecipeLinkParser.class),
            mock(SaleRecipeLinkIngest.class),
            products,
            facts);
    assertThatThrownBy(() -> connector.fetch("2026-10-23", payload -> UUID.randomUUID()))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("sale-items:2026-07-25");
    verify(client).searchSaleItems("2026-07-26", "2026-07-26", 0, 200);
    verify(client).searchSaleItems("2026-10-23", "2026-10-23", 0, 200);
    verify(client).searchStocks(anyInt(), anyInt());
    verify(facts, never()).recordReport(any(), any());
    verify(facts, never()).recordAll(any());
    verify(products, never())
        .recordAll(org.mockito.ArgumentMatchers.argThat(inputs -> !inputs.isEmpty()));
  }

  @Test
  void saleItemsBackfillsThe90DayWindow() {
    CtbClient client = emptyClient();
    CtbRevenueParser revenueParser = emptyRevenueParser();
    CtbSaleItemParser saleItemParser = emptySaleItemParser();

    CtbConnector connector = connector(client, revenueParser, saleItemParser);

    connector.fetch(null, payload -> UUID.randomUUID());

    verify(client, atLeast(2)).searchSaleItems(anyString(), anyString(), anyInt(), anyInt());
  }

  @Test
  void inventoryEndpointsArePulledToRawLedgerWithTheirFetcherIdentity() {
    CtbClient client = emptyClient();
    CtbConnector connector = connector(client, emptyRevenueParser(), emptySaleItemParser());

    List<String> identities = new ArrayList<>();
    connector.fetch(
        null,
        payload -> {
          identities.add(payload.fetcherIdentity());
          return UUID.randomUUID();
        });

    assertThat(identities)
        .contains(
            "ctb-invoices-ajax",
            "ctb-sale-recipe-links",
            "ctb-recipes",
            "ctb-stocks",
            "ctb-suppliers",
            "ctb-stocktakes",
            "ctb-wastage",
            "ctb-stock-orders",
            "ctb-statements",
            "ctb-reference-data");
    verify(client).getAllRecipes();
    verify(client).getAllSuppliers();
    verify(client).searchInvoices(anyInt(), anyInt());
  }

  @Test
  void permissionDeniedFromClientPropagates() {
    CtbClient client = emptyClient();
    when(client.searchInvoices(anyInt(), anyInt()))
        .thenThrow(
            new ConnectorFetchException(
                "CONNECTOR_PERMISSION_DENIED", "CTB permission denied: Invoice/SearchInvoices"));

    CtbConnector connector = connector(client, emptyRevenueParser(), emptySaleItemParser());

    assertThatThrownBy(() -> connector.fetch(null, payload -> UUID.randomUUID()))
        .isInstanceOf(ConnectorFetchException.class)
        .extracting(e -> ((ConnectorFetchException) e).failureType())
        .isEqualTo("CONNECTOR_PERMISSION_DENIED");
  }

  @Test
  void aFailingDatasetDoesNotAbortTheRest() {
    CtbClient client = emptyClient();
    when(client.getAllRecipes())
        .thenThrow(
            new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Non-JSON CTB response"));

    CtbConnector connector = connector(client, emptyRevenueParser(), emptySaleItemParser());
    List<String> identities = new ArrayList<>();

    assertThatThrownBy(
            () ->
                connector.fetch(
                    null,
                    payload -> {
                      identities.add(payload.fetcherIdentity());
                      return UUID.randomUUID();
                    }))
        .isInstanceOf(ConnectorFetchException.class)
        .extracting(e -> ((ConnectorFetchException) e).failureType())
        .isEqualTo("CONNECTOR_SCHEMA_MISMATCH");

    assertThat(identities)
        .contains(
            "ctb-stocks",
            "ctb-suppliers",
            "ctb-stocktakes",
            "ctb-wastage",
            "ctb-stock-orders",
            "ctb-statements",
            "ctb-reference-data");
  }

  @Test
  void multipleDatasetFailuresAreSummarised() {
    CtbClient client = emptyClient();
    when(client.getAllRecipes())
        .thenThrow(
            new ConnectorFetchException("CONNECTOR_SCHEMA_MISMATCH", "Non-JSON CTB response"));
    when(client.searchStocks(anyInt(), anyInt()))
        .thenThrow(new ConnectorFetchException("CONNECTOR_FETCH_FAILED", "CTB Stock/SearchStocks"));

    CtbConnector connector = connector(client, emptyRevenueParser(), emptySaleItemParser());

    assertThatThrownBy(() -> connector.fetch(null, payload -> UUID.randomUUID()))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("ctb-recipes")
        .hasMessageContaining("ctb-stocks");
  }

  @Test
  void wastePageCapRetainsRawWithoutPublishingAnIncompleteParent() {
    var client = emptyClient();
    when(client.searchWastageRecords(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage("{\"data\":[{\"wastageRecordId\":9}]}", 1));
    when(client.getWastageRecordDetail(anyInt(), anyInt(), anyInt()))
        .thenAnswer(call -> new CtbClient.CtbPage(wastePage(call.getArgument(1), 50001), 50001));
    var ingest = mock(CanonicalWastageIngest.class);
    List<FetchedPayload> raw = new ArrayList<>();

    assertThatThrownBy(
            () ->
                wastageConnector(client, ingest)
                    .fetch(
                        null,
                        payload -> {
                          raw.add(payload);
                          return UUID.randomUUID();
                        }))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("ctb-wastage-detail#9")
        .extracting(e -> ((ConnectorFetchException) e).failureType())
        .isEqualTo("CONNECTOR_TRUNCATED");
    assertThat(raw).filteredOn(p -> p.fetcherIdentity().equals("ctb-wastage-detail")).hasSize(250);
    verify(ingest, never()).publishParent(anyInt(), anyList(), anyList());
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(ints = {50001, 50200, 60000})
  void pageCapTruncationIsReportedRatherThanSilent(int total) {
    CtbClient client = emptyClient();
    when(client.searchInvoices(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage("{\"data\":[]}", total));

    CtbConnector connector = connector(client, emptyRevenueParser(), emptySaleItemParser());

    assertThatThrownBy(() -> connector.fetch(null, payload -> UUID.randomUUID()))
        .isInstanceOf(ConnectorFetchException.class)
        .extracting(e -> ((ConnectorFetchException) e).failureType())
        .isEqualTo("CONNECTOR_TRUNCATED");
  }

  static CtbConnector connector(
      CtbClient client, CtbRevenueParser revenueParser, CtbSaleItemParser saleItemParser) {
    return connector(
        client,
        revenueParser,
        saleItemParser,
        mock(CtbSaleRecipeLinkParser.class),
        mock(SaleRecipeLinkIngest.class));
  }

  static CtbConnector connector(
      CtbClient client,
      CtbRevenueParser revenueParser,
      CtbSaleItemParser saleItemParser,
      CtbSaleRecipeLinkParser saleRecipeLinkParser,
      SaleRecipeLinkIngest saleRecipeLinkIngest) {
    return connector(
        client,
        revenueParser,
        saleItemParser,
        saleRecipeLinkParser,
        saleRecipeLinkIngest,
        mock(CanonicalProductSalesIngest.class),
        mock(SourceProductSaleFactIngest.class));
  }

  private static CtbConnector connector(
      CtbClient client,
      CtbRevenueParser revenueParser,
      CtbSaleItemParser saleItemParser,
      CtbSaleRecipeLinkParser saleRecipeLinkParser,
      SaleRecipeLinkIngest saleRecipeLinkIngest,
      CanonicalProductSalesIngest products,
      SourceProductSaleFactIngest facts) {
    return new CtbConnector(
        client,
        "e",
        "p",
        revenueParser,
        mock(CanonicalDailySalesIngest.class),
        saleItemParser,
        products,
        saleRecipeLinkParser,
        saleRecipeLinkIngest,
        mock(ProductMappingIngest.class),
        facts,
        new CtbWastageParser(),
        mock(CanonicalWastageIngest.class),
        VenueClock.system(ZoneId.of("Australia/Melbourne")),
        new CtbStocktakeRefresh(
            new CtbStocktakeParser(),
            mock(com.goldys.platform.canonical.CanonicalStockCountIngest.class)),
        new CtbStockOrderRefresh(
            new CtbStockOrderParser(),
            mock(com.goldys.platform.canonical.CanonicalStockOrderIngest.class)));
  }

  private static CtbConnector wastageConnector(CtbClient client, CanonicalWastageIngest ingest) {
    return new CtbConnector(
        client,
        "e",
        "p",
        emptyRevenueParser(),
        mock(CanonicalDailySalesIngest.class),
        emptySaleItemParser(),
        mock(CanonicalProductSalesIngest.class),
        mock(CtbSaleRecipeLinkParser.class),
        mock(SaleRecipeLinkIngest.class),
        mock(ProductMappingIngest.class),
        mock(SourceProductSaleFactIngest.class),
        new CtbWastageParser(),
        ingest,
        VenueClock.system(ZoneId.of("Australia/Melbourne")),
        new CtbStocktakeRefresh(
            new CtbStocktakeParser(),
            mock(com.goldys.platform.canonical.CanonicalStockCountIngest.class)),
        new CtbStockOrderRefresh(
            new CtbStockOrderParser(),
            mock(com.goldys.platform.canonical.CanonicalStockOrderIngest.class)));
  }

  @Test
  void recentWastageDetailIsPulledRawFirstAndCanonicalized() throws Exception {
    CtbClient client = emptyClient();
    when(client.searchWastageRecords(anyInt(), anyInt()))
        .thenReturn(
            new CtbClient.CtbPage(
                Files.readString(
                    Path.of("src/test/resources/fixtures/ctb/wastage_records_sample.json")),
                3));
    String detail =
        Files.readString(Path.of("src/test/resources/fixtures/ctb/wastage_detail_sample.json"));
    when(client.getWastageRecordDetail(anyInt(), anyInt(), anyInt()))
        .thenAnswer(
            call ->
                new CtbClient.CtbPage(
                    detail.replace(
                        "\"wastageRecordId\":149", "\"wastageRecordId\":" + call.getArgument(0)),
                    3));
    CanonicalWastageIngest ingest = mock(CanonicalWastageIngest.class);
    List<FetchedPayload> written = new ArrayList<>();
    List<UUID> rawIds = new ArrayList<>();

    wastageConnector(client, ingest)
        .fetch(
            null,
            payload -> {
              written.add(payload);
              UUID id = UUID.randomUUID();
              rawIds.add(id);
              return id;
            });

    verify(client).getWastageRecordDetail(151, 0, 200);
    verify(client).getWastageRecordDetail(150, 0, 200);
    verify(client).getWastageRecordDetail(149, 0, 200);
    assertThat(written)
        .filteredOn(p -> p.fetcherIdentity().equals("ctb-wastage-detail"))
        .extracting(FetchedPayload::sourceRecordRef)
        .containsExactly("wastage:151", "wastage:150", "wastage:149");

    @SuppressWarnings("unchecked")
    ArgumentCaptor<List<WastageInput>> captor = ArgumentCaptor.forClass((Class) List.class);
    verify(ingest, times(3)).publishParent(anyInt(), captor.capture(), anyList());
    List<UUID> detailRawIds = new ArrayList<>();
    for (int i = 0; i < written.size(); i++) {
      if (written.get(i).fetcherIdentity().equals("ctb-wastage-detail")) {
        detailRawIds.add(rawIds.get(i));
      }
    }
    for (int i = 0; i < 3; i++) {
      UUID expectedRaw = detailRawIds.get(i);
      assertThat(captor.getAllValues().get(i))
          .hasSize(3)
          .allSatisfy(w -> assertThat(w.rawRecordId()).isEqualTo(expectedRaw));
    }
  }

  @Test
  void onlyTheNewestWastageRecordsAreDetailed() {
    CtbClient client = emptyClient();
    StringBuilder headers = new StringBuilder("{\"data\":[");
    int count = CtbConnector.RECENT_WASTAGE_RECORDS + 5;
    for (int id = 1; id <= count; id++) {
      headers.append(id > 1 ? "," : "").append("{\"wastageRecordId\":").append(id).append('}');
    }
    headers.append("]}");
    when(client.searchWastageRecords(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage(headers.toString(), count));
    when(client.getWastageRecordDetail(anyInt(), anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage("{\"data\":[]}", 0));

    wastageConnector(client, mock(CanonicalWastageIngest.class))
        .fetch(null, payload -> UUID.randomUUID());

    verify(client, times(CtbConnector.RECENT_WASTAGE_RECORDS))
        .getWastageRecordDetail(anyInt(), anyInt(), anyInt());
    verify(client).getWastageRecordDetail(count, 0, 200);
    verify(client, never()).getWastageRecordDetail(eq(5), anyInt(), anyInt());
  }

  @Test
  void wastageDetailPagesUntilTotalCount() {
    CtbClient client = emptyClient();
    when(client.searchWastageRecords(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage("{\"data\":[{\"wastageRecordId\":9}]}", 1));
    when(client.getWastageRecordDetail(anyInt(), anyInt(), anyInt()))
        .thenAnswer(call -> new CtbClient.CtbPage(wastePage(call.getArgument(1), 450), 450));
    var ingest = mock(CanonicalWastageIngest.class);
    wastageConnector(client, ingest).fetch(null, payload -> UUID.randomUUID());
    verify(client).getWastageRecordDetail(9, 400, 200);
    verify(ingest)
        .publishParent(
            anyInt(),
            org.mockito.ArgumentMatchers.argThat(
                rows ->
                    rows.size() == 450
                        && rows.stream()
                            .allMatch(
                                row ->
                                    row.reason().equals("Spoilage")
                                        && row.cost() == null
                                        && row.rawRecordId() != null)),
            anyList());
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {"empty", "changed-total", "invalid-total", "parent", "conflict", "shape"})
  void incompleteWasteCaptureRetainsRawAndPublishesNothing(String scenario) {
    var client = emptyClient();
    when(client.searchWastageRecords(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage("{\"data\":[{\"wastageRecordId\":9}]}", 1));
    when(client.getWastageRecordDetail(anyInt(), anyInt(), anyInt()))
        .thenAnswer(
            call -> {
              int start = call.getArgument(1);
              String json = wastePage(start, 201);
              int total = 201;
              if (start == 200) {
                switch (scenario) {
                  case "empty" -> json = "{\"data\":[]}";
                  case "changed-total" -> total = 202;
                  case "invalid-total" -> total = -1;
                  case "parent" ->
                      json = json.replace("\"wastageRecordId\":9", "\"wastageRecordId\":8");
                  case "conflict" ->
                      json =
                          json.replace(
                                  "\"wastageRecordDetailId\":201", "\"wastageRecordDetailId\":1")
                              .replace("Spoilage", "Breakage");
                  case "shape" -> json = "{\"data\":null}";
                }
              }
              return new CtbClient.CtbPage(json, total);
            });
    var ingest = mock(CanonicalWastageIngest.class);
    List<FetchedPayload> raw = new ArrayList<>();
    assertThatThrownBy(
            () ->
                wastageConnector(client, ingest)
                    .fetch(
                        null,
                        payload -> {
                          raw.add(payload);
                          return UUID.randomUUID();
                        }))
        .isInstanceOf(ConnectorFetchException.class);
    assertThat(raw).filteredOn(p -> p.fetcherIdentity().equals("ctb-wastage-detail")).hasSize(2);
    verify(ingest, never()).publishParent(anyInt(), any(), anyList());
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(strings = {"1.5", "4294967297"})
  void invalidHeaderIdentityCannotSelectAnotherWasteParent(String id) {
    var client = emptyClient();
    when(client.searchWastageRecords(0, 200))
        .thenReturn(new CtbClient.CtbPage("{\"data\":[{\"wastageRecordId\":" + id + "}]}", 1));
    assertThatThrownBy(
            () ->
                wastageConnector(client, mock(CanonicalWastageIngest.class))
                    .fetch(null, payload -> UUID.randomUUID()))
        .isInstanceOf(ConnectorFetchException.class);
    verify(client, never()).getWastageRecordDetail(anyInt(), anyInt(), anyInt());
  }

  private static String wastePage(int start, int total) {
    List<String> rows = new ArrayList<>();
    for (int id = start + 1; id <= Math.min(start + 200, total); id++)
      rows.add(
          "{\"wastageRecordId\":9,\"wastageRecordDetailId\":"
              + id
              + ",\"recordDate\":\"2026-10-05\",\"stockDesc\":\"Test stock\",\"quantity\":1,"
              + "\"cost\":null,\"reason\":\"Spoilage\"}");
    return "{\"data\":[" + String.join(",", rows) + "]}";
  }

  @Test
  void aBadWastageRecordFailsAloneAndTheRunIsPartial() throws Exception {
    CtbClient client = emptyClient();
    when(client.searchWastageRecords(anyInt(), anyInt()))
        .thenReturn(
            new CtbClient.CtbPage(
                "{\"data\":[{\"wastageRecordId\":2},{\"wastageRecordId\":1}]}", 2));
    String good =
        Files.readString(Path.of("src/test/resources/fixtures/ctb/wastage_detail_sample.json"));
    when(client.getWastageRecordDetail(eq(2), anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage("not json", 1));
    when(client.getWastageRecordDetail(eq(1), anyInt(), anyInt()))
        .thenReturn(
            new CtbClient.CtbPage(
                good.replace("\"wastageRecordId\":149", "\"wastageRecordId\":1"), 3));
    CanonicalWastageIngest ingest = mock(CanonicalWastageIngest.class);
    List<String> refs = new ArrayList<>();

    assertThatThrownBy(
            () ->
                wastageConnector(client, ingest)
                    .fetch(
                        null,
                        payload -> {
                          refs.add(payload.sourceRecordRef());
                          return UUID.randomUUID();
                        }))
        .isInstanceOf(ConnectorFetchException.class)
        .extracting(e -> ((ConnectorFetchException) e).failureType())
        .isEqualTo("CONNECTOR_SCHEMA_MISMATCH");

    assertThat(refs).contains("wastage:2", "wastage:1");
    verify(ingest, times(1)).publishParent(anyInt(), any(), anyList());
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {"short-first", "short-last", "changed", "missing-total", "duplicate", "malformed"})
  void incompleteSaleRecipeCaptureRetainsRawAndNeverPublishes(String mode) {
    CtbClient client = emptyClient();
    when(client.searchDistinctSaleItemsForLinking(anyInt(), anyInt()))
        .thenAnswer(
            call -> {
              int start = call.getArgument(0);
              int rows = start == 0 ? 200 : 1;
              if (mode.equals("short-first") && start == 0) rows = 199;
              if (mode.equals("short-last") && start > 0) rows = 0;
              String data =
                  java.util.stream.IntStream.range(0, rows)
                      .mapToObj(
                          i ->
                              "{\"saleItemRecipeId\":"
                                  + (mode.equals("duplicate") && start > 0 ? 1 : start + i + 1)
                                  + ",\"recipeId\":627}")
                      .collect(java.util.stream.Collectors.joining(","));
              String json =
                  mode.equals("malformed") && start > 0
                      ? "{\"data\":null}"
                      : "{\"data\":[" + data + "]}";
              int total =
                  mode.equals("changed") && start > 0
                      ? 202
                      : mode.equals("missing-total") ? -1 : 201;
              return new CtbClient.CtbPage(json, total);
            });
    SaleRecipeLinkIngest ingest = mock(SaleRecipeLinkIngest.class);
    var raw = new ArrayList<FetchedPayload>();
    CtbConnector connector =
        connector(
            client,
            emptyRevenueParser(),
            emptySaleItemParser(),
            new CtbSaleRecipeLinkParser(),
            ingest);

    assertThatThrownBy(
            () ->
                connector.fetch(
                    null,
                    payload -> {
                      raw.add(payload);
                      return UUID.randomUUID();
                    }))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("ctb-sale-recipe-links");
    verify(ingest, never()).recordAll(anyList());
    assertThat(raw)
        .filteredOn(p -> p.fetcherIdentity().equals("ctb-sale-recipe-links"))
        .hasSize(mode.equals("short-first") || mode.equals("missing-total") ? 1 : 2);
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(booleans = {false, true})
  void repeatedUnlinkedSentinelIsAcceptedUnlessItsContentsConflict(boolean conflict) {
    CtbClient client = emptyClient();
    String sentinel =
        "{\"saleItemRecipeId\":-1,\"saleItemStockCode\":\"STOCK-9\","
            + "\"saleItemStockDescription\":\"Chips\",\"recipeId\":-1,\"isRecipeActive\":false}";
    String json =
        "{\"data\":["
            + sentinel
            + ","
            + (conflict ? sentinel.replace("STOCK-9", "STOCK-8") : sentinel)
            + ",{\"saleItemRecipeId\":9001,\"saleItemStockCode\":\"STOCK-1\",\"recipeId\":627,"
            + "\"isRecipeActive\":true}]}";
    when(client.searchDistinctSaleItemsForLinking(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage(json, 3));
    SaleRecipeLinkIngest ingest = mock(SaleRecipeLinkIngest.class);
    CtbConnector connector =
        connector(
            client,
            emptyRevenueParser(),
            emptySaleItemParser(),
            new CtbSaleRecipeLinkParser(),
            ingest);

    if (conflict) {
      assertThatThrownBy(() -> connector.fetch(null, payload -> UUID.randomUUID()))
          .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_SCHEMA_MISMATCH")
          .hasMessageContaining("ctb-sale-recipe-links");
      verify(ingest, never()).recordAll(anyList());
      return;
    }
    connector.fetch(null, payload -> UUID.randomUUID());
    @SuppressWarnings("unchecked")
    ArgumentCaptor<List<SaleRecipeLinkInput>> captor = ArgumentCaptor.forClass((Class) List.class);
    verify(ingest).recordAll(captor.capture());
    assertThat(captor.getValue())
        .extracting(SaleRecipeLinkInput::saleItemRecipeId)
        .containsExactly(9001);
  }

  @Test
  void saleRecipeLinksAreCanonicalized() {
    CtbClient client = emptyClient();
    String json =
        "{\"data\":[{\"saleItemRecipeId\":9001,\"saleItemStockCode\":\"STOCK-1\","
            + "\"saleItemStockDescription\":\"Kids Fish\",\"recipeId\":627,\"recipeName\":\"Kids Fish\","
            + "\"recipeFolderName\":\"Food\",\"isRecipeActive\":true},"
            + "{\"saleItemRecipeId\":9002,\"saleItemStockCode\":\"STOCK-2\","
            + "\"saleItemStockDescription\":\"Parma\",\"recipeId\":628,\"recipeName\":\"Parma\","
            + "\"recipeFolderName\":\"Mains\",\"isRecipeActive\":true}]}";
    when(client.searchDistinctSaleItemsForLinking(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage(json, 2));

    SaleRecipeLinkIngest ingest = mock(SaleRecipeLinkIngest.class);
    CtbConnector connector =
        connector(
            client,
            emptyRevenueParser(),
            emptySaleItemParser(),
            new CtbSaleRecipeLinkParser(),
            ingest);

    connector.fetch(null, payload -> UUID.randomUUID());

    @SuppressWarnings("unchecked")
    ArgumentCaptor<List<SaleRecipeLinkInput>> captor = ArgumentCaptor.forClass((Class) List.class);
    verify(ingest).recordAll(captor.capture());
    assertThat(captor.getValue())
        .extracting(SaleRecipeLinkInput::recipeId)
        .containsExactly(627, 628);
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {"empty-positive", "short", "overfull", "changed", "cap"})
  void incompleteRevenueNeverPublishesEvenWhenEarlierPagesWereValid(String mode) {
    var client = emptyClient();
    when(client.searchRevenues(anyInt(), anyInt()))
        .thenAnswer(
            call -> {
              int start = call.getArgument(0);
              return switch (mode) {
                case "empty-positive" -> revenuePage(0, 1);
                case "short" -> start == 0 ? revenuePage(200, 201) : revenuePage(0, 201);
                case "overfull" -> revenuePage(2, 1);
                case "changed" -> start == 0 ? revenuePage(200, 201) : revenuePage(1, 202);
                default -> revenuePage(start + 1, 200, 50001);
              };
            });
    var canonical = mock(CanonicalDailySalesIngest.class);
    var raw = UUID.randomUUID();
    var captured = new ArrayList<FetchedPayload>();
    assertThatThrownBy(
            () ->
                revenueConnector(client, canonical)
                    .fetch(
                        null,
                        payload -> {
                          captured.add(payload);
                          return raw;
                        }))
        .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_TRUNCATED")
        .hasFieldOrPropertyWithValue("retainedRawIds", List.of(raw))
        .hasMessageContaining(raw.toString())
        .satisfies(
            failure ->
                assertThat(failure.getCause()).hasMessageContaining(raw.toString()).hasNoCause());
    verify(canonical, never()).publishCtbRevenue(any());
    assertThat(captured).anyMatch(payload -> payload.fetcherIdentity().equals("ctb-stocks"));
    assertThat(
            captured.stream()
                .filter(
                    payload ->
                        payload.fetcherIdentity().equals("ctb-revenue")
                            && payload.sourceRecordRef() == null)
                .count())
        .isEqualTo(
            mode.equals("cap") ? 250 : mode.equals("short") || mode.equals("changed") ? 2 : 1);
  }

  @Test
  void malformedRevenueRetainsTypedEvidenceWithoutPublishing() {
    var client = emptyClient();
    when(client.searchRevenues(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage("{PRIVATE_SOURCE_MARKER", 1));
    var canonical = mock(CanonicalDailySalesIngest.class);
    var raw = UUID.randomUUID();
    assertThatThrownBy(() -> revenueConnector(client, canonical).fetch(null, payload -> raw))
        .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_SCHEMA_MISMATCH")
        .hasFieldOrPropertyWithValue("retainedRawIds", List.of(raw))
        .hasMessageNotContaining("PRIVATE_SOURCE_MARKER");
    verify(canonical, never()).publishCtbRevenue(any());
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(ints = {0, 1, 201})
  void completeRevenuePopulationPublishesOnlyAfterAllPages(int total) {
    var client = emptyClient();
    var canonical = mock(CanonicalDailySalesIngest.class);
    when(client.searchRevenues(anyInt(), anyInt()))
        .thenAnswer(
            call -> {
              int start = call.getArgument(0);
              verify(canonical, never()).publishCtbRevenue(any());
              return revenuePage(start + 1, Math.min(200, total - start), total);
            });
    revenueConnector(client, canonical).fetch(null, payload -> UUID.randomUUID());
    var result = ArgumentCaptor.forClass(com.goldys.platform.canonical.CtbRevenueCapture.class);
    verify(canonical).publishCtbRevenue(result.capture());
    var rows = result.getValue().pages().stream().flatMap(p -> p.rows().stream()).toList();
    assertThat(rows).hasSize(total);
    assertThat(
            rows.stream()
                .map(com.goldys.platform.canonical.CtbRevenueCapture.Row::total)
                .reduce(java.math.BigDecimal.ZERO, java.math.BigDecimal::add))
        .isEqualByComparingTo(Integer.toString(total * 10));
    verify(client, times(total > 200 ? 2 : 1)).searchRevenues(anyInt(), anyInt());
  }

  @Test
  void watermarkFilteringDoesNotChangeDeliveredRevenuePopulationChecks() {
    var client = emptyClient();
    when(client.searchRevenues(anyInt(), anyInt()))
        .thenAnswer(
            call -> {
              int start = call.getArgument(0);
              return revenuePage(start + 1, start == 0 ? 200 : 1, 201);
            });
    var canonical = mock(CanonicalDailySalesIngest.class);
    revenueConnector(client, canonical).fetch("2026-08-25", payload -> UUID.randomUUID());
    var capture = ArgumentCaptor.forClass(com.goldys.platform.canonical.CtbRevenueCapture.class);
    verify(canonical).publishCtbRevenue(capture.capture());
    assertThat(capture.getValue().since()).isEqualTo(java.time.LocalDate.parse("2026-08-25"));
    assertThat(capture.getValue().pages()).hasSize(2);
    verify(client, times(2)).searchRevenues(anyInt(), anyInt());
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {"within-page", "across-pages", "before-watermark"})
  void repeatedRevenueIdentityCannotInflateTotalsOrSatisfyPopulation(String mode) {
    var client = emptyClient();
    when(client.searchRevenues(anyInt(), anyInt()))
        .thenAnswer(
            call -> {
              int start = call.getArgument(0);
              if (mode.equals("within-page"))
                return new CtbClient.CtbPage(
                    revenuePage(2, 2).json().replace("\"revenueId\":2", "\"revenueId\":1"), 2);
              return start == 0 ? revenuePage(1, 200, 201) : revenuePage(200, 1, 201);
            });
    var canonical = mock(CanonicalDailySalesIngest.class);
    var captured = new ArrayList<FetchedPayload>();
    var revenueRaws = new ArrayList<UUID>();
    assertThatThrownBy(
            () ->
                revenueConnector(client, canonical)
                    .fetch(
                        mode.equals("before-watermark") ? "2026-08-25" : null,
                        payload -> {
                          UUID raw = UUID.randomUUID();
                          captured.add(payload);
                          if (payload.fetcherIdentity().equals("ctb-revenue")
                              && payload.sourceRecordRef() == null) revenueRaws.add(raw);
                          return raw;
                        }))
        .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_TRUNCATED")
        .satisfies(
            failure -> {
              assertThat(revenueRaws).hasSize(mode.equals("within-page") ? 1 : 2);
              assertThat(failure).hasMessageContaining(revenueRaws.getLast().toString());
              assertThat(failure.getCause())
                  .hasMessageContaining(revenueRaws.getLast().toString())
                  .hasNoCause();
            });
    verify(canonical, never()).publishCtbRevenue(any());
    assertThat(captured).anyMatch(payload -> payload.fetcherIdentity().equals("ctb-stocks"));
  }

  private static CtbClient.CtbPage revenuePage(int rows, int total) {
    return revenuePage(1, rows, total);
  }

  private static CtbClient.CtbPage revenuePage(int firstId, int rows, int total) {
    var data = new ArrayList<String>();
    for (int offset = 0; offset < rows; offset++) {
      data.add(
          "{\"revenueId\":"
              + (firstId + offset)
              + ",\"revenueDate\":639230904000000000,"
              + "\"businessDepartmentName\":\"Test\",\"kitchenRevenueTotal\":9,"
              + "\"totalSales\":10,\"GSTTotal\":1,\"outletName\":\"Test\"}");
    }
    return new CtbClient.CtbPage(
        "{\"data\":[" + String.join(",", data) + "],\"totalCount\":" + total + "}", total);
  }

  private static CtbConnector revenueConnector(
      CtbClient client, CanonicalDailySalesIngest canonical) {
    return new CtbConnector(
        client,
        "e",
        "p",
        new CtbRevenueParser(VenueClock.system(ZoneId.of("Australia/Melbourne"))),
        canonical,
        emptySaleItemParser(),
        mock(CanonicalProductSalesIngest.class),
        mock(CtbSaleRecipeLinkParser.class),
        mock(SaleRecipeLinkIngest.class),
        mock(ProductMappingIngest.class),
        mock(SourceProductSaleFactIngest.class),
        new CtbWastageParser(),
        mock(CanonicalWastageIngest.class),
        VenueClock.system(ZoneId.of("Australia/Melbourne")),
        new CtbStocktakeRefresh(
            new CtbStocktakeParser(),
            mock(com.goldys.platform.canonical.CanonicalStockCountIngest.class)),
        new CtbStockOrderRefresh(
            new CtbStockOrderParser(),
            mock(com.goldys.platform.canonical.CanonicalStockOrderIngest.class)));
  }

  private static CtbRevenueParser emptyRevenueParser() {
    CtbRevenueParser parser = mock(CtbRevenueParser.class);
    when(parser.parse(any(byte[].class))).thenReturn(List.of());
    return parser;
  }

  private static CtbSaleItemParser emptySaleItemParser() {
    CtbSaleItemParser parser = mock(CtbSaleItemParser.class);
    when(parser.parse(any(byte[].class))).thenReturn(List.of());
    return parser;
  }

  static CtbClient emptyClient() {
    CtbClient client = mock(CtbClient.class);
    CtbClient.CtbPage empty = new CtbClient.CtbPage("{\"data\":[]}", 0);
    when(client.searchRevenues(anyInt(), anyInt())).thenReturn(empty);
    when(client.searchSaleItems(anyString(), anyString(), anyInt(), anyInt())).thenReturn(empty);
    when(client.searchInvoices(anyInt(), anyInt())).thenReturn(empty);
    when(client.searchDistinctSaleItemsForLinking(anyInt(), anyInt())).thenReturn(empty);
    when(client.getAllRecipes()).thenReturn(empty);
    when(client.searchStocks(anyInt(), anyInt())).thenReturn(empty);
    when(client.getAllSuppliers()).thenReturn(empty);
    when(client.searchStocktakes(anyInt(), anyInt())).thenReturn(empty);
    when(client.searchWastageRecords(anyInt(), anyInt())).thenReturn(empty);
    when(client.getWastageRecordDetail(anyInt(), anyInt(), anyInt())).thenReturn(empty);
    when(client.searchStockOrders(anyInt(), anyInt())).thenReturn(empty);
    when(client.getStatements(anyString(), anyString())).thenReturn(empty);
    when(client.getAllDepartments()).thenReturn(empty);
    when(client.getAllActivities()).thenReturn(empty);
    when(client.getAllStockCategories()).thenReturn(empty);
    when(client.getAllUoms()).thenReturn(empty);
    when(client.getAllSupplierMeasurements()).thenReturn(empty);
    when(client.getAllMeasurementConversions()).thenReturn(empty);
    return client;
  }
}
