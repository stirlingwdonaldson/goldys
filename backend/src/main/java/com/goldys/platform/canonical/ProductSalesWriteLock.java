package com.goldys.platform.canonical;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Component
public class ProductSalesWriteLock {
  private final JdbcTemplate jdbc;

  public ProductSalesWriteLock(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public void acquire() {
    if (!TransactionSynchronizationManager.isActualTransactionActive()) {
      throw new IllegalStateException("Product-sales writes require a transaction");
    }
    String isolation = jdbc.queryForObject("show transaction_isolation", String.class);
    if (!"read committed".equals(isolation)) {
      throw new IllegalStateException("Product-sales writes require READ COMMITTED isolation");
    }
    jdbc.execute("select pg_advisory_xact_lock(7158726401130)");
  }
}
