package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.StockWastageQuery;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ResolvedStockWastageQuery implements StockWastageQuery {
  private final JdbcTemplate jdbc;

  public ResolvedStockWastageQuery(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public List<WastageLine> wastageLines(LocalDate from, LocalDate to, int limit) {
    // The classified view carries the reporting mapping; the canonical row carries the parent
    // record and line identities the view does not expose.
    return jdbc.query(
        """
        select c.*, w.wastage_record_id, w.line_id,
               round(c.quantity * c.source_unit_cost, 4) as line_value
        from resolved_classified_wastage c
        join canonical_wastage w on w.source_system=c.source_system
          and w.source_record_ref=c.source_record_ref and w.superseded_at is null
        where c.wastage_date between ? and ?
        order by c.wastage_date desc, w.wastage_record_id desc, w.line_id
        limit ?
        """,
        (rs, n) ->
            new WastageLine(
                rs.getString("source_system"),
                rs.getString("source_record_ref"),
                rs.getInt("wastage_record_id"),
                rs.getInt("line_id"),
                rs.getObject("wastage_date", LocalDate.class),
                rs.getString("product_name_key"),
                rs.getObject("recipe_id", Integer.class),
                rs.getString("supplier_name"),
                rs.getBigDecimal("quantity"),
                rs.getString("unit"),
                rs.getString("unit_size"),
                rs.getBigDecimal("source_unit_cost"),
                rs.getBigDecimal("line_value"),
                rs.getString("reason"),
                rs.getString("sales_nature")),
        from,
        to,
        limit);
  }

  @Override
  public List<StocktakeHeader> stocktakes(LocalDate from, LocalDate to, int limit) {
    return jdbc.query(
        """
        select s.source_system, s.stocktake_id, s.stocktake_date, s.description, s.outlet_name,
               s.total_stock_value, s.is_partial, s.is_locked,
               l.line_count, l.lines_without_value, l.known_value, l.area_count
        from canonical_stocktake s
        cross join lateral (
          select count(*) as line_count,
                 count(*) filter (where c.line_value is null) as lines_without_value,
                 sum(c.line_value) as known_value,
                 count(distinct c.area_name) as area_count
          from canonical_stock_count c
          where c.source_system=s.source_system and c.stocktake_id=s.stocktake_id
            and c.superseded_at is null
        ) l
        where s.superseded_at is null and s.stocktake_date between ? and ?
        order by s.stocktake_date desc, s.stocktake_id desc
        limit ?
        """,
        (rs, n) ->
            new StocktakeHeader(
                rs.getString("source_system"),
                rs.getInt("stocktake_id"),
                rs.getObject("stocktake_date", LocalDate.class),
                rs.getString("description"),
                rs.getString("outlet_name"),
                rs.getBigDecimal("total_stock_value"),
                rs.getObject("is_partial", Boolean.class),
                rs.getObject("is_locked", Boolean.class),
                rs.getInt("line_count"),
                rs.getInt("lines_without_value"),
                rs.getBigDecimal("known_value"),
                rs.getInt("area_count")),
        from,
        to,
        limit);
  }

  @Override
  public List<StocktakeLine> stocktakeLines(int stocktakeId, int limit) {
    return jdbc.query(
        """
        select source_record_ref, line_id, area_name, stock_id, stock_code, product_name_key,
               supplier_name, quantity_on_hand, unit_of_measurement_name, unit_cost, line_value
        from canonical_stock_count
        where stocktake_id=? and superseded_at is null
        order by area_name nulls last, product_name_key, line_id
        limit ?
        """,
        (rs, n) ->
            new StocktakeLine(
                rs.getString("source_record_ref"),
                rs.getInt("line_id"),
                rs.getString("area_name"),
                rs.getObject("stock_id", Integer.class),
                rs.getString("stock_code"),
                rs.getString("product_name_key"),
                rs.getString("supplier_name"),
                rs.getBigDecimal("quantity_on_hand"),
                rs.getString("unit_of_measurement_name"),
                rs.getBigDecimal("unit_cost"),
                rs.getBigDecimal("line_value")),
        stocktakeId,
        limit);
  }
}
