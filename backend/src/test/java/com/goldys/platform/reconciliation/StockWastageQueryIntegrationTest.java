package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.canonical.*;
import com.goldys.platform.semantic.StockWastageQuery;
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
class StockWastageQueryIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalStockCountIngest counts;
  @Autowired CanonicalStocktakeIngest headers;
  @Autowired CanonicalWastageIngest waste;
  @Autowired StockWastageQuery query;
  final LocalDate date = LocalDate.of(2026, 12, 9);

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate inventory_observation_receipt,canonical_stock_count,canonical_stocktake,canonical_wastage");
  }

  @Test
  void wastageLinesKeepParentIdentityValueAndMissingCost() {
    UUID raw = raw();
    waste.record(wastage(149, 1, "0.5", "56.65", raw));
    waste.record(wastage(149, 2, "4", null, raw));

    var lines = query.wastageLines(date, date, 10);

    assertThat(lines).hasSize(2);
    assertThat(lines).allMatch(l -> l.wastageRecordId() == 149);
    var valued = lines.stream().filter(l -> l.lineId() == 1).findFirst().orElseThrow();
    assertThat(valued.lineValue()).isEqualByComparingTo("28.325");
    assertThat(valued.reason()).isEqualTo("Expired");
    assertThat(valued.salesNature()).isEqualTo("UNKNOWN");
    var unvalued = lines.stream().filter(l -> l.lineId() == 2).findFirst().orElseThrow();
    assertThat(unvalued.unitCost()).isNull();
    assertThat(unvalued.lineValue()).isNull();
    assertThat(query.wastageLines(date.plusDays(1), date.plusDays(1), 10)).isEmpty();
  }

  @Test
  void stocktakeSummaryCountsOnlyCurrentLinesAndLeavesUnvaluedLinesOut() {
    UUID raw = raw();
    headers.record(
        new StocktakeInput(
            "CTB", 40, date, "Week 50", "Pub", new BigDecimal("99.00"), false, true, raw));
    counts.record(count(1, "Cool room", "5", "12.50", raw));
    counts.record(count(2, "Dry store", "2", null, raw));
    counts.record(count(1, "Cool room", "6", "15.00", raw()));

    var header = query.stocktakes(date, date, 10).getFirst();

    assertThat(header.stocktakeId()).isEqualTo(40);
    assertThat(header.lineCount()).isEqualTo(2);
    assertThat(header.linesWithoutValue()).isEqualTo(1);
    assertThat(header.knownLineValue()).isEqualByComparingTo("15.00");
    assertThat(header.sourceTotalValue()).isEqualByComparingTo("99.00");
    assertThat(header.areaCount()).isEqualTo(2);
    assertThat(header.locked()).isTrue();

    var lines = query.stocktakeLines(40, 10);
    assertThat(lines)
        .extracting(StockWastageQuery.StocktakeLine::area)
        .containsExactly("Cool room", "Dry store");
    assertThat(lines.getFirst().quantity()).isEqualByComparingTo("6");
    assertThat(lines.get(1).lineValue()).isNull();
  }

  private WastageInput wastage(int record, int line, String qty, String cost, UUID raw) {
    return new WastageInput(
        "CTB",
        record,
        line,
        date,
        "chips",
        new BigDecimal(qty),
        cost == null ? null : new BigDecimal(cost),
        "Expired",
        "Sealane",
        "kilograms",
        null,
        null,
        raw);
  }

  private StockCountInput count(int line, String area, String qty, String value, UUID raw) {
    return new StockCountInput(
        "CTB",
        40,
        line,
        date,
        "item " + line,
        new BigDecimal(qty),
        100 + line,
        "C" + line,
        "KG",
        null,
        value == null ? null : new BigDecimal(value),
        null,
        area,
        null,
        raw);
  }

  private UUID raw() {
    UUID run = UUID.randomUUID(), raw = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','test','SUCCESS',now(),1,1)",
        run);
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'CTB','API','application/json',?, ?,1,'test',now())",
        raw,
        run,
        new byte[] {1},
        "0".repeat(64));
    return raw;
  }
}
