package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.goldys.platform.canonical.*;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.connectors.ctb.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class CtbWastageCaptureIntegrationTest {
  @Autowired ConnectorRunner runner;
  @Autowired CanonicalWastageIngest waste;
  @Autowired JdbcTemplate jdbc;

  @Test
  void shortLaterPageRetainsEvidenceAndCannotBeHiddenBySuccessfulParent() throws Exception {
    var client = emptyClient();
    int failed = 9752, good = 9751;
    when(client.searchWastageRecords(0, 200))
        .thenReturn(
            new CtbClient.CtbPage(
                "{\"data\":[{\"wastageRecordId\":"
                    + failed
                    + "},{\"wastageRecordId\":"
                    + good
                    + "}]}",
                2));
    String first =
        page(
            java.util.stream.IntStream.rangeClosed(1, 200)
                .mapToObj(id -> row(failed, id))
                .toList());
    String shortPage = "{\"data\":[]}";
    String goodPage = page(List.of(row(good, 1)));
    when(client.getWastageRecordDetail(failed, 0, 200))
        .thenReturn(new CtbClient.CtbPage(first, 201));
    when(client.getWastageRecordDetail(failed, 200, 200))
        .thenReturn(new CtbClient.CtbPage(shortPage, 201));
    when(client.getWastageRecordDetail(good, 0, 200))
        .thenReturn(new CtbClient.CtbPage(goodPage, 1));
    UUID run = run(client, IngestionStatus.PARTIAL);
    assertThat(
            jdbc.queryForList(
                "select payload_bytes from raw_record where ingestion_run_id=? and source_record_ref=? order by fetched_at,id",
                byte[].class,
                run,
                "wastage:" + failed))
        .containsExactly(
            first.getBytes(StandardCharsets.UTF_8), shortPage.getBytes(StandardCharsets.UTF_8));
    assertThat(
            jdbc.queryForList(
                "select failure_type from ingestion_failure where ingestion_run_id=?",
                String.class,
                run))
        .containsExactly("CONNECTOR_TRUNCATED");
    assertThat(versions(failed)).isZero();
    assertThat(versions(good)).isEqualTo(1);
    var fact =
        jdbc.queryForMap(
            "select reason,cost,raw_record_id from canonical_wastage where wastage_record_id=?",
            good);
    assertThat(fact.get("reason")).isEqualTo("Spoilage");
    assertThat(fact.get("cost")).isNull();
    assertThat(
            jdbc.queryForObject(
                "select payload_bytes from raw_record where id=?",
                byte[].class,
                fact.get("raw_record_id")))
        .isEqualTo(goodPage.getBytes(StandardCharsets.UTF_8));
    run(client, IngestionStatus.PARTIAL);
    assertThat(versions(failed)).isZero();
    assertThat(versions(good)).isEqualTo(1);
  }

  @Test
  void completeDuplicateCapturePreservesReasonNullAndFirstProvenanceOnRetry() throws Exception {
    int parent = 9753;
    var client = emptyClient();
    when(client.searchWastageRecords(0, 200))
        .thenReturn(new CtbClient.CtbPage("{\"data\":[{\"wastageRecordId\":" + parent + "}]}", 1));
    String detail = page(List.of(row(parent, 1), row(parent, 1)));
    when(client.getWastageRecordDetail(parent, 0, 200))
        .thenReturn(new CtbClient.CtbPage(detail, 2));
    UUID firstRun = run(client, IngestionStatus.SUCCESS);
    UUID firstRaw =
        jdbc.queryForObject(
            "select id from raw_record where ingestion_run_id=? and fetcher_identity='ctb-wastage-detail'",
            UUID.class,
            firstRun);
    run(client, IngestionStatus.SUCCESS);
    assertThat(versions(parent)).isEqualTo(1);
    var fact =
        jdbc.queryForMap(
            "select reason,cost,raw_record_id from canonical_wastage where wastage_record_id=?",
            parent);
    assertThat(fact.get("reason")).isEqualTo("Spoilage");
    assertThat(fact.get("cost")).isNull();
    assertThat(fact.get("raw_record_id")).isEqualTo(firstRaw);
  }

  private int versions(int parent) {
    return jdbc.queryForObject(
        "select count(*) from canonical_wastage where wastage_record_id=?", Integer.class, parent);
  }

  private UUID run(CtbClient client, IngestionStatus expected) throws Exception {
    var completed = new CompletableFuture<IngestionStatus>();
    UUID run = runner.run(wastageConnector(client, waste), null, completed::complete);
    assertThat(completed.get(30, TimeUnit.SECONDS)).isEqualTo(expected);
    return run;
  }

  private static String row(int parent, int id) {
    return "{\"wastageRecordId\":"
        + parent
        + ",\"wastageRecordDetailId\":"
        + id
        + ",\"recordDate\":\"2026-10-05\",\"stockDesc\":\"Test stock\",\"quantity\":1,"
        + "\"cost\":null,\"reason\":\"Spoilage\"}";
  }

  private static String page(List<String> rows) {
    return "{\"data\":[" + String.join(",", rows) + "]}";
  }

  private static CtbConnector wastageConnector(CtbClient client, CanonicalWastageIngest ingest) {
    return new CtbConnector(
        client,
        "e",
        "p",
        new CtbRevenueParser(VenueClock.system(ZoneId.of("Australia/Melbourne"))),
        mock(CanonicalDailySalesIngest.class),
        new CtbSaleItemParser(),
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

  private static CtbClient emptyClient() {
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
