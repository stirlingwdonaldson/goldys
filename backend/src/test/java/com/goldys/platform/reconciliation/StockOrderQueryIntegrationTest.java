package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.canonical.CanonicalStockOrderIngest;
import com.goldys.platform.canonical.StockOrderInput;
import com.goldys.platform.semantic.StockOrderQuery;
import com.goldys.platform.semantic.StockOrderQuery.StockOrderHeader;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class StockOrderQueryIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalStockOrderIngest ingest;
  @Autowired StockOrderQuery query;

  @BeforeEach
  void clean() {
    jdbc.update("truncate inventory_observation_receipt, canonical_stock_order");
  }

  @Test
  void returnsCurrentHeadersSinceDateNewestFirstAfterSupersession() {
    UUID first = raw(0);
    ingest.recordAll(
        List.of(
            order(1791, "2026-08-20", "WAIT_FOR_PDF_INV", "", "10034.84541", first),
            order(1790, "2026-08-19", "INVOICE_SENT", "INV-1", "62.19", first),
            order(1702, "2026-08-03", "NOT_EXPECTED", "", "0", first)));
    UUID later = raw(60);
    ingest.recordAll(
        List.of(order(1791, "2026-08-20", "INVOICE_SENT", "INV-2", "10034.8454", later)));
    // An older page processed afterwards must not regress the current version.
    ingest.recordAll(
        List.of(order(1791, "2026-08-20", "WAIT_FOR_PDF_INV", "", "10034.8454", raw(-60))));

    List<StockOrderHeader> orders = query.ordersSince(LocalDate.of(2026, 8, 19));

    assertThat(orders).extracting(StockOrderHeader::stockOrderId).containsExactly(1791, 1790);
    StockOrderHeader current = orders.getFirst();
    assertThat(current.sourceSystem()).isEqualTo("CTB");
    assertThat(current.status()).isEqualTo("INVOICE_SENT");
    assertThat(current.invoiceReferenceNo()).isEqualTo("INV-2");
    assertThat(current.orderTotal()).isEqualByComparingTo("10034.8454");
    assertThat(current.supplierId()).isEqualTo(12);
    assertThat(current.supplierName()).isEqualTo("Supplier A");
    assertThat(current.orderDate()).isEqualTo(LocalDate.of(2026, 8, 20));
    assertThat(current.creditNote()).isFalse();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_stock_order where stock_order_id=1791",
                Integer.class))
        .isEqualTo(2);
    assertThat(query.ordersSince(LocalDate.of(2026, 8, 1)))
        .filteredOn(o -> o.stockOrderId() == 1702)
        .singleElement()
        .satisfies(o -> assertThat(o.invoiceReferenceNo()).isNull());
  }

  private static StockOrderInput order(
      int id, String date, String status, String invoiceRef, String total, UUID raw) {
    return new StockOrderInput(
        "CTB",
        id,
        "1787-" + id,
        LocalDate.parse(date),
        12,
        "Supplier A",
        status,
        new BigDecimal(total),
        invoiceRef,
        null,
        false,
        false,
        raw);
  }

  private UUID raw(int secondsOffset) {
    UUID run = UUID.randomUUID(), raw = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','test','SUCCESS',now(),1,1)",
        run);
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'CTB','API','application/json',?, ?,1,'test',now() + make_interval(secs => ?))",
        raw,
        run,
        new byte[] {1},
        "0".repeat(64),
        secondsOffset);
    return raw;
  }
}
