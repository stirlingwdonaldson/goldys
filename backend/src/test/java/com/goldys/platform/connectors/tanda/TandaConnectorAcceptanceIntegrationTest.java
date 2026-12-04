package com.goldys.platform.connectors.tanda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.reconciliation.LabourProjector;
import com.goldys.platform.support.PostgresContainerConfiguration;
import com.goldys.platform.support.TestAccounts;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(
    properties = {
      "spring.main.allow-bean-definition-overriding=true",
      "app.scheduling.ctb.enabled=false",
      "tanda.sync-enabled=false",
      "tanda.publication-enabled=true",
      "ctb.sftp.enabled=false",
      "app.ctb-detail-backfill=false",
      "app.source-product-sale-fact-backfill=false",
      "app.lightspeed-payments-replay=false",
      "app.lightspeed-backfill=false",
      "app.lightspeed-sale-items-replay=false",
      "app.invoice-logical-id-backfill=false",
      "app.ctb-invoice-pdf-link-backfill=false",
      "app.stock-wastage-canonicalize=false",
      "app.recipe-cost-canonicalize=false",
      "app.recipe-ingredients-canonicalize=false",
      "app.ctb-invoice-reenrich=false",
      "ctb.recipes.replay=false",
      "app.lightspeed-sale-items-recovery.enabled=false",
      "app.lightspeed-daily-sales-derivation=false",
      "app.opentable-reviews-canonicalize=false",
      "opentable.api-enabled=false"
    })
@AutoConfigureMockMvc
@Import({
  PostgresContainerConfiguration.class,
  TandaConnectorAcceptanceIntegrationTest.Source.class
})
class TandaConnectorAcceptanceIntegrationTest {
  private static final LocalDate TODAY = LocalDate.parse("2026-12-02");
  private static final String EMAIL = "tanda-acceptance@example.test";
  private static final String PASSWORD = "Synthetic-local-password-42";
  private final ObjectMapper json = new ObjectMapper();
  @Autowired JdbcTemplate jdbc;
  @Autowired IngestionService ingestion;
  @Autowired LabourProjector projector;
  @Autowired TestAccounts accounts;
  @Autowired MockMvc mvc;
  @Autowired SyntheticHttp source;

  @TestConfiguration(proxyBeanMethods = false)
  static class Source {
    @Bean
    SyntheticHttp syntheticHttp() throws Exception {
      return new SyntheticHttp();
    }

    @Bean(name = "tandaConnector")
    TandaConnector tandaConnector(SyntheticHttp source, TandaPublicationService publication)
        throws Exception {
      Path token = Files.createTempFile("tanda-synthetic-token-", ".txt");
      Files.writeString(token, "synthetic-test-only-token-000000");
      Files.setPosixFilePermissions(token, PosixFilePermissions.fromString("rw-------"));
      token.toFile().deleteOnExit();
      return new TandaConnector(
          new TandaClient(source.http),
          token.toString(),
          1,
          VenueClock.fixed(ZoneId.of("Australia/Melbourne"), Instant.parse("2026-12-02T01:00:00Z")),
          publication);
    }
  }

  static final class SyntheticHttp {
    final HttpClient http = mock(HttpClient.class);
    final Map<String, byte[]> pages = new LinkedHashMap<>();
    final List<String> requests = new CopyOnWriteArrayList<>();
    int responseStatus;

    SyntheticHttp() throws Exception {
      when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class)))
          .thenAnswer(
              invocation -> {
                HttpRequest request = invocation.getArgument(0);
                assertThat(request.method()).isEqualTo("GET");
                assertThat(request.uri().getScheme()).isEqualTo("https");
                assertThat(request.uri().getHost()).isEqualTo("my.tanda.co");
                String path =
                    request.uri().toString().substring("https://my.tanda.co/api/v2/".length());
                requests.add(path);
                assertThat(pages).containsKey(path);
                @SuppressWarnings("unchecked")
                HttpResponse<byte[]> response = mock(HttpResponse.class);
                when(response.statusCode()).thenReturn(responseStatus);
                when(response.body()).thenReturn(pages.get(path));
                return response;
              });
    }

    void reset() {
      responseStatus = 200;
      requests.clear();
      pages.clear();
      for (var request : TandaCapturePlan.regular(TODAY, 1)) {
        String rows =
            switch (request.dataset()) {
              case "locations" -> "[ {\"id\":1} ]\n";
              case "departments" ->
                  "[{\"id\":7,\"location_id\":1,\"name\":\"Synthetic kitchen\",\"updated_at\":1796173200}]";
              case "schedules" ->
                  request.endpoint().startsWith("schedules?from=2026-12-02")
                      ? "[{\"id\":21,\"department_id\":7,\"user_id\":3,\"start\":1796173200,\"finish\":1796202000,\"breaks\":[],\"cost\":240,\"updated_at\":1796173200}]"
                      : "[]";
              case "timesheets" ->
                  "[{\"id\":4,\"shifts\":[{\"id\":11,\"date\":\"2026-12-02\",\"department_id\":7,\"user_id\":3,\"start\":1796173200,\"finish\":1796202000,\"breaks\":[],\"cost\":260,\"updated_at\":1796173200}]}]";
              default -> "[]";
            };
        pages.put(TandaPublicationService.path(request, 1), rows.getBytes(StandardCharsets.UTF_8));
      }
    }
  }

  @BeforeEach
  void seedLegacyState() {
    jdbc.execute("truncate table ingestion_run, ingestion_failure, raw_record cascade");
    jdbc.execute(
        "truncate table tanda_labour_capture_member, tanda_labour_capture_page, tanda_labour_capture, canonical_labour_entry, resolved_labour_day, labour_override");
    jdbc.update("delete from user_account where email=?", EMAIL);
    accounts.createOwner(EMAIL, "Synthetic acceptance owner", PASSWORD);
    source.reset();
    UUID raw =
        ingestion.ingestPush(
            "TANDA",
            "synthetic-legacy-seed",
            FetchMethod.API,
            "application/json",
            "[]".getBytes(StandardCharsets.UTF_8),
            "UTF-8",
            "synthetic-legacy-seed");
    jdbc.update(
        "insert into canonical_labour_entry(id,logical_entity_id,source_system,source_record_ref,raw_record_id,department,labour_date,actual_hours,actual_cost,measure,valid_from,recorded_at) values (?,?,'TANDA','tanda:shift:11',?,'Synthetic kitchen',?,6,180,'WORKED',now(),now())",
        UUID.randomUUID(),
        UUID.randomUUID(),
        raw,
        TODAY);
    projector.recomputeAll();
    assertThat(canonicalSnapshot()).hasSize(1);
    assertThat(resolvedSnapshot())
        .singleElement()
        .satisfies(
            row -> {
              assertThat(row.get("trading_date")).isEqualTo(java.sql.Date.valueOf(TODAY));
              assertThat(row.get("department")).isEqualTo("Synthetic kitchen");
              assertThat((java.math.BigDecimal) row.get("actual_hours")).isEqualByComparingTo("6");
              assertThat((java.math.BigDecimal) row.get("actual_cost")).isEqualByComparingTo("180");
              assertThat(row.get("scheduled_hours")).isNull();
              assertThat(row.get("scheduled_cost")).isNull();
            });
  }

  @Test
  void legacyHoldRetainsEveryRawPageAndAppearsAsPartialWithoutPublishingAnyMember()
      throws Exception {
    var canonical = canonicalSnapshot();
    var resolved = resolvedSnapshot();
    MockHttpSession owner = login();
    UUID run = runAndAwait(owner, "PARTIAL");
    var capture =
        jdbc.queryForMap("select * from tanda_labour_capture where ingestion_run_id=?", run);
    UUID captureId = (UUID) capture.get("id");
    assertThat(capture.get("status")).isEqualTo("HELD");
    assertThat(capture.get("qualification"))
        .isEqualTo("Legacy facts have no source revision ordering");
    assertThat(capture.get("completed_at")).isNotNull();
    assertThat(source.requests).containsExactlyElementsOf(source.pages.keySet());
    assertThat(
            jdbc.queryForObject(
                "select persisted_count from ingestion_run where id=?", Integer.class, run))
        .isEqualTo(source.pages.size());
    var retained =
        jdbc.queryForList(
            "select r.*,p.payload_sha256 receipt_hash,p.request_ref from raw_record r join tanda_labour_capture_page p on p.raw_record_id=r.id where p.capture_id=? order by p.request_ordinal,p.page_number",
            captureId);
    assertThat(retained).hasSize(source.pages.size());
    for (var row : retained) {
      String path = (String) row.get("source_record_ref");
      byte[] bytes = source.pages.get(path);
      assertThat(row.get("payload_bytes")).isEqualTo(bytes);
      String sha = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
      assertThat(row.get("payload_sha256")).isEqualTo(sha);
      assertThat(row.get("receipt_hash")).isEqualTo(sha);
      assertThat(row.get("request_ref")).isEqualTo(path);
      assertThat(((Number) row.get("payload_byte_length")).intValue()).isEqualTo(bytes.length);
      assertThat(row.get("source_system")).isEqualTo("TANDA");
      assertThat(row.get("ingestion_run_id")).isEqualTo(run);
    }
    assertPreserved(canonical, resolved);
    JsonNode status = tandaStatus(owner);
    assertThat(status.path("status").asText()).isEqualTo("partial");
    assertThat(status.path("failureCount").asInt()).isEqualTo(1);
    assertThat(status.path("failure").path("type").asText()).isEqualTo("TANDA_PUBLICATION_HELD");
    assertThat(status.path("evidence").path("unresolvedRuns").asInt()).isEqualTo(1);
    assertThat(status.path("evidence").path("oldestUnresolvedRunId").asText())
        .isEqualTo(run.toString());
    assertThat(
            jdbc.queryForObject(
                "select detail from ingestion_failure where ingestion_run_id=?", String.class, run))
        .isEqualTo("Prior facts preserved; review retained capture before publication");
    assertThat(
            jdbc.queryForObject(
                "select failure_type from ingestion_failure where ingestion_run_id=?",
                String.class,
                run))
        .isEqualTo("TANDA_PUBLICATION_HELD");
  }

  @Test
  void sourceRejectionBeforePersistenceIsFailedAndVisibleWithEmptyHeldCapture() throws Exception {
    var canonical = canonicalSnapshot();
    var resolved = resolvedSnapshot();
    source.responseStatus = 401;
    MockHttpSession owner = login();
    UUID run = runAndAwait(owner, "FAILED");
    assertThat(source.requests).containsExactly("locations");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from raw_record where ingestion_run_id=?", Integer.class, run))
        .isZero();
    assertThat(
            jdbc.queryForObject(
                "select persisted_count from ingestion_run where id=?", Integer.class, run))
        .isZero();
    var capture = jdbc.queryForMap("select * from tanda_labour_capture");
    assertThat(capture.get("status")).isEqualTo("HELD");
    assertThat(capture.get("qualification")).isEqualTo("TANDA_TOKEN_REJECTED");
    assertThat(capture.get("ingestion_run_id")).isNull();
    assertThat(jdbc.queryForObject("select count(*) from tanda_labour_capture_page", Integer.class))
        .isZero();
    assertPreserved(canonical, resolved);
    JsonNode status = tandaStatus(owner);
    assertThat(status.path("status").asText()).isEqualTo("failed");
    assertThat(status.path("failureCount").asInt()).isEqualTo(1);
    assertThat(status.path("failure").path("type").asText()).isEqualTo("TANDA_TOKEN_REJECTED");
    assertThat(status.path("evidence").path("unresolvedRuns").asInt()).isEqualTo(1);
    assertThat(status.path("evidence").path("oldestUnresolvedRunId").asText())
        .isEqualTo(run.toString());
    assertThat(
            jdbc.queryForObject(
                "select failure_type from ingestion_failure where ingestion_run_id=?",
                String.class,
                run))
        .isEqualTo("TANDA_TOKEN_REJECTED");
    assertThat(
            jdbc.queryForObject(
                "select detail from ingestion_failure where ingestion_run_id=?", String.class, run))
        .contains("Source authentication failed", "check connector credentials/configuration");
  }

  private List<Map<String, Object>> canonicalSnapshot() {
    return jdbc.queryForList("select * from canonical_labour_entry order by id");
  }

  private List<Map<String, Object>> resolvedSnapshot() {
    return jdbc.queryForList("select * from resolved_labour_day order by trading_date,department");
  }

  private void assertPreserved(
      List<Map<String, Object>> canonical, List<Map<String, Object>> resolved) {
    assertThat(canonicalSnapshot()).isEqualTo(canonical);
    assertThat(resolvedSnapshot()).isEqualTo(resolved);
    assertThat(
            jdbc.queryForObject("select count(*) from tanda_labour_capture_member", Integer.class))
        .isZero();
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_labour_entry where native_team_id is not null or source_updated_at is not null or team_updated_at is not null",
                Integer.class))
        .isZero();
  }

  private MockHttpSession login() throws Exception {
    mvc.perform(get("/api/connectors")).andExpect(status().isUnauthorized());
    return (MockHttpSession)
        mvc.perform(
                post("/api/auth/login")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .param("email", EMAIL)
                    .param("password", PASSWORD))
            .andExpect(status().isOk())
            .andReturn()
            .getRequest()
            .getSession(false);
  }

  private UUID runAndAwait(MockHttpSession owner, String terminal) throws Exception {
    mvc.perform(post("/api/connectors/TANDA/run").session(owner).with(csrf()))
        .andExpect(status().isOk());
    long deadline = System.nanoTime() + java.util.concurrent.TimeUnit.SECONDS.toNanos(30);
    UUID run =
        jdbc.queryForObject(
            "select id from ingestion_run where connector_name='tanda-api' order by started_at desc limit 1",
            UUID.class);
    while (System.nanoTime() < deadline) {
      String state =
          jdbc.queryForObject("select status from ingestion_run where id=?", String.class, run);
      if (!"RUNNING".equals(state)) {
        assertThat(state).isEqualTo(terminal);
        return run;
      }
      Thread.sleep(25);
    }
    throw new AssertionError("Synthetic Tanda run did not complete within 30 seconds");
  }

  private JsonNode tandaStatus(MockHttpSession owner) throws Exception {
    var response =
        mvc.perform(get("/api/connectors").session(owner)).andExpect(status().isOk()).andReturn();
    for (JsonNode connector : json.readTree(response.getResponse().getContentAsByteArray()))
      if (connector.path("connectorName").asText().equals("tanda-api")) return connector;
    throw new AssertionError("Tanda status is missing");
  }
}
