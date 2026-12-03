package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CtbRevenueCapture;
import java.time.LocalDate;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class CtbRevenueCaptureRecovery {
  private final JdbcTemplate jdbc;
  private final CtbRevenueParser parser;

  public CtbRevenueCaptureRecovery(JdbcTemplate jdbc, CtbRevenueParser parser) {
    this.jdbc = jdbc;
    this.parser = parser;
  }

  @org.springframework.transaction.annotation.Transactional(readOnly = true, timeout = 60)
  public CtbRevenueCapture load(UUID id) {
    var since =
        jdbc.queryForObject(
            "select since_date from ctb_revenue_capture where id=?", LocalDate.class, id);
    var pages =
        jdbc.query(
            "select p.page_ordinal,r.id,r.payload_sha256,r.payload_byte_length,octet_length(r.payload_bytes) from ctb_revenue_capture_page p join raw_record r on r.id=p.raw_record_id join ctb_revenue_capture c on c.id=p.capture_id where p.capture_id=? and r.ingestion_run_id=c.ingestion_run_id and r.source_system='CTB' and r.fetcher_identity='ctb-revenue' and r.fetch_method='API' and r.content_type like 'application/json%' order by p.page_ordinal limit 251",
            (rs, n) ->
                new PageMetadata(
                    rs.getInt(1),
                    rs.getObject(2, UUID.class),
                    rs.getString(3),
                    rs.getLong(4),
                    rs.getLong(5)),
            id);
    if (pages.isEmpty() || pages.size() > 250)
      throw new IllegalArgumentException("Expected 1–250 retained revenue pages");
    Integer members =
        jdbc.queryForObject(
            "select count(*) from ctb_revenue_capture_page where capture_id=?", Integer.class, id);
    long totalBytes = 0;
    for (int i = 0; i < pages.size(); i++) {
      var page = pages.get(i);
      if (page.ordinal() != i || members == null || members != pages.size())
        throw new IllegalArgumentException("Retained revenue pages are not contiguous or eligible");
      if (page.length() < 0 || page.length() > 4_000_000 || page.actualLength() > 4_000_000)
        throw new IllegalArgumentException("Retained revenue page exceeds 4 MB");
      if (page.actualLength() != page.length())
        throw new IllegalArgumentException("Retained raw byte length mismatch");
      totalBytes += page.length();
    }
    if (totalBytes > 32_000_000)
      throw new IllegalArgumentException("Retained revenue capture exceeds 32 MB");
    return new CtbRevenueCapture(
        pages.stream()
            .map(
                page -> {
                  byte[] bytes =
                      jdbc.queryForObject(
                          "select payload_bytes from raw_record where id=? and payload_byte_length between 0 and 4000000 and octet_length(payload_bytes)=payload_byte_length",
                          byte[].class,
                          page.raw());
                  String hash;
                  try {
                    hash =
                        java.util.HexFormat.of()
                            .formatHex(
                                java.security.MessageDigest.getInstance("SHA-256").digest(bytes));
                  } catch (java.security.NoSuchAlgorithmException failure) {
                    throw new IllegalStateException("SHA-256 unavailable", failure);
                  }
                  if (!hash.equals(page.sha256()) || bytes.length != page.length())
                    throw new IllegalArgumentException("Retained raw integrity check failed");
                  var rows = parser.parse(bytes, 200);
                  return new CtbRevenueCapture.Page(
                      page.raw(),
                      rows.stream()
                          .map(
                              row ->
                                  new CtbRevenueCapture.Row(
                                      row.revenueId(),
                                      row.revenueDate(),
                                      row.totalSales(),
                                      row.gstTotal(),
                                      row.kitchenRevenueTotal()))
                          .toList());
                })
            .toList(),
        since);
  }

  private record PageMetadata(
      int ordinal, UUID raw, String sha256, long length, long actualLength) {}
}
