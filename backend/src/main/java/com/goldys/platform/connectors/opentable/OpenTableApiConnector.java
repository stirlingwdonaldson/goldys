package com.goldys.platform.connectors.opentable;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.goldys.platform.canonical.CanonicalGuestIngest;
import com.goldys.platform.canonical.CanonicalReservationIngest;
import com.goldys.platform.canonical.CanonicalReviewIngest;
import com.goldys.platform.canonical.ReservationInput;
import com.goldys.platform.canonical.ReviewInput;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.connectors.opentable.session.BrowserResponse;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.FetchedPayload;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;
import java.io.IOException;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Pulls reservations, reviews and menu items from GuestCenter's JSON endpoints through the browser
 * an owner signed in to (see {@code OpenTableSessionService}). Every response is handed to the sink
 * byte-for-byte before parsing; reservations and reviews are then canonicalized, while menu items
 * stay raw-only until their domain exists.
 *
 * <p>The watermark carries the sync mode: {@code FULL} pulls all history from {@code backfillFrom};
 * anything else is incremental (recent and upcoming reservations, last 120 days of reviews).
 *
 * <p>Every received response is retained before parsing, including byte-identical repeat
 * observations. Canonical ingest performs its own fact-level no-op detection; raw evidence is never
 * deduplicated by semantic content or request metadata.
 */
public class OpenTableApiConnector implements SourceConnector {
  public static final String FULL = "FULL";

  static final int RESERVATION_LIMIT = 1000;
  static final int REVIEW_PAGE_SIZE = 25;
  static final int MENU_PAGE_SIZE = 100;
  private static final int MAX_REVIEW_PAGES = 400;
  private static final int MAX_MENU_PAGES = 100;
  private static final int INCREMENTAL_PAST_DAYS = 60;
  private static final int INCREMENTAL_REVIEW_DAYS = 120;
  private static final int FUTURE_MONTHS = 18;

  private static final Logger log = LoggerFactory.getLogger(OpenTableApiConnector.class);

  private final OpenTableApiClient client;
  private final OpenTableReservationJsonParser parser;
  private final OpenTableReviewJsonParser reviewParser;
  private final CanonicalReservationIngest canonical;
  private final CanonicalReviewIngest reviewIngest;
  private final CanonicalGuestIngest guestIngest;
  private final ObjectMapper json;
  private final VenueClock venueClock;
  private final String restaurantId;
  private final LocalDate backfillFrom;
  private final java.util.function.BiConsumer<UUID, String> qualify;

  public OpenTableApiConnector(
      OpenTableApiClient client,
      OpenTableReservationJsonParser parser,
      OpenTableReviewJsonParser reviewParser,
      CanonicalReservationIngest canonical,
      CanonicalReviewIngest reviewIngest,
      CanonicalGuestIngest guestIngest,
      ObjectMapper json,
      VenueClock venueClock,
      String restaurantId,
      LocalDate backfillFrom,
      java.util.function.BiConsumer<UUID, String> qualify) {
    this.client = client;
    this.parser = parser;
    this.reviewParser = reviewParser;
    this.canonical = canonical;
    this.reviewIngest = reviewIngest;
    this.guestIngest = guestIngest;
    this.json = json;
    this.venueClock = venueClock;
    this.restaurantId = restaurantId;
    this.backfillFrom = backfillFrom;
    this.qualify = qualify;
  }

  @Override
  public String sourceSystem() {
    return OpenTableReservationJsonParser.SOURCE_SYSTEM;
  }

  @Override
  public String connectorName() {
    return "opentable-api";
  }

  @Override
  public void fetch(String watermark, IngestionSink sink) {
    if (!client.isAuthenticated()) {
      throw new ConnectorFetchException(
          "CONNECTOR_AUTH_FAILED",
          "Not signed in to OpenTable; sign in from Data health → Sync OpenTable");
    }
    boolean full = FULL.equalsIgnoreCase(watermark);
    LocalDate today = venueClock.today();

    Map<String, ConnectorFetchException> failures = new LinkedHashMap<>();
    pull("reservations", failures, () -> pullReservations(full, today, sink));
    pull("reviews", failures, () -> pullReviews(full, today, sink));
    pull("menu-items", failures, () -> pullMenuItems(sink));
    pull("menus", failures, () -> pullMenus(sink));
    if (!failures.isEmpty()) {
      throw aggregate(failures);
    }
  }

  private void pullReservations(boolean full, LocalDate today, IngestionSink sink) {
    LocalDate from = halfMonthStart(full ? backfillFrom : today.minusDays(INCREMENTAL_PAST_DAYS));
    LocalDate to = halfMonthEnd(today.plusMonths(FUTURE_MONTHS));
    LocalDate start = from;
    while (!start.isAfter(to)) {
      LocalDate end = halfMonthEnd(start);
      pullReservationWindow(start, end, sink);
      start = end.plusDays(1);
    }
  }

  static LocalDate halfMonthStart(LocalDate date) {
    return date.getDayOfMonth() <= 15 ? date.withDayOfMonth(1) : date.withDayOfMonth(16);
  }

  static LocalDate halfMonthEnd(LocalDate date) {
    return date.getDayOfMonth() <= 15
        ? date.withDayOfMonth(15)
        : date.withDayOfMonth(date.lengthOfMonth());
  }

  private void pullReservationWindow(LocalDate start, LocalDate end, IngestionSink sink) {
    BrowserResponse response =
        client.get(
            reservationsPath(start, end),
            rejected(sink, "opentable-reservations", start + ".." + end));
    byte[] body = response.body();
    UUID rawId = store(body, "opentable-reservations", start + ".." + end, sink);
    if (parse(rawId, () -> parser.rowCount(body)) >= RESERVATION_LIMIT) {
      qualify.accept(rawId, "CONNECTOR_TRUNCATED");
      if (start.equals(end)) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "OpenTable returned "
                + RESERVATION_LIMIT
                + "+ reservations for one day ("
                + start
                + "); raw record "
                + rawId);
      }
      // Retain the saturated response as evidence; only complete child windows publish facts.
      LocalDate mid = start.plusDays(ChronoUnit.DAYS.between(start, end) / 2);
      pullReservationWindow(start, mid, sink);
      pullReservationWindow(mid.plusDays(1), end, sink);
      return;
    }
    for (ReservationInput input : parse(rawId, () -> parser.parse(body, rawId))) {
      canonical.record(input);
    }
  }

  private String reservationsPath(LocalDate start, LocalDate end) {
    return "/gateway/long-proxies/restaurant-reporting/reportingBiDatasourcesGold/api/v5/reservations/gold/"
        + "?rid="
        + restaurantId
        + "&startDate="
        + start
        + "&endDate="
        + end
        + "&offset=0&limit="
        + RESERVATION_LIMIT
        + "&sort=visitDate&startTime=&endTime="
        + "&stateCategories=booked%2Cseated%2Cfinished%2CnoShow%2Ccancelled"
        + "&isVisitDate=true";
  }

  private void pullReviews(boolean full, LocalDate today, IngestionSink sink) {
    LocalDate from = full ? LocalDate.of(2000, 1, 1) : today.minusDays(INCREMENTAL_REVIEW_DAYS);
    String path =
        "/gateway/proxies/hospitality/ot4rFeedbackService/api/v1/feedback/restaurant/"
            + restaurantId
            + "/reviews/details";
    String range = from + ".." + today;
    int fetched = 0;
    UUID lastRawId = null;
    for (int page = 0; page < MAX_REVIEW_PAGES; page++) {
      BrowserResponse response =
          client.post(
              path,
              reviewsBody(from, today, page),
              rejected(sink, "opentable-reviews", range + "#p" + page));
      byte[] body = response.body();
      UUID rawId = store(body, "opentable-reviews", range + "#p" + page, sink);
      lastRawId = rawId;
      JsonNode root = parse(rawId, () -> readTree(body, "reviews"));
      JsonNode data = root.get("data");
      long total = root.path("meta").path("totalCount").asLong(-1);
      if (data == null || !data.isArray() || total < 0) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "OpenTable reviews response is missing data or totalCount; raw record " + rawId);
      }
      if (data.isEmpty()) {
        if (fetched < total)
          throw new ConnectorFetchException(
              "CONNECTOR_INCOMPLETE",
              "OpenTable reviews ended before advertised totalCount; raw record " + rawId);
        return;
      }
      for (ReviewInput review : parse(rawId, () -> reviewParser.parse(body, rawId))) {
        if (review.guestId() != null) {
          guestIngest.ensure(review.guestId(), review.guestName(), rawId);
        }
        reviewIngest.record(review);
      }
      fetched += data.size();
      if (fetched >= total) {
        return;
      }
    }
    throw new ConnectorFetchException(
        "CONNECTOR_SCHEMA_MISMATCH",
        "OpenTable reviews exceeded " + MAX_REVIEW_PAGES + " pages; last raw record " + lastRawId);
  }

  private String reviewsBody(LocalDate from, LocalDate to, int page) {
    ObjectNode body = json.createObjectNode();
    body.put("startDate", from.atStartOfDay(venueClock.zone()).toInstant().toString());
    body.put(
        "endDate",
        to.plusDays(1).atStartOfDay(venueClock.zone()).toInstant().minusMillis(1).toString());
    body.put("showUpdatedByDiner", true);
    body.putArray("workflowStatuses").add("New").add("NewReply").add("Open").add("Complete");
    body.putArray("sources");
    body.putArray("serverNames");
    body.put("serverNameFilter", "Any");
    body.putArray("ratings").add(1).add(2).add(3).add(4).add(5);
    body.put("search", "");
    body.putArray("restaurantVisibility").add("Visible").add("Hidden");
    body.put("includeTextReviews", true);
    body.put("includeRatingOnlyReviews", true);
    body.put("page", page);
    return body.toString();
  }

  private void pullMenuItems(IngestionSink sink) {
    UUID lastRawId = null;
    for (int page = 1; page <= MAX_MENU_PAGES; page++) {
      BrowserResponse response =
          client.get(
              "/gateway/proxies/menu-manager/restaurantMenuService/v2/restaurants/"
                  + restaurantId
                  + "/items?pageSize="
                  + MENU_PAGE_SIZE
                  + "&pageNumber="
                  + page
                  + "&statuses=Active%2CInactive%2CUnassigned%2CArchived",
              rejected(sink, "opentable-menu-items", "p" + page));
      byte[] body = response.body();
      UUID rawId = store(body, "opentable-menu-items", "p" + page, sink);
      lastRawId = rawId;
      JsonNode items = parse(rawId, () -> readTree(body, "menu items")).path("data").get("items");
      if (items == null || !items.isArray()) {
        throw new ConnectorFetchException(
            "CONNECTOR_SCHEMA_MISMATCH",
            "OpenTable menu items response has no data.items; raw record " + rawId);
      }
      if (items.size() < MENU_PAGE_SIZE) {
        return;
      }
    }
    throw new ConnectorFetchException(
        "CONNECTOR_SCHEMA_MISMATCH",
        "OpenTable menu items exceeded " + MAX_MENU_PAGES + " pages; last raw record " + lastRawId);
  }

  private void pullMenus(IngestionSink sink) {
    BrowserResponse response =
        client.get(
            "/gateway/proxies/menu-manager/restaurantMenuService/v1/restaurants/"
                + restaurantId
                + "/menus",
            rejected(sink, "opentable-menus", "menus"));
    byte[] body = response.body();
    UUID rawId = store(body, "opentable-menus", "menus", sink);
    parse(rawId, () -> readTree(body, "menus"));
  }

  // ---- shared ---------------------------------------------------------------------------------

  private java.util.function.Function<BrowserResponse, UUID> rejected(
      IngestionSink sink, String fetcher, String ref) {
    return response -> {
      UUID rawId =
          sink.accept(
              new FetchedPayload(
                  FetchMethod.API, response.contentType(), response.body(), "UTF-8", fetcher, ref));
      qualify.accept(rawId, "CONNECTOR_HTTP_REJECTED");
      return rawId;
    };
  }

  private UUID store(byte[] body, String fetcherIdentity, String ref, IngestionSink sink) {
    return sink.accept(payload(body, fetcherIdentity, ref));
  }

  private static <T> T parse(UUID rawId, java.util.function.Supplier<T> parser) {
    try {
      return parser.get();
    } catch (ConnectorFetchException e) {
      // Parser messages can include source values. Keep operator diagnostics fixed and raw-linked.
      throw new ConnectorFetchException(
          e.failureType(), "OpenTable payload validation failed; raw record " + rawId);
    }
  }

  private static FetchedPayload payload(byte[] body, String fetcherIdentity, String ref) {
    return new FetchedPayload(
        FetchMethod.API, "application/json", body, "UTF-8", fetcherIdentity, ref);
  }

  private JsonNode readTree(byte[] body, String what) {
    try {
      JsonNode root = json.readTree(body);
      if (root == null || !root.isObject()) {
        throw new IOException("not an object");
      }
      return root;
    } catch (IOException e) {
      throw new ConnectorFetchException(
          "CONNECTOR_SCHEMA_MISMATCH", "OpenTable " + what + " response is not a JSON object");
    }
  }

  private static void pull(
      String dataset, Map<String, ConnectorFetchException> failures, Runnable attempt) {
    try {
      attempt.run();
    } catch (ConnectorFetchException e) {
      log.warn("OpenTable dataset {} failed: {}", dataset, e.failureType());
      failures.put(dataset, e);
    }
  }

  private static ConnectorFetchException aggregate(Map<String, ConnectorFetchException> failures) {
    if (failures.size() == 1) {
      return failures.values().iterator().next();
    }
    String firstType = failures.values().iterator().next().failureType();
    StringBuilder detail = new StringBuilder("OpenTable datasets failed:");
    failures.forEach(
        (dataset, e) ->
            detail
                .append("\n- ")
                .append(dataset)
                .append(": ")
                .append(e.failureType())
                .append(": ")
                .append(e.getMessage()));
    return new ConnectorFetchException(firstType, detail.toString());
  }
}
