package com.goldys.platform.canonical;

import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class InventoryParentCaptureQuery {
  private final JdbcTemplate jdbc;

  public InventoryParentCaptureQuery(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  public Capture capture(UUID id) {
    var captures =
        jdbc.query(
            "select observation_kind,parent_id,header_raw_id,manifest_sha256,status,qualification from inventory_parent_capture where id=? and source_system='CTB'",
            (row, n) ->
                new Capture(
                    id,
                    row.getString(1),
                    row.getInt(2),
                    row.getObject(3, UUID.class),
                    row.getString(4),
                    row.getString(5),
                    row.getString(6),
                    List.of()),
            id);
    if (captures.size() != 1)
      throw new IllegalArgumentException("Unknown retained inventory capture");
    var capture = captures.getFirst();
    var pages =
        jdbc.query(
            "select page_ordinal,raw_record_id from inventory_parent_capture_page where capture_id=? order by page_ordinal limit 251",
            (row, n) -> {
              if (row.getInt(1) != n)
                throw new IllegalArgumentException("Inventory page order is incomplete");
              return row.getObject(2, UUID.class);
            },
            id);
    if (pages.isEmpty() || pages.size() > 250)
      throw new IllegalArgumentException("Inventory page bounds exceeded");
    return new Capture(
        id,
        capture.kind(),
        capture.parent(),
        capture.headerRawId(),
        capture.manifestSha256(),
        capture.status(),
        capture.qualification(),
        List.copyOf(pages));
  }

  public record Capture(
      UUID id,
      String kind,
      int parent,
      UUID headerRawId,
      String manifestSha256,
      String status,
      String qualification,
      List<UUID> pages) {
    public boolean retryable() {
      return status.equals("CAPTURED")
          || (status.equals("HELD")
              && "Publication failed; retained parent capture can be retried"
                  .equals(qualification));
    }
  }
}
