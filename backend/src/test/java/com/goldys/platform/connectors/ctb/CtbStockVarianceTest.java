package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalStockVarianceIngest;
import com.goldys.platform.canonical.StockVarianceInput;
import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.semantic.StocktakeIntervalsQuery;
import com.goldys.platform.semantic.StocktakeIntervalsQuery.Interval;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

class CtbStockVarianceTest {
  private static final LocalDate OPEN = LocalDate.of(2026, 12, 1);
  private static final LocalDate CLOSE = LocalDate.of(2026, 12, 8);
  private static final Interval WEEK = new Interval(1, OPEN, 2, CLOSE);
  private static final String LAGER = row(11, "10", "4", "8", "2", "-2", "-20.5");
  private static final String GIN = row(12, "5", "3", "2", "4", "1", "10.25");

  private final CtbStockVarianceParser parser = new CtbStockVarianceParser();
  private final CtbClient client = mock(CtbClient.class);
  private final CanonicalStockVarianceIngest ingest = mock(CanonicalStockVarianceIngest.class);
  private final StocktakeIntervalsQuery stocktakes = mock(StocktakeIntervalsQuery.class);
  private final List<String> captured = new ArrayList<>();

  @Test
  void parsesTheFieldsAndDropsNulCharacters() {
    var page = parser.parse(report("-20.5", LAGER).getBytes(StandardCharsets.UTF_8), id());

    var line = page.lines().getFirst();
    assertThat(line.stockSupplierId()).isEqualTo(11);
    assertThat(line.stockCode()).isEqualTo("CODE11");
    assertThat(line.description()).isEqualTo("Item 11");
    assertThat(line.openingCount()).isEqualByComparingTo("10");
    assertThat(line.expectedCount()).isEqualByComparingTo("4");
    assertThat(line.sold()).isEqualByComparingTo("8");
    assertThat(line.closingCount()).isEqualByComparingTo("2");
    assertThat(line.varianceAmount()).isEqualByComparingTo("-20.5");
    assertThat(page.varianceTotal()).isEqualByComparingTo("-20.5");
  }

  @Test
  void aMissingFigureIsASchemaMismatchNotZero() {
    for (String field : List.of("startCount", "tsoh", "endCount", "supplierCost", "variance"))
      assertThatThrownBy(
              () ->
                  parser.parse(
                      report("-20.5", LAGER.replace("\"" + field + "\"", "\"gone\""))
                          .getBytes(StandardCharsets.UTF_8),
                      id()))
          .isInstanceOf(ConnectorFetchException.class)
          .extracting(e -> ((ConnectorFetchException) e).failureType())
          .isEqualTo("CONNECTOR_SCHEMA_MISMATCH");
  }

  @Test
  void capturesRawThenPublishesACheckedReport() {
    respond(report("-10.25", LAGER, GIN), 2);

    fetch();

    assertThat(captured).containsExactly("ctb-stock-variance stock-variance:2026-12-01:2026-12-08");
    var published = ArgumentCaptor.forClass(StockVarianceInput.class);
    verify(ingest).record(published.capture());
    assertThat(published.getValue().lines()).hasSize(2);
    assertThat(published.getValue().openingDate()).isEqualTo(OPEN);
    assertThat(published.getValue().closingDate()).isEqualTo(CLOSE);
  }

  @Test
  void readsEveryPage() {
    String[] rows =
        IntStream.rangeClosed(1, CtbStockVarianceRefresh.PAGE_SIZE + 1)
            .mapToObj(i -> row(i, "1", "1", "0", "1", "0", "0"))
            .toArray(String[]::new);
    when(stocktakes.usableIntervals(any(), any())).thenReturn(List.of(WEEK));
    when(client.getVarianceReport(OPEN, CLOSE, 0, CtbStockVarianceRefresh.PAGE_SIZE))
        .thenReturn(
            new CtbClient.CtbPage(
                report("0", Arrays.copyOf(rows, CtbStockVarianceRefresh.PAGE_SIZE)), rows.length));
    when(client.getVarianceReport(
            OPEN, CLOSE, CtbStockVarianceRefresh.PAGE_SIZE, CtbStockVarianceRefresh.PAGE_SIZE))
        .thenReturn(new CtbClient.CtbPage(report("0", rows[rows.length - 1]), rows.length));

    fetch();

    assertThat(captured).hasSize(2);
    var published = ArgumentCaptor.forClass(StockVarianceInput.class);
    verify(ingest).record(published.capture());
    assertThat(published.getValue().lines()).hasSize(rows.length);
  }

  @Test
  void aShortRepeatedOrDisagreeingReportIsKeptRawButNotPublished() {
    rejects(report("-10.25", LAGER, GIN), 3, "CONNECTOR_TRUNCATED");
    rejects(report("-41", LAGER, LAGER), 2, "CONNECTOR_TRUNCATED");
    rejects(report("-99", LAGER, GIN), 2, "CONNECTOR_SCHEMA_MISMATCH");
    rejects(
        report("-20.5", row(11, "10", "4", "8", "3", "-2", "-20.5")),
        1,
        "CONNECTOR_SCHEMA_MISMATCH");
    rejects(
        report("-25", row(11, "10", "4", "8", "2", "-2", "-25")), 1, "CONNECTOR_SCHEMA_MISMATCH");
    assertThat(captured).hasSize(5);
    verify(ingest, never()).record(any());
  }

  @Test
  void oneBadIntervalDoesNotStopTheNext() {
    Interval next = new Interval(2, CLOSE, 3, CLOSE.plusWeeks(1));
    when(stocktakes.usableIntervals(any(), any())).thenReturn(List.of(WEEK, next));
    when(client.getVarianceReport(eq(OPEN), any(), anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage(report("-99", LAGER), 1));
    when(client.getVarianceReport(eq(CLOSE), any(), anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage(report("-20.5", LAGER), 1));

    assertThatThrownBy(this::fetch)
        .isInstanceOf(ConnectorFetchException.class)
        .hasMessageContaining("2026-12-01 to 2026-12-08");
    verify(ingest, times(1)).record(any());
  }

  private void rejects(String json, int total, String failure) {
    respond(json, total);
    assertThatThrownBy(this::fetch)
        .isInstanceOf(ConnectorFetchException.class)
        .extracting(e -> ((ConnectorFetchException) e).failureType())
        .isEqualTo(failure);
  }

  private void respond(String json, int total) {
    when(stocktakes.usableIntervals(any(), any())).thenReturn(List.of(WEEK));
    when(client.getVarianceReport(any(), any(), anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage(json, total));
  }

  private void fetch() {
    new CtbStockVarianceRefresh(
            parser,
            ingest,
            stocktakes,
            VenueClock.fixed(
                ZoneId.of("Australia/Melbourne"), Instant.parse("2026-12-20T00:00:00Z")))
        .fetch(
            client,
            payload -> {
              captured.add(payload.fetcherIdentity() + " " + payload.sourceRecordRef());
              return id();
            });
  }

  private static UUID id() {
    return UUID.randomUUID();
  }

  private static String report(String total, String... rows) {
    return "{\"totalCount\":1,\"data\":{\"items\":["
        + String.join(",", rows)
        + "],\"varianceReportSummary\":{\"varianceTotal\":"
        + total
        + "}}}";
  }

  private static String row(
      int id, String start, String tsoh, String sold, String end, String variance, String amount) {
    return """
    {"stockSupplierId":%d,"supplierStockCode":"CODE%d","stockDesc":"Item %d\\u0000",
     "stockCategoryName":"Kegs","stockUOM":"each","supplierCost":10.25,"startCount":%s,
     "purchaseCount":2,"stockSold":%s,"tsoh":%s,"endCount":%s,"variance":%s,"varianceAmount":%s}
    """
        .formatted(id, id, id, start, sold, tsoh, end, variance, amount);
  }
}
