package com.goldys.platform.connectors.opentable;

import static com.goldys.platform.connectors.opentable.session.FakeOpenTableBrowser.json;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.canonical.CanonicalGuestIngest;
import com.goldys.platform.canonical.CanonicalReservationIngest;
import com.goldys.platform.canonical.CanonicalReviewIngest;
import com.goldys.platform.canonical.ReviewInput;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.connectors.opentable.session.BrowserResponse;
import com.goldys.platform.connectors.opentable.session.FakeOpenTableBrowser;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.FetchedPayload;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class OpenTableApiConnectorTest {
  private static final ZoneId ZONE = ZoneId.of("Australia/Melbourne");
  private static final LocalDate TODAY = LocalDate.of(2026, 10, 13);
  private static final Pattern WINDOW = Pattern.compile("startDate=([\\d-]+)&endDate=([\\d-]+)");

  private final ObjectMapper json = new ObjectMapper();
  private final FakeOpenTableBrowser browser = new FakeOpenTableBrowser();
  private final CanonicalReservationIngest canonical = mock(CanonicalReservationIngest.class);
  private final CanonicalReviewIngest reviewIngest = mock(CanonicalReviewIngest.class);
  private final CanonicalGuestIngest guestIngest = mock(CanonicalGuestIngest.class);
  private final List<FetchedPayload> stored = new ArrayList<>();

  /** A minimal raw ledger: latest payload per (fetcherIdentity, sourceRecordRef). */
  private final Map<UUID, FetchedPayload> ledger = new java.util.LinkedHashMap<>();

  private final Map<UUID, String> qualifications = new java.util.LinkedHashMap<>();

  private OpenTableApiConnector connector;

  @BeforeEach
  void setUp() {
    browser.authenticated = true;
    browser.router = this::defaultRoute;
    connector =
        new OpenTableApiConnector(
            new OpenTableApiClient(browser, Duration.ZERO, d -> {}),
            new OpenTableReservationJsonParser(json, ZONE),
            new OpenTableReviewJsonParser(json),
            canonical,
            reviewIngest,
            guestIngest,
            json,
            VenueClock.fixed(ZONE, TODAY.atTime(9, 0).atZone(ZONE).toInstant()),
            "140126",
            LocalDate.of(2020, 1, 1),
            qualifications::put);
  }

  private UUID sink(FetchedPayload payload) {
    stored.add(payload);
    UUID id = UUID.randomUUID();
    ledger.put(id, payload);
    return id;
  }

  private BrowserResponse defaultRoute(String path) {
    if (path.contains("reservations/gold")) {
      return reservations(1);
    }
    if (path.contains("/items?")) {
      return json(200, "{\"data\":{\"items\":[{\"id\":\"i1\"}]}}");
    }
    if (path.endsWith("/menus")) {
      return json(200, "{\"data\":{\"menus\":[]}}");
    }
    if (path.endsWith("/reviews/details")) {
      return json(200, "{\"meta\":{\"totalCount\":0},\"data\":[]}");
    }
    return json(404, "{}");
  }

  private static BrowserResponse reservations(int rows) {
    String data =
        IntStream.range(0, rows)
            .mapToObj(
                i ->
                    "{\"reservationId\":\"r"
                        + i
                        + "\",\"visitDate\":\"2026-10-11T18:30:00\",\"partySize\":2,"
                        + "\"stateCategory\":\"finished\",\"primarySource\":\"website\"}")
            .collect(Collectors.joining(","));
    return json(200, "{\"data\":[" + data + "]}");
  }

  private List<FetchedPayload> storedAs(String fetcher) {
    return stored.stream().filter(p -> p.fetcherIdentity().equals(fetcher)).toList();
  }

  @Test
  void refusesToRunWhenNotSignedIn() {
    browser.authenticated = false;

    assertThatThrownBy(() -> connector.fetch(null, this::sink))
        .isInstanceOfSatisfying(
            ConnectorFetchException.class,
            e -> assertThat(e.failureType()).isEqualTo("CONNECTOR_AUTH_FAILED"));
    assertThat(browser.requests).isEmpty();
  }

  @Test
  void incrementalCoversRecentAndUpcomingInContiguousHalfMonthWindows() {
    connector.fetch(null, this::sink);

    List<FetchedPayload> windows = storedAs("opentable-reservations");
    assertThat(windows.getFirst().sourceRecordRef()).isEqualTo("2026-08-01..2026-08-15");
    assertThat(windows.getLast().sourceRecordRef()).isEqualTo("2028-04-01..2028-04-15");
    assertContiguous(windows);
    for (FetchedPayload w : windows) {
      String[] range = w.sourceRecordRef().split("\\.\\.");
      assertThat(ChronoUnit.DAYS.between(LocalDate.parse(range[0]), LocalDate.parse(range[1])))
          .isLessThanOrEqualTo(15);
    }
    verify(canonical, times(windows.size())).record(any());
    assertThat(storedAs("opentable-menu-items")).hasSize(1);
    assertThat(storedAs("opentable-menus")).hasSize(1);
  }

  @Test
  void fullModeStartsFromBackfillDate() {
    connector.fetch(OpenTableApiConnector.FULL, this::sink);

    assertThat(storedAs("opentable-reservations").getFirst().sourceRecordRef())
        .startsWith("2020-01-01..");
  }

  @Test
  void fullWindowIsRetainedAndSplitBeforeCanonicalization() {
    // Any window longer than 3 days comes back at the page limit; shorter ones fit.
    browser.router =
        path -> {
          Matcher m = WINDOW.matcher(path);
          if (m.find()) {
            long days =
                ChronoUnit.DAYS.between(LocalDate.parse(m.group(1)), LocalDate.parse(m.group(2)));
            return reservations(days > 3 ? OpenTableApiConnector.RESERVATION_LIMIT : 1);
          }
          return defaultRoute(path);
        };

    connector.fetch(null, this::sink);

    List<FetchedPayload> windows = storedAs("opentable-reservations");
    List<FetchedPayload> completeWindows =
        windows.stream()
            .filter(
                w -> {
                  String[] r = w.sourceRecordRef().split("\\.\\.");
                  return ChronoUnit.DAYS.between(LocalDate.parse(r[0]), LocalDate.parse(r[1])) <= 3;
                })
            .toList();
    assertThat(windows.size()).isGreaterThan(completeWindows.size());
    assertThat(qualifications)
        .isNotEmpty()
        .allSatisfy(
            (id, type) -> {
              assertThat(type).isEqualTo("CONNECTOR_TRUNCATED");
              assertThat(
                      new OpenTableReservationJsonParser(json, ZONE)
                          .rowCount(ledger.get(id).bytes()))
                  .isEqualTo(OpenTableApiConnector.RESERVATION_LIMIT);
            });
    var published =
        org.mockito.ArgumentCaptor.forClass(com.goldys.platform.canonical.ReservationInput.class);
    verify(canonical, times(completeWindows.size())).record(published.capture());
    assertThat(published.getAllValues())
        .allSatisfy(
            input -> {
              assertThat(qualifications).doesNotContainKey(input.rawRecordId());
              assertThat(
                      new OpenTableReservationJsonParser(json, ZONE)
                          .rowCount(ledger.get(input.rawRecordId()).bytes()))
                  .isEqualTo(1);
            });
    assertContiguous(completeWindows);
    assertThat(completeWindows)
        .allSatisfy(
            w -> {
              String[] r = w.sourceRecordRef().split("\\.\\.");
              assertThat(ChronoUnit.DAYS.between(LocalDate.parse(r[0]), LocalDate.parse(r[1])))
                  .isLessThanOrEqualTo(3);
            });
  }

  @Test
  void oneDayAtThePageLimitFailsLoudly() {
    browser.router =
        path ->
            path.contains("reservations/gold")
                ? reservations(OpenTableApiConnector.RESERVATION_LIMIT)
                : defaultRoute(path);

    assertThatThrownBy(() -> connector.fetch(null, this::sink))
        .isInstanceOfSatisfying(
            ConnectorFetchException.class,
            e -> assertThat(e.failureType()).isEqualTo("CONNECTOR_SCHEMA_MISMATCH"));
    verify(canonical, never()).record(any());
    assertThat(storedAs("opentable-reservations")).isNotEmpty();
    assertThat(qualifications)
        .isNotEmpty()
        .allSatisfy((id, type) -> assertThat(type).isEqualTo("CONNECTOR_TRUNCATED"));
    // The other datasets still ran.
    assertThat(storedAs("opentable-menu-items")).hasSize(1);
  }

  @Test
  void prematureEmptyReviewPageRetainsEvidenceAndPartialProgress() {
    browser.router =
        path -> {
          if (path.endsWith("/reviews/details")) {
            boolean second = browser.requests.getLast().contains("\"page\":1");
            String rows =
                second
                    ? ""
                    : IntStream.range(0, 20)
                        .mapToObj(
                            i ->
                                "{\"id\":\"OT-"
                                    + i
                                    + "\",\"source\":\"OpenTable\",\"reviewDate\":\"2026-10-13T02:06:40Z\"}")
                        .collect(Collectors.joining(","));
            return json(200, "{\"meta\":{\"totalCount\":30},\"data\":[" + rows + "]}");
          }
          return defaultRoute(path);
        };
    assertThatThrownBy(() -> connector.fetch(null, this::sink))
        .isInstanceOfSatisfying(
            ConnectorFetchException.class,
            e -> assertThat(e.failureType()).isEqualTo("CONNECTOR_INCOMPLETE"));
    assertThat(storedAs("opentable-reviews")).hasSize(2);
    verify(reviewIngest, org.mockito.Mockito.times(20)).record(any());
  }

  @Test
  void rejectedHttpResponseRetainsExactBytesBeforeClientValidation() {
    byte[] rejected = "PRIVATE_SOURCE_MARKER".getBytes(java.nio.charset.StandardCharsets.UTF_8);
    browser.router =
        path ->
            path.contains("reservations/gold")
                ? new BrowserResponse(403, "text/html", rejected)
                : defaultRoute(path);
    assertThatThrownBy(() -> connector.fetch(null, this::sink))
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageNotContaining("PRIVATE_SOURCE_MARKER");
    assertThat(storedAs("opentable-reservations").getFirst().bytes()).containsExactly(rejected);
    verify(canonical, never()).record(any());
  }

  @Test
  void malformedReservationBytesSurviveBeforeParserFailure() {
    byte[] malformed = new byte[] {'{', (byte) 0xff};
    browser.router =
        path ->
            path.contains("reservations/gold")
                ? new BrowserResponse(200, "application/json", malformed)
                : defaultRoute(path);
    assertThatThrownBy(() -> connector.fetch(null, this::sink))
        .isInstanceOf(ConnectorFetchException.class);
    assertThat(storedAs("opentable-reservations").getFirst().bytes()).containsExactly(malformed);
    verify(canonical, never()).record(any());
  }

  @Test
  void reviewsArePagedWithAllFiltersIncludingHidden() throws Exception {
    browser.router =
        path -> {
          if (path.endsWith("/reviews/details")) {
            String last = browser.requests.getLast();
            int page = Integer.parseInt(last.replaceAll(".*\"page\":(\\d+).*", "$1"));
            int rows = page == 0 ? 25 : 5;
            String data =
                IntStream.range(0, rows)
                    .mapToObj(
                        i ->
                            "{\"id\":\"OT-p"
                                + page
                                + "-"
                                + i
                                + "\",\"source\":\"OpenTable\","
                                + "\"reviewDate\":\"2026-10-13T02:06:40Z\"}")
                    .collect(Collectors.joining(","));
            return json(200, "{\"meta\":{\"totalCount\":30},\"data\":[" + data + "]}");
          }
          return defaultRoute(path);
        };

    connector.fetch(null, this::sink);

    assertThat(storedAs("opentable-reviews")).hasSize(2);
    String firstBody =
        browser.requests.stream()
            .filter(r -> r.contains("/reviews/details"))
            .findFirst()
            .orElseThrow();
    JsonNode body = json.readTree(firstBody.substring(firstBody.indexOf('{')));
    assertThat(body.path("restaurantVisibility").toString()).contains("Hidden");
    assertThat(body.path("showUpdatedByDiner").asBoolean()).isTrue();
    assertThat(body.path("sources").isEmpty()).isTrue();
    assertThat(body.path("workflowStatuses")).hasSize(4);
    assertThat(Instant.parse(body.path("startDate").asText()))
        .isEqualTo(TODAY.minusDays(120).atStartOfDay(ZONE).toInstant());
  }

  @Test
  void reviewsAreCanonicalizedWithGuestsEnsured() throws Exception {
    browser.router =
        path -> {
          if (path.endsWith("/reviews/details")) {
            String data =
                "{\"id\":\"OT-1\",\"source\":\"OpenTable\",\"reviewDate\":\"2026-10-13T02:06:40Z\","
                    + "\"overallRating\":5.0,\"guestId\":\"68f9d1af3720e3c69efd313c\","
                    + "\"guestName\":\"Mackenzie\"},"
                    + "{\"id\":\"RT-1\",\"source\":\"Google\",\"reviewDate\":\"2026-10-13T00:54:05Z\","
                    + "\"overallRating\":4.0}";
            return json(200, "{\"meta\":{\"totalCount\":2},\"data\":[" + data + "]}");
          }
          return defaultRoute(path);
        };

    connector.fetch(null, this::sink);

    ArgumentCaptor<ReviewInput> input = ArgumentCaptor.forClass(ReviewInput.class);
    verify(reviewIngest, times(2)).record(input.capture());
    assertThat(input.getAllValues())
        .extracting(ReviewInput::reviewId)
        .containsExactly("OT-1", "RT-1");
    assertThat(input.getAllValues().get(0).guestId()).isEqualTo("68f9d1af3720e3c69efd313c");
    assertThat(input.getAllValues().get(1).guestId()).isNull();

    verify(guestIngest).ensure(eq("68f9d1af3720e3c69efd313c"), eq("Mackenzie"), any(UUID.class));
  }

  @Test
  void sessionLossMidRunKeepsEarlierPayloadsAndReportsAuthFailure() {
    browser.router =
        path -> path.endsWith("/reviews/details") ? json(401, "{}") : defaultRoute(path);

    assertThatThrownBy(() -> connector.fetch(null, this::sink))
        .isInstanceOfSatisfying(
            ConnectorFetchException.class,
            e -> assertThat(e.failureType()).isEqualTo("CONNECTOR_AUTH_FAILED"));
    assertThat(storedAs("opentable-reservations")).isNotEmpty();
    assertThat(storedAs("opentable-menu-items")).hasSize(1);
  }

  @Test
  void menuItemsArePagedUntilAShortPage() {
    browser.router =
        path -> {
          if (path.contains("/items?")) {
            int count = path.contains("pageNumber=1&") ? OpenTableApiConnector.MENU_PAGE_SIZE : 2;
            String items =
                IntStream.range(0, count)
                    .mapToObj(i -> "{\"id\":\"i" + i + "\"}")
                    .collect(Collectors.joining(","));
            return json(200, "{\"data\":{\"items\":[" + items + "]}}");
          }
          return defaultRoute(path);
        };

    connector.fetch(null, this::sink);

    assertThat(storedAs("opentable-menu-items"))
        .extracting(FetchedPayload::sourceRecordRef)
        .containsExactly("p1", "p2");
    assertThat(browser.requests).noneMatch(r -> r.contains("sources="));
  }

  @Test
  void repeatSyncRetainsEveryObservationAndCanonicalizesWithItsOwnRawRecord() {
    connector.fetch(null, this::sink);
    int firstRun = stored.size();
    int windows = storedAs("opentable-reservations").size();

    connector.fetch(null, this::sink);

    assertThat(stored).hasSize(firstRun * 2);
    assertThat(storedAs("opentable-reservations")).hasSize(windows * 2);
    assertThat(storedAs("opentable-menu-items")).hasSize(2);
    assertThat(storedAs("opentable-menus")).hasSize(2);
    // Canonicalization still runs for every window (a no-op downstream when nothing changed).
    verify(canonical, times(windows * 2)).record(any());
  }

  @Test
  void metadataOnlyChangesAreRetainedForAllDatasetsWithTheirOwnCanonicalLineage() {
    int[] sequence = {0};
    browser.router =
        path -> {
          BrowserResponse response =
              path.endsWith("/reviews/details")
                  ? json(
                      200,
                      "{\"meta\":{\"totalCount\":1},\"data\":[{\"id\":\"OT-lineage\",\"source\":\"OpenTable\",\"reviewDate\":\"2026-10-13T02:06:40Z\"}]}")
                  : defaultRoute(path);
          try {
            var root =
                (com.fasterxml.jackson.databind.node.ObjectNode) json.readTree(response.body());
            String key = path.contains("reservations/gold") ? "meta-data" : "meta";
            var metadata = root.withObject(key);
            metadata.put("requestId", "request-" + sequence[0]++);
            return json(200, root.toString());
          } catch (java.io.IOException e) {
            throw new AssertionError(e);
          }
        };
    connector.fetch(null, this::sink);
    int first = stored.size();
    connector.fetch(null, this::sink);
    assertThat(stored).hasSize(first * 2);
    assertThat(ledger).hasSize(stored.size());
    for (String dataset :
        List.of(
            "opentable-reservations",
            "opentable-reviews",
            "opentable-menu-items",
            "opentable-menus")) {
      var responses = storedAs(dataset);
      assertThat(responses.size()).isPositive().isEven();
      assertThat(new String(responses.getFirst().bytes(), java.nio.charset.StandardCharsets.UTF_8))
          .isNotEqualTo(
              new String(
                  responses.get(responses.size() / 2).bytes(),
                  java.nio.charset.StandardCharsets.UTF_8));
    }
    var reservations =
        org.mockito.ArgumentCaptor.forClass(com.goldys.platform.canonical.ReservationInput.class);
    verify(canonical, times(storedAs("opentable-reservations").size()))
        .record(reservations.capture());
    assertThat(reservations.getAllValues())
        .allSatisfy(
            input -> {
              var raw = ledger.get(input.rawRecordId());
              assertThat(raw.fetcherIdentity()).isEqualTo("opentable-reservations");
              assertThat(
                      new OpenTableReservationJsonParser(json, ZONE)
                          .parse(raw.bytes(), input.rawRecordId()))
                  .contains(input);
            });
    assertThat(reservations.getAllValues())
        .extracting(com.goldys.platform.canonical.ReservationInput::rawRecordId)
        .doesNotHaveDuplicates();
    var reviews = org.mockito.ArgumentCaptor.forClass(ReviewInput.class);
    verify(reviewIngest, times(2)).record(reviews.capture());
    assertThat(reviews.getAllValues())
        .allSatisfy(
            input ->
                assertThat(
                        new OpenTableReviewJsonParser(json)
                            .parse(ledger.get(input.rawRecordId()).bytes(), input.rawRecordId()))
                    .contains(input));
    assertThat(reviews.getAllValues()).extracting(ReviewInput::rawRecordId).doesNotHaveDuplicates();
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {"403", "429", "503", "html", "malformed", "reviews", "items"})
  void rejectedAndSchemaFailuresReferenceTheirExactEvidenceWithoutSourceContents(String mode) {
    String target =
        mode.equals("reviews")
            ? "opentable-reviews"
            : mode.equals("items") ? "opentable-menu-items" : "opentable-reservations";
    browser.router =
        path -> {
          boolean matches =
              mode.equals("reviews")
                  ? path.endsWith("/reviews/details")
                  : mode.equals("items")
                      ? path.contains("/items?")
                      : path.contains("reservations/gold");
          if (!matches) return defaultRoute(path);
          if (mode.equals("reviews") || mode.equals("items"))
            return json(200, "{\"PRIVATE_SOURCE_MARKER\":true}");
          if (mode.equals("html"))
            return new BrowserResponse(
                200,
                "text/html",
                "PRIVATE_SOURCE_MARKER".getBytes(java.nio.charset.StandardCharsets.UTF_8));
          if (mode.equals("malformed")) return json(200, "{PRIVATE_SOURCE_MARKER");
          return json(Integer.parseInt(mode), "PRIVATE_SOURCE_MARKER");
        };
    var failure =
        org.assertj.core.api.Assertions.catchThrowable(() -> connector.fetch(null, this::sink));
    assertThat(failure)
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageNotContaining("PRIVATE_SOURCE_MARKER")
        .hasNoCause();
    var failedRecords =
        ledger.entrySet().stream()
            .filter(e -> e.getValue().fetcherIdentity().equals(target))
            .toList();
    assertThat(failedRecords).isNotEmpty();
    for (var raw : failedRecords) assertThat(failure).hasMessageContaining(raw.getKey().toString());
    if (mode.equals("429") || mode.equals("503"))
      assertThat(failedRecords).hasSize(OpenTableApiClient.MAX_ATTEMPTS);
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(booleans = {false, true})
  void repeatedMalformedOrSaturatedObservationsKeepTheirOwnRawReferences(boolean saturated) {
    browser.router =
        path ->
            path.contains("reservations/gold")
                ? (saturated
                    ? reservations(OpenTableApiConnector.RESERVATION_LIMIT)
                    : json(200, "{PRIVATE_SOURCE_MARKER"))
                : defaultRoute(path);
    for (int attempt = 0; attempt < 2; attempt++) {
      var failure =
          org.assertj.core.api.Assertions.catchThrowable(() -> connector.fetch(null, this::sink));
      var raws =
          ledger.entrySet().stream()
              .filter(e -> e.getValue().fetcherIdentity().equals("opentable-reservations"))
              .toList();
      assertThat(failure)
          .isInstanceOf(ConnectorFetchException.class)
          .hasMessageContaining(raws.getLast().getKey().toString())
          .hasMessageNotContaining("PRIVATE_SOURCE_MARKER");
    }
    String ref = storedAs("opentable-reservations").getFirst().sourceRecordRef();
    var observations =
        storedAs("opentable-reservations").stream()
            .filter(p -> p.sourceRecordRef().equals(ref))
            .toList();
    assertThat(observations).hasSize(2);
    assertThat(observations.getFirst().bytes()).containsExactly(observations.getLast().bytes());
  }

  @Test
  void changedDataIsStoredAgain() {
    connector.fetch(null, this::sink);
    int windows = storedAs("opentable-reservations").size();

    browser.router =
        path -> path.contains("reservations/gold") ? reservations(2) : defaultRoute(path);
    connector.fetch(null, this::sink);

    assertThat(storedAs("opentable-reservations")).hasSize(windows * 2);
  }

  @Test
  void halfMonthBoundaries() {
    assertThat(OpenTableApiConnector.halfMonthStart(LocalDate.of(2026, 8, 14)))
        .isEqualTo(LocalDate.of(2026, 8, 1));
    assertThat(OpenTableApiConnector.halfMonthStart(LocalDate.of(2026, 8, 16)))
        .isEqualTo(LocalDate.of(2026, 8, 16));
    assertThat(OpenTableApiConnector.halfMonthEnd(LocalDate.of(2028, 2, 20)))
        .isEqualTo(LocalDate.of(2028, 2, 29));
    assertThat(OpenTableApiConnector.halfMonthEnd(LocalDate.of(2026, 10, 15)))
        .isEqualTo(LocalDate.of(2026, 10, 15));
  }

  private static void assertContiguous(List<FetchedPayload> windows) {
    LocalDate expectedStart = null;
    for (FetchedPayload w : windows) {
      String[] range = w.sourceRecordRef().split("\\.\\.");
      LocalDate start = LocalDate.parse(range[0]);
      if (expectedStart != null) {
        assertThat(start).isEqualTo(expectedStart);
      }
      expectedStart = LocalDate.parse(range[1]).plusDays(1);
    }
  }
}
