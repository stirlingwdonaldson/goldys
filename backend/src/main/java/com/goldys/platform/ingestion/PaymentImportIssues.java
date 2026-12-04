package com.goldys.platform.ingestion;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class PaymentImportIssues {
  private final JdbcTemplate jdbc;

  public PaymentImportIssues(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public record RowRejection(long rowNumber, String reason, LocalDate date) {
    public RowRejection {
      if ((rowNumber != 0 && rowNumber <= 1) || reason == null || !reason.matches("[A-Z_]{1,64}"))
        throw new IllegalArgumentException("Invalid payment row rejection");
    }
  }

  public record Coverage(
      long unresolvedRows, List<LocalDate> affectedDates, boolean hasUndatedRows) {}

  public record HeldReport(UUID rawId, long rejectedRows) {}

  @Transactional(propagation = Propagation.REQUIRES_NEW)
  public void recordRejections(UUID rawId, List<RowRejection> rows) {
    String hash = reportHash(rawId, "lightspeed-payments");
    for (RowRejection row : rows) {
      jdbc.update(
          """
          insert into ingestion_payment_rejection
            (payload_sha256, row_number, raw_record_id, reason, payment_date)
          values (?, ?, ?, ?, ?) on conflict (payload_sha256, row_number) do nothing
          """,
          hash,
          row.rowNumber(),
          rawId,
          row.reason(),
          row.date());
    }
  }

  public List<RowRejection> unresolvedRows(UUID rawId) {
    String hash = reportHash(rawId, "lightspeed-payments");
    return jdbc.query(
        """
        select row_number, reason, payment_date from ingestion_payment_rejection r
        where payload_sha256=? and not exists
          (select 1 from ingestion_payment_resolution s where s.payload_sha256=r.payload_sha256)
        order by row_number
        """,
        (rs, n) ->
            new RowRejection(rs.getLong(1), rs.getString(2), rs.getObject(3, LocalDate.class)),
        hash);
  }

  public List<RowRejection> recordedRows(UUID rawId) {
    return jdbc.query(
        "select row_number, reason, payment_date from ingestion_payment_rejection where payload_sha256=? order by row_number",
        (rs, n) ->
            new RowRejection(rs.getLong(1), rs.getString(2), rs.getObject(3, LocalDate.class)),
        reportHash(rawId, "lightspeed-payments"));
  }

  @Transactional(propagation = Propagation.MANDATORY)
  public void resolve(UUID originalRawId, UUID correctionRawId) {
    String hash = reportHash(originalRawId, "lightspeed-payments");
    String correctionHash = reportHash(correctionRawId, "lightspeed-payments-correction");
    if (jdbc.queryForObject(
            "select count(*) from ingestion_payment_rejection where payload_sha256=?",
            Long.class,
            hash)
        == 0) throw new IllegalArgumentException("Original payment report has no quarantined rows");
    jdbc.update(
        """
        insert into ingestion_payment_resolution
          (payload_sha256, original_raw_record_id, correction_raw_record_id)
        values (?, ?, ?) on conflict (payload_sha256) do nothing
        """,
        hash,
        originalRawId,
        correctionRawId);
    String stored =
        jdbc.queryForObject(
            """
        select raw.payload_sha256 from ingestion_payment_resolution s
        join raw_record raw on raw.id=s.correction_raw_record_id where s.payload_sha256=?
        """,
            String.class,
            hash);
    if (!correctionHash.equals(stored))
      throw new IllegalArgumentException(
          "Payment report already resolved by a different correction");
  }

  public Coverage coverage(LocalDate from, LocalDate to) {
    if (from == null || to == null || from.isAfter(to))
      throw new IllegalArgumentException("Invalid payment qualification range");
    var groups =
        jdbc.query(
            """
        select payment_date, count(*) from ingestion_payment_rejection r
        where (payment_date between ? and ? or payment_date is null)
          and not exists (select 1 from ingestion_payment_resolution s
                          where s.payload_sha256=r.payload_sha256)
        group by payment_date
        order by payment_date
        """,
            (rs, n) -> new DateCount(rs.getObject(1, LocalDate.class), rs.getLong(2)),
            from,
            to);
    return new Coverage(
        groups.stream().mapToLong(DateCount::count).sum(),
        groups.stream().map(DateCount::date).filter(java.util.Objects::nonNull).toList(),
        groups.stream().anyMatch(g -> g.date() == null));
  }

  public Coverage coverageAll() {
    var groups =
        jdbc.query(
            """
        select payment_date, count(*) from ingestion_payment_rejection r
        where not exists (select 1 from ingestion_payment_resolution s
                          where s.payload_sha256=r.payload_sha256)
        group by payment_date order by payment_date
        """,
            (rs, n) -> new DateCount(rs.getObject(1, LocalDate.class), rs.getLong(2)));
    return new Coverage(
        groups.stream().mapToLong(DateCount::count).sum(),
        groups.stream().map(DateCount::date).filter(java.util.Objects::nonNull).toList(),
        groups.stream().anyMatch(g -> g.date() == null));
  }

  public List<HeldReport> outstanding(int limit) {
    if (limit < 1 || limit > 100)
      throw new IllegalArgumentException("Invalid recovery queue limit");
    return jdbc.query(
        """
        select raw_record_id, count(*) from ingestion_payment_rejection r
        where not exists (select 1 from ingestion_payment_resolution s
                          where s.payload_sha256=r.payload_sha256)
        group by raw_record_id order by min(recorded_at), raw_record_id limit ?
        """,
        (rs, n) -> new HeldReport(rs.getObject(1, UUID.class), rs.getLong(2)),
        limit);
  }

  private String reportHash(UUID rawId, String fetcher) {
    var hashes =
        jdbc.queryForList(
            """
        select payload_sha256 from raw_record where id=? and source_system='LIGHTSPEED'
          and fetcher_identity=? and content_type='application/json'
        """,
            String.class,
            rawId,
            fetcher);
    if (hashes.size() != 1) throw new IllegalArgumentException("Expected retained payment report");
    return hashes.getFirst();
  }

  private record DateCount(LocalDate date, long count) {}
}
