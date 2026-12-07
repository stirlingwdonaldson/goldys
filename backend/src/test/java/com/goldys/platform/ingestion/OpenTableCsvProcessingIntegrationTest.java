package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalGuestIngest;
import com.goldys.platform.canonical.CanonicalReservationIngest;
import com.goldys.platform.canonical.CanonicalReviewIngest;
import com.goldys.platform.canonical.ReservationInput;
import com.goldys.platform.connectors.opentable.OpenTableMenuItemsCsvIngestService;
import com.goldys.platform.connectors.opentable.OpenTableMenuItemsCsvParser;
import com.goldys.platform.connectors.opentable.OpenTableReservationsCsvIngestService;
import com.goldys.platform.connectors.opentable.OpenTableReservationsCsvParser;
import com.goldys.platform.connectors.opentable.OpenTableReviewsCsvIngestService;
import com.goldys.platform.connectors.opentable.OpenTableReviewsCsvParser;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(properties = "test.opentable-csv-processing=true")
@Import(PostgresContainerConfiguration.class)
class OpenTableCsvProcessingIntegrationTest {
  @Autowired JdbcTemplate jdbc;
  @Autowired IngestionService ingestion;
  @Autowired IngestionRunService runs;
  @Autowired CanonicalReservationIngest reservations;
  @Autowired CanonicalReviewIngest reviews;
  @Autowired CanonicalGuestIngest guests;

  @ParameterizedTest
  @ValueSource(strings = {"reservations", "reviews", "menu-items"})
  void malformedCsvRetainsBytesAndDurableFailedStage(String kind) {
    byte[] bytes = bytes("bad-header-" + UUID.randomUUID() + "\ninvalid\n");
    assertThatThrownBy(() -> ingest(kind, bytes)).isInstanceOf(RuntimeException.class);
    UUID raw = rawId(bytes);
    assertRawAndStatus(raw, bytes, "PARTIAL");
    assertStage(raw, "PARSED", "FAILED");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure f join raw_record r on r.ingestion_run_id = f.ingestion_run_id where r.id = ? and f.failure_type = 'PROCESSING_PARSED_FAILED'",
                Integer.class,
                raw))
        .isEqualTo(1);
  }

  @ParameterizedTest
  @ValueSource(strings = {"reservations", "reviews", "menu-items"})
  void validHeaderOnlyCsvCompletesEmptyProcessing(String kind) {
    String header =
        switch (kind) {
          case "reservations" -> "Reservation ID,Visit Date,Size,Status\n";
          case "reviews" -> "Review ID,Source,Review Date\n";
          default -> "Item ID,Invariant ID,Items,Price\n";
        };
    byte[] bytes = bytes(header);
    ingest(kind, bytes);
    UUID raw = rawId(bytes);
    assertRawAndStatus(raw, bytes, "SUCCESS");
    assertStage(raw, "PARSED", "EMPTY");
    assertStage(raw, kind.equals("menu-items") ? "ENRICHED" : "CANONICALIZED", "EMPTY");
  }

  @Test
  void canonicalFailureAfterACommittedRowLeavesDurableFailure() {
    String first = "csv-durable-first-" + UUID.randomUUID();
    byte[] bytes =
        bytes(
            "Reservation ID,Visit Date,Size,Status\n"
                + first
                + ",2026-01-01 19:00:00,2,Finished\n"
                + UUID.randomUUID()
                + ",2026-01-01 20:00:00,3,Finished\n");
    var failing = mock(CanonicalReservationIngest.class);
    var writes = new AtomicInteger();
    doAnswer(
            invocation -> {
              if (writes.incrementAndGet() == 2)
                throw new IllegalStateException("publication failed");
              ReservationInput input = invocation.getArgument(0, ReservationInput.class);
              assertRawAndStatus(input.rawRecordId(), bytes, "RUNNING");
              reservations.record(input);
              return null;
            })
        .when(failing)
        .record(any());
    var service =
        new OpenTableReservationsCsvIngestService(
            ingestion, new OpenTableReservationsCsvParser("Australia/Melbourne"), failing);

    assertThatThrownBy(() -> service.ingest(bytes)).hasMessage("publication failed");

    UUID raw = rawId(bytes);
    assertRawAndStatus(raw, bytes, "PARTIAL");
    assertStage(raw, "PARSED", "SUCCESS");
    assertStage(raw, "CANONICALIZED", "FAILED");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_reservation where source_record_ref = ? and raw_record_id = ?",
                Integer.class,
                first,
                raw))
        .isEqualTo(1);
  }

  @Test
  void guestFailureIsRecordedAsCanonicalFailureBeforeAnyReviewWrite() {
    byte[] bytes =
        bytes(
            "Review ID,Source,Review Date,Guest ID,Guest Name\n"
                + UUID.randomUUID()
                + ",OpenTable,2026-01-01 12:00:00,G1,Guest\n");
    var failingGuests = mock(CanonicalGuestIngest.class);
    var unwrittenReviews = mock(CanonicalReviewIngest.class);
    doThrow(new IllegalStateException("guest publication failed"))
        .when(failingGuests)
        .ensure(any(), any(), any());
    var service =
        new OpenTableReviewsCsvIngestService(
            ingestion,
            new OpenTableReviewsCsvParser("Australia/Melbourne"),
            unwrittenReviews,
            failingGuests);

    assertThatThrownBy(() -> service.ingest(bytes)).hasMessage("guest publication failed");

    UUID raw = rawId(bytes);
    assertRawAndStatus(raw, bytes, "PARTIAL");
    assertStage(raw, "CANONICALIZED", "FAILED");
    verifyNoInteractions(unwrittenReviews);
  }

  @Test
  void interruptionAfterCaptureRemainsPendingUntilRestartRecovery() {
    byte[] bytes = bytes("interrupted-" + UUID.randomUUID());
    var parser = mock(OpenTableReviewsCsvParser.class);
    when(parser.parse(bytes)).thenThrow(new AssertionError("simulated process interruption"));
    var service = new OpenTableReviewsCsvIngestService(ingestion, parser, reviews, guests);

    assertThatThrownBy(() -> service.ingest(bytes)).isInstanceOf(AssertionError.class);

    UUID raw = rawId(bytes);
    assertRawAndStatus(raw, bytes, "RUNNING");
    runs.recoverDanglingRuns(Instant.now());
    assertRawAndStatus(raw, bytes, "PARTIAL");
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_failure f join raw_record r on r.ingestion_run_id = f.ingestion_run_id where r.id = ? and f.failure_type = 'RUN_INTERRUPTED'",
                Integer.class,
                raw))
        .isEqualTo(1);
  }

  private void ingest(String kind, byte[] bytes) {
    switch (kind) {
      case "reservations" ->
          new OpenTableReservationsCsvIngestService(
                  ingestion,
                  new OpenTableReservationsCsvParser("Australia/Melbourne"),
                  reservations)
              .ingest(bytes);
      case "reviews" ->
          new OpenTableReviewsCsvIngestService(
                  ingestion, new OpenTableReviewsCsvParser("Australia/Melbourne"), reviews, guests)
              .ingest(bytes);
      default ->
          new OpenTableMenuItemsCsvIngestService(ingestion, new OpenTableMenuItemsCsvParser())
              .ingest(bytes);
    }
  }

  private UUID rawId(byte[] bytes) {
    return jdbc.queryForObject(
        "select id from raw_record where payload_bytes = ? order by fetched_at desc limit 1",
        UUID.class,
        bytes);
  }

  private void assertRawAndStatus(UUID raw, byte[] bytes, String status) {
    assertThat(
            jdbc.queryForObject(
                "select payload_bytes from raw_record where id = ?", byte[].class, raw))
        .isEqualTo(bytes);
    assertThat(
            jdbc.queryForObject(
                "select i.status from ingestion_run i join raw_record r on i.id = r.ingestion_run_id where r.id = ?",
                String.class,
                raw))
        .isEqualTo(status);
  }

  private void assertStage(UUID raw, String stage, String outcome) {
    assertThat(
            jdbc.queryForList(
                "select s.outcome from ingestion_stage s join raw_record r on s.ingestion_run_id = r.ingestion_run_id where r.id = ? and s.stage = ?",
                String.class,
                raw,
                stage))
        .containsExactly(outcome);
  }

  private static byte[] bytes(String text) {
    return text.getBytes(StandardCharsets.UTF_8);
  }
}
