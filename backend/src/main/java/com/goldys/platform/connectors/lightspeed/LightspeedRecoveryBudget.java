package com.goldys.platform.connectors.lightspeed;

import java.time.Duration;
import java.util.function.LongSupplier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

/** Local execution limits; HTTP/upload/pool limits still require deployment verification. */
@Component
class LightspeedRecoveryBudget {
  private final LongSupplier nanos;
  private final long schedulingNanos;
  private final JdbcTemplate jdbc;

  @org.springframework.beans.factory.annotation.Autowired
  LightspeedRecoveryBudget(JdbcTemplate jdbc) {
    this(jdbc, System::nanoTime, Duration.ofSeconds(60));
  }

  LightspeedRecoveryBudget(JdbcTemplate jdbc, LongSupplier nanos, Duration scheduling) {
    this.jdbc = jdbc;
    this.nanos = nanos;
    schedulingNanos = scheduling.toNanos();
  }

  long start() {
    return nanos.getAsLong();
  }

  boolean expired(long start) {
    return nanos.getAsLong() - start >= schedulingNanos;
  }

  TransactionTemplate transaction(
      PlatformTransactionManager manager, boolean readOnly, int seconds) {
    var transaction = new TransactionTemplate(manager);
    transaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    transaction.setReadOnly(readOnly);
    transaction.setTimeout(seconds);
    if (readOnly) transaction.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
    return transaction;
  }

  void enter() {
    jdbc.execute("SET LOCAL lock_timeout = '1s'");
    jdbc.execute("SET LOCAL statement_timeout = '10s'");
    jdbc.execute("SET LOCAL idle_in_transaction_session_timeout = '15s'");
  }
}
