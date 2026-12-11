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
    List<Object> args = new ArrayList<>();
    args.add(sourceSystem);
    args.addAll(connectorNames);
    String connectorFilter =
        connectorNames.isEmpty()
            ? ""
            : " AND connector_name IN ("
                + String.join(",", Collections.nCopies(connectorNames.size(), "?"))
                + ")";
    Timestamp latest =
        jdbc.queryForObject(
            "SELECT max(started_at) FROM ingestion_run WHERE source_system=? AND status='SUCCESS'"
                + connectorFilter,
            Timestamp.class,
            args.toArray());
    return Optional.ofNullable(latest).map(Timestamp::toInstant);
  }
}
