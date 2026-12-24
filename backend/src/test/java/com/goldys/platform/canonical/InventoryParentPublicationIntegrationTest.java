package com.goldys.platform.canonical;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.goldys.platform.connectors.ctb.CtbInventoryParentRecovery;
import com.goldys.platform.connectors.ctb.CtbStocktakeParser;
import com.goldys.platform.connectors.ctb.CtbWastageParser;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.time.*;
import java.util.*;
import java.util.zip.GZIPInputStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoSpyBean;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class InventoryParentPublicationIntegrationTest {
  private static final ObjectMapper JSON = new ObjectMapper();
  @Autowired JdbcTemplate jdbc;
  @Autowired InventoryParentPublication publication;
  @Autowired CtbInventoryParentRecovery recovery;
  @Autowired com.goldys.platform.ingestion.RawLedgerQuery recoveryLedger;
  @Autowired CtbStocktakeParser stockParser;
  @Autowired CtbWastageParser wasteParser;
  @MockitoSpyBean com.goldys.platform.ingestion.IngestionService recoveryIngestion;
  @MockitoSpyBean CanonicalStocktakeService headers;
  @MockitoSpyBean CanonicalStockCountService counts;
  @MockitoSpyBean CanonicalWastageService wasteWrites;

  @BeforeEach
  void clean() {
    reset(headers, counts, wasteWrites, recoveryIngestion);
    jdbc.execute(
        "truncate inventory_parent_capture,canonical_stock_count,canonical_stocktake,canonical_wastage cascade");
  }

  @Test
  void retainedLiveStockAndWasteFixturesPublishWithCompletePageEvidence() throws Exception {
    byte[] bytes;
    try (var input =
        new GZIPInputStream(
            getClass()
                .getResourceAsStream("/fixtures/ctb/live-stocktake-40-lines-2026-11-03.json.gz"))) {
      bytes = input.readAllBytes();
    }
    var data = (ArrayNode) JSON.readTree(bytes).path("data");
    assertThat(data.size()).isEqualTo(443);
    var capture = stock(40, 1, data, 0);
    assertThat(capture.lines()).hasSize(443).anyMatch(line -> line.lineId() < 0);
    publication.stocktake(capture.header(), capture.lines(), capture.pages());
    var waste = waste(149, 1, 3, 0);
    assertThat(waste.lines()).hasSize(3);
    publication.wastage(149, waste.lines(), waste.pages());
    assertThat(total("canonical_stock_count")).isEqualTo(443);
    assertThat(total("canonical_wastage")).isEqualTo(3);
    assertThat(total("inventory_parent_capture_page")).isEqualTo(4);
  }

  @Test
  void partialOrEmptyStockCaptureCannotChangeHeaderOrAnyPriorMember() throws Exception {
    var prior = stock(38, 1, 3, 0);
    publication.stocktake(prior.header(), prior.lines(), prior.pages());
    var partial = stock(38, 3, fixtureLines(1, 2), 1);
    assertThatThrownBy(
            () -> publication.stocktake(partial.header(), partial.lines(), partial.pages()))
        .hasMessageContaining("capture held");
    var empty = stock(38, 5, 0, 0);
    assertThatThrownBy(() -> publication.stocktake(empty.header(), empty.lines(), empty.pages()))
        .hasMessageContaining("capture held");
    assertThat(total("canonical_stock_count")).isEqualTo(3);
    assertThat(total("canonical_stocktake")).isEqualTo(1);
    assertThat(jdbc.queryForObject("select raw_record_id from canonical_stocktake", UUID.class))
        .isEqualTo(prior.header().rawRecordId());
    assertThat(
            jdbc.queryForObject(
                "select count(*) from inventory_parent_capture where status='HELD'", Integer.class))
        .isEqualTo(2);
  }

  @Test
  void absentZeroValuedMemberPublishesWithoutWithdrawalAndAbsentValuedMemberHolds()
      throws Exception {
    var prior = stock(38, 1, 3, 0);
    publication.stocktake(prior.header(), prior.lines(), prior.pages());
    var withoutZero = stock(38, 3, fixtureLines(0, 1), 1);
    publication.stocktake(withoutZero.header(), withoutZero.lines(), withoutZero.pages());
    assertThat(current("canonical_stock_count")).isEqualTo(3);
    assertThat(
            jdbc.queryForObject(
                "select raw_record_id from canonical_stock_count where superseded_at is null and line_id=?",
                UUID.class,
                prior.lines().get(2).lineId()))
        .isEqualTo(prior.lines().get(2).rawRecordId());
    assertThat(
            jdbc.queryForObject(
                "select qualification from inventory_parent_capture where first_raw_id=?",
                String.class,
                withoutZero.pages().getFirst()))
        .contains("1 absent zero-valued prior members left current");
    var withoutValued = stock(38, 5, fixtureLines(1, 2), 1);
    assertThatThrownBy(
            () ->
                publication.stocktake(
                    withoutValued.header(), withoutValued.lines(), withoutValued.pages()))
        .hasMessageContaining("capture held");
    assertThat(current("canonical_stock_count")).isEqualTo(3);
  }

  @Test
  void unchangedRecaptureOfAHeldParentReusesTheHeldCapture() throws Exception {
    var prior = stock(38, 1, 3, 0);
    publication.stocktake(prior.header(), prior.lines(), prior.pages());
    var held = stock(38, 3, fixtureLines(1, 2), 1);
    assertThatThrownBy(() -> publication.stocktake(held.header(), held.lines(), held.pages()))
        .hasFieldOrPropertyWithValue("failureType", "INVENTORY_PARENT_CAPTURE_HELD");
    var same = stock(38, 5, fixtureLines(1, 2), 1);
    for (int i = 0; i < 2; i++)
      assertThatThrownBy(() -> publication.stocktake(same.header(), same.lines(), same.pages()))
          .hasMessageContaining("unchanged and still held");
    assertThat(total("inventory_parent_capture")).isEqualTo(2);
    assertThat(
            jdbc.queryForObject(
                "select capture_id from inventory_parent_capture_observation", UUID.class))
        .isEqualTo(
            jdbc.queryForObject(
                "select id from inventory_parent_capture where status='HELD'", UUID.class));
    var changed = stock(38, 7, fixtureLines(1, 2), 0);
    assertThatThrownBy(
            () -> publication.stocktake(changed.header(), changed.lines(), changed.pages()))
        .hasFieldOrPropertyWithValue("failureType", "INVENTORY_PARENT_CAPTURE_HELD");
    assertThat(total("inventory_parent_capture")).isEqualTo(3);
    assertThat(current("canonical_stock_count")).isEqualTo(3);
  }

  @Test
  void aRemovedLineIsRetiredAndItsHistoryKeptWhenTheCaptureAgreesWithTheTotal() throws Exception {
    publish(valued(38, 1, "60.00", 10, 20, 30));
    var without = valued(38, 3, "40.02", 10, null, 30);
    publish(without);

    assertThat(currentLines()).containsExactly(1, 3);
    assertThat(
            jdbc.queryForObject(
                "select total_stock_value from canonical_stocktake where superseded_at is null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("40.02");
    assertThat(
            jdbc.queryForObject(
                "select line_value from canonical_stock_count where line_id=2 and superseded_at is not null",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("20");
    assertThat(qualification(without)).contains("retired lines CTB removed (1): 2");

    long versions = total("canonical_stock_count");
    publish(without);
    publish(valued(38, 5, "40.02", 10, null, 30));
    assertThat(total("canonical_stock_count")).isEqualTo(versions);
    assertThat(currentLines()).containsExactly(1, 3);

    publish(valued(38, 7, "65.00", 10, 25, 30));
    assertThat(currentLines()).containsExactly(1, 2, 3);
    assertThat(
            jdbc.queryForObject(
                "select count(distinct logical_entity_id) from canonical_stock_count where line_id=2",
                Integer.class))
        .isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_stock_count where line_id=2", Integer.class))
        .isEqualTo(2);
  }

  @Test
  void aRemovedLineIsHeldWhenTheCaptureIsShortOrDisagreesWithTheTotal() throws Exception {
    publish(valued(38, 1, "60.00", 10, 20, 30));

    var shortCapture = valued(38, 3, 1, "40.00", 10, null, 30);
    assertHeld(shortCapture, "lacks rows CTB advertised");
    assertHeld(valued(38, 5, "40.06", 10, null, 30), "do not add up to CTB's total");
    assertHeld(valued(38, 7, "60.00", 10, null, 30), "do not add up to CTB's total");
    assertHeld(valued(38, 9, null, 10, null, 30), "total or a line value is missing");
    assertHeld(valued(38, 11, "0.00"), "CTB returned no lines");
    var older = valued(38, 2, "40.00", 10, null, 30);
    publish(valued(38, 13, "60.00", 10, 20, 30));
    assertHeld(older, "Older or overlapping retained capture");

    assertThat(currentLines()).containsExactly(1, 2, 3);
    assertThat(total("canonical_stock_count")).isEqualTo(3);
  }

  @Test
  void aHoldFromBeforeRemovedLinesCouldBeRetiredIsDecidedAgain() throws Exception {
    publish(valued(38, 1, "60.00", 10, 20, 30));
    assertHeld(valued(38, 3, "41.00", 10, null, 30), "do not add up to CTB's total");
    assertThatThrownBy(() -> publish(valued(38, 5, "41.00", 10, null, 30)))
        .hasMessageContaining("unchanged and still held");
    jdbc.update(
        "update inventory_parent_capture set qualification='Prior native inventory member is missing or moved; absence authority is unverified' where status='HELD'");
    assertHeld(valued(38, 7, "41.00", 10, null, 30), "do not add up to CTB's total");
    assertThat(currentLines()).containsExactly(1, 2, 3);
  }

  @Test
  void movedStockDateHoldsTheWholeParent() throws Exception {
    var prior = stock(38, 1, 3, 0);
    publication.stocktake(prior.header(), prior.lines(), prior.pages());
    var moved = stock(38, 3, 3, 2);
    assertThatThrownBy(() -> publication.stocktake(moved.header(), moved.lines(), moved.pages()))
        .hasMessageContaining("capture held");
    assertThat(total("canonical_stock_count")).isEqualTo(3);
    assertThat(total("canonical_stocktake")).isEqualTo(1);
  }

  @Test
  void wasteMissingEmptyAndMovedMembersHoldWithoutChangingPresentLines() throws Exception {
    var prior = waste(149, 1, 3, 0);
    publication.wastage(149, prior.lines(), prior.pages());
    for (var candidate : List.of(waste(149, 3, 2, 1), waste(149, 5, 0, 0), waste(149, 7, 3, 2)))
      assertThatThrownBy(() -> publication.wastage(149, candidate.lines(), candidate.pages()))
          .hasMessageContaining("capture held");
    assertThat(total("canonical_wastage")).isEqualTo(3);
    assertThat(
            jdbc.queryForObject(
                "select count(*) from inventory_parent_capture where status='HELD'", Integer.class))
        .isEqualTo(3);
  }

  @Test
  void firstEmptyCapturesRecordEvidenceWithoutInventingZeroFacts() throws Exception {
    var stock = stock(38, 1, 0, 0);
    publication.stocktake(stock.header(), stock.lines(), stock.pages());
    var waste = waste(149, 1, 0, 0);
    publication.wastage(149, waste.lines(), waste.pages());
    assertThat(total("canonical_stock_count")).isZero();
    assertThat(total("canonical_wastage")).isZero();
    assertThat(total("inventory_parent_capture")).isEqualTo(2);
    assertThat(total("inventory_parent_capture_page")).isEqualTo(2);
  }

  @Test
  void countFailureRollsBackHeaderAndMembersAndExactCaptureCanRetry() throws Exception {
    var capture = stock(38, 1, 3, 0);
    doAnswer(
            call -> {
              List<StockCountInput> lines = call.getArgument(0);
              counts.recordAt(lines.getFirst(), Instant.now());
              throw new IllegalStateException("injected count failure");
            })
        .when(counts)
        .recordAll(anyList());
    assertThatThrownBy(
            () -> publication.stocktake(capture.header(), capture.lines(), capture.pages()))
        .isInstanceOf(IllegalStateException.class);
    assertThat(total("canonical_stocktake")).isZero();
    assertThat(total("canonical_stock_count")).isZero();
    assertThat(jdbc.queryForObject("select status from inventory_parent_capture", String.class))
        .isEqualTo("HELD");
    reset(counts);
    publication.stocktake(capture.header(), capture.lines(), capture.pages());
    assertThat(total("canonical_stocktake")).isEqualTo(1);
    assertThat(total("canonical_stock_count")).isEqualTo(3);
    assertThat(total("inventory_parent_capture")).isEqualTo(1);
  }

  @Test
  void headerFailureNeverPublishesCountsAndSameCaptureCanRetry() throws Exception {
    var capture = stock(38, 1, 3, 0);
    doThrow(new IllegalStateException("injected header failure")).when(headers).record(any());
    assertThatThrownBy(
            () -> publication.stocktake(capture.header(), capture.lines(), capture.pages()))
        .isInstanceOf(IllegalStateException.class);
    assertThat(total("canonical_stocktake")).isZero();
    assertThat(total("canonical_stock_count")).isZero();
    reset(headers);
    publication.stocktake(capture.header(), capture.lines(), capture.pages());
    assertThat(total("canonical_stock_count")).isEqualTo(3);
  }

  @Test
  void equalValueRecaptureAndHistoricalReplayPreserveCorrectedFacts() throws Exception {
    var a = stock(38, 1, 3, 0);
    var stale = stock(38, 2, 3, 0);
    var b = stock(38, 3, 3, 1);
    publication.stocktake(a.header(), a.lines(), a.pages());
    publication.stocktake(b.header(), b.lines(), b.pages());
    publication.stocktake(a.header(), a.lines(), a.pages());
    var equal = stock(38, 5, 3, 1);
    publication.stocktake(equal.header(), equal.lines(), equal.pages());
    assertThatThrownBy(() -> publication.stocktake(stale.header(), stale.lines(), stale.pages()))
        .hasMessageContaining("capture held");
    assertThat(total("canonical_stock_count")).isEqualTo(6);
    assertThat(total("canonical_stocktake")).isEqualTo(2);
    var oldWaste = waste(149, 1, 3, 0);
    var newWaste = waste(149, 3, 3, 1);
    publication.wastage(149, newWaste.lines(), newWaste.pages());
    assertThatThrownBy(() -> publication.wastage(149, oldWaste.lines(), oldWaste.pages()))
        .hasMessageContaining("capture held");
  }

  @Test
  void wasteFailureRollsBackEveryLineAndCaptureCanRetry() throws Exception {
    var capture = waste(149, 1, 3, 0);
    doAnswer(
            call -> {
              List<WastageInput> lines = call.getArgument(0);
              wasteWrites.recordAt(lines.getFirst(), Instant.now());
              throw new IllegalStateException("injected waste failure");
            })
        .when(wasteWrites)
        .recordAll(anyList());
    assertThatThrownBy(() -> publication.wastage(149, capture.lines(), capture.pages()))
        .isInstanceOf(IllegalStateException.class);
    assertThat(total("canonical_wastage")).isZero();
    reset(wasteWrites);
    publication.wastage(149, capture.lines(), capture.pages());
    assertThat(total("canonical_wastage")).isEqualTo(3);
    assertThat(total("inventory_parent_capture")).isEqualTo(1);
  }

  @Test
  void concurrentCorrectionsCannotRegressToAnOlderParentCapture() throws Exception {
    var a = stock(38, 1, 3, 0);
    var b = stock(38, 3, 3, 1);
    try (var executor = java.util.concurrent.Executors.newFixedThreadPool(2)) {
      var tasks =
          List.of(a, b).stream()
              .map(
                  c ->
                      executor.submit(
                          () -> {
                            try {
                              publication.stocktake(c.header(), c.lines(), c.pages());
                            } catch (
                                com.goldys.platform.ingestion.port.ConnectorFetchException held) {
                              assertThat(held.failureType())
                                  .isEqualTo("INVENTORY_PARENT_CAPTURE_HELD");
                            }
                          }))
              .toList();
      for (var task : tasks) task.get(30, java.util.concurrent.TimeUnit.SECONDS);
    }
    assertThat(
            jdbc.queryForObject(
                "select raw_record_id from canonical_stocktake where superseded_at is null",
                UUID.class))
        .isEqualTo(b.header().rawRecordId());
    assertThat(
            jdbc.queryForObject(
                "select count(*) from canonical_stock_count where superseded_at is null",
                Integer.class))
        .isEqualTo(3);
  }

  @Test
  void existingFourDecimalStorageEquivalenceHandlesNegativeTiesAndRealChanges() throws Exception {
    var precise = stock(38, 1, 3, 3);
    publication.stocktake(precise.header(), precise.lines(), precise.pages());
    var equivalent = stock(38, 3, 3, 4);
    publication.stocktake(equivalent.header(), equivalent.lines(), equivalent.pages());
    assertThat(total("canonical_stock_count")).isEqualTo(3);
    assertThat(total("canonical_stocktake")).isEqualTo(1);
    assertThat(
            jdbc.queryForObject(
                "select unit_cost from canonical_stock_count order by line_id limit 1",
                java.math.BigDecimal.class))
        .isEqualByComparingTo("-1.2345");
    assertThat(precise.lines().getFirst().unitCost()).isEqualByComparingTo("-1.23445");
    var changed = stock(38, 5, 3, 5);
    publication.stocktake(changed.header(), changed.lines(), changed.pages());
    assertThat(total("canonical_stock_count")).isEqualTo(6);
    assertThat(total("canonical_stocktake")).isEqualTo(2);
    var wastePrecise = waste(149, 1, 3, 3);
    publication.wastage(149, wastePrecise.lines(), wastePrecise.pages());
    var wasteEquivalent = waste(149, 3, 3, 4);
    publication.wastage(149, wasteEquivalent.lines(), wasteEquivalent.pages());
    assertThat(total("canonical_wastage")).isEqualTo(3);
    var wasteChanged = waste(149, 5, 3, 5);
    publication.wastage(149, wasteChanged.lines(), wasteChanged.pages());
    assertThat(total("canonical_wastage")).isEqualTo(6);
  }

  @Test
  void invalidRawReferenceCannotBindAParentToAnotherCapture() throws Exception {
    var a = stock(38, 1, 3, 0);
    var b = stock(39, 3, 3, 0);
    assertThatThrownBy(() -> publication.stocktake(a.header(), a.lines(), b.pages()))
        .isInstanceOf(IllegalArgumentException.class);
    assertThat(total("canonical_stocktake")).isZero();
  }

  @Test
  void supportedStockRecoveryReconstructsRetainedCaptureAndAuditsExactApproval() throws Exception {
    byte[] bytes;
    try (var input =
        new GZIPInputStream(
            getClass()
                .getResourceAsStream("/fixtures/ctb/live-stocktake-40-lines-2026-11-03.json.gz"))) {
      bytes = input.readAllBytes();
    }
    var source = (ArrayNode) JSON.readTree(bytes).path("data");
    var capture = stock(40, 1, source, 0);
    doThrow(new IllegalStateException("injected publication interruption"))
        .when(counts)
        .recordAll(anyList());
    assertThatThrownBy(
            () -> publication.stocktake(capture.header(), capture.lines(), capture.pages()))
        .isInstanceOf(IllegalStateException.class);
    reset(counts);
    var request = recoveryRequest();
    var preview = recovery.preview(request);
    assertThat(preview.retryable()).isTrue();
    assertThat(preview.members()).isEqualTo(443);
    assertThatThrownBy(() -> recovery.apply(request, "0".repeat(64), UUID.randomUUID()))
        .hasMessageContaining("preview changed");
    UUID actor = UUID.randomUUID();
    var result = recovery.apply(request, preview.sha256(), actor);
    assertThat(result.status()).isEqualTo("PUBLISHED");
    assertThat(total("canonical_stock_count")).isEqualTo(443);
    assertThat(total("canonical_stocktake")).isEqualTo(1);
    String audit =
        new String(
            jdbc.queryForObject(
                "select payload_bytes from raw_record where id=?",
                byte[].class,
                result.recoveryPlanRawId()),
            java.nio.charset.StandardCharsets.UTF_8);
    assertThat(audit)
        .contains(actor.toString(), request.captureId().toString(), request.manifestSha256());
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_stage s join raw_record r on r.ingestion_run_id=s.ingestion_run_id where r.id=? and stage='CANONICALIZED' and outcome='SUCCESS'",
                Integer.class,
                result.recoveryPlanRawId()))
        .isEqualTo(1);
    assertThat(recovery.preview(request).retryable()).isFalse();
    assertThat(recovery.apply(request, preview.sha256(), actor).status()).isEqualTo("PUBLISHED");
    assertThat(total("canonical_stock_count")).isEqualTo(443);
  }

  @Test
  void supportedWasteRecoveryRetriesFailureButPreservesMembershipHold() throws Exception {
    var capture = waste(149, 1, 3, 0);
    doThrow(new IllegalStateException("injected publication interruption"))
        .when(wasteWrites)
        .recordAll(anyList());
    assertThatThrownBy(() -> publication.wastage(149, capture.lines(), capture.pages()))
        .isInstanceOf(IllegalStateException.class);
    reset(wasteWrites);
    var request = recoveryRequest();
    var preview = recovery.preview(request);
    assertThat(recovery.apply(request, preview.sha256(), UUID.randomUUID()).status())
        .isEqualTo("PUBLISHED");
    var missing = waste(149, 3, 2, 0);
    assertThatThrownBy(() -> publication.wastage(149, missing.lines(), missing.pages()))
        .hasMessageContaining("capture held");
    var held =
        jdbc.queryForObject(
            "select id from inventory_parent_capture where status='HELD'", UUID.class);
    var hash =
        jdbc.queryForObject(
            "select manifest_sha256 from inventory_parent_capture where id=?", String.class, held);
    var heldRequest = new CtbInventoryParentRecovery.Request(held, hash);
    var heldPreview = recovery.preview(heldRequest);
    assertThat(heldPreview.retryable()).isFalse();
    assertThatThrownBy(() -> recovery.apply(heldRequest, heldPreview.sha256(), UUID.randomUUID()))
        .hasMessageContaining("held");
    assertThat(total("canonical_wastage")).isEqualTo(3);
  }

  @Test
  void reconstructedCaptureCannotAcceptChangedRetainedManifest() throws Exception {
    var capture = stock(38, 1, 3, 0);
    doThrow(new IllegalStateException("injected publication interruption"))
        .when(counts)
        .recordAll(anyList());
    assertThatThrownBy(
            () -> publication.stocktake(capture.header(), capture.lines(), capture.pages()))
        .isInstanceOf(IllegalStateException.class);
    reset(counts);
    var request = recoveryRequest();
    assertThatThrownBy(
            () ->
                recovery.preview(
                    new CtbInventoryParentRecovery.Request(request.captureId(), "0".repeat(64))))
        .hasMessageContaining("manifest does not match");
    jdbc.update(
        "update inventory_parent_capture set manifest_sha256=? where id=?",
        "0".repeat(64),
        request.captureId());
    assertThatThrownBy(
            () ->
                recovery.preview(
                    new CtbInventoryParentRecovery.Request(request.captureId(), "0".repeat(64))))
        .hasMessageContaining("Reconstructed inventory manifest differs");
    assertThat(total("canonical_stock_count")).isZero();
  }

  @Test
  void newerPublishedCaptureAfterPreviewStillHoldsOldRecoveryAndAuditsFailure() throws Exception {
    var old = stock(38, 1, 3, 0);
    doThrow(new IllegalStateException("injected publication interruption"))
        .when(counts)
        .recordAll(anyList());
    assertThatThrownBy(() -> publication.stocktake(old.header(), old.lines(), old.pages()))
        .isInstanceOf(IllegalStateException.class);
    reset(counts);
    var request = recoveryRequest();
    var preview = recovery.preview(request);
    var newer = stock(38, 3, 3, 1);
    publication.stocktake(newer.header(), newer.lines(), newer.pages());
    long failuresBefore =
        jdbc.queryForObject(
            "select count(*) from ingestion_stage where dataset='ctb-inventory-parent-recovery-plan' and stage='CANONICALIZED' and outcome='FAILED'",
            Long.class);
    assertThatThrownBy(() -> recovery.apply(request, preview.sha256(), UUID.randomUUID()))
        .hasMessageContaining("capture held");
    assertThat(
            jdbc.queryForObject(
                "select raw_record_id from canonical_stocktake where superseded_at is null",
                UUID.class))
        .isEqualTo(newer.header().rawRecordId());
    assertThat(
            jdbc.queryForObject(
                "select count(*) from ingestion_stage where dataset='ctb-inventory-parent-recovery-plan' and stage='CANONICALIZED' and outcome='FAILED'",
                Long.class))
        .isEqualTo(failuresBefore + 1);
    assertThat(recovery.preview(request).retryable()).isFalse();
  }

  @Test
  void exactOperatorRetryAfterPublicationBeforeStageAcknowledgementDoesNotRewriteFacts()
      throws Exception {
    var capture = stock(38, 1, 3, 0);
    doThrow(new IllegalStateException("injected publication interruption"))
        .when(counts)
        .recordAll(anyList());
    assertThatThrownBy(
            () -> publication.stocktake(capture.header(), capture.lines(), capture.pages()))
        .isInstanceOf(IllegalStateException.class);
    reset(counts);
    var request = recoveryRequest();
    var preview = recovery.preview(request);
    doThrow(new IllegalStateException("injected success acknowledgement interruption"))
        .when(recoveryIngestion)
        .recordProcessingStage(
            any(),
            eq(com.goldys.platform.ingestion.IngestionStageKind.CANONICALIZED),
            eq(com.goldys.platform.ingestion.IngestionStageOutcome.SUCCESS));
    assertThatThrownBy(() -> recovery.apply(request, preview.sha256(), UUID.randomUUID()))
        .hasMessageContaining("acknowledgement interruption");
    assertThat(total("canonical_stock_count")).isEqualTo(3);
    assertThat(jdbc.queryForObject("select status from inventory_parent_capture", String.class))
        .isEqualTo("PUBLISHED");
    reset(recoveryIngestion);
    assertThat(recovery.apply(request, preview.sha256(), UUID.randomUUID()).status())
        .isEqualTo("PUBLISHED");
    assertThat(total("canonical_stock_count")).isEqualTo(3);
    assertThat(total("canonical_stocktake")).isEqualTo(1);
  }

  @Test
  void oversizedRetainedInventoryPageIsRejectedByMetadataPreflight() throws Exception {
    UUID id = raw(run(1), 1, 1, "ctb-stocktake-detail", "stocktake:38", new byte[4_000_001]);
    assertThatThrownBy(
            () -> recoveryLedger.ctbInventoryPage(id, "ctb-stocktake-detail", "stocktake:38"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("size mismatch");
    assertThat(total("canonical_stock_count")).isZero();
  }

  private CtbInventoryParentRecovery.Request recoveryRequest() {
    return jdbc.queryForObject(
        "select id,manifest_sha256 from inventory_parent_capture",
        (row, n) ->
            new CtbInventoryParentRecovery.Request(row.getObject(1, UUID.class), row.getString(2)));
  }

  private void publish(StockCapture capture) {
    publication.stocktake(capture.header(), capture.lines(), capture.pages());
  }

  private void assertHeld(StockCapture capture, String reason) {
    assertThatThrownBy(() -> publish(capture)).hasMessageContaining("capture held");
    assertThat(qualification(capture)).contains(reason);
  }

  private String qualification(StockCapture capture) {
    return jdbc.queryForObject(
        "select qualification from inventory_parent_capture where first_raw_id=?",
        String.class,
        capture.pages().getFirst());
  }

  private List<Integer> currentLines() {
    return jdbc.queryForList(
        "select line_id from canonical_stock_count where superseded_at is null order by line_id",
        Integer.class);
  }

  private StockCapture valued(int parent, int hour, String total, Integer... values)
      throws Exception {
    return valued(parent, hour, 0, total, values);
  }

  private StockCapture valued(int parent, int hour, int unreceived, String total, Integer... values)
      throws Exception {
    UUID run = run(hour);
    var root = (ObjectNode) JSON.readTree(resource("/ctb/weekly-stocktake-header.json"));
    var header = (ObjectNode) root.path("data").get(0);
    header.put("stocktakeId", parent);
    if (total != null) header.put("totalStockValue", new java.math.BigDecimal(total));
    byte[] headerBytes = JSON.writeValueAsBytes(root);
    UUID headerRaw = raw(run, hour, 1, "ctb-stocktakes", null, headerBytes);
    var input = stockParser.parseStocktakes(headerBytes, headerRaw).getFirst();
    var data = JSON.createArrayNode();
    for (int i = 0; i < values.length; i++)
      if (values[i] != null)
        data.addObject()
            .put("id", i + 1)
            .put("stockCode", "MADE-UP-" + (i + 1))
            .put("stockDesc", "Made up item " + (i + 1))
            .put("qtyCount", 1)
            .put("stocktakeDetailCost", values[i])
            .put("subTotal", values[i]);
    var envelope = JSON.createObjectNode().put("totalCount", data.size() + unreceived);
    envelope.set("data", data);
    byte[] bytes = JSON.writeValueAsBytes(envelope);
    UUID page = raw(run, hour, 2, "ctb-stocktake-detail", "stocktake:" + parent, bytes);
    return new StockCapture(
        input,
        stockParser.parseStocktakeLines(bytes, page, parent, input.stocktakeDate()),
        List.of(page));
  }

  private long total(String table) {
    return jdbc.queryForObject("select count(*) from " + table, Long.class);
  }

  private long current(String table) {
    return jdbc.queryForObject(
        "select count(*) from " + table + " where superseded_at is null", Long.class);
  }

  private ArrayNode fixtureLines(int... keep) throws Exception {
    var data = (ArrayNode) JSON.readTree(resource("/ctb/weekly-stocktake-lines.json")).path("data");
    var kept = JSON.createArrayNode();
    for (int index : keep) kept.add(data.get(index));
    return kept;
  }

  private StockCapture stock(int parent, int hour, int size, int variant) throws Exception {
    var data = (ArrayNode) JSON.readTree(resource("/ctb/weekly-stocktake-lines.json")).path("data");
    while (data.size() > size) data.remove(data.size() - 1);
    return stock(parent, hour, data, variant);
  }

  private StockCapture stock(int parent, int hour, ArrayNode source, int variant) throws Exception {
    UUID run = run(hour);
    var root = (ObjectNode) JSON.readTree(resource("/ctb/weekly-stocktake-header.json"));
    var header = (ObjectNode) root.path("data").get(0);
    header.put("stocktakeId", parent);
    if (variant == 1) header.put("stocktakeDesc", "Corrected capture");
    if (variant == 2) header.put("stocktakeDate", "2026-10-13");
    if (variant >= 3)
      header.put(
          "totalStockValue",
          new java.math.BigDecimal(
              variant == 3 ? "-1.23445" : variant == 4 ? "-1.2345" : "-1.2346"));
    UUID headerRaw = raw(run, hour, 1, "ctb-stocktakes", null, JSON.writeValueAsBytes(root));
    var input = stockParser.parseStocktakes(JSON.writeValueAsBytes(root), headerRaw).getFirst();
    var lines = new ArrayList<StockCountInput>();
    var pages = new ArrayList<UUID>();
    for (int start = 0; start < Math.max(1, source.size()); start += 200) {
      var data = JSON.createArrayNode();
      for (int i = start; i < Math.min(start + 200, source.size()); i++) {
        var line = (ObjectNode) source.get(i).deepCopy();
        if (variant == 1)
          line.put("qtyCount", line.path("qtyCount").decimalValue().add(java.math.BigDecimal.ONE));
        if (variant >= 3) {
          line.put(
              "qtyCount",
              new java.math.BigDecimal(
                  variant == 3 ? "-2.34565" : variant == 4 ? "-2.3457" : "-2.3458"));
          line.put(
              "stocktakeDetailCost",
              new java.math.BigDecimal(
                  variant == 3 ? "-1.23445" : variant == 4 ? "-1.2345" : "-1.2346"));
          line.put(
              "subTotal",
              new java.math.BigDecimal(
                  variant == 3 ? "-3.45675" : variant == 4 ? "-3.4568" : "-3.4569"));
        }
        data.add(line);
      }
      var envelope = JSON.createObjectNode();
      envelope.put("totalCount", source.size());
      envelope.set("data", data);
      byte[] bytes = JSON.writeValueAsBytes(envelope);
      UUID raw = raw(run, hour, 2 + start, "ctb-stocktake-detail", "stocktake:" + parent, bytes);
      pages.add(raw);
      lines.addAll(stockParser.parseStocktakeLines(bytes, raw, parent, input.stocktakeDate()));
    }
    return new StockCapture(input, lines, pages);
  }

  private WasteCapture waste(int parent, int hour, int size, int variant) throws Exception {
    UUID run = run(hour);
    var root = (ObjectNode) JSON.readTree(resource("/fixtures/ctb/wastage_detail_sample.json"));
    var data = (ArrayNode) root.path("data");
    while (data.size() > size) data.remove(data.size() - 1);
    for (var entry : data) {
      var line = (ObjectNode) entry;
      line.put("wastageRecordId", parent);
      if (variant == 1)
        line.put("quantity", line.path("quantity").decimalValue().add(java.math.BigDecimal.ONE));
      if (variant == 2) line.put("recordDate", "2026-10-22");
      if (variant >= 3) {
        line.put(
            "quantity",
            new java.math.BigDecimal(
                variant == 3 ? "-2.34565" : variant == 4 ? "-2.3457" : "-2.3458"));
        line.put(
            "cost",
            new java.math.BigDecimal(
                variant == 3 ? "-1.23445" : variant == 4 ? "-1.2345" : "-1.2346"));
      }
    }
    root.put("totalCount", data.size());
    byte[] bytes = JSON.writeValueAsBytes(root);
    UUID raw = raw(run, hour, 1, "ctb-wastage-detail", "wastage:" + parent, bytes);
    return new WasteCapture(wasteParser.parse(bytes, raw), List.of(raw));
  }

  private UUID run(int hour) {
    UUID id = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'CTB','inventory-parent-test','SUCCESS',?,1,1)",
        id,
        time(hour, 0));
    return id;
  }

  private UUID raw(UUID run, int hour, int seconds, String fetcher, String ref, byte[] bytes)
      throws Exception {
    UUID id = UUID.randomUUID();
    String hash =
        HexFormat.of().formatHex(java.security.MessageDigest.getInstance("SHA-256").digest(bytes));
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at,source_record_ref) values (?,?,'CTB','API','application/json',?,?,?,?,?,?)",
        id,
        run,
        bytes,
        hash,
        bytes.length,
        fetcher,
        time(hour, seconds),
        ref);
    return id;
  }

  private OffsetDateTime time(int hour, int seconds) {
    return OffsetDateTime.parse("2026-11-10T00:00:00Z").plusHours(hour).plusSeconds(seconds);
  }

  private byte[] resource(String name) throws Exception {
    try (var input = getClass().getResourceAsStream(name)) {
      return Objects.requireNonNull(input).readAllBytes();
    }
  }

  private record StockCapture(
      StocktakeInput header, List<StockCountInput> lines, List<UUID> pages) {}

  private record WasteCapture(List<WastageInput> lines, List<UUID> pages) {}
}
