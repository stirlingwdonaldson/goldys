package com.goldys.platform.reconciliation;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DatedProjectionQueue {
  public enum Kind {
    PAYMENTS,
    SALE_ITEMS,
    DELETED_SALES,
    RESERVATIONS
  }

  public record Pending(Kind kind, LocalDate date, long generation) {}

  public record Health(
      Kind kind,
      long pending,
      long failed,
      Instant oldestPendingAt,
      LocalDate oldestPendingDate,
      Instant lastPublishedAt) {}

  private final JdbcTemplate jdbc;

  public DatedProjectionQueue(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void request(Kind kind, LocalDate date) {
    java.util.Objects.requireNonNull(kind, "Projection kind is required");
    java.util.Objects.requireNonNull(date, "Projection date is required");
    Requests requests = null;
    for (var synchronization :
        org.springframework.transaction.support.TransactionSynchronizationManager
            .getSynchronizations()) {
      if (synchronization instanceof Requests pending && pending.owner == this) {
        requests = pending;
        break;
      }
    }
    if (requests == null) {
      requests = new Requests();
      org.springframework.transaction.support.TransactionSynchronizationManager
          .registerSynchronization(requests);
    }
    if (requests.flushed)
      throw new IllegalStateException("Projection requests must precede commit preparation");
    requests.keys.add(new Key(kind, date));
  }

  private record Key(Kind kind, LocalDate date) implements Comparable<Key> {
    public int compareTo(Key other) {
      int domain = kind.compareTo(other.kind);
      return domain == 0 ? date.compareTo(other.date) : domain;
    }
  }

  private final class Requests
      implements org.springframework.transaction.support.TransactionSynchronization {
    private final DatedProjectionQueue owner = DatedProjectionQueue.this;
    private final java.util.SortedSet<Key> keys = new java.util.TreeSet<>();
    private boolean flushed;

    @Override
    public void beforeCommit(boolean readOnly) {
      if (readOnly)
        throw new IllegalStateException("Projection requests require a writable transaction");
      flushed = true;
      for (Key key : keys) persist(key);
    }
  }

  private void persist(Key key) {
    jdbc.update(
        """
        INSERT INTO dated_projection_state(projection_kind,trading_date,requested_generation,first_pending_at)
        VALUES(?,?,1,CURRENT_TIMESTAMP)
        ON CONFLICT(projection_kind,trading_date) DO UPDATE SET
          first_pending_at=CASE WHEN dated_projection_state.requested_generation=dated_projection_state.published_generation
            THEN CURRENT_TIMESTAMP ELSE dated_projection_state.first_pending_at END,
          requested_generation=dated_projection_state.requested_generation+1
        """,
        key.kind().name(),
        key.date());
  }

  @Transactional(readOnly = true)
  public List<Pending> pending(Kind kind, int limit) {
    if (limit < 1 || limit > 100)
      throw new IllegalArgumentException("Projection batch must be 1–100 dates");
    return jdbc.query(
        """
        SELECT trading_date,requested_generation FROM dated_projection_state
        WHERE projection_kind=? AND requested_generation>published_generation
        ORDER BY last_attempt_at NULLS FIRST,first_pending_at,trading_date LIMIT ?
        """,
        (rs, row) -> new Pending(kind, rs.getDate(1).toLocalDate(), rs.getLong(2)),
        kind.name(),
        limit);
  }

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void failed(Pending work) {
    jdbc.update(
        """
        UPDATE dated_projection_state SET last_attempt_at=CURRENT_TIMESTAMP,
          attempt_count=attempt_count+1,last_failure_type='PROJECTION_REFRESH_FAILED',last_failure_generation=?
        WHERE projection_kind=? AND trading_date=? AND published_generation<?
          AND (last_failure_generation IS NULL OR last_failure_generation<=?)
        """,
        work.generation(),
        work.kind().name(),
        work.date(),
        work.generation(),
        work.generation());
  }

  @Transactional(
      readOnly = true,
      isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
  public Health health(Kind kind, LocalDate from, LocalDate to) {
    if ((from == null) != (to == null) || (from != null && from.isAfter(to)))
      throw new IllegalArgumentException("Projection range must have ordered boundaries");
    var counts =
        jdbc.queryForMap(
            """
        SELECT count(*) FILTER(WHERE requested_generation>published_generation) AS pending,
          count(*) FILTER(WHERE requested_generation>published_generation AND last_failure_generation>published_generation) AS failed,
          min(first_pending_at) FILTER(WHERE requested_generation>published_generation) AS oldest,
          max(last_published_at) AS published
        FROM dated_projection_state WHERE projection_kind=?
          AND (CAST(? AS date) IS NULL OR trading_date BETWEEN CAST(? AS date) AND CAST(? AS date))
        """,
            kind.name(),
            from,
            from,
            to);
    var dates =
        jdbc.query(
            """
        SELECT trading_date FROM dated_projection_state WHERE projection_kind=?
          AND requested_generation>published_generation
          AND (CAST(? AS date) IS NULL OR trading_date BETWEEN CAST(? AS date) AND CAST(? AS date))
        ORDER BY first_pending_at,trading_date LIMIT 1
        """,
            (rs, row) -> rs.getDate(1).toLocalDate(),
            kind.name(),
            from,
            from,
            to);
    return new Health(
        kind,
        ((Number) counts.get("pending")).longValue(),
        ((Number) counts.get("failed")).longValue(),
        instant(counts.get("oldest")),
        dates.isEmpty() ? null : dates.getFirst(),
        instant(counts.get("published")));
  }

  private static Instant instant(Object value) {
    return value == null ? null : ((java.sql.Timestamp) value).toInstant();
  }
}
