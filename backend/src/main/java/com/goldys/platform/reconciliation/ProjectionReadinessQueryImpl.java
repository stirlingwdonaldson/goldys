package com.goldys.platform.reconciliation;

import com.goldys.platform.semantic.ProjectionPendingException;
import com.goldys.platform.semantic.ProjectionReadinessQuery;
import java.time.LocalDate;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ProjectionReadinessQueryImpl implements ProjectionReadinessQuery {
  private final JdbcTemplate jdbc;

  public ProjectionReadinessQueryImpl(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public void requirePublished(Kind kind, LocalDate from, LocalDate to) {
    Boolean pending;
    if (kind == Kind.RECEIPT_EVIDENCE) {
      pending =
          jdbc.queryForObject(
              """
          SELECT coalesce((SELECT requested_generation > published_generation
          FROM receipt_evidence_projection_state WHERE singleton=true),true)
          """,
              Boolean.class);
    } else {
      pending =
          jdbc.queryForObject(
              """
          SELECT EXISTS(SELECT 1 FROM dated_projection_state
            WHERE projection_kind=? AND requested_generation>published_generation
              AND (?::date IS NULL OR trading_date>=?)
              AND (?::date IS NULL OR trading_date<=?))
          """,
              Boolean.class,
              kind.name(),
              from,
              from,
              to,
              to);
    }
    if (!Boolean.FALSE.equals(pending)) throw new ProjectionPendingException(kind);
  }
}
