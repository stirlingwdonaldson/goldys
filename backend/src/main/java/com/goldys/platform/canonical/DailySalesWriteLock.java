package com.goldys.platform.canonical;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Component
public class DailySalesWriteLock {
  private final JdbcTemplate jdbc;

  public DailySalesWriteLock(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public void acquire() {
    if (!TransactionSynchronizationManager.isActualTransactionActive()) {
      throw new IllegalStateException("Daily-sales writes require a transaction");
    }
    String isolation = jdbc.queryForObject("show transaction_isolation", String.class);
    if (!"read committed".equals(isolation)) {
      throw new IllegalStateException("Daily-sales writes require READ COMMITTED isolation");
    }
    jdbc.execute("select pg_advisory_xact_lock(7158726401129)");
  }
}
