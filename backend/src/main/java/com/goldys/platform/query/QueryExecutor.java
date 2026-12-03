package com.goldys.platform.query;

import com.goldys.platform.semantic.ProjectionReadinessQuery;
import java.util.Collection;
import java.util.List;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class QueryExecutor {
  private final JdbcTemplate jdbc;
  private final ProjectionReadinessQuery readiness;

  public QueryExecutor(
      @Qualifier("queryJdbcTemplate") JdbcTemplate jdbc, ProjectionReadinessQuery readiness) {
    this.jdbc = jdbc;
    this.readiness = readiness;
  }

  @Transactional(
      readOnly = true,
      isolation = Isolation.REPEATABLE_READ,
      propagation = org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
  List<List<Object>> execute(String sql, List<Object> params, Collection<String> datasets) {
    for (String dataset : datasets) {
      ProjectionReadinessQuery.Kind kind =
          switch (dataset) {
            case "resolved_payment_day" -> ProjectionReadinessQuery.Kind.PAYMENTS;
            case "resolved_sale_item_day" -> ProjectionReadinessQuery.Kind.SALE_ITEMS;
            case "resolved_deleted_sale_day" -> ProjectionReadinessQuery.Kind.DELETED_SALES;
            case "resolved_reservation_day" -> ProjectionReadinessQuery.Kind.RESERVATIONS;
            default -> null;
          };
      if (kind != null) readiness.requirePublished(kind, null, null);
    }
    jdbc.execute("SET LOCAL ROLE goldys_ro");
    return jdbc.query(
        sql,
        params.toArray(),
        rs -> {
          java.util.List<List<Object>> out = new java.util.ArrayList<>();
          int cols = rs.getMetaData().getColumnCount();
          while (rs.next()) {
            java.util.List<Object> row = new java.util.ArrayList<>(cols);
            for (int i = 1; i <= cols; i++) {
              row.add(rs.getObject(i));
            }
            out.add(row);
          }
          return out;
        });
  }
}
