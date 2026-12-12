package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.StockOrderQuery;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ResolvedStockOrderQuery implements StockOrderQuery {
  private final JdbcTemplate jdbc;

  public ResolvedStockOrderQuery(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public List<StockOrderHeader> ordersSince(LocalDate from) {
    return jdbc.query(
        """
        select source_system, stock_order_id, stock_order_no, order_date, supplier_id,
               supplier_name, status, order_total, nullif(btrim(invoice_reference_no), '')
                 as invoice_reference_no, is_credit_note, is_template
        from canonical_stock_order
        where superseded_at is null and order_date >= ?
        order by order_date desc, stock_order_id desc
        """,
        (rs, n) ->
            new StockOrderHeader(
                rs.getString("source_system"),
                rs.getInt("stock_order_id"),
                rs.getString("stock_order_no"),
                rs.getObject("order_date", LocalDate.class),
                rs.getObject("supplier_id", Integer.class),
                rs.getString("supplier_name"),
                rs.getString("status"),
                rs.getBigDecimal("order_total"),
                rs.getString("invoice_reference_no"),
                // Unknown flags read as false: the source always sends both on observed rows.
                rs.getBoolean("is_credit_note"),
                rs.getBoolean("is_template")),
        from);
  }
}
