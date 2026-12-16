package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalPlatformFigureIngest;
import com.goldys.platform.canonical.PlatformFigureInput;
import com.goldys.platform.semantic.DailySalesMetric;
import com.goldys.platform.semantic.InventoryMetricsQuery;
import com.goldys.platform.semantic.PlatformFigureComparison;
import com.goldys.platform.semantic.PlatformFigureComparison.Status;
import com.goldys.platform.semantic.PlatformFigureQuery;
import com.goldys.platform.semantic.SalesMetricsQuery;
import com.goldys.platform.semantic.WeeklyInventoryQuery;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class PlatformFigureQueryIntegrationTest {
  static final LocalDate MON = LocalDate.of(2026, 12, 7);
  static final LocalDate SUN = MON.plusDays(6);

  @Autowired JdbcTemplate jdbc;
  @Autowired CanonicalPlatformFigureIngest figures;
  @Autowired PlatformFigureQuery query;
  @MockitoBean SalesMetricsQuery sales;
  @MockitoBean InventoryMetricsQuery inventory;
  @MockitoBean WeeklyInventoryQuery stock;
  final List<PlatformFigureInput> inputs = new ArrayList<>();
  UUID raw;

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate table canonical_platform_figure, canonical_invoice_line, canonical_invoice,"
            + " canonical_daily_sales, canonical_sale_item, canonical_wastage cascade");
    raw = raw();
    when(inventory.purchasesRecordedThrough()).thenReturn(Optional.of(SUN));
    when(stock.stockCounts(any(), any())).thenReturn(List.of());
    when(sales.dailySales(any(), any()))
        .thenReturn(
            List.of(
                new DailySalesMetric(
                    MON,
                    new BigDecimal("990.00"),
                    new BigDecimal("900"),
                    BigDecimal.ZERO,
                    "X",
                    false)));
  }

  @Test
  void comparesEachPortalFigureWithItsCounterpart() {
    invoice("A", MON, "110.00", "100.00", "100.00");
    invoice("B", SUN, "55.00", "50.00", "60.00");
    jdbc.update(
        "insert into canonical_daily_sales(id,logical_entity_id,trading_date,source_system,source_record_ref,raw_record_id,total_sales,gst_total,net_total,valid_from,recorded_at) values (gen_random_uuid(),gen_random_uuid(),?,'LIGHTSPEED','d',?,1000.00,100.00,900.00,now(),now())",
        MON,
        raw);
    saleItem(MON, "FAST BAR", "Sale", 19, "1020.00");
    saleItem(MON, "Multiple Categories", "Sale", 20, "0.00");
    saleItem(MON, "FAST BAR", "Refund", 19, "-20.00");
    jdbc.update(
        "insert into canonical_wastage(id,logical_entity_id,source_system,source_record_ref,raw_record_id,wastage_date,product_name_key,quantity,cost,wastage_record_id,line_id,valid_from,recorded_at) values (gen_random_uuid(),gen_random_uuid(),'CTB','w',?,?,'x',1,12.50,1,1,now(),now())",
        raw,
        MON);

    figure("CTB_PORTAL", "food-pl", "purchases", "DTP", "PERIOD", MON, SUN, "165.00");
    figure("LIGHTSPEED_PORTAL", "sales-summary", "gross-sales", "site:1", "DAY", MON, MON, "1020");
    figure(
        "LIGHTSPEED_PORTAL",
        "sales-by-category",
        "category-gross-sales",
        "category:FAST BAR",
        "DAY",
        MON,
        MON,
        "1000.00");
    figure(
        "LIGHTSPEED_PORTAL",
        "sales-by-category",
        "category-gross-sales",
        "category:Products in multiple categories",
        "DAY",
        MON,
        MON,
        "0");
    figure(
        "LIGHTSPEED_PORTAL",
        "hourly-sales",
        "hourly-gross-sales",
        "hour:19",
        "DAY",
        MON,
        MON,
        "1020.00");
    figure(
        "LIGHTSPEED_PORTAL", "hourly-sales", "hourly-gross-sales", "hour:03", "DAY", MON, MON, "0");
    figure("LIGHTSPEED_PORTAL", "refunds", "refund-amount", "site:1", "DAY", MON, MON, "20.00");
    figure("LIGHTSPEED_PORTAL", "refunds", "refund-amount", "site:1", "DAY", SUN, SUN, "0");
    figure("LIGHTSPEED_PORTAL", "wastage", "wastage-net-cost", "site:1", "DAY", MON, MON, "3.00");
    figure(
        "LIGHTSPEED_PORTAL",
        "reconciliation",
        "takings-counted",
        "close:7",
        "DAY",
        MON,
        MON,
        "1004.00");
    figure(
        "LIGHTSPEED_PORTAL",
        "reconciliation",
        "takings-recorded",
        "close:7",
        "DAY",
        MON,
        MON,
        "1000.00");
    figure(
        "CTB_PORTAL", "missing-revenue", "revenue-missing", "Goldy's - IR", "DAY", MON, MON, "1");
    figures.recordAll(inputs);

    List<PlatformFigureComparison> rows = query.compare(MON, SUN);

    PlatformFigureComparison purchases = find(rows, "purchases", "DTP", MON);
    assertThat(purchases.ourMetric()).isEqualTo("invoice.total-inc-tax");
    assertThat(purchases.status()).isEqualTo(Status.AGREES);
    PlatformFigureComparison gross = find(rows, "gross-sales", "site:1", MON);
    assertThat(gross.ourValue()).isEqualByComparingTo("1020.00");
    assertThat(gross.status()).isEqualTo(Status.AGREES);
    assertThat(gross.resolvedMinusOurs()).isEqualByComparingTo("-10.00");
    assertThat(find(rows, "category-gross-sales", "category:FAST BAR", MON).status())
        .isEqualTo(Status.AGREES);
    assertThat(
            find(rows, "category-gross-sales", "category:Products in multiple categories", MON)
                .status())
        .isEqualTo(Status.AGREES);
    assertThat(find(rows, "hourly-gross-sales", "hour:19", MON).status()).isEqualTo(Status.AGREES);
    assertThat(find(rows, "hourly-gross-sales", "hour:03", MON).ourValue())
        .isEqualByComparingTo("0");
    assertThat(find(rows, "refund-amount", "site:1", MON).status()).isEqualTo(Status.AGREES);
    assertThat(find(rows, "refund-amount", "site:1", SUN).status()).isEqualTo(Status.OURS_MISSING);
    PlatformFigureComparison wastage = find(rows, "wastage-net-cost", "site:1", MON);
    assertThat(wastage.status()).isEqualTo(Status.DIFFERENCE);
    assertThat(wastage.difference()).isEqualByComparingTo("-9.50");
    assertThat(find(rows, "takings-counted", "close:7", MON).status()).isEqualTo(Status.DISAGREES);
    assertThat(find(rows, "takings-recorded", "close:7", MON).status())
        .isEqualTo(Status.PLATFORM_ONLY);
    assertThat(find(rows, "revenue-missing", "Goldy's - IR", MON).status())
        .isEqualTo(Status.NOT_COMPARED);

    assertThat(query.invoiceLineMismatches(MON, SUN))
        .singleElement()
        .satisfies(
            m -> {
              assertThat(m.invoiceNumber()).isEqualTo("B");
              assertThat(m.difference()).isEqualByComparingTo("10.00");
            });
  }

  @Test
  void invoiceComparisonWaitsForThePullToPassTheWeek() {
    invoice("A", MON, "110.00", "100.00", "100.00");
    when(inventory.purchasesRecordedThrough()).thenReturn(Optional.of(SUN.minusDays(1)));
    figure("CTB_PORTAL", "food-pl", "purchases", "DTP", "PERIOD", MON, SUN, "110.00");
    figures.recordAll(inputs);

    assertThat(find(query.compare(MON, SUN), "purchases", "DTP", MON).status())
        .isEqualTo(Status.OURS_MISSING);
  }

  private static PlatformFigureComparison find(
      List<PlatformFigureComparison> rows, String metric, String scope, LocalDate start) {
    return rows.stream()
        .filter(r -> r.metric().equals(metric) && r.scope().equals(scope))
        .filter(r -> r.periodStart().equals(start))
        .findFirst()
        .orElseThrow();
  }

  private void figure(
      String source,
      String report,
      String metric,
      String scope,
      String kind,
      LocalDate start,
      LocalDate end,
      String value) {
    inputs.add(
        new PlatformFigureInput(
            source,
            report,
            metric,
            scope,
            kind,
            start,
            end,
            new BigDecimal(value).setScale(6),
            metric.contains("missing") ? "COUNT" : "AUD",
            "UNKNOWN",
            Instant.now(),
            raw));
  }

  private void invoice(String number, LocalDate date, String total, String exTax, String lines) {
    UUID logical = UUID.randomUUID();
    jdbc.update(
        "insert into canonical_invoice (id, logical_entity_id, source_system, source_record_ref, raw_record_id, supplier_name, invoice_number, invoice_date, total_amount, amount_ex_tax, valid_from, recorded_at) values (gen_random_uuid(), ?, 'CTB', ?, ?, 'S', ?, ?, ?::numeric, ?::numeric, now(), now())",
        logical,
        number,
        raw,
        number,
        date,
        total,
        exTax);
    jdbc.update(
        "insert into canonical_invoice_line (id, logical_entity_id, source_system, source_record_ref, raw_record_id, invoice_number, invoice_date, product_name_key, line_total, invoice_logical_id, valid_from, recorded_at) values (gen_random_uuid(), gen_random_uuid(), 'CTB', ?, ?, ?, ?, 'item', ?::numeric, ?, now(), now())",
        number + "-1",
        raw,
        number,
        date,
        lines,
        logical);
  }

  private void saleItem(LocalDate date, String category, String type, int hour, String amount) {
    jdbc.update(
        """
        insert into canonical_sale_item (id, logical_entity_id, source_system, source_record_ref,
          raw_record_id, valid_from, recorded_at, trading_date, item_name, category_name, amount,
          total_tax, sale_type, sale_closed_ten_minute_time)
        values (gen_random_uuid(), gen_random_uuid(), 'LIGHTSPEED', gen_random_uuid()::text,
          ?, now(), now(), ?, 'item', ?, ?::numeric, 0, ?, make_time(?, 10, 0))
        """,
        raw,
        date,
        category,
        amount,
        type,
        hour);
  }

  private UUID raw() {
    UUID run = UUID.randomUUID(), id = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','test','SUCCESS',now(),1,1)",
        run);
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at) values (?,?,'CTB','API','application/json',?, ?,1,'test',now())",
        id,
        run,
        new byte[] {1},
        "0".repeat(64));
    return id;
  }
}
