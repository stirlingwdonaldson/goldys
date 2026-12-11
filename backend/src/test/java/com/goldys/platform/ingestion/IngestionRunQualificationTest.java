package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.goldys.platform.ingestion.port.ConnectorFailureScope;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class IngestionRunQualificationTest {
  private static final Instant NOW = Instant.parse("2026-12-10T00:00:00Z");

  private final List<IngestionFailure> saved = new ArrayList<>();
  private IngestionRun run;
  private IngestionRunService service;
  private IncidentClosure closure;
  private IngestionRunRepository runs;

  @BeforeEach
  void setUp() {
    run = IngestionRun.start("LIGHTSPEED", "lightspeed-sale-items", null, NOW);
    run.recordPersisted();
    runs = mock(IngestionRunRepository.class);
    when(runs.findByIdForUpdate(run.id())).thenReturn(Optional.of(run));
    IngestionFailureRepository failures = mock(IngestionFailureRepository.class);
    when(failures.save(any()))
        .thenAnswer(
            call -> {
              saved.add(call.getArgument(0));
              return call.getArgument(0);
            });
    when(failures.countByIngestionRunIdAndNoteFalse(run.id()))
        .thenAnswer(call -> saved.stream().filter(f -> !f.note()).count());
    service =
        new IngestionRunService(
            runs,
            failures,
            mock(IngestionStageRepository.class),
            mock(RawRecordRepository.class),
            mock(ScheduledAdmissionAccounting.class),
            closure = mock(IncidentClosure.class));
  }

  @Test
  void qualificationIsKeptAsANoteWithoutFailingTheRun() {
    service.recordQualification(run.id(), "SALE_ITEM_METADATA_UNOBSERVED", "staff absent", NOW);

    assertThat(service.complete(run.id(), null, NOW)).isEqualTo(IngestionStatus.SUCCESS);
    assertThat(saved).singleElement().satisfies(f -> assertThat(f.note()).isTrue());
  }

  @Test
  void qualificationAfterCompletionLeavesStatusUnchanged() {
    service.complete(run.id(), null, NOW);
    service.recordQualification(run.id(), "RECEIPT_EVIDENCE_UNVERIFIED", "coverage", NOW);

    assertThat(run.status()).isEqualTo(IngestionStatus.SUCCESS);
  }

  @Test
  void aggregateMadeOnlyOfHoldsIsANoteButAMixedAggregateIsAFailure() {
    service.recordException(
        run.id(),
        "INVENTORY_PARENT_CAPTURE_HELD",
        fetch(scope("ctb-stocktakes", "INVENTORY_PARENT_CAPTURE_HELD")),
        NOW);
    assertThat(service.complete(run.id(), null, NOW)).isEqualTo(IngestionStatus.SUCCESS);

    setUp();
    service.recordException(
        run.id(),
        "CONNECTOR_SCHEMA_MISMATCH",
        fetch(
            scope("ctb-stocktakes", "INVENTORY_PARENT_CAPTURE_HELD"),
            scope("ctb-sale-recipe-links", "CONNECTOR_SCHEMA_MISMATCH")),
        NOW);
    assertThat(service.complete(run.id(), null, NOW)).isEqualTo(IngestionStatus.PARTIAL);
  }

  @Test
  void publicationAndRevenueCaptureHoldsAreNotesNotFailures() {
    service.recordException(
        run.id(),
        "TANDA_PUBLICATION_HELD",
        new ConnectorFetchException("TANDA_PUBLICATION_HELD", "held"),
        NOW);
    service.recordException(
        run.id(),
        "CTB_REVENUE_CAPTURE_HELD",
        new ConnectorFetchException("CTB_REVENUE_CAPTURE_HELD", "held"),
        NOW);

    assertThat(service.complete(run.id(), null, NOW)).isEqualTo(IngestionStatus.SUCCESS);
    assertThat(saved).hasSize(2).allSatisfy(f -> assertThat(f.note()).isTrue());
  }

  @Test
  void aMixedAggregateHeadedByAHoldIsStillAFailure() {
    service.recordException(
        run.id(),
        "INVENTORY_PARENT_CAPTURE_HELD",
        fetch(
            scope("ctb-stocktakes", "INVENTORY_PARENT_CAPTURE_HELD"),
            scope("daily-sales", "CONNECTOR_FETCH_FAILED")),
        NOW);

    assertThat(service.complete(run.id(), null, NOW)).isEqualTo(IngestionStatus.PARTIAL);
  }

  @Test
  void exceptionCauseIsKeptWithoutItsMessage() {
    service.recordException(
        run.id(),
        "UNEXPECTED",
        new IllegalStateException("secret=hunter2", new java.io.IOException("payload")),
        NOW);

    assertThat(saved.getFirst().detail())
        .contains("java.lang.IllegalStateException <- java.io.IOException")
        .doesNotContain("hunter2")
        .doesNotContain("payload");
  }

  @Test
  void aSuccessfulCompletionClosesTheFailuresItProves() {
    service.complete(run.id(), null, NOW);

    org.mockito.Mockito.verify(closure).closeProvenBy(run.id());
  }

  @Test
  void aFailedCompletionClosesNothing() {
    service.recordException(run.id(), "CONNECTOR_FETCH_FAILED", null, NOW);
    service.complete(run.id(), null, NOW);

    org.mockito.Mockito.verifyNoInteractions(closure);
  }

  @Test
  void theSweepClosesRunsStillRunningPastTheCeilingIncludingPushRuns() {
    when(runs.findIdsByStatusStartedBefore(
            IngestionStatus.RUNNING, NOW.minus(IngestionService.MAX_RUN_DURATION)))
        .thenReturn(List.of(run.id()));

    assertThat(service.timeOutStuckRuns(NOW)).isEqualTo(1);
    assertThat(run.status()).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(saved).extracting(IngestionFailure::failureType).containsExactly("RUN_TIMED_OUT");
  }

  @Test
  void stuckRunIsClosedAsATimedOutFailure() {
    service.timeOut(run.id(), NOW);

    assertThat(run.status()).isEqualTo(IngestionStatus.PARTIAL);
    assertThat(saved)
        .singleElement()
        .satisfies(f -> assertThat(f.failureType()).isEqualTo("RUN_TIMED_OUT"));
  }

  private static ConnectorFailureScope scope(String name, String type) {
    return new ConnectorFailureScope(name, type, List.of(UUID.randomUUID()));
  }

  private static ConnectorFetchException fetch(ConnectorFailureScope... scopes) {
    return new ConnectorFetchException(
        scopes[0].failureType(), "aggregate", null, List.of(), List.of(scopes));
  }
}
