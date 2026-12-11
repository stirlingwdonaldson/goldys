package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalGuestIngest;
import com.goldys.platform.canonical.CanonicalReservationIngest;
import com.goldys.platform.canonical.CanonicalReviewIngest;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.connectors.opentable.OpenTableApiClient;
import com.goldys.platform.connectors.opentable.OpenTableApiConnector;
import com.goldys.platform.connectors.opentable.OpenTableReservationJsonParser;
import com.goldys.platform.connectors.opentable.OpenTableReviewJsonParser;
import com.goldys.platform.connectors.opentable.session.BrowserResponse;
import com.goldys.platform.connectors.opentable.session.FakeOpenTableBrowser;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class OpenTablePullEvidenceIntegrationTest {
  @Autowired ConnectorRunner runner;
  @Autowired IngestionService ingestion;
  @Autowired JdbcTemplate jdbc;
  private final ObjectMapper json = new ObjectMapper();
  private final ZoneId zone = ZoneId.of("Australia/Melbourne");
  private final LocalDate today = LocalDate.of(2026, 10, 13);

  private OpenTableApiConnector connector(FakeOpenTableBrowser browser) {
    browser.authenticated = true;
    return new OpenTableApiConnector(
        new OpenTableApiClient(browser, Duration.ZERO, d -> {}),
        new OpenTableReservationJsonParser(json, zone),
        new OpenTableReviewJsonParser(json),
        mock(CanonicalReservationIngest.class),
        mock(CanonicalReviewIngest.class),
        mock(CanonicalGuestIngest.class),
        json,
        VenueClock.fixed(zone, today.atStartOfDay(zone).toInstant()),
        "140126",
        today,
        (id, type) ->
            ingestion.recordQualification(
                id,
                type,
                "OpenTable retained an incomplete or rejected response; raw record " + id));
  }

  @Test
  void repeatMetadataOnlyResponsesRemainByteFaithfulInEachRun() throws Exception {
    var browser = new FakeOpenTableBrowser();
    List<byte[]> received = new ArrayList<>();
    browser.router =
        path -> {
          String body =
              path.contains("reservations/gold")
                  ? "{\"data\":[]}"
                  : path.endsWith("/reviews/details")
                      ? "{\"meta\":{\"totalCount\":0},\"data\":[]}"
                      : path.contains("/items?")
                          ? "{\"data\":{\"items\":[]}}"
                          : "{\"data\":{\"menus\":[]}}";
          try {
            var root = (com.fasterxml.jackson.databind.node.ObjectNode) json.readTree(body);
            root.withObject(path.contains("reservations/gold") ? "meta-data" : "meta")
                .put("requestId", "request-" + received.size());
            byte[] bytes = json.writeValueAsBytes(root);
            received.add(bytes);
            return new BrowserResponse(200, "application/json", bytes);
          } catch (java.io.IOException e) {
            throw new AssertionError(e);
          }
        };
    var connector = connector(browser);
    UUID first = run(connector, IngestionStatus.SUCCESS);
    int firstCount = received.size();
    UUID second = run(connector, IngestionStatus.SUCCESS);
    assertThat(received).hasSize(firstCount * 2);
    assertThat(
            jdbc.queryForList(
                "select payload_bytes from raw_record where ingestion_run_id=?",
                byte[].class,
                first))
        .containsExactlyInAnyOrderElementsOf(received.subList(0, firstCount));
    assertThat(
            jdbc.queryForList(
                "select payload_bytes from raw_record where ingestion_run_id=?",
                byte[].class,
                second))
        .containsExactlyInAnyOrderElementsOf(received.subList(firstCount, received.size()));
  }

  @Test
  void saturatedParentsHaveDurableRawSpecificQualificationsEvenWhenChildrenComplete()
      throws Exception {
    var browser = new FakeOpenTableBrowser();
    browser.router =
        path -> {
          var window = Pattern.compile("startDate=([\\d-]+)&endDate=([\\d-]+)").matcher(path);
          if (window.find()) {
            long days =
                ChronoUnit.DAYS.between(
                    LocalDate.parse(window.group(1)), LocalDate.parse(window.group(2)));
            int rows = days > 3 ? 1000 : 0;
            String data =
                IntStream.range(0, rows).mapToObj(i -> "{}").collect(Collectors.joining(","));
            return FakeOpenTableBrowser.json(200, "{\"data\":[" + data + "]}");
          }
          return fallback(path);
        };
    UUID run = run(connector(browser), IngestionStatus.SUCCESS);
    var truncated =
        jdbc.queryForList(
            "select detail from ingestion_failure where ingestion_run_id=? and failure_type='CONNECTOR_TRUNCATED'",
            String.class,
            run);
    assertThat(truncated).isNotEmpty();
    var rawIds =
        jdbc.queryForList(
            "select id from raw_record where ingestion_run_id=? and fetcher_identity='opentable-reservations'",
            UUID.class,
            run);
    for (UUID id : rawIds) {
      byte[] bytes =
          jdbc.queryForObject("select payload_bytes from raw_record where id=?", byte[].class, id);
      int rows = json.readTree(bytes).path("data").size();
      if (rows == 1000)
        assertThat(truncated).anySatisfy(detail -> assertThat(detail).contains(id.toString()));
      else assertThat(truncated).noneSatisfy(detail -> assertThat(detail).contains(id.toString()));
    }
  }

  @ParameterizedTest
  @ValueSource(strings = {"403", "429", "503", "html", "malformed", "reviews", "items"})
  void durableFailuresPointToEveryRejectedExchangeWithoutSourceMarkers(String mode)
      throws Exception {
    var browser = new FakeOpenTableBrowser();
    browser.router =
        path -> {
          boolean target =
              mode.equals("reviews")
                  ? path.endsWith("/reviews/details")
                  : mode.equals("items")
                      ? path.contains("/items?")
                      : path.contains("reservations/gold");
          if (!target) return fallback(path);
          if (mode.equals("reviews") || mode.equals("items"))
            return FakeOpenTableBrowser.json(200, "{\"PRIVATE_SOURCE_MARKER\":true}");
          if (mode.equals("html"))
            return new BrowserResponse(
                200, "text/html", "PRIVATE_SOURCE_MARKER".getBytes(StandardCharsets.UTF_8));
          if (mode.equals("malformed"))
            return FakeOpenTableBrowser.json(200, "{PRIVATE_SOURCE_MARKER");
          return FakeOpenTableBrowser.json(Integer.parseInt(mode), "PRIVATE_SOURCE_MARKER");
        };
    UUID run = run(connector(browser), IngestionStatus.PARTIAL);
    List<String> failures =
        jdbc.queryForList(
            "select detail from ingestion_failure where ingestion_run_id=?", String.class, run);
    assertThat(failures)
        .allSatisfy(detail -> assertThat(detail).doesNotContain("PRIVATE_SOURCE_MARKER"));
    String dataset =
        mode.equals("reviews")
            ? "opentable-reviews"
            : mode.equals("items") ? "opentable-menu-items" : "opentable-reservations";
    var rejected =
        jdbc.queryForList(
            "select id from raw_record where ingestion_run_id=? and fetcher_identity=?",
            UUID.class,
            run,
            dataset);
    assertThat(rejected).isNotEmpty();
    List<String> terminal =
        jdbc.queryForList(
            "select detail from ingestion_failure where ingestion_run_id=? and failure_type<>'CONNECTOR_HTTP_REJECTED'",
            String.class,
            run);
    for (UUID id : rejected)
      assertThat(terminal).anySatisfy(detail -> assertThat(detail).contains(id.toString()));
    if (mode.equals("429") || mode.equals("503")) assertThat(rejected).hasSize(10);
  }

  private BrowserResponse fallback(String path) {
    return FakeOpenTableBrowser.json(
        200,
        path.endsWith("/reviews/details")
            ? "{\"meta\":{\"totalCount\":0},\"data\":[]}"
            : path.contains("/items?")
                ? "{\"data\":{\"items\":[]}}"
                : path.endsWith("/menus") ? "{\"data\":{\"menus\":[]}}" : "{\"data\":[]}");
  }

  @Test
  void anExpiredSessionRecordsSignInNeededAndNeverCountsAsACapture() throws Exception {
    var browser = new FakeOpenTableBrowser();
    var connector = connector(browser);
    browser.authenticated = false;
    var complete = new CompletableFuture<IngestionStatus>();

    UUID run = runner.run(connector, null, complete::complete);

    // A NEEDS_REVIEW note, not a failure; NO_NEW_DATA is never a capture either.
    assertThat(complete.get(30, TimeUnit.SECONDS)).isEqualTo(IngestionStatus.NO_NEW_DATA);
    assertThat(
            jdbc.queryForList(
                "select failure_type || ':' || note || ':' || detail from ingestion_failure"
                    + " where ingestion_run_id=?",
                String.class,
                run))
        .singleElement()
        .asString()
        .startsWith(OpenTableApiConnector.SIGN_IN_NEEDED + ":true:OpenTable sign-in needed");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from raw_record where ingestion_run_id=?", Long.class, run))
        .isZero();
    assertThat(browser.requests).isEmpty();
  }

  private UUID run(OpenTableApiConnector connector, IngestionStatus expected) throws Exception {
    var complete = new CompletableFuture<IngestionStatus>();
    UUID run = runner.run(connector, null, complete::complete);
    assertThat(complete.get(30, TimeUnit.SECONDS)).isEqualTo(expected);
    return run;
  }
}
