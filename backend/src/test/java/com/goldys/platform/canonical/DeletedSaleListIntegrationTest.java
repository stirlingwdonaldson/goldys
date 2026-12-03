package com.goldys.platform.canonical;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.semantic.DataPage;
import com.goldys.platform.semantic.DeletedSaleRow;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class DeletedSaleListIntegrationTest {

  private static final LocalDate DAY_1 = LocalDate.of(2026, 9, 20);
  private static final LocalDate DAY_2 = LocalDate.of(2026, 9, 21);

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalDeletedSaleIngest ingest;
  @Autowired CanonicalDeletedSaleQuery query;
  @Autowired com.goldys.platform.reconciliation.DeletedSaleProjectionListener listener;
  @Autowired com.goldys.platform.reconciliation.DeletedSaleProjector projector;

  @BeforeEach
  void clean() {
    jdbc.update("truncate table canonical_deleted_sale");
  }

  @Test
  void dateCorrectionRemovesFormerDateAndMatchesFullRebuild() {
    listener.flushPendingDates();
    jdbc.update("truncate table resolved_deleted_sale_day");
    ingest.record(deletedSale(DAY_1, "MOVED-SALE", "80.00"));
    listener.flushPendingDates();
    org.awaitility.Awaitility.await()
        .atMost(java.time.Duration.ofSeconds(10))
        .untilAsserted(
            () ->
                assertThat(
                        jdbc.queryForObject(
                            "select count(*) from resolved_deleted_sale_day where trading_date=?",
                            Integer.class,
                            DAY_1))
                    .isEqualTo(1));
    ingest.record(deletedSale(DAY_2, "MOVED-SALE", "100.00"));
    org.awaitility.Awaitility.await()
        .atMost(java.time.Duration.ofSeconds(10))
        .untilAsserted(
            () -> {
              listener.flushPendingDates();
              assertThat(
                      jdbc.queryForObject(
                          "select count(*) from resolved_deleted_sale_day where trading_date=?",
                          Integer.class,
                          DAY_1))
                  .isZero();
              assertThat(
                      jdbc.queryForObject(
                          "select total_inc_tax from resolved_deleted_sale_day where trading_date=?",
                          BigDecimal.class,
                          DAY_2))
                  .isEqualByComparingTo("100");
            });
    String projection =
        "select trading_date, deleted_count, total_inc_tax, total_tax, resolution_type, authoritative_source, has_conflict from resolved_deleted_sale_day order by trading_date";
    var incremental = jdbc.queryForList(projection);
    projector.recomputeAll();
    assertThat(jdbc.queryForList(projection)).isEqualTo(incremental);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_deleted_sale where sale_number='MOVED-SALE' and superseded_at is null",
                Integer.class))
        .isEqualTo(1);
  }

  @Test
  void listsCurrentDeletedSalesNewestFirstWithSaleNumberFilter() {
    ingest.record(deletedSale(DAY_1, "SALE-1", "80.00"));
    ingest.record(deletedSale(DAY_1, "SALE-1", "100.00"));
    ingest.record(deletedSale(DAY_1, "SALE-3", "25.00"));
    ingest.record(deletedSale(DAY_2, "SALE-2", "40.00"));

    DataPage<DeletedSaleRow> all = query.page(null, DAY_1, DAY_2, 0, 50);

    assertThat(all.total()).isEqualTo(3);
    assertThat(all.items()).hasSize(3);
    assertThat(all.items())
        .extracting(DeletedSaleRow::saleNumber)
        .containsExactly("SALE-2", "SALE-1", "SALE-3");

    DataPage<DeletedSaleRow> sale1 = query.page("SALE-1", DAY_1, DAY_2, 0, 50);
    assertThat(sale1.total()).isEqualTo(1);
    assertThat(sale1.items()).extracting(DeletedSaleRow::saleNumber).containsExactly("SALE-1");
    assertFullFieldSet(sale1.items().get(0));
  }

  @Test
  void ordersTheEntireFilteredDatasetBeforeThreeRowPages() {
    for (int i = 0; i < 10; i++) {
      ingest.record(deletedSale(DAY_1, "SORT-" + i, Integer.toString(i == 9 ? 999 : i / 2)));
    }
    for (String direction : java.util.List.of("asc", "desc")) {
      var sort = new com.goldys.platform.semantic.RecordSort("totalIncTax", direction);
      var all = new java.util.ArrayList<DeletedSaleRow>();
      for (int page = 0; page < 4; page++)
        all.addAll(query.page(null, DAY_1, DAY_2, page, 3, sort).items());
      assertThat(all).hasSize(10);
      assertThat(all).extracting(DeletedSaleRow::saleNumber).doesNotHaveDuplicates();
      var values = all.stream().map(DeletedSaleRow::totalIncTax).toList();
      assertThat(values)
          .isSortedAccordingTo(
              direction.equals("asc")
                  ? java.util.Comparator.naturalOrder()
                  : java.util.Comparator.reverseOrder());
      assertThat(values.get(direction.equals("asc") ? 0 : 9)).isEqualByComparingTo("0");
      assertThat(values.get(direction.equals("desc") ? 0 : 9)).isEqualByComparingTo("999");
      int page = 0;
      assertThat(query.page(null, DAY_1, DAY_2, page, 3, sort).items())
          .isEqualTo(all.subList(0, 3));
    }
  }

  private void assertFullFieldSet(DeletedSaleRow r) {
    assertThat(r.tradingDate()).isEqualTo(DAY_1);
    assertThat(r.saleNumber()).isEqualTo("SALE-1");
    assertThat(r.orderType()).isEqualTo("DINE_IN");
    assertThat(r.note()).isEqualTo("Duplicate");
    assertThat(r.totalIncTax()).isEqualByComparingTo("100.00");
    assertThat(r.totalExTax()).isEqualByComparingTo("90.91");
    assertThat(r.totalTax()).isEqualByComparingTo("9.09");
    assertThat(r.totalCost()).isEqualByComparingTo("30.00");
    assertThat(r.openedRegisterName()).isEqualTo("Main Bar");
    assertThat(r.deletedRegisterName()).isEqualTo("Front Bar");
    assertThat(r.staffName()).isEqualTo("Alice");
    assertThat(r.deletedByStaffName()).isEqualTo("Carol");
    assertThat(r.tableNumber()).isEqualTo("T12");
    assertThat(r.siteId()).isEqualTo("96181");
    assertThat(r.customerName()).isEqualTo("Bob");
  }

  private DeletedSaleInput deletedSale(LocalDate date, String sale, String totalIncTax) {
    return new DeletedSaleInput(
        "LIGHTSPEED",
        date,
        sale,
        "DINE_IN",
        "Duplicate",
        new BigDecimal(totalIncTax),
        new BigDecimal("90.91"),
        new BigDecimal("9.09"),
        new BigDecimal("30.00"),
        "REG-OPEN",
        "Main Bar",
        "REG-DEL",
        "Front Bar",
        "Alice",
        "STAFF-1",
        "Carol",
        "STAFF-2",
        "T12",
        "96181",
        "Bob",
        rawRecord());
  }

  private UUID rawRecord() {
    UUID runId = UUID.randomUUID();
    UUID recordId = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run (id, source_system, connector_name, status, started_at, fetched_count, persisted_count) "
            + "values (?, 'LIGHTSPEED', 'test', 'SUCCESS', now(), 1, 1)",
        runId);
    jdbc.update(
        "insert into raw_record (id, ingestion_run_id, source_system, fetch_method, content_type, payload_bytes, payload_sha256, payload_byte_length, fetcher_identity, fetched_at) "
            + "values (?, ?, 'LIGHTSPEED', 'FILE_EXPORT', 'application/json', ?, ?, ?, 'test', now())",
        recordId,
        runId,
        new byte[] {1},
        "0".repeat(64),
        1);
    return recordId;
  }
}
