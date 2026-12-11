package com.goldys.platform.reconciliation;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
class PrepaidPaymentDates {
  private static final String MOVED =
      """
      with prepaid as (
        select p.trading_date, p.sale_number, p.payment_type_name, p.amount, p.tip,
               p.payment_count
        from canonical_payment p
        where p.superseded_at is null
          and (lower(btrim(p.payment_type_name)) like 'prepaid%'
               or lower(p.payment_type_name) like '%deposit%')
          and p.source_system = 'LIGHTSPEED'
      ), closed as (
        select evidence.sale_number, min(evidence.trading_date) as closed_date
        from (
          select s.sale_number, s.trading_date
          from prepaid p join canonical_sale_item s on s.sale_number = p.sale_number
          where s.superseded_at is null and s.source_system = 'LIGHTSPEED'
          union all
          select c.receipt_number, c.trading_date
          from prepaid p join resolved_receipt_mapping_claim c on c.receipt_number = p.sale_number
          where c.source_system = 'LIGHTSPEED'
        ) evidence
        group by evidence.sale_number
        having count(distinct evidence.trading_date) = 1
      )
      select prepaid.trading_date, closed.closed_date, prepaid.payment_type_name,
             prepaid.amount, prepaid.tip, prepaid.payment_count
      from prepaid join closed on closed.sale_number = prepaid.sale_number
      where closed.closed_date <> prepaid.trading_date
      """;

  private final JdbcTemplate jdbc;

  PrepaidPaymentDates(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  List<Moved> moved() {
    return jdbc.query(
        MOVED,
        (rs, n) ->
            new Moved(
                rs.getObject(1, LocalDate.class),
                rs.getObject(2, LocalDate.class),
                rs.getString(3),
                rs.getBigDecimal(4),
                rs.getBigDecimal(5),
                rs.getInt(6)));
  }

  record Moved(
      LocalDate createdDate,
      LocalDate closedDate,
      String paymentTypeName,
      BigDecimal amount,
      BigDecimal tip,
      int paymentCount) {}
}
