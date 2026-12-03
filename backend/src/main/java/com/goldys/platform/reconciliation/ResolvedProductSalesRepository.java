package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.catalog.Calendar;
import com.goldys.platform.semantic.catalog.MetricExecutionLimits;
import com.goldys.platform.semantic.catalog.TimeRange;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

interface ResolvedProductSalesRepository
    extends JpaRepository<ResolvedProductSales, ResolvedProductSales.Id> {

  Optional<ResolvedProductSales> findByTradingDateAndProductNameKey(LocalDate date, String key);

  List<ResolvedProductSales> findByTradingDateBetweenOrderByTradingDateAscProductNameKeyAsc(
      LocalDate from, LocalDate to, Pageable pageable);

  default List<ResolvedProductSales> findBoundedByTradingDate(LocalDate from, LocalDate to) {
    MetricExecutionLimits.validateRange(new TimeRange(from, to, Calendar.CALENDAR));
    int limit = MetricExecutionLimits.MAX_INPUT_ROWS;
    List<ResolvedProductSales> rows =
        findByTradingDateBetweenOrderByTradingDateAscProductNameKeyAsc(
            from, to, PageRequest.of(0, limit + 1));
    if (rows.size() > limit) {
      throw new IllegalArgumentException(
          "Metric product input exceeds row limit; shorten the range or use source ranking/export");
    }
    return rows;
  }

  @org.springframework.data.jpa.repository.Query(
      value =
          """
      select count(distinct product_name_key) from resolved_product_sales
      where trading_date between :from and :to
      """,
      nativeQuery = true)
  long productCount(LocalDate from, LocalDate to);

  interface DailyTotal {
    LocalDate getTradingDate();

    java.math.BigDecimal getAmount();

    java.math.BigDecimal getQuantity();

    boolean getConflict();
  }

  @org.springframework.data.jpa.repository.Query(
      value =
          """
      select trading_date as "tradingDate",
        case when count(amount)=count(*) then sum(amount) end amount,
        case when count(quantity_sold)=count(*) then sum(quantity_sold) end quantity,
        bool_or(has_conflict) conflict
      from resolved_product_sales where trading_date between :from and :to
      group by trading_date order by trading_date
      """,
      nativeQuery = true)
  List<DailyTotal> dailyTotals(LocalDate from, LocalDate to);

  interface DailyState {
    LocalDate getTradingDate();

    String getResolutionType();

    String getSource();

    java.time.Instant getResolvedAt();
  }

  @org.springframework.data.jpa.repository.Query(
      value =
          """
      select trading_date as "tradingDate",
        case max(case resolution_type when 'agreed' then 0 when 'rule' then 1
          when 'override' then 2 when 'conflict' then 4 else 3 end)
          when 0 then 'agreed' when 1 then 'rule' when 2 then 'override'
          when 4 then 'conflict' else 'single' end as "resolutionType",
        case when count(authoritative_source)=count(*) and count(distinct authoritative_source)=1
          then min(authoritative_source) end source,
        max(resolved_at) as "resolvedAt"
      from resolved_product_sales where trading_date between :from and :to
      group by trading_date order by trading_date
      """,
      nativeQuery = true)
  List<DailyState> dailyStates(LocalDate from, LocalDate to);

  interface ProductTotal {
    String getName();

    java.math.BigDecimal getAmount();

    java.math.BigDecimal getQuantity();

    boolean getConflict();
  }

  @org.springframework.data.jpa.repository.Query(
      value =
          """
      select product_name_key name, sum(amount) amount,
        sum(quantity_sold) filter(where amount is not null) quantity, bool_or(has_conflict) conflict
      from resolved_product_sales where trading_date between :from and :to
      group by product_name_key having count(amount)>0
      order by sum(amount) desc, product_name_key collate "C"
      """,
      nativeQuery = true)
  List<ProductTotal> productTotals(LocalDate from, LocalDate to, Pageable pageable);

  @org.springframework.data.jpa.repository.Query(
      value =
          """
      select count(*) from (
        select product_name_key from resolved_product_sales where trading_date between :from and :to
        group by product_name_key having count(amount)=0) unavailable
      """,
      nativeQuery = true)
  long unavailableProducts(LocalDate from, LocalDate to);

  long countByHasConflictTrue();
}
