package com.goldys.platform.application;

import com.goldys.platform.semantic.SourceCaptureQuery;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class SourceCaptureService implements SourceCaptureQuery {
  private final JdbcTemplate jdbc;

  public SourceCaptureService(JdbcTemplate jdbc) {
    this.jdbc = jdbc;
  }

  @Override
  public Optional<Instant> lastSuccessfulCapture(String sourceSystem, Set<String> connectorNames) {
    Timestamp latest =
        jdbc.queryForObject(
            "SELECT max(started_at) FROM ingestion_run WHERE " + filter(connectorNames),
            Timestamp.class,
            args(sourceSystem, connectorNames));
    return Optional.ofNullable(latest).map(Timestamp::toInstant);
  }

  // shortcut: reads every successful run (about 365 a year for a daily sync); keep only runs
  // that extend coverage if this grows.
  @Override
  public List<Capture> successfulCaptures(String sourceSystem, Set<String> connectorNames) {
    return jdbc.query(
        "SELECT started_at, input_watermark FROM ingestion_run WHERE "
            + filter(connectorNames)
            + " ORDER BY started_at",
        (rs, i) ->
            new Capture(
                rs.getTimestamp("started_at").toInstant(),
                "FULL".equalsIgnoreCase(rs.getString("input_watermark"))),
        args(sourceSystem, connectorNames));
  }

  private static String filter(Set<String> connectorNames) {
    return "source_system=? AND status='SUCCESS'"
        + (connectorNames.isEmpty()
            ? ""
            : " AND connector_name IN ("
                + String.join(",", Collections.nCopies(connectorNames.size(), "?"))
                + ")");
  }

  private static Object[] args(String sourceSystem, Set<String> connectorNames) {
    List<Object> args = new ArrayList<>();
    args.add(sourceSystem);
    args.addAll(connectorNames);
    return args.toArray();
  }
}
