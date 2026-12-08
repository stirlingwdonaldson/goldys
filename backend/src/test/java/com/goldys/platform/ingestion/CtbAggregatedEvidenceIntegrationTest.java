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
  @Autowired IngestionService ingestion;

  @Autowired com.goldys.platform.canonical.SaleRecipeLinkIngest links;

  @ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {"valid", "unlinked", "short", "changed", "duplicate"})
  void signedObservationsAreCountedButNeverPublishedAsDurableLinks(String mode) throws Exception {
    byte[] bytes;
    try (var fixture =
        getClass().getResourceAsStream("/fixtures/ctb/sale-recipe-links-signed.json")) {
      bytes = Objects.requireNonNull(fixture).readAllBytes();
    }
    var before =
        jdbc.queryForList("select id from canonical_sale_recipe_link order by id", UUID.class);
    var priorNegative =
        jdbc.queryForList(
            "select to_jsonb(c)::text from canonical_sale_recipe_link c where sale_item_recipe_id<0 order by id",
            String.class);
    var complete = new CompletableFuture<IngestionStatus>();
    UUID run =
        runner.run(
            CtbAggregateTestBridge.observedLinkConnector(bytes, mode, links),
            null,
            complete::complete);
    boolean accepted = mode.equals("valid") || mode.equals("unlinked");
    assertThat(complete.get(30, TimeUnit.SECONDS))
        .isEqualTo(accepted ? IngestionStatus.SUCCESS : IngestionStatus.PARTIAL);
    var rawIds =
        jdbc.queryForList(
            "select id from raw_record where ingestion_run_id=? and fetcher_identity='ctb-sale-recipe-links' order by fetched_at",
            UUID.class,
            run);
    assertThat(rawIds).hasSize(2);
    assertThat(
            jdbc.queryForObject(
                "select payload_bytes from raw_record where id=?", byte[].class, rawIds.getFirst()))
        .containsExactly(bytes);
    assertThat(
            jdbc.queryForList(
                "select to_jsonb(c)::text from canonical_sale_recipe_link c where sale_item_recipe_id<0 order by id",
                String.class))
        .isEqualTo(priorNegative);
    if (accepted) {
      assertThat(
              jdbc.queryForObject(
                      "select count(*) from canonical_sale_recipe_link where sale_item_recipe_id>0 and sale_item_recipe_id<1700000 and superseded_at is null",
                      Integer.class)
                  .intValue())
          .isEqualTo(156);
      if (mode.equals("valid")) {
        assertThat(
                jdbc.queryForObject(
                        "select recipe_id from canonical_sale_recipe_link where sale_item_recipe_id=1800999 and superseded_at is null",
                        Integer.class)
                    .intValue())
            .isEqualTo(627);
      }
      links.record(
          new com.goldys.platform.canonical.SaleRecipeLinkInput(
              "CTB",
              -199,
              "LEGACY-STOCK",
              "Legacy item",
              -1,
              "",
              null,
              false,
              123,
              rawIds.getFirst()));
      var ids =
          jdbc.queryForList(
              "select to_jsonb(c)::text from canonical_sale_recipe_link c order by id",
              String.class);
      var repeat = new CompletableFuture<IngestionStatus>();
      runner.run(
          CtbAggregateTestBridge.observedLinkConnector(bytes, mode, links), null, repeat::complete);
      assertThat(repeat.get(30, TimeUnit.SECONDS)).isEqualTo(IngestionStatus.SUCCESS);
      assertThat(
              jdbc.queryForList(
                  "select to_jsonb(c)::text from canonical_sale_recipe_link c order by id",
                  String.class))
          .isEqualTo(ids);
    } else {
      assertThat(
              jdbc.queryForList(
                  "select id from canonical_sale_recipe_link order by id", UUID.class))
          .isEqualTo(before);
      assertThat(
              jdbc.queryForObject(
                  "select count(*) from ingestion_failure where ingestion_run_id=?",
                  Integer.class,
                  run))
          .isEqualTo(1);
    }
  }

  @ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(strings = {"short", "changed"})
  void incompleteLinkCaptureRetainsPagesAndPreservesPublishedLink(String mode) throws Exception {
    var initial = new CompletableFuture<IngestionStatus>();
    runner.run(CtbAggregateTestBridge.saleRecipeConnector("valid", links), null, initial::complete);
    assertThat(initial.get(30, TimeUnit.SECONDS)).isEqualTo(IngestionStatus.SUCCESS);
    var complete = new CompletableFuture<IngestionStatus>();
    UUID run =
        runner.run(
            CtbAggregateTestBridge.saleRecipeConnector(mode, links), null, complete::complete);
    assertThat(complete.get(30, TimeUnit.SECONDS)).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from raw_record where ingestion_run_id=? and fetcher_identity='ctb-sale-recipe-links'",
                Integer.class,
                run))
        .isEqualTo(mode.equals("short") ? 1 : 2);
    assertThat(
            jdbc.queryForObject(
                "select recipe_id from canonical_sale_recipe_link where source_record_ref='sale-recipe-link:1700000' and superseded_at is null",
                Integer.class))
        .isEqualTo(627);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_sale_recipe_link where source_record_ref like 'sale-recipe-link:1700%' and superseded_at is null",
                Integer.class))
        .isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure where ingestion_run_id=?",
                Integer.class,
                run))
        .isEqualTo(1);
  }

  @org.junit.jupiter.api.Test
  void actualMultiDateConnectorPersistsBothScopesAndDistinctClassifications() throws Exception {
    var complete = new CompletableFuture<IngestionStatus>();
    UUID run =
        runner.run(CtbAggregateTestBridge.multiDateConnector(), "2026-09-03", complete::complete);
    assertThat(complete.get(30, TimeUnit.SECONDS)).isEqualTo(IngestionStatus.PARTIAL);
    var failure =
        jdbc.queryForMap(
            "select detail,stack_trace from ingestion_failure where ingestion_run_id=?", run);
    assertThat((String) failure.get("detail"))
        .contains(
            "sale-items:2026-09-01",
            "CONNECTOR_SCHEMA_MISMATCH",
            "sale-items:2026-09-02",
            "CONNECTOR_RATE_LIMITED")
        .doesNotContain("PRIVATE_SOURCE_MARKER", "SECRET");
    assertThat((String) failure.get("stack_trace"))
        .doesNotContain("PRIVATE_SOURCE_MARKER", "SECRET");
    UUID raw =
        jdbc.queryForObject(
            "select id from raw_record where ingestion_run_id=? and fetcher_identity='ctb-revenue' and source_record_ref='sale-items:2026-09-01'",
            UUID.class,
            run);
    assertThat((String) failure.get("detail")).contains(raw.toString());
    var history = ingestion.retainedFailureEvidence("CTB", null, 0);
    var evidence =
        history.items().stream().filter(item -> item.runId().equals(run)).findFirst().orElseThrow();
    assertThat(evidence.failureScopes())
        .anySatisfy(
            scope -> {
              assertThat(scope.scope()).isEqualTo("sale-items:2026-09-01");
              assertThat(scope.failureType()).isEqualTo("CONNECTOR_SCHEMA_MISMATCH");
              assertThat(scope.retainedRawIds()).contains(raw);
            })
        .anySatisfy(
            scope -> {
              assertThat(scope.scope()).isEqualTo("sale-items:2026-09-02");
              assertThat(scope.failureType()).isEqualTo("SOURCE_RATE_LIMITED");
            });
  }

  @ParameterizedTest
  @CsvSource({"false,1", "false,2", "true,1", "true,2", "false,101"})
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
                  "sale-items:" + java.time.LocalDate.of(2026, 9, 1).plusDays(i),
                  new ConnectorFetchException(
                      i == 0 ? "CONNECTOR_SCHEMA_MISMATCH" : "CONNECTOR_TRUNCATED",
                      new String(bytes, StandardCharsets.UTF_8),
                      null,
                      List.of(raw)));
            }
            var aggregated = CtbAggregateTestBridge.aggregate(detail, failures);
            if (detail) assertThat(aggregated).hasNoCause();
            var outer =
                CtbAggregateTestBridge.aggregate(
                    detail, java.util.Map.of("daily-sales", aggregated));
            assertThat(outer.failureScopes()).isEqualTo(aggregated.failureScopes());
            throw outer;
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
    assertThat((String) failure.get("detail"))
        .contains("sale-items:2026-09-01", "CONNECTOR_SCHEMA_MISMATCH");
    if (count == 2)
      assertThat((String) failure.get("detail"))
          .contains("sale-items:2026-09-02", "CONNECTOR_TRUNCATED");
    var retained =
        ingestion.retainedFailureEvidence("CTB", connector.connectorName(), 0).items().stream()
            .filter(item -> item.runId().equals(run))
            .findFirst()
            .orElseThrow();
    assertThat(retained.failureScopes()).hasSize(Math.min(100, count));
    assertThat(retained.failureScopeCount()).isEqualTo(count);
    assertThat(retained.failureScopes().getFirst().failureType())
        .isEqualTo("CONNECTOR_SCHEMA_MISMATCH");
    if (count > 1)
      assertThat(retained.failureScopes().get(1).failureType()).isEqualTo("SOURCE_REPORT_WITHHELD");
    assertThat(
            jdbc.queryForObject(
                "select jsonb_array_length(failure_scopes) from ingestion_failure where ingestion_run_id=?",
                Integer.class,
                run))
        .isEqualTo(count);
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
