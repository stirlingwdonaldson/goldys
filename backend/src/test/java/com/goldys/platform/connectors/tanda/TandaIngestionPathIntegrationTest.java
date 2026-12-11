package com.goldys.platform.connectors.tanda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.support.PostgresContainerConfiguration;
import com.goldys.platform.support.TestAccounts;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

class TandaIngestionPathIntegrationTest extends TandaIngestionPathSupport {
  @Test
  void freshPopulationPublishesAndAuthenticatedStatusReportsSuccess() throws Exception {
    assertThat(runCapture()).isEqualTo("SUCCESS");
    assertCapture("PUBLISHED");
    assertThat(count("select count(*) from canonical_labour_entry")).isEqualTo(3);
    assertThat(count("select count(*) from tanda_labour_capture_member")).isEqualTo(3);
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where measure='WORKED'"
                    + " and actual_hours is null and actual_cost is null"))
        .isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select actual_cost from resolved_labour_day"
                    + " where trading_date='2026-11-26' and department='Kitchen'",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("50");
    assertThat(
            count(
                "select incomplete_shift_count from resolved_labour_day"
                    + " where trading_date='2026-11-26' and department='Kitchen'"))
        .isEqualTo(1);
    assertThat(statusForTanda().path("status").asText()).isEqualTo("success");
    mvc.perform(get("/api/connectors")).andExpect(status().isUnauthorized());
  }

  @Test
  void legacyV127FactsAreAnAcceptedBaselineThatAFreshCaptureSupersedes() throws Exception {
    assertThat(runCapture()).isEqualTo("SUCCESS");
    jdbc.update(
        "update canonical_labour_entry set source_updated_at=null, native_team_id=null,"
            + " team_updated_at=null");

    assertThat(runCapture()).isEqualTo("SUCCESS");

    assertThat(
            count(
                "select count(*) from canonical_labour_entry where superseded_at is null"
                    + " and source_updated_at is not null and native_team_id is not null"))
        .isEqualTo(3);
    assertThat(count("select count(*) from canonical_labour_entry where superseded_at is not null"))
        .isEqualTo(3);
    assertThat(count("select count(*) from tanda_labour_capture_member")).isEqualTo(6);
  }
}

@TestPropertySource(properties = "tanda.publication-enabled=false")
class TandaPublicationDisabledPathIntegrationTest extends TandaIngestionPathSupport {
  @Test
  void disabledPublicationRetainsOrdinaryCaptureAndReportsAHoldNoteWithoutFacts() throws Exception {
    assertThat(runCapture()).isEqualTo("SUCCESS");
    assertCapture("HELD");
    assertThat(count("select count(*) from canonical_labour_entry")).isZero();
    assertThat(count("select count(*) from resolved_labour_day")).isZero();
    assertThat(count("select count(*) from tanda_labour_capture_member")).isZero();
    assertHeldStatus();
  }
}

@SpringBootTest(
    properties = {
      "app.scheduling.ctb.enabled=false",
      "tanda.sync-enabled=false",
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
@Import(PostgresContainerConfiguration.class)
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
abstract class TandaIngestionPathSupport {
  private static final ObjectMapper JSON = new ObjectMapper();
  @Autowired JdbcTemplate jdbc;
  @Autowired IngestionService ingestion;
  @Autowired TandaConnector connector;
  @Autowired MockMvc mvc;
  @Autowired TestAccounts accounts;
  @TempDir Path directory;
  private MockHttpSession owner;

  @BeforeEach
  void prepareIsolatedTransportAndOwner() throws Exception {
    jdbc.update(
        "truncate table tanda_labour_capture_withdrawal, tanda_labour_capture_member, tanda_labour_capture_page,"
            + " tanda_labour_capture, canonical_labour_entry, resolved_labour_day");
    Path token = directory.resolve("synthetic-token");
    Files.writeString(token, "test-only-no-vendor-access");
    Files.setPosixFilePermissions(token, PosixFilePermissions.fromString("rw-------"));
    TandaClient client = mock(TandaClient.class);
    when(client.get(anyString(), anyString()))
        .thenAnswer(invocation -> response(invocation.getArgument(0)));
    ReflectionTestUtils.setField(connector, "client", client);
    ReflectionTestUtils.setField(connector, "tokenFile", token.toString());
    ReflectionTestUtils.setField(connector, "historyDays", 1);
    ReflectionTestUtils.setField(
        connector,
        "clock",
        VenueClock.fixed(ZoneId.of("Australia/Melbourne"), Instant.parse("2026-11-26T12:00:00Z")));
    String email = "tanda-" + UUID.randomUUID() + "@example.com";
    accounts.createOwner(email, "Tanda test owner", "test-password123");
    owner =
        (MockHttpSession)
            mvc.perform(
                    post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .param("email", email)
                        .param("password", "test-password123"))
                .andExpect(status().isOk())
                .andReturn()
                .getRequest()
                .getSession(false);
  }

  String runCapture() throws Exception {
    CountDownLatch completed = new CountDownLatch(1);
    AtomicReference<String> outcome = new AtomicReference<>();
    ingestion.runConnectorFrom(
        "TANDA",
        null,
        value -> {
          outcome.set(value);
          completed.countDown();
        });
    assertThat(completed.await(15, TimeUnit.SECONDS))
        .as("real asynchronous runner completed")
        .isTrue();
    return outcome.get();
  }

  void assertCapture(String expectedStatus) {
    UUID capture =
        jdbc.queryForObject(
            "select id from tanda_labour_capture order by generation desc limit 1", UUID.class);
    assertThat(
            jdbc.queryForObject(
                "select status from tanda_labour_capture where id=?", String.class, capture))
        .isEqualTo(expectedStatus);
    assertThat(count("select count(*) from tanda_labour_capture_page where capture_id=?", capture))
        .isEqualTo(7);
    assertThat(
            count(
                "select count(*) from tanda_labour_capture_page p join raw_record r on r.id=p.raw_record_id"
                    + " join tanda_labour_capture c on c.id=p.capture_id where c.id=?"
                    + " and r.ingestion_run_id=c.ingestion_run_id and r.payload_bytes is not null"
                    + " and r.payload_sha256=p.payload_sha256",
                capture))
        .isEqualTo(7);
    jdbc.query(
        "select r.source_record_ref, r.payload_bytes from tanda_labour_capture_page p"
            + " join raw_record r on r.id=p.raw_record_id where p.capture_id=?",
        row -> {
          assertThat(row.getBytes("payload_bytes"))
              .isEqualTo(response(row.getString("source_record_ref")));
        },
        capture);
  }

  void assertHeldStatus() throws Exception {
    JsonNode status = statusForTanda();
    assertThat(status.path("status").asText()).isEqualTo("success");
    JsonNode hold = status.path("evidence").path("qualifications").get(0);
    assertThat(hold.path("type").asText()).isEqualTo("TANDA_PUBLICATION_HELD");
    assertThat(hold.path("message").asText()).contains("Prior facts preserved");
    assertThat(hold.path("failureClass").asText()).isEqualTo("NEEDS_REVIEW");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure where failure_type='TANDA_PUBLICATION_HELD' and note and detail like ?",
                Integer.class,
                "Prior facts preserved; review retained capture before publication%"))
        .isPositive();
  }

  JsonNode statusForTanda() throws Exception {
    String response =
        mvc.perform(get("/api/connectors").session(owner))
            .andExpect(status().isOk())
            .andReturn()
            .getResponse()
            .getContentAsString();
    for (JsonNode row : JSON.readTree(response))
      if (row.path("connectorName").asText().equals("tanda-api")) return row;
    throw new AssertionError("Tanda connector status missing");
  }

  List<String> snapshot(String table) {
    return jdbc.queryForList(
        "select row_to_json(t)::text from " + table + " t order by row_to_json(t)::text",
        String.class);
  }

  int count(String sql, Object... args) {
    return jdbc.queryForObject(sql, Integer.class, args);
  }

  private byte[] response(String path) {
    String rows;
    if (path.equals("locations")) rows = "[{\"id\":1}]";
    else if (path.startsWith("departments?"))
      rows = "[{\"id\":2,\"location_id\":1,\"name\":\"Kitchen\",\"updated_at\":1795654400}]";
    else if (path.startsWith("schedules?") && !path.contains("from=2026-11-26&")) rows = "[]";
    else if (path.startsWith("schedules?"))
      rows =
          "[{\"id\":10,\"user_id\":3,\"department_id\":2,\"start\":1795654800,\"finish\":1795662000,\"breaks\":[],\"automatic_break_length\":0,\"cost\":50,\"updated_at\":1795654400,\"last_published_at\":1795654400}]";
    else if (path.startsWith("timesheets/on/"))
      rows =
          "[{\"id\":20,\"shifts\":[{\"id\":21,\"user_id\":3,\"department_id\":2,\"date\":\"2026-11-26\",\"start\":1795654800,\"finish\":1795662000,\"breaks\":[],\"break_length\":0,\"cost\":50,\"updated_at\":1795654400,\"status\":\"APPROVED\",\"leave_request_id\":null},{\"id\":22,\"user_id\":4,\"department_id\":2,\"date\":\"2026-11-26\",\"start\":1795654800,\"finish\":null,\"breaks\":[],\"cost\":0,\"updated_at\":1795654400,\"status\":\"APPROVED\",\"leave_request_id\":null}]}]";
    else if (path.startsWith("users?") || path.startsWith("leave?")) rows = "[]";
    else throw new AssertionError("Unexpected vendor request " + path);
    return rows.getBytes(StandardCharsets.UTF_8);
  }
}
