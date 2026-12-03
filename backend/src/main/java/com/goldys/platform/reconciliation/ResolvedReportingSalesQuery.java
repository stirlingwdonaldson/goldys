package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.ReportingSalesQuery;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ResolvedReportingSalesQuery implements ReportingSalesQuery {
  private final JdbcTemplate jdbc;

  public ResolvedReportingSalesQuery(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public List<Sale> sales(LocalDate from, LocalDate to) {
    return jdbc.query(
        """
      select * from resolved_reporting_sales where trading_date between ? and ?
      order by trading_date, product_name_key
      """,
        (rs, n) ->
            new Sale(
                rs.getObject("trading_date", LocalDate.class),
                rs.getString("product_name_key"),
                rs.getBigDecimal("gross_amount"),
                rs.getBigDecimal("net_amount"),
                rs.getString("authoritative_source"),
                rs.getString("sales_nature")),
        from,
        to);
  }

  @Override
  public List<com.goldys.platform.semantic.FoodBevSplit> dailyFoodBev(
      LocalDate from, LocalDate to) {
    com.goldys.platform.semantic.catalog.MetricExecutionLimits.validateRange(
        new com.goldys.platform.semantic.catalog.TimeRange(
            from, to, com.goldys.platform.semantic.catalog.Calendar.CALENDAR));
    return jdbc.query(
        """
        select trading_date,
          case when count(*) filter(where sales_nature='FOOD')=0 then 0
            else sum(net_amount) filter(where sales_nature='FOOD') end food,
          case when count(*) filter(where sales_nature='BEVERAGE')=0 then 0
            else sum(net_amount) filter(where sales_nature='BEVERAGE') end beverage,
          case when count(*) filter(where sales_nature='OTHER')=0 then 0
            else sum(net_amount) filter(where sales_nature='OTHER') end other,
          case when count(*) filter(where sales_nature='UNKNOWN')=0 then 0
            else sum(net_amount) filter(where sales_nature='UNKNOWN') end unknown,
          sum(net_amount) net, sum(gross_amount) gross,
          sum(abs(net_amount)) filter(where sales_nature<>'OTHER') eligible,
          sum(abs(net_amount)) filter(where sales_nature in ('FOOD','BEVERAGE')) classified,
          count(*) lines,
          count(*) filter(where gross_amount is not null and net_amount is null) missing_tax,
          count(*) filter(where gross_amount is null) unresolved
        from resolved_reporting_sales where trading_date between ? and ?
        group by trading_date order by trading_date
        """,
        (rs, n) -> {
          var totals =
              com.goldys.platform.semantic.ClassifiedSalesTotals.fromAggregates(
                  rs.getBigDecimal("food"),
                  rs.getBigDecimal("beverage"),
                  rs.getBigDecimal("other"),
                  rs.getBigDecimal("unknown"),
                  rs.getBigDecimal("net"),
                  rs.getBigDecimal("gross"),
                  rs.getBigDecimal("eligible"),
                  rs.getBigDecimal("classified"),
                  rs.getLong("lines"),
                  rs.getLong("missing_tax"),
                  rs.getLong("unresolved"));
          return new com.goldys.platform.semantic.FoodBevSplit(
              rs.getObject("trading_date", LocalDate.class), totals.food(), totals.beverage());
        },
        from,
        to);
  }

  @Override
  public List<Sale> salesWithCosts(LocalDate from, LocalDate to) {
    return jdbc.query(
        """
      with sales as materialized (
        select * from resolved_reporting_sales where trading_date between ? and ?
      ), costs as materialized (
        select * from resolved_reporting_cost where trading_date between ? and ?
      )
      select s.*, c.known_cost, coalesce(c.cost_lines,1) cost_lines,
             coalesce(c.costed_lines,0) costed_lines
      from sales s left join costs c
        on c.trading_date=s.trading_date and c.product_name_key=s.product_name_key
        and s.net_amount is not null
      order by s.trading_date,s.product_name_key
      """,
        (rs, n) ->
            new Sale(
                rs.getObject("trading_date", LocalDate.class),
                rs.getString("product_name_key"),
                rs.getBigDecimal("gross_amount"),
                rs.getBigDecimal("net_amount"),
                rs.getString("authoritative_source"),
                rs.getString("sales_nature"),
                rs.getBigDecimal("known_cost"),
                rs.getLong("cost_lines"),
                rs.getLong("costed_lines")),
        from,
        to,
        from,
        to);
  }
}
