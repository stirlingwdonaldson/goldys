package com.goldys.platform.connectors.tanda;

import static org.assertj.core.api.Assertions.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.goldys.platform.canonical.CanonicalLabourIngest;
import com.goldys.platform.canonical.LabourInput;
import com.goldys.platform.canonical.LabourMeasure;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;
import java.util.HexFormat;
import java.util.concurrent.*;
import java.util.function.Consumer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootTest(
    properties = {
      "app.scheduling.ctb.enabled=false",
      "tanda.sync-enabled=false",
      "tanda.coverage-start=2026-11-01",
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
@Import(PostgresContainerConfiguration.class)
class TandaStaleWindowCharacterizationIntegrationTest {
  private static final LocalDate FROM = LocalDate.parse("2026-11-19");
  private static final LocalDate TO = LocalDate.parse("2026-12-10");
  private static final ZoneId ZONE = ZoneId.of("Australia/Melbourne");
  private final ObjectMapper json = new ObjectMapper();
  @Autowired JdbcTemplate jdbc;
  @Autowired TandaPublicationService publication;
  @Autowired CanonicalLabourIngest ingest;
  @Autowired com.goldys.platform.canonical.StaffShiftIngest shifts;
  @Autowired com.goldys.platform.ingestion.RawLedgerQuery raw;
  @Autowired org.springframework.transaction.PlatformTransactionManager transactionManager;

  @BeforeEach
  void clean() {
    jdbc.update(
        "truncate table tanda_labour_capture_withdrawal, tanda_labour_capture_member, tanda_labour_capture_page, tanda_labour_capture, canonical_labour_entry, resolved_labour_day");
  }

  @Test
  void publicationPreservesIndependentMeasuresUnknownHoursObservedZeroAndNativeEvidence()
      throws Exception {
    UUID capture = capture(fixture(), FROM, TO);
    publication.publish(capture);
    assertThat(count("select count(*) from canonical_labour_entry where measure='ROSTER'"))
        .isEqualTo(223);
    assertThat(count("select count(*) from canonical_labour_entry where measure='WORKED'"))
        .isEqualTo(6);
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where measure='WORKED' and actual_hours is null and actual_cost is null"))
        .isEqualTo(3);
    assertThat(
            jdbc.queryForObject(
                "select actual_hours from resolved_labour_day where trading_date='2026-11-20' and department='Kitchen Managers'",
                BigDecimal.class))
        .isEqualByComparingTo("8.5");
    assertThat(
            jdbc.queryForObject(
                "select actual_cost from resolved_labour_day where trading_date='2026-11-20' and department='Kitchen Managers'",
                BigDecimal.class))
        .isEqualByComparingTo("0");
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where native_team_id is not null and source_updated_at is not null and team_updated_at is not null"))
        .isEqualTo(229);
    assertThat(
            count("select count(*) from tanda_labour_capture_member where capture_id=?", capture))
        .isEqualTo(229);
  }

  @Test
  void olderCaptureCannotReplaceNewerSourceRevision() throws Exception {
    ArrayNode oldRows = fixture();
    LabourInput original = worked(mapped(oldRows));
    UUID older = capture(oldRows, FROM, TO);
    ArrayNode newRows = oldRows.deepCopy();
    changeShift(
        newRows,
        original.sourceRecordRef(),
        r -> {
          r.put("cost", original.actualCost().add(BigDecimal.ONE));
          r.put("updated_at", r.path("updated_at").asLong() + 100);
        });
    UUID newer = capture(newRows, FROM, TO);
    publication.publish(newer);
    held(older, "newer capture");
    assertThat(currentCost(original.sourceRecordRef()))
        .isEqualByComparingTo(original.actualCost().add(BigDecimal.ONE));
    assertThat(count("select count(*) from tanda_labour_capture_member where capture_id=?", older))
        .isZero();
  }

  @Test
  void staleCaptureHoldsButNewerCompleteCaptureWithdrawsAbsentFact() throws Exception {
    ArrayNode rows = fixture();
    var present = worked(mapped(rows));
    ArrayNode absent = rows.deepCopy();
    removeShift(absent, present.sourceRecordRef());
    UUID stale = capture(absent, FROM, TO);
    UUID full = capture(rows, FROM, TO);
    publication.publish(full);
    held(stale, "newer capture");
    assertThat(count("select count(*) from canonical_labour_entry where superseded_at is null"))
        .isEqualTo(229);
    UUID withdrawal = capture(absent, FROM, TO);
    publication.publish(withdrawal);
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where source_record_ref=? and superseded_at is null",
                present.sourceRecordRef()))
        .isZero();
    assertThat(
            count(
                "select count(*) from tanda_labour_capture_withdrawal where capture_id=? and source_record_ref=?",
                withdrawal,
                present.sourceRecordRef()))
        .isEqualTo(1);
    assertThat(count("select count(*) from canonical_labour_entry where superseded_at is null"))
        .isEqualTo(228);
  }

  @Test
  void absentFactOutsideTheCaptureWindowIsNotWithdrawn() throws Exception {
    ArrayNode rows = fixture();
    publication.publish(capture(rows, FROM, TO));
    publication.publish(capture(rows, LocalDate.parse("2026-11-26"), TO));
    assertThat(count("select count(*) from tanda_labour_capture_withdrawal")).isZero();
    assertThat(count("select count(*) from canonical_labour_entry where superseded_at is null"))
        .isEqualTo(229);
  }

  @Test
  void sourceRevisionOrdersCorrectionsAndEqualConflictsHoldWholeWindow() throws Exception {
    ArrayNode rows = fixture();
    var original = worked(mapped(rows));
    publication.publish(capture(rows, FROM, TO));
    ArrayNode conflicting = rows.deepCopy();
    changeShift(
        conflicting,
        original.sourceRecordRef(),
        r -> {
          r.put("cost", original.actualCost().add(BigDecimal.ONE));
          r.put("finish", r.path("finish").asLong() + 900);
        });
    held(capture(conflicting, FROM, TO), "Equal source revisions conflict");
    changeShift(
        conflicting,
        original.sourceRecordRef(),
        r -> {
          r.put("finish", r.path("finish").asLong() - 900);
          r.put("updated_at", r.path("updated_at").asLong() + 100);
        });
    UUID corrected = capture(conflicting, FROM, TO);
    publication.publish(corrected);
    publication.publish(corrected);
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where source_record_ref=?",
                original.sourceRecordRef()))
        .isEqualTo(2);
    held(capture(rows, FROM, TO), "older than");
    assertThat(currentCost(original.sourceRecordRef()))
        .isEqualByComparingTo(original.actualCost().add(BigDecimal.ONE));
    assertThat(
            count("select count(*) from tanda_labour_capture_member where capture_id=?", corrected))
        .isEqualTo(229);
  }

  @Test
  void costOnlyChangeAtEqualRevisionPublishesAsCorrectionAndKeepsHistory() throws Exception {
    ArrayNode rows = fixture();
    var original = worked(mapped(rows));
    publication.publish(capture(rows, FROM, TO));
    BigDecimal recalculated = original.actualCost().add(new BigDecimal("1.4143"));
    ArrayNode recosted = rows.deepCopy();
    changeShift(recosted, original.sourceRecordRef(), r -> r.put("cost", recalculated));
    UUID correction = capture(recosted, FROM, TO);
    publication.publish(correction);
    assertThat(status(correction)).isEqualTo("PUBLISHED");
    assertThat(currentCost(original.sourceRecordRef())).isEqualByComparingTo(recalculated);
    assertThat(
            jdbc.queryForObject(
                "select actual_cost from canonical_labour_entry where source_record_ref=? and superseded_at is not null",
                BigDecimal.class,
                original.sourceRecordRef()))
        .isEqualByComparingTo(original.actualCost());
    assertThat(count("select count(*) from canonical_labour_entry where superseded_at is null"))
        .isEqualTo(229);
    assertThat(
            count(
                "select count(*) from tanda_labour_capture_member where capture_id=?", correction))
        .isEqualTo(229);
  }

  @Test
  void unapprovedShiftIsProvisionalUntilApprovedEvenWhenTandaKeepsItsRevision() throws Exception {
    ArrayNode rows = fixture();
    var shift = worked(mapped(rows));
    changeShift(rows, shift.sourceRecordRef(), r -> r.put("status", "PENDING"));
    publication.publish(capture(rows, FROM, TO));
    assertThat(unapproved(shift)).isEqualTo(1);
    assertThat(currentCost(shift.sourceRecordRef())).isEqualByComparingTo(shift.actualCost());

    changeShift(
        rows, shift.sourceRecordRef(), r -> r.put("finish", r.path("finish").asLong() + 900));
    publication.publish(capture(rows, FROM, TO));
    assertThat(
            jdbc.queryForObject(
                "select actual_hours from canonical_labour_entry where source_record_ref=? and superseded_at is null",
                BigDecimal.class,
                shift.sourceRecordRef()))
        .isEqualByComparingTo(shift.actualHours().add(new BigDecimal("0.25")));

    changeShift(rows, shift.sourceRecordRef(), r -> r.put("status", "APPROVED"));
    publication.publish(capture(rows, FROM, TO));
    assertThat(unapproved(shift)).isZero();
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where source_record_ref=?",
                shift.sourceRecordRef()))
        .isEqualTo(3);

    changeShift(
        rows, shift.sourceRecordRef(), r -> r.put("finish", r.path("finish").asLong() + 900));
    held(capture(rows, FROM, TO), "Equal source revisions conflict");
  }

  private int unapproved(LabourInput shift) {
    return count(
        "select unapproved_shift_count from resolved_labour_day where trading_date=? and department=?",
        shift.labourDate(),
        shift.department());
  }

  @Test
  void pendingShiftWithoutClockOffIsSkippedTodayAndIncompleteOnAFinishedDay() throws Exception {
    ArrayNode rows = fixture();
    var shift = worked(mapped(rows));
    changeShift(
        rows,
        shift.sourceRecordRef(),
        r -> {
          r.put("status", "PENDING");
          r.putNull("finish");
        });
    publication.publish(capture(rows, FROM, shift.labourDate()));
    String current =
        "select count(*) from canonical_labour_entry where source_record_ref=? and superseded_at is null";
    assertThat(count(current, shift.sourceRecordRef())).isZero();
    publication.publish(capture(rows, FROM, TO));
    assertThat(count(current, shift.sourceRecordRef())).isEqualTo(1);
    assertThat(
            count(
                "select incomplete_shift_count from resolved_labour_day where trading_date=? and department=?",
                shift.labourDate(),
                shift.department()))
        .isPositive();
  }

  @Test
  void heldCaptureRecordsWhyItWasHeld() throws Exception {
    ArrayNode rows = fixture();
    changeShift(rows, worked(mapped(rows)).sourceRecordRef(), r -> r.put("status", "EXPORTED"));
    UUID held = capture(rows, FROM, TO);
    held(held, "approval status");
    assertThat(
            jdbc.queryForObject(
                "select qualification from tanda_labour_capture where id=?", String.class, held))
        .startsWith("TANDA_VALIDATION_FAILED: Shift approval status missing or unknown");
  }

  @Test
  void unchangedRecaptureOfFullPrecisionCostPublishes() throws Exception {
    ArrayNode rows = fixture();
    var original = worked(mapped(rows));
    changeShift(
        rows, original.sourceRecordRef(), r -> r.put("cost", new BigDecimal("280.7692307692308")));
    publication.publish(capture(rows, FROM, TO));
    UUID recapture = capture(rows, FROM, TO);
    publication.publish(recapture);
    assertThat(status(recapture)).isEqualTo("PUBLISHED");
    assertThat(currentCost(original.sourceRecordRef())).isEqualByComparingTo("280.7692");
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where source_record_ref=?",
                original.sourceRecordRef()))
        .isEqualTo(1);
  }

  @Test
  void missingRosterAndWorkedRevisionsAndEqualDuplicateConflictHold() throws Exception {
    ArrayNode rows = fixture();
    for (String dataset : List.of("schedules", "timesheets")) {
      ArrayNode missing = rows.deepCopy();
      if (dataset.equals("schedules")) ((ObjectNode) first(missing, dataset)).remove("updated_at");
      else
        changeShift(missing, worked(mapped(rows)).sourceRecordRef(), r -> r.remove("updated_at"));
      held(capture(missing, FROM, TO), "timestamp missing");
    }
    ArrayNode conflict = rows.deepCopy();
    ObjectNode duplicate = ((ObjectNode) first(conflict, "schedules")).deepCopy();
    duplicate.put("finish", duplicate.path("finish").asLong() + 900);
    ((ArrayNode) conflict.get(2).path("rows")).add(duplicate);
    held(capture(conflict, FROM, TO), "Equal source revisions");
    assertThat(count("select count(*) from canonical_labour_entry")).isZero();
  }

  @Test
  void emptyPartialFailedAndTamperedProofCannotPublish() throws Exception {
    UUID partial = publication.begin(FROM, TO, TO, ZONE);
    held(partial, "missing pages");
    ArrayNode empty = fixture();
    for (JsonNode dataset : empty)
      if (Set.of("schedules", "timesheets").contains(dataset.path("dataset").asText()))
        ((ArrayNode) dataset.path("rows")).removeAll();
    held(capture(empty, FROM, TO), "Empty membership");
    UUID failed = capture(fixture(), FROM, TO);
    publication.hold(failed, "TANDA_RATE_LIMITED");
    held(failed, "already held");
    UUID failedRun = capture(fixture(), FROM, TO);
    jdbc.update(
        "update ingestion_run set status='PARTIAL' where id=(select ingestion_run_id from tanda_labour_capture where id=?)",
        failedRun);
    held(failedRun, "run is failed, partial");
    UUID tampered = capture(fixture(), FROM, TO);
    jdbc.update(
        "update tanda_labour_capture_page set payload_sha256=? where capture_id=? and request_ordinal=0",
        "0".repeat(64),
        tampered);
    held(tampered, "request proof");
    assertThat(count("select count(*) from canonical_labour_entry")).isZero();
    assertThat(count("select count(*) from tanda_labour_capture_page")).isGreaterThan(0);
  }

  @Test
  void movedObservationReprojectsOldAndNewDatesEvenAcrossCaptureBoundary() throws Exception {
    ArrayNode rows = fixture();
    var original = worked(mapped(rows));
    publication.publish(capture(rows, FROM, TO));
    LocalDate movedDate = TO.plusDays(1);
    ArrayNode moved = rows.deepCopy();
    changeShift(
        moved,
        original.sourceRecordRef(),
        r -> {
          r.put("date", movedDate.toString());
          r.put("updated_at", r.path("updated_at").asLong() + 100);
        });
    UUID next = capture(moved, movedDate, movedDate);
    publication.publish(next);
    assertThat(
            jdbc.queryForObject(
                "select labour_date from canonical_labour_entry where source_record_ref=? and superseded_at is null",
                LocalDate.class,
                original.sourceRecordRef()))
        .isEqualTo(movedDate);
    assertThat(count("select count(*) from resolved_labour_day where trading_date=?", movedDate))
        .isEqualTo(1);
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where source_record_ref=? and superseded_at is not null",
                original.sourceRecordRef()))
        .isEqualTo(1);
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where labour_date=? and department=? and superseded_at is null",
                original.labourDate(),
                original.department()))
        .isZero();
    assertThat(
            count(
                "select count(*) from resolved_labour_day where trading_date=? and department=?",
                original.labourDate(),
                original.department()))
        .isZero();
  }

  @Test
  void teamRenameNeedsTeamRevisionAndNativeLabelCollisionHolds() throws Exception {
    ArrayNode rows = fixture();
    publication.publish(capture(rows, FROM, TO));
    ArrayNode renamed = rows.deepCopy();
    ObjectNode team = (ObjectNode) first(renamed, "departments");
    String oldName = team.path("name").asText();
    team.put("name", "Kitchen renamed");
    held(capture(renamed, FROM, TO), "Team label revision");
    team.put("updated_at", team.path("updated_at").asLong() + 100);
    UUID accepted = capture(renamed, FROM, TO);
    publication.publish(accepted);
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where department=? and superseded_at is null",
                oldName))
        .isZero();
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where native_team_id='tanda:team:2' and department='Kitchen renamed' and superseded_at is null"))
        .isGreaterThan(0);
    ArrayNode collision = renamed.deepCopy();
    for (JsonNode ds : collision)
      if (ds.path("dataset").asText().equals("departments"))
        ((ObjectNode) ds.path("rows").get(1)).put("name", "Kitchen renamed");
    held(capture(collision, FROM, TO), "share a reporting label");
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(booleans = {false, true})
  void disjointWindowCannotReuseKnownNativeTeamsHistoricalLabel(boolean legacy) throws Exception {
    ArrayNode first = fixture();
    var original = worked(mapped(first));
    publication.publish(capture(first, FROM, TO));
    if (legacy)
      jdbc.update(
          "update canonical_labour_entry set native_team_id=null where source_record_ref=?",
          original.sourceRecordRef());
    ArrayNode second = fixture();
    long originalTeam = Long.parseLong(original.nativeTeamId().substring("tanda:team:".length()));
    long otherTeam = originalTeam + 1000;
    for (var dataset : second)
      if (dataset.path("dataset").asText().equals("departments")) {
        var teams = (ArrayNode) dataset.path("rows");
        for (int i = teams.size() - 1; i >= 0; i--)
          if (teams.get(i).path("id").asLong() == originalTeam) teams.remove(i);
        ObjectNode team = json.createObjectNode();
        team.put("id", otherTeam)
            .put("location_id", 1)
            .put("name", original.department())
            .put("updated_at", 1796000000L);
        teams.add(team);
      }
    changeShift(
        second,
        original.sourceRecordRef(),
        r -> {
          r.put("id", r.path("id").asLong() + 1000);
          r.put("date", TO.plusDays(1).toString());
          r.put("department_id", otherTeam);
          r.put("updated_at", r.path("updated_at").asLong() + 100);
        });
    UUID next = capture(second, TO.plusDays(1), TO.plusDays(1));
    if (legacy) publication.publish(next);
    else held(next, "collide across dates");
    assertThat(currentCost(original.sourceRecordRef())).isEqualByComparingTo(original.actualCost());
  }

  @Test
  void unseenShiftCannotReintroduceOlderTeamMetadataAcrossDisjointDates() throws Exception {
    ArrayNode newer = fixture();
    var original = worked(mapped(newer));
    long nativeId = Long.parseLong(original.nativeTeamId().substring("tanda:team:".length()));
    for (var ds : newer)
      if (ds.path("dataset").asText().equals("departments"))
        for (var team : ds.path("rows"))
          if (team.path("id").asLong() == nativeId) {
            ((ObjectNode) team).put("name", original.department() + " renamed");
            ((ObjectNode) team).put("updated_at", team.path("updated_at").asLong() + 100);
          }
    publication.publish(capture(newer, FROM, TO));
    ArrayNode stale = fixture();
    changeShift(
        stale,
        original.sourceRecordRef(),
        r -> {
          r.put("id", r.path("id").asLong() + 1000);
          r.put("date", TO.plusDays(1).toString());
          r.put("updated_at", r.path("updated_at").asLong() + 100);
        });
    held(
        capture(stale, TO.plusDays(1), TO.plusDays(1)),
        "metadata is stale or conflicting across dates");
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where department=? and superseded_at is null",
                original.department()))
        .isZero();
  }

  @Test
  void publicFacadeBypassesFailClosedAndLegacyStateIsSupersededByVerifiedCapture()
      throws Exception {
    ArrayNode rows = fixture();
    var fact = worked(mapped(rows));
    assertThatThrownBy(() -> ingest.record(fact)).hasMessageContaining("verified capture");
    assertThatThrownBy(() -> ingest.synchronize("TANDA", FROM, TO, List.of(fact)))
        .hasMessageContaining("verified capture");
    UUID unverified = capture(rows, FROM, TO);
    assertThat(ingest.publishTanda(unverified, List.of(fact))).contains("not ready");
    assertThat(count("select count(*) from canonical_labour_entry")).isZero();
    publication.publish(unverified);
    jdbc.update(
        "update canonical_labour_entry set source_updated_at=null,native_team_id=null,team_updated_at=null where source_record_ref=?",
        fact.sourceRecordRef());
    publication.publish(capture(rows, FROM, TO));
    assertThat(
            count(
                "select count(*) from canonical_labour_entry where source_record_ref=?",
                fact.sourceRecordRef()))
        .isEqualTo(2);
    assertThat(
            jdbc.queryForObject(
                "select source_updated_at from canonical_labour_entry where source_record_ref=? and superseded_at is null",
                java.sql.Timestamp.class,
                fact.sourceRecordRef()))
        .isNotNull();
  }

  @Test
  void concurrentOverlappingWindowsSerializeAndRetryDoesNotDuplicate() throws Exception {
    ArrayNode rows = fixture();
    UUID earlier = capture(rows, FROM, TO);
    UUID later = capture(rows, FROM.plusDays(1), TO);
    var gate = new CountDownLatch(1);
    try (var workers = Executors.newFixedThreadPool(2)) {
      var a = workers.submit(() -> concurrentPublish(earlier, gate));
      var b = workers.submit(() -> concurrentPublish(later, gate));
      gate.countDown();
      a.get(60, TimeUnit.SECONDS);
      b.get(60, TimeUnit.SECONDS);
    }
    assertThat(status(later)).isEqualTo("PUBLISHED");
    assertThat(status(earlier)).isIn("HELD", "PUBLISHED");
    int expected = status(earlier).equals("PUBLISHED") ? 229 : 228;
    assertThat(count("select count(*) from canonical_labour_entry where superseded_at is null"))
        .isEqualTo(expected);
    assertThat(count("select count(*) from canonical_labour_entry")).isEqualTo(expected);
    publication.publish(later);
    assertThat(count("select count(*) from tanda_labour_capture_member where capture_id=?", later))
        .isEqualTo(228);
  }

  @Test
  void unusedOldRawPagesCannotAcquireNewCaptureOrderingEvenThroughForgedManifest()
      throws Exception {
    UUID run = UUID.randomUUID(), old = UUID.randomUUID();
    byte[] bytes = json.writeValueAsBytes(fixture().get(0).path("rows"));
    String hash = HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'TANDA','isolated-old-raw','SUCCESS',now()-interval '1 day',1,1)",
        run);
    jdbc.update(
        "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at,source_record_ref) values (?,?,'TANDA','API','application/json',?,?,?,'tanda-locations',now()-interval '1 day','locations')",
        old,
        run,
        bytes,
        hash,
        bytes.length);
    UUID empty = publication.begin(FROM, TO, TO, ZONE);
    assertThatThrownBy(() -> publication.retain(empty, 0, 1, old))
        .hasMessageContaining("predates capture start");
    assertThat(count("select count(*) from tanda_labour_capture_page where capture_id=?", empty))
        .isZero();
    UUID forged = capture(fixture(), FROM, TO);
    jdbc.update(
        "update tanda_labour_capture_page set raw_record_id=?,payload_sha256=? where capture_id=? and request_ordinal=0",
        old,
        hash,
        forged);
    held(forged, "predates capture start");
    assertThat(count("select count(*) from canonical_labour_entry")).isZero();
  }

  @Test
  void publicationSwitchHoldsWithoutLosingCapturedPages() throws Exception {
    UUID capture = capture(fixture(), FROM, TO);
    var disabled =
        new TandaPublicationService(jdbc, raw, ingest, shifts, false, transactionManager);
    assertThatThrownBy(() -> disabled.publish(capture))
        .hasMessageContaining("Publication disabled");
    assertThat(status(capture)).isEqualTo("HELD");
    assertThat(count("select count(*) from canonical_labour_entry")).isZero();
    assertThat(count("select count(*) from tanda_labour_capture_page where capture_id=?", capture))
        .isGreaterThan(0);
  }

  @Test
  void projectionFailureRollsBackFactsMembershipAndPublicationButKeepsPages() throws Exception {
    UUID capture = capture(fixture(), FROM, TO);
    jdbc.execute(
        "alter table resolved_labour_day add constraint isolated_projection_failure check (scheduled_hours < 0)");
    try {
      held(capture, "could not be validated");
      assertThat(count("select count(*) from canonical_labour_entry")).isZero();
      assertThat(count("select count(*) from tanda_labour_capture_member")).isZero();
      assertThat(
              count("select count(*) from tanda_labour_capture_page where capture_id=?", capture))
          .isGreaterThan(0);
    } finally {
      jdbc.execute("alter table resolved_labour_day drop constraint isolated_projection_failure");
    }
  }

  private void concurrentPublish(UUID id, CountDownLatch gate) {
    try {
      gate.await();
      publication.publish(id);
    } catch (com.goldys.platform.ingestion.port.ConnectorFetchException expectedHold) {
      assertThat(status(id)).isEqualTo("HELD");
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new AssertionError(e);
    }
  }

  private String status(UUID id) {
    return jdbc.queryForObject(
        "select status from tanda_labour_capture where id=?", String.class, id);
  }

  private int count(String sql, Object... args) {
    return jdbc.queryForObject(sql, Integer.class, args);
  }

  private void held(UUID id, String message) {
    assertThatThrownBy(() -> publication.publish(id)).hasMessageContaining(message);
    assertThat(status(id)).isEqualTo("HELD");
  }

  private BigDecimal currentCost(String ref) {
    return jdbc.queryForObject(
        "select actual_cost from canonical_labour_entry where source_record_ref=? and superseded_at is null",
        BigDecimal.class,
        ref);
  }

  private ArrayNode fixture() throws Exception {
    return (ArrayNode)
        json.readTree(getClass().getResourceAsStream("/fixtures/tanda/workforce.json"));
  }

  private List<LabourInput> mapped(ArrayNode datasets) {
    var pages = new ArrayList<TandaLabourMapper.Page>();
    for (var ds : datasets)
      pages.add(
          new TandaLabourMapper.Page(
              ds.path("dataset").asText(), ds.path("rows"), UUID.randomUUID()));
    return new TandaLabourMapper().map(pages, FROM, TO, ZONE);
  }

  private LabourInput worked(List<LabourInput> inputs) {
    return inputs.stream()
        .filter(r -> r.measure() == LabourMeasure.WORKED && r.actualCost() != null)
        .sorted(Comparator.comparing(LabourInput::sourceRecordRef))
        .findFirst()
        .orElseThrow();
  }

  private JsonNode first(ArrayNode datasets, String type) {
    for (var ds : datasets)
      if (ds.path("dataset").asText().equals(type) && !ds.path("rows").isEmpty())
        return ds.path("rows").get(0);
    throw new AssertionError(type);
  }

  private void changeShift(ArrayNode datasets, String ref, Consumer<ObjectNode> edit) {
    for (var ds : datasets)
      if (ds.path("dataset").asText().equals("timesheets"))
        for (var sheet : ds.path("rows"))
          for (var shift : sheet.path("shifts"))
            if (ref.equals("tanda:shift:" + shift.path("id").asText()))
              edit.accept((ObjectNode) shift);
  }

  private void removeShift(ArrayNode datasets, String ref) {
    for (var ds : datasets)
      if (ds.path("dataset").asText().equals("timesheets"))
        for (var sheet : ds.path("rows")) {
          var shifts = (ArrayNode) sheet.path("shifts");
          for (int i = shifts.size() - 1; i >= 0; i--)
            if (ref.equals("tanda:shift:" + shifts.get(i).path("id").asText())) shifts.remove(i);
        }
  }

  private UUID capture(ArrayNode datasets, LocalDate from, LocalDate to) throws Exception {
    UUID capture = publication.begin(from, to, to, ZONE);
    UUID run = UUID.randomUUID();
    jdbc.update(
        "insert into ingestion_run(id,source_system,connector_name,status,started_at,fetched_count,persisted_count) values (?,'TANDA','isolated-publication-regression','SUCCESS',now(),0,0)",
        run);
    var plan = TandaCapturePlan.historical(from, to);
    for (int ordinal = 0; ordinal < plan.size(); ordinal++) {
      var request = plan.get(ordinal);
      ArrayNode rows = json.createArrayNode();
      Set<String> seen = new HashSet<>();
      for (var ds : datasets)
        if (ds.path("dataset").asText().equals(request.dataset()))
          for (var row : ds.path("rows")) {
            if (request.dataset().equals("schedules")) {
              LocalDate day =
                  Instant.ofEpochSecond(row.path("start").asLong()).atZone(ZONE).toLocalDate();
              LocalDate start = LocalDate.parse(request.endpoint().substring(15, 25));
              LocalDate end = LocalDate.parse(request.endpoint().substring(29, 39));
              if (day.isBefore(start) || day.isAfter(end)) continue;
            }
            if (!request.dataset().equals("timesheets") || seen.add(row.path("id").asText()))
              rows.add(row);
          }
      int offset = 0, page = 1;
      do {
        ArrayNode part = json.createArrayNode();
        int limit = request.paged() ? Math.min(offset + 100, rows.size()) : rows.size();
        while (offset < limit) part.add(rows.get(offset++));
        UUID raw = UUID.randomUUID();
        byte[] bytes = json.writeValueAsBytes(part);
        jdbc.update(
            "insert into raw_record(id,ingestion_run_id,source_system,fetch_method,content_type,payload_bytes,payload_sha256,payload_byte_length,fetcher_identity,fetched_at,source_record_ref) values (?,?,'TANDA','API','application/json',?,?,?, ?,now(),?)",
            raw,
            run,
            bytes,
            HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)),
            bytes.length,
            "tanda-" + request.dataset(),
            TandaPublicationService.path(request, page));
        publication.retain(capture, ordinal, page++, raw);
        if (!request.paged() || part.size() < 100) break;
      } while (true);
    }
    return capture;
  }
}
