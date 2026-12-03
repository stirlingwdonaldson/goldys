package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.connectors.ctb.CtbAggregateTestBridge;
import com.goldys.platform.ingestion.port.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class CtbAggregatedEvidenceIntegrationTest {
  @Autowired ConnectorRunner runner;
  @Autowired JdbcTemplate jdbc;

  @ParameterizedTest
  @CsvSource({"false,1", "false,2", "true,1", "true,2"})
  void aggregateRetainsEveryTypedRawReferenceWithoutSourceMessages(boolean detail, int count)
      throws Exception {
    byte[] bytes = "PRIVATE_SOURCE_MARKER token=SECRET".getBytes(StandardCharsets.UTF_8);
    var rawIds = new ArrayList<UUID>();
    SourceConnector connector =
        new SourceConnector() {
          public String sourceSystem() {
            return "CTB";
          }

          public String connectorName() {
            return "ctb-aggregate-evidence-regression";
          }

          public void fetch(String watermark, IngestionSink sink) {
            var failures = new LinkedHashMap<String, ConnectorFetchException>();
            for (int i = 0; i < count; i++) {
              UUID raw =
                  sink.accept(
                      new FetchedPayload(
                          FetchMethod.API,
                          "application/json",
                          bytes,
                          "UTF-8",
                          "ctb-aggregate-evidence",
                          null));
              rawIds.add(raw);
              failures.put(
                  "dataset-" + i,
                  new ConnectorFetchException(
                      "CONNECTOR_SCHEMA_MISMATCH",
                      new String(bytes, StandardCharsets.UTF_8),
                      null,
                      List.of(raw)));
            }
            throw CtbAggregateTestBridge.aggregate(detail, failures);
          }
        };
    var complete = new CompletableFuture<IngestionStatus>();
    UUID run = runner.run(connector, null, complete::complete);
    assertThat(complete.get(30, TimeUnit.SECONDS)).isEqualTo(IngestionStatus.PARTIAL);
    var failure =
        jdbc.queryForMap(
            "select failure_type,detail,stack_trace from ingestion_failure where ingestion_run_id=?",
            run);
    assertThat(failure.get("failure_type")).isEqualTo("CONNECTOR_SCHEMA_MISMATCH");
    assertThat((String) failure.get("detail"))
        .contains(rawIds.stream().map(UUID::toString).toArray(String[]::new))
        .doesNotContain("PRIVATE_SOURCE_MARKER", "SECRET");
    assertThat((String) failure.get("stack_trace"))
        .doesNotContain("PRIVATE_SOURCE_MARKER", "SECRET");
    for (UUID raw : rawIds)
      assertThat(
              jdbc.queryForObject(
                  "select payload_bytes from raw_record where id=? and ingestion_run_id=?",
                  byte[].class,
                  raw,
                  run))
          .containsExactly(bytes);
  }
}
