package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.connectors.ctb.CtbClient;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class PullResponseEvidenceIntegrationTest {
  @Autowired ConnectorRunner runner;
  @Autowired JdbcTemplate jdbc;

  @ParameterizedTest
  @ValueSource(strings = {"malformed", "envelope", "encoding"})
  void rejectedReceivedResponseIsRawBackedPartialWithSafeFailure(String kind) throws Exception {
    byte[] bytes =
        switch (kind) {
          case "envelope" ->
              "{\"IsSuccess\":false,\"Info\":\"PRIVATE_SOURCE_MARKER\"}"
                  .getBytes(StandardCharsets.UTF_8);
          case "encoding" ->
              new byte[] {'{', '"', 'x', '"', ':', '"', (byte) 0xc3, (byte) 0x28, '"', '}'};
          default -> "{PRIVATE_SOURCE_MARKER".getBytes(StandardCharsets.UTF_8);
        };
    var server = com.sun.net.httpserver.HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    server.createContext(
        "/RecipeBook/GetAllRecipes",
        exchange -> {
          exchange.getResponseHeaders().set("Content-Type", "application/json");
          exchange.sendResponseHeaders(200, bytes.length);
          try (var out = exchange.getResponseBody()) {
            out.write(bytes);
          }
        });
    server.start();
    try {
      var client = new CtbClient("http://127.0.0.1:" + server.getAddress().getPort());
      SourceConnector connector =
          new SourceConnector() {
            public String sourceSystem() {
              return "CTB";
            }

            public String connectorName() {
              return "ctb-evidence-regression";
            }

            public void fetch(String watermark, IngestionSink sink) {
              client.getAllRecipes().persist(sink, "ctb-recipes", null);
            }
          };
      CompletableFuture<IngestionStatus> complete = new CompletableFuture<>();
      UUID run = runner.run(connector, null, complete::complete);
      assertThat(complete.get(30, TimeUnit.SECONDS)).isEqualTo(IngestionStatus.PARTIAL);
      assertThat(
              jdbc.queryForObject(
                  "select payload_bytes from raw_record where ingestion_run_id=?",
                  byte[].class,
                  run))
          .containsExactly(bytes);
      String detail =
          jdbc.queryForObject(
              "select detail from ingestion_failure where ingestion_run_id=?", String.class, run);
      UUID raw =
          jdbc.queryForObject(
              "select id from raw_record where ingestion_run_id=?", UUID.class, run);
      assertThat(detail).contains(raw.toString()).doesNotContain("PRIVATE_SOURCE_MARKER");
      assertThat(
              jdbc.queryForObject(
                  "select stack_trace from ingestion_failure where ingestion_run_id=?",
                  String.class,
                  run))
          .doesNotContain("PRIVATE_SOURCE_MARKER");
    } finally {
      server.stop(0);
    }
  }
}
