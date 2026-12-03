package com.goldys.platform.reconciliation;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Component
public class ProjectionWriteLock {
  private final JdbcTemplate jdbc;

  public ProjectionWriteLock(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void acquire(DatedProjectionQueue.Kind kind) {
    jdbc.queryForObject(
        "select count(*) from pg_advisory_xact_lock(hashtextextended(?,0))",
        Long.class,
        "dated-projection:" + kind.name());
  }
}
