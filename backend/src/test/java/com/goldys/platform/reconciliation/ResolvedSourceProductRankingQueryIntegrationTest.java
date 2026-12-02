package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.semantic.SourceProductRankingQuery;
import com.goldys.platform.semantic.SourceProductRankingQuery.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

/** Real PostgreSQL acceptance against temporary resolved relations; no production access. */
@SpringBootTest
@Import(PostgresContainerConfiguration.class)
@Transactional
class ResolvedSourceProductRankingQueryIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired SourceProductRankingQuery query;

  @BeforeEach
  void setup() {
    jdbc.execute(
        "create temporary table resolved_sale_line (site_number bigint,product_number text,sku text,item_name text,category_name text,trading_date date,quantity_sold numeric,amount numeric,total_tax numeric,source_system text) on commit drop");
    jdbc.execute(
        "create temporary table resolved_product_sales (product_name_key text,trading_date date,quantity_sold numeric,amount numeric,authoritative_source text) on commit drop");
    jdbc.execute(
        "create temporary table resolved_product_ranking_basis (product_name_key text,trading_date date,net_amount numeric) on commit drop");
  }

  void line(String date, String sku, String name, String units, String gross, String tax) {
    jdbc.update(
        "insert into resolved_sale_line values (96181,null,?,?,null,?::date,?::numeric,?::numeric,?::numeric,'LIGHTSPEED')",
        sku,
        name,
        date,
        units,
        gross,
        tax);
  }

  Selection select(Source source, String from, String to, Order order, int page, int limit) {
    return new Selection(
        source, LocalDate.parse(from), LocalDate.parse(to), null, order, page, limit);
  }

  @Test
  void historicalReturnsModifiersNameCollisionsAndDeterministicPagination() {
    line("2020-12-31", "B", "Parma", "1", "22", "2");
    line("2021-01-01", "A", "Parma", "2", "22", "2");
    line("2021-01-01", "A", "Parma", "-1", "-11", "-1");
    line("2021-01-01", "C", "No sauce", "10", "0", "0");
    line("2021-01-01", "D", "Parma", "1", "22", "2");
    var selection = select(Source.LIGHTSPEED, "2020-12-31", "2021-01-01", Order.REVENUE, 0, 1);
    var result = query.rank(selection);
    assertThat(result.basis()).isEqualTo(Basis.NET_REVENUE);
    assertThat(result.matchingGroups()).isEqualTo(4);
    assertThat(result.items().getFirst().revenue()).isEqualByComparingTo("20");
    assertThat(result.items().getFirst().identity()).contains("B");
    assertThat(
            query
                .rank(select(Source.LIGHTSPEED, "2020-12-31", "2021-01-01", Order.REVENUE, 1, 1))
                .items()
                .getFirst()
                .identity())
        .contains("D");
    assertThat(
            query
                .rank(
                    select(Source.LIGHTSPEED, "2020-12-31", "2021-01-01", Order.SIGNED_UNITS, 0, 1))
                .items()
                .getFirst()
                .name())
        .isEqualTo("No sauce");
    var export = query.export(selection);
    assertThat(export.items()).hasSize(4);
    assertThat(export.hasMore()).isFalse();
    assertThat(export.allGroups()).isTrue();
    assertThat(export.items().get(2).signedUnits()).isEqualByComparingTo("1");
  }

  @Test
  void partial2025UnknownAndUnsupportedTaxUseOneGrossBasisWithoutDroppingGroups() {
    line("2025-01-01", "A", "Exact known", "1", "11", "1");
    line("2025-12-31", "B", "Unknown tax", "1", "22", null);
    line("2025-12-31", "C", "Unknown amount", null, null, null);
    line("2025-12-31", "D", "Bad tax", "1", "11", "-1");
    var result =
        query.rank(select(Source.LIGHTSPEED, "2025-01-01", "2025-12-31", Order.REVENUE, 0, 100));
    assertThat(result.basis()).isEqualTo(Basis.GROSS_REVENUE);
    assertThat(result.observedDays()).isEqualTo(2);
    assertThat(result.items()).hasSize(4);
    assertThat(result.items().getLast().revenue()).isNull();
    assertThat(String.join(" ", result.notices()))
        .contains("Partial history can change rank", "not zero sales");
    assertThat(
            query
                .rank(
                    new Selection(
                        Source.LIGHTSPEED,
                        LocalDate.parse("2025-01-01"),
                        LocalDate.parse("2025-12-31"),
                        "Exact known",
                        Order.REVENUE,
                        0,
                        100))
                .basis())
        .isEqualTo(Basis.NET_REVENUE);
  }

  @Test
  void overlapAndPreCtbNeverAddSourcesOrBorrowTax() {
    line("2026-07-08", "A", "Parma", "10", "110", "10");
    jdbc.update("insert into resolved_product_sales values ('parma','2026-07-08',10,110,'CTB')");
    jdbc.update("insert into resolved_product_ranking_basis values ('parma','2026-07-08',null)");
    var ctb = query.rank(select(Source.CTB, "2026-07-08", "2026-07-08", Order.REVENUE, 0, 100));
    assertThat(ctb.items().getFirst().revenue()).isEqualByComparingTo("110");
    assertThat(ctb.basis()).isEqualTo(Basis.GROSS_REVENUE);
    assertThat(
            query
                .rank(select(Source.LIGHTSPEED, "2026-07-08", "2026-07-08", Order.REVENUE, 0, 100))
                .items()
                .getFirst()
                .revenue())
        .isEqualByComparingTo("100");
    assertThat(
            query
                .rank(select(Source.CTB, "2020-01-01", "2020-12-31", Order.REVENUE, 0, 100))
                .items())
        .isEmpty();
    jdbc.update("update resolved_product_ranking_basis set net_amount=100");
    assertThat(
            query
                .rank(select(Source.CTB, "2026-07-08", "2026-07-08", Order.REVENUE, 0, 100))
                .basis())
        .isEqualTo(Basis.NET_REVENUE);
  }

  @Test
  void exportFailsVisiblyAtSafeGroupCeilingInsteadOfTruncating() {
    jdbc.execute(
        "insert into resolved_sale_line select 96181,null,i::text,'Product',null,'2025-01-01'::date,1,11,1,'LIGHTSPEED' from generate_series(1,20001) i");
    assertThatThrownBy(
            () ->
                query.export(
                    select(Source.LIGHTSPEED, "2025-01-01", "2025-01-01", Order.REVENUE, 0, 20)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("20,000");
  }

  @Test
  void inclusiveLeapMonthDstAndCurrentDayRangesAndLiteralFilters() {
    for (String date :
        new String[] {"2024-02-28", "2024-02-29", "2024-03-01", "2026-10-04", "2026-12-02"})
      line(date, "A", "100% parma", "1", "11", "1");
    var selection =
        new Selection(
            Source.LIGHTSPEED,
            LocalDate.parse("2024-02-28"),
            LocalDate.parse("2026-12-02"),
            "%",
            Order.REVENUE,
            0,
            100);
    assertThat(query.rank(selection).items().getFirst().signedUnits()).isEqualByComparingTo("5");
    assertThat(query.rank(selection).observedDays()).isEqualTo(5);
    assertThatThrownBy(
            () ->
                new Selection(
                    Source.CTB,
                    LocalDate.parse("2020-01-01"),
                    LocalDate.parse("2031-01-01"),
                    null,
                    Order.REVENUE,
                    0,
                    100))
        .isInstanceOf(IllegalArgumentException.class);
  }
}
