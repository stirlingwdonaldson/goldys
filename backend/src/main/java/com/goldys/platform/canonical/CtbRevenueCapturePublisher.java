package com.goldys.platform.canonical;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class CtbRevenueCapturePublisher {
  private final JdbcTemplate jdbc;
  private final CanonicalDailySalesService daily;
  private final DailySalesWriteLock lock;
  private final TransactionTemplate transactions;

  CtbRevenueCapturePublisher(
      JdbcTemplate jdbc,
      CanonicalDailySalesService daily,
      DailySalesWriteLock lock,
      PlatformTransactionManager manager) {
    this.jdbc = jdbc;
    this.daily = daily;
    this.lock = lock;
    transactions = new TransactionTemplate(manager);
    transactions.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    transactions.setTimeout(60);
  }

  void publish(CtbRevenueCapture capture) {
    if (capture.pages().isEmpty() || capture.pages().size() > 250)
      throw new IllegalArgumentException("Expected 1–250 retained revenue pages");
    UUID id = transactions.execute(status -> retain(capture));
    try {
      String outcome = transactions.execute(status -> publish(id));
      if ("HELD".equals(outcome) || "STALE".equals(outcome))
        throw new ConnectorFetchException(
            "CTB_REVENUE_CAPTURE_HELD",
            "Revenue capture overlaps accepted evidence; review capture " + id);
    } catch (RuntimeException failure) {
      transactions.executeWithoutResult(
          status ->
              jdbc.update(
                  "update ctb_revenue_capture set status='HELD',qualification='Publication failed; retained evidence requires review' where id=? and status='CAPTURED'",
                  id));
      throw failure;
    }
  }

  public RecoveryPreview preview(UUID id) {
    return transactions.execute(
        status -> {
          var row =
              jdbc.queryForMap(
                  "select manifest_sha256,status,qualification from ctb_revenue_capture where id=?",
                  id);
          var pages =
              jdbc.queryForList(
                  "select raw_record_id from ctb_revenue_capture_page where capture_id=? order by page_ordinal",
                  UUID.class,
                  id);
          if (pages.isEmpty() || pages.size() > 250)
            throw new IllegalArgumentException("Expected 1–250 retained revenue pages");
          String state = (String) row.get("status");
          boolean retryable =
              state.equals("CAPTURED")
                  || (state.equals("HELD")
                      && "Publication failed; retained evidence requires review"
                          .equals(row.get("qualification")));
          return new RecoveryPreview(
              id, (String) row.get("manifest_sha256"), state, pages, retryable);
        });
  }

  public record RecoveryPreview(
      UUID captureId,
      String manifestSha256,
      String status,
      java.util.List<UUID> rawIds,
      boolean retryable) {}

  public RecoveryPreview recover(UUID id, String manifest, UUID actor, CtbRevenueCapture evidence) {
    if (actor == null || manifest == null || !manifest.matches("[a-f0-9]{64}"))
      throw new IllegalArgumentException("Actor and exact manifest SHA-256 are required");
    if (!fingerprint(evidence).equals(manifest))
      throw new IllegalArgumentException("Retained raw manifest differs");
    UUID attempt = UUID.randomUUID();
    transactions.executeWithoutResult(
        status -> {
          var preview = preview(id);
          if (!preview.manifestSha256().equals(manifest)
              || (!preview.retryable() && !preview.status().equals("PUBLISHED")))
            throw new IllegalArgumentException("Capture is not retryable or manifest differs");
          jdbc.update(
              "insert into ctb_revenue_recovery_attempt values (?,?,?,?,?,'REQUESTED')",
              attempt,
              id,
              actor,
              OffsetDateTime.now(java.time.ZoneOffset.UTC),
              manifest);
        });
    try {
      String outcome =
          transactions.execute(
              status -> {
                lock.acquire();
                var current =
                    jdbc.queryForMap(
                        "select manifest_sha256,status,qualification from ctb_revenue_capture where id=? for update",
                        id);
                if (!manifest.equals(current.get("manifest_sha256")))
                  throw new IllegalArgumentException("Capture manifest differs");
                if (!fingerprint(normalized(evidence))
                    .equals(fingerprint(normalized(loadCapture(id)))))
                  throw new IllegalArgumentException("Retained rows differ from raw manifest");
                String state = (String) current.get("status");
                if (state.equals("HELD")
                    && "Publication failed; retained evidence requires review"
                        .equals(current.get("qualification"))) {
                  jdbc.update(
                      "update ctb_revenue_capture set status='CAPTURED',qualification=null where id=?",
                      id);
                } else if (!state.equals("CAPTURED") && !state.equals("PUBLISHED")) {
                  throw new IllegalArgumentException("Capture is no longer retryable");
                }
                return publish(id);
              });
      finishRecovery(attempt, outcome);
      return preview(id);
    } catch (RuntimeException failure) {
      finishRecovery(attempt, "FAILED");
      throw failure;
    }
  }

  private void finishRecovery(UUID attempt, String outcome) {
    transactions.executeWithoutResult(
        status ->
            jdbc.update(
                "update ctb_revenue_recovery_attempt set outcome=? where id=? and outcome='REQUESTED'",
                outcome,
                attempt));
  }

  private static String fingerprint(CtbRevenueCapture capture) {
    try {
      byte[] bytes =
          new com.fasterxml.jackson.databind.ObjectMapper()
              .findAndRegisterModules()
              .writeValueAsBytes(capture);
      return java.util.HexFormat.of()
          .formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (java.io.IOException | java.security.NoSuchAlgorithmException failure) {
      throw new IllegalArgumentException("Cannot fingerprint revenue manifest", failure);
    }
  }

  private CtbRevenueCapture loadCapture(UUID id) {
    var since =
        jdbc.queryForObject(
            "select since_date from ctb_revenue_capture where id=?", java.time.LocalDate.class, id);
    var pages =
        jdbc.query(
            "select page_ordinal,raw_record_id from ctb_revenue_capture_page where capture_id=? order by page_ordinal",
            (rs, n) ->
                new java.util.AbstractMap.SimpleEntry<>(rs.getInt(1), rs.getObject(2, UUID.class)),
            id);
    return new CtbRevenueCapture(
        pages.stream()
            .map(
                page ->
                    new CtbRevenueCapture.Page(
                        page.getValue(),
                        jdbc.query(
                            "select revenue_id,trading_date,total_sales,gst_total,net_total from ctb_revenue_capture_row where capture_id=? and page_ordinal=? order by row_ordinal",
                            (rs, n) ->
                                new CtbRevenueCapture.Row(
                                    rs.getLong(1),
                                    rs.getObject(2, java.time.LocalDate.class),
                                    rs.getBigDecimal(3),
                                    rs.getBigDecimal(4),
                                    rs.getBigDecimal(5)),
                            id,
                            page.getKey())))
            .toList(),
        since);
  }

  private static CtbRevenueCapture normalized(CtbRevenueCapture capture) {
    return new CtbRevenueCapture(
        capture.pages().stream()
            .map(
                page ->
                    new CtbRevenueCapture.Page(
                        page.rawId(),
                        page.rows().stream()
                            .map(
                                row ->
                                    new CtbRevenueCapture.Row(
                                        row.revenueId(),
                                        row.date(),
                                        row.total().stripTrailingZeros(),
                                        row.gst().stripTrailingZeros(),
                                        row.net().stripTrailingZeros()))
                            .toList()))
            .toList(),
        capture.since());
  }

  private UUID retain(CtbRevenueCapture capture) {
    lock.acquire();
    UUID first = capture.pages().getFirst().rawId();
    String manifest = fingerprint(capture);
    var existing =
        jdbc.query(
            "select id from ctb_revenue_capture where first_raw_id=? and since_date is not distinct from ?",
            (rs, n) -> rs.getObject(1, UUID.class),
            first,
            capture.since());
    if (!existing.isEmpty()) {
      UUID prior = existing.getFirst();
      String stored =
          jdbc.queryForObject(
              "select manifest_sha256 from ctb_revenue_capture where id=?", String.class, prior);
      if (!manifest.equals(stored))
        throw new IllegalArgumentException("Revenue replay manifest differs from retained capture");
      jdbc.update(
          "update ctb_revenue_capture set status='CAPTURED',qualification=null where id=? and status='HELD' and qualification='Publication failed; retained evidence requires review'",
          prior);
      return prior;
    }
    UUID id = UUID.randomUUID();
    UUID run = null;
    Instant from = null;
    Instant to = null;
    for (var page : capture.pages()) {
      var evidence =
          jdbc.queryForMap(
              "select r.ingestion_run_id,r.fetched_at,i.started_at from raw_record r join ingestion_run i on i.id=r.ingestion_run_id where r.id=? and r.source_system='CTB' and r.fetcher_identity='ctb-revenue'",
              page.rawId());
      UUID pageRun = (UUID) evidence.get("ingestion_run_id");
      Instant fetched = ((java.sql.Timestamp) evidence.get("fetched_at")).toInstant();
      if (run != null && !run.equals(pageRun))
        throw new IllegalArgumentException("Revenue pages belong to different runs");
      if (to != null && fetched.isBefore(to))
        throw new IllegalArgumentException("Revenue pages are out of capture order");
      run = pageRun;
      if (from == null) from = ((java.sql.Timestamp) evidence.get("started_at")).toInstant();
      if (fetched.isBefore(from))
        throw new IllegalArgumentException("Revenue page predates its run");
      to = fetched;
    }
    jdbc.update(
        "insert into ctb_revenue_capture(id,ingestion_run_id,first_raw_id,captured_from,captured_to,since_date,status,manifest_sha256) values (?,?,?,?,?,?,'CAPTURED',?)",
        id,
        run,
        first,
        OffsetDateTime.ofInstant(from, java.time.ZoneOffset.UTC),
        OffsetDateTime.ofInstant(to, java.time.ZoneOffset.UTC),
        capture.since(),
        manifest);
    for (int p = 0; p < capture.pages().size(); p++) {
      var page = capture.pages().get(p);
      jdbc.update("insert into ctb_revenue_capture_page values (?,?,?)", id, p, page.rawId());
      for (int r = 0; r < page.rows().size(); r++) {
        var row = page.rows().get(r);
        jdbc.update(
            "insert into ctb_revenue_capture_row values (?,?,?,?,?,?,?,?)",
            id,
            p,
            r,
            row.revenueId(),
            row.date(),
            row.total(),
            row.gst(),
            row.net());
      }
    }
    return id;
  }

  private String publish(UUID id) {
    lock.acquire();
    String state =
        jdbc.queryForObject(
            "select status from ctb_revenue_capture where id=? for update", String.class, id);
    if (!state.equals("CAPTURED")) return state;
    Integer newer =
        jdbc.queryForObject(
            "select count(*) from ctb_revenue_capture accepted join ctb_revenue_capture candidate on candidate.id=? where accepted.status='PUBLISHED' and accepted.captured_to >= candidate.captured_from",
            Integer.class,
            id);
    if (newer != null && newer > 0) {
      boolean stale =
          Boolean.TRUE.equals(
              jdbc.queryForObject(
                  "select exists(select 1 from ctb_revenue_capture accepted join ctb_revenue_capture candidate on candidate.id=? where accepted.status='PUBLISHED' and accepted.captured_from > candidate.captured_to)",
                  Boolean.class,
                  id));
      String outcome = stale ? "STALE" : "HELD";
      jdbc.update(
          "update ctb_revenue_capture set status=?,qualification='Older or overlapping local delivery; no upstream revision assumed' where id=?",
          outcome,
          id);
      return outcome;
    }
    boolean membershipLost =
        Boolean.TRUE.equals(
            jdbc.queryForObject(
                "select exists(select 1 from ctb_revenue_capture_row prior where prior.capture_id=(select id from ctb_revenue_capture where status='PUBLISHED' order by captured_to desc,id limit 1) and not exists(select 1 from ctb_revenue_capture_row candidate where candidate.capture_id=? and candidate.revenue_id=prior.revenue_id and candidate.trading_date=prior.trading_date))",
                Boolean.class,
                id));
    if (membershipLost)
      return hold(
          id,
          "Accepted revenue identity is missing or moved; source absence authority is unverified");
    boolean legacyConflict =
        Boolean.TRUE.equals(
            jdbc.queryForObject(
                "select exists(select 1 from canonical_daily_sales d left join raw_record r on r.id=d.raw_record_id join ctb_revenue_capture c on c.id=? where d.source_system='CTB' and d.superseded_at is null and (r.fetched_at is null or r.fetched_at>=c.captured_from) and not exists(select 1 from ctb_revenue_publication p where p.canonical_version_id=d.id))",
                Boolean.class,
                id));
    if (legacyConflict) {
      jdbc.update(
          "update ctb_revenue_capture set status='HELD',qualification='Current pre-receipt facts have newer or ambiguous capture order' where id=?",
          id);
      return "HELD";
    }
    var totals = new LinkedHashMap<java.time.LocalDate, DailySalesInput>();
    var rows =
        jdbc.query(
            "select r.trading_date,r.total_sales,r.gst_total,r.net_total,p.raw_record_id from ctb_revenue_capture_row r join ctb_revenue_capture_page p using(capture_id,page_ordinal) join ctb_revenue_capture c on c.id=r.capture_id where c.id=? and (c.since_date is null or r.trading_date>=c.since_date) order by r.page_ordinal,r.row_ordinal",
            (rs, n) ->
                new DailySalesInput(
                    "CTB",
                    rs.getObject(1, java.time.LocalDate.class),
                    rs.getBigDecimal(2),
                    rs.getBigDecimal(3),
                    rs.getBigDecimal(4),
                    rs.getObject(5, UUID.class)),
            id);
    for (var input : rows) {
      totals.merge(
          input.tradingDate(),
          input,
          (a, b) ->
              new DailySalesInput(
                  "CTB",
                  a.tradingDate(),
                  a.totalSales().add(b.totalSales()),
                  a.gstTotal().add(b.gstTotal()),
                  a.netTotal().add(b.netTotal()),
                  a.rawRecordId()));
    }
    var legacy =
        jdbc.query(
            "select d.trading_date,d.total_sales,d.gst_total,d.net_total from canonical_daily_sales d join ctb_revenue_capture c on c.id=? where d.source_system='CTB' and d.superseded_at is null and (c.since_date is null or d.trading_date>=c.since_date) and not exists(select 1 from ctb_revenue_publication p where p.canonical_version_id=d.id)",
            (rs, n) ->
                new DailySalesInput(
                    "CTB",
                    rs.getObject(1, java.time.LocalDate.class),
                    rs.getBigDecimal(2),
                    rs.getBigDecimal(3),
                    rs.getBigDecimal(4),
                    null),
            id);
    for (var prior : legacy) {
      var candidate = totals.get(prior.tradingDate());
      if (candidate == null
          || !sameAmount(candidate.totalSales(), prior.totalSales())
          || !sameAmount(candidate.gstTotal(), prior.gstTotal())
          || !sameAmount(candidate.netTotal(), prior.netTotal()))
        return hold(
            id, "Changed or missing pre-receipt daily facts require evidenced membership adoption");
    }
    for (var input : totals.values()) {
      var version = daily.record(input);
      jdbc.update(
          "insert into ctb_revenue_publication values (?,?,?)",
          id,
          input.tradingDate(),
          version.id());
    }
    jdbc.update(
        "update ctb_revenue_capture set status='PUBLISHED',qualification='Observed members only; absence is not withdrawal authority' where id=?",
        id);
    return "PUBLISHED";
  }

  private String hold(UUID id, String reason) {
    jdbc.update(
        "update ctb_revenue_capture set status='HELD',qualification=? where id=?", reason, id);
    return "HELD";
  }

  private static boolean sameAmount(java.math.BigDecimal a, java.math.BigDecimal b) {
    return a == null ? b == null : b != null && a.compareTo(b) == 0;
  }
}
