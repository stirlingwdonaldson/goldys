package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.semantic.ClassifiedSalesTotals;
import com.goldys.platform.semantic.FoodBevSplit;
import com.goldys.platform.semantic.ProductMetricsQuery;
import com.goldys.platform.semantic.ReportingSalesQuery;
import com.goldys.platform.semantic.ResolutionStateQuery;
import com.goldys.platform.semantic.catalog.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
@Transactional
class ProductMetricAggregationIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired MetricQueryService metrics;
  @Autowired ProductMetricsQuery products;
  @Autowired ResolutionStateQuery states;
  @Autowired ReportingSalesQuery reporting;
  @Autowired com.goldys.platform.semantic.SaleItemMetricsQuery saleItems;

  private static final LocalDate FROM = LocalDate.of(2016, 1, 1);
  private static final LocalDate TO = FROM.plusDays(100);

  @Test
  void saleItemCategorySqlLimitPreservesSupportedHistory() {
    jdbc.update(
        """
        insert into resolved_sale_item_day(trading_date,category_name,quantity,amount,
          resolution_type,authoritative_source,has_conflict,resolved_at)
        values (date '2016-01-01','bounded-category',2,20,'single','LIGHTSPEED',false,now())
        on conflict(trading_date,category_name) do nothing
        """);
    assertThat(saleItems.dailyByCategory(FROM, FROM.plusDays(3660)))
        .anySatisfy(
            row -> {
              assertThat(row.categoryName()).isEqualTo("bounded-category");
              assertThat(row.amount()).isEqualByComparingTo("20");
            });
  }

  @Test
  void largeHistoryUsesDailySqlTotalsAndTrustWithoutMaterializingProductRows() {
    jdbc.update("delete from resolved_product_sales where trading_date between ? and ?", FROM, TO);
    jdbc.update(
        """
        insert into resolved_product_sales(trading_date,product_name_key,quantity_sold,amount,
          resolution_type,authoritative_source,has_conflict,resolved_at)
        select date '2016-01-01'+(n/1000)::int, 'synthetic-'||(n%1000), 1, 1,
          'single','CTB',false,timestamptz '2026-01-01 00:00:00Z'
        from generate_series(0,100000) n
        """);
    assertThat(products.dailyTotals(FROM, TO)).hasSize(101);
    var total =
        (TimeSeriesResult)
            metrics.query(
                new MetricQuery(
                    MetricId.PRODUCT_SALES_AMOUNT,
                    new TimeRange(FROM, TO, Calendar.CALENDAR),
                    TimeGrain.TOTAL,
                    Set.of(),
                    null));
    assertThat(total.series().getFirst().points().getFirst().value())
        .isEqualByComparingTo("100001");
    assertThat(total.provenance().trust().authoritativeSource()).isEqualTo("CTB");
    var decade =
        (TimeSeriesResult)
            metrics.query(
                new MetricQuery(
                    MetricId.PRODUCT_SALES_AMOUNT,
                    new TimeRange(FROM, FROM.plusDays(3660), Calendar.CALENDAR),
                    TimeGrain.TOTAL,
                    Set.of(),
                    null));
    assertThat(decade.series().getFirst().points().getFirst().value())
        .isEqualByComparingTo("100001");
    assertThat(decade.notices()).anyMatch(n -> n.contains("without a resolved record"));
    assertThat(states.states(MetricId.PRODUCT_SALES_AMOUNT, FROM, TO)).hasSize(101);
    assertThat(products.qualifiedTopSellers(FROM, TO, 1).items().getFirst().amount())
        .isEqualByComparingTo("101");
    assertThatThrownBy(
            () ->
                metrics.query(
                    new MetricQuery(
                        MetricId.PRODUCT_SALES_AMOUNT,
                        new TimeRange(FROM, TO, Calendar.CALENDAR),
                        TimeGrain.DAY,
                        Set.of(Dimension.PRODUCT),
                        null)))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("point/work");
    jdbc.update(
        """
        update resolved_product_sales set amount=null,resolution_type='conflict',authoritative_source=null,
          has_conflict=true,resolved_at=timestamptz '2026-02-01 00:00:00Z'
        where trading_date=date '2016-01-01' and product_name_key='synthetic-0'
        """);
    assertThat(products.dailyTotals(FROM, FROM).getFirst().amount()).isNull();
    assertThat(products.dailyTotals(FROM, FROM).getFirst().quantitySold())
        .isEqualByComparingTo("1000");
    jdbc.update(
        """
        update resolved_product_sales set quantity_sold=null
        where trading_date=date '2016-01-02' and product_name_key='synthetic-0'
        """);
    assertThat(products.dailyTotals(FROM.plusDays(1), FROM.plusDays(1)).getFirst().quantitySold())
        .isNull();
    assertThat(products.dailyTotals(FROM.plusDays(1), FROM.plusDays(1)).getFirst().amount())
        .isEqualByComparingTo("1000");
    var dailyState = states.states(MetricId.PRODUCT_SALES_AMOUNT, FROM, FROM).getFirst();
    assertThat(dailyState.resolutionType()).isEqualTo("conflict");
    assertThat(dailyState.authoritativeSource()).isNull();
    assertThat(dailyState.resolvedAt()).isEqualTo(java.time.Instant.parse("2026-02-01T00:00:00Z"));
  }

  @Test
  void foodBeverageSqlUsesSameClassificationPolicyForLargeHistoryAndEdgeCases() {
    jdbc.execute(
        """
        create temporary table reporting_sales_fixture(trading_date date,product_name_key text,
          gross_amount numeric,net_amount numeric,authoritative_source text,sales_nature text) on commit drop
        """);
    jdbc.execute(
        """
        create or replace function resolved_reporting_sales_between(p_from date, p_to date)
        returns table (trading_date date, product_name_key varchar(512), gross_amount numeric(14,4),
          net_amount numeric, authoritative_source text, sales_nature varchar)
        language sql stable as $$
          select f.trading_date, f.product_name_key, f.gross_amount, f.net_amount,
            f.authoritative_source, f.sales_nature
          from reporting_sales_fixture f where f.trading_date between p_from and p_to
        $$
        """);
    jdbc.update(
        """
        insert into reporting_sales_fixture
        select date '2016-01-01'+(n/1000)::int,'synthetic-'||n,11,10,'CTB','FOOD'
        from generate_series(0,100000) n
        """);
    var days = reporting.dailyFoodBev(FROM, TO);
    assertThat(days).hasSize(101);
    assertThat(days.stream().map(FoodBevSplit::food).reduce(BigDecimal.ZERO, BigDecimal::add))
        .isEqualByComparingTo("1000010");
    var foodTotal =
        (TimeSeriesResult)
            metrics.query(
                new MetricQuery(
                    MetricId.SALES_FOOD,
                    new TimeRange(FROM, TO, Calendar.CALENDAR),
                    TimeGrain.TOTAL,
                    Set.of(),
                    null));
    assertThat(foodTotal.series().getFirst().points().getFirst().value())
        .isEqualByComparingTo("1000010");
    jdbc.update("delete from reporting_sales_fixture");
    var cases =
        List.of(
            List.of(sale("FOOD", "100", "95"), sale("UNKNOWN", "5", "5")),
            List.of(sale("FOOD", "100", "94.9999999"), sale("UNKNOWN", "5.0000001", "5.0000001")),
            List.of(
                sale("FOOD", "110", "100"),
                sale("FOOD", "-110", "-100"),
                sale("OTHER", "20", "20")),
            List.of(sale("FOOD", "0", "0")),
            List.of(sale("FOOD", "11", null)),
            List.of(sale("BEVERAGE", null, null)),
            List.of(sale("OTHER", "11", "10")),
            List.of(sale("FOOD", "11", "10"), sale("BEVERAGE", "22", "20")));
    int day = 0;
    for (var observations : cases) {
      LocalDate date = FROM.plusDays(day++);
      for (var sale : observations)
        jdbc.update(
            "insert into reporting_sales_fixture values (?,?,?,?,?,?)",
            date,
            "case",
            sale.gross(),
            sale.net(),
            sale.source(),
            sale.nature());
      var expected = ClassifiedSalesTotals.summarize(observations);
      assertThat(reporting.dailyFoodBev(date, date))
          .containsExactly(new FoodBevSplit(date, expected.food(), expected.beverage()));
    }
  }

  private ReportingSalesQuery.Sale sale(String nature, String gross, String net) {
    return new ReportingSalesQuery.Sale(
        FROM,
        "case",
        gross == null ? null : new BigDecimal(gross),
        net == null ? null : new BigDecimal(net),
        "CTB",
        nature);
  }
}
