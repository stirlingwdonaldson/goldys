package com.goldys.platform.application;

import static org.assertj.core.api.Assertions.*;

import com.goldys.platform.auth.*;
import com.goldys.platform.support.PostgresContainerConfiguration;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@Import(PostgresContainerConfiguration.class)
class WeeklyReportIssuanceIntegrationTest {
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private static final java.util.concurrent.atomic.AtomicInteger NEXT_WEEK =
      new java.util.concurrent.atomic.AtomicInteger();
  private LocalDate WEEK;
  @Autowired WeeklyReportIssuance issuance;
  @Autowired WeeklyReportTargets targets;
  @Autowired JdbcTemplate jdbc;

  @BeforeEach
  void clearReports() {
    WEEK = LocalDate.parse("2024-01-01").plusWeeks(NEXT_WEEK.getAndIncrement());
    jdbc.update(
        "UPDATE permission SET can_read=true,can_write=true WHERE department='ALL' AND seniority='OWNER' AND resource IN ('inventory.stock','weekly-report.issuance')");
  }

  @AfterEach
  void restorePermissions() {
    jdbc.update(
        "UPDATE permission SET can_read=true,can_write=true WHERE department='ALL' AND seniority='OWNER' AND resource IN ('inventory.stock','weekly-report.issuance')");
  }

  private WeeklyReportIssuance.Snapshot prepare() {
    return issuance.prepare(
        OWNER, "report-owner@example.test", new WeeklyReportIssuance.DraftRequest(WEEK, 1));
  }

  private WeeklyReportIssuance.Issued issue(
      WeeklyReportIssuance.Snapshot draft, UUID prior, String reason) {
    return issuance.issue(
        OWNER,
        "report-owner@example.test",
        new WeeklyReportIssuance.IssueRequest(draft.id(), prior, reason));
  }

  @Test
  void originalAndWorkbookStayExactAcrossTargetChangeAndLinkedCorrection() {
    var a = prepare();
    var bytes = issuance.draftWorkbook(OWNER, a.id());
    var original = issue(a, null, null);
    targets.save(
        OWNER,
        "issuance-test",
        new WeeklyReportTargets.Edit(WEEK, Map.of("sales_target", new BigDecimal("123456.78"))));
    var b = prepare();
    assertThat(b.report()).isNotEqualTo(a.report());
    var correction = issue(b, original.id(), "Approved target correction");
    assertThat(correction.priorIssueId()).isEqualTo(original.id());
    assertThat(correction.correctionReason()).isEqualTo("Approved target correction");
    assertThat(issuance.issued(OWNER, original.id()).snapshot()).isEqualTo(a);
    assertThat(issuance.issuedWorkbook(OWNER, original.id())).isEqualTo(bytes);
    assertThat(WeeklyReportIssuance.sha256(Base64.getDecoder().decode(bytes.base64())))
        .isEqualTo(a.workbookSha256());
    assertThat(issuance.history(OWNER, WEEK, 1, 0).items())
        .extracting(WeeklyReportIssuance.IssueSummary::id)
        .containsExactly(correction.id(), original.id());
    assertThatThrownBy(
            () ->
                jdbc.update(
                    "UPDATE weekly_report_snapshot SET report_json='{}' WHERE id=?", a.id()))
        .hasMessageContaining("immutable");
    assertThatThrownBy(
            () -> jdbc.update("DELETE FROM weekly_report_issue WHERE id=?", correction.id()))
        .hasMessageContaining("immutable");
  }

  @Test
  void operandRevocationDeniesEverySnapshotIssueHistoryAndArtifactEntrypoint() {
    var draft = prepare();
    var issued = issue(draft, null, null);
    jdbc.update(
        "UPDATE permission SET can_read=false WHERE department='ALL' AND seniority='OWNER' AND resource='inventory.stock'");
    assertThatThrownBy(
            () -> issuance.prepare(OWNER, "owner", new WeeklyReportIssuance.DraftRequest(WEEK, 1)))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> issuance.draft(OWNER, draft.id()))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> issuance.draftWorkbook(OWNER, draft.id()))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> issue(draft, null, null)).isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> issuance.issued(OWNER, issued.id()))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> issuance.issuedWorkbook(OWNER, issued.id()))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> issuance.history(OWNER, WEEK, 1, 0))
        .isInstanceOf(AccessDeniedException.class);
  }

  @Test
  void newResourceGrantIsRequiredAndWriteRevocationBlocksMutationsOnly() {
    var draft = prepare();
    jdbc.update(
        "UPDATE permission SET can_write=false WHERE department='ALL' AND seniority='OWNER' AND resource='weekly-report.issuance'");
    assertThatThrownBy(() -> issue(draft, null, null)).isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(this::prepare).isInstanceOf(AccessDeniedException.class);
    assertThat(issuance.draft(OWNER, draft.id())).isEqualTo(draft);
    jdbc.update(
        "UPDATE permission SET can_read=false WHERE department='ALL' AND seniority='OWNER' AND resource='weekly-report.issuance'");
    assertThatThrownBy(() -> issuance.draft(OWNER, draft.id()))
        .isInstanceOf(AccessDeniedException.class);
    assertThatThrownBy(() -> issuance.history(OWNER, WEEK, 1, 0))
        .isInstanceOf(AccessDeniedException.class);
    var manager = new UserRole(new DepartmentCode("FOH"), new SeniorityCode("MANAGER"));
    assertThatThrownBy(
            () ->
                issuance.prepare(
                    manager, "manager", new WeeklyReportIssuance.DraftRequest(WEEK, 1)))
        .isInstanceOf(AccessDeniedException.class);
  }

  @Test
  void duplicateIssueIsIdempotentAndConflictingCorrectionOrRangeIsRejected() {
    var draft = prepare();
    var original = issue(draft, null, null);
    assertThat(issue(draft, null, null)).isEqualTo(original);
    assertThatThrownBy(() -> issue(draft, original.id(), "different request"))
        .isInstanceOf(ResponseStatusException.class);
    var correction = prepare();
    assertThatThrownBy(() -> issue(correction, original.id(), " "))
        .isInstanceOf(IllegalArgumentException.class);
    assertThatThrownBy(() -> issue(correction, null, "unlinked correction"))
        .isInstanceOf(IllegalArgumentException.class);
    var differentRange =
        issuance.prepare(
            OWNER, "owner", new WeeklyReportIssuance.DraftRequest(WEEK.minusWeeks(1), 1));
    assertThatThrownBy(() -> issue(differentRange, original.id(), "wrong week"))
        .isInstanceOf(IllegalArgumentException.class);
    issue(correction, original.id(), "corrected");
    assertThatThrownBy(() -> issue(prepare(), original.id(), "stale predecessor"))
        .isInstanceOf(ResponseStatusException.class);
  }

  @Test
  void concurrentDuplicateIssuesReturnOneIssueAndConcurrentCorrectionsHaveOneWinner()
      throws Exception {
    var draft = prepare();
    try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
      var first = executor.submit(() -> issue(draft, null, null));
      var second = executor.submit(() -> issue(draft, null, null));
      UUID id = first.get(30, TimeUnit.SECONDS).id();
      assertThat(second.get(30, TimeUnit.SECONDS).id()).isEqualTo(id);
      var b = prepare();
      var c = prepare();
      var start = new CountDownLatch(1);
      var corrections =
          List.of(
              executor.submit(() -> correctAfter(start, b, id)),
              executor.submit(() -> correctAfter(start, c, id)));
      start.countDown();
      int successes = 0;
      for (var result : corrections) if (result.get(30, TimeUnit.SECONDS)) successes++;
      assertThat(successes).isEqualTo(1);
      assertThat(
              jdbc.queryForObject(
                  "SELECT count(*) FROM weekly_report_issue i JOIN weekly_report_snapshot s ON s.id=i.draft_id WHERE s.report_from=?",
                  Integer.class,
                  WEEK))
          .isEqualTo(2);
    }
  }

  private boolean correctAfter(
      CountDownLatch start, WeeklyReportIssuance.Snapshot draft, UUID prior) throws Exception {
    start.await();
    try {
      issue(draft, prior, "late correction");
      return true;
    } catch (ResponseStatusException conflict) {
      assertThat(conflict.getStatusCode().value()).isEqualTo(409);
      return false;
    }
  }

  @Test
  void historyHasBoundedContinuationInsteadOfHidingOlderIssues() {
    var draft = prepare();
    for (int n = 0; n < 27; n++) {
      UUID snapshot = UUID.randomUUID();
      jdbc.update(
          """
          INSERT INTO weekly_report_snapshot SELECT ?,report_from,report_to,generated_at,definition_version,
          calculation_version,report_json,required_resources,workbook_bytes,workbook_sha256,created_by
          FROM weekly_report_snapshot WHERE id=?
          """,
          snapshot,
          draft.id());
      issuance.issue(OWNER, "owner", new WeeklyReportIssuance.IssueRequest(snapshot, null, null));
    }
    var first = issuance.history(OWNER, WEEK, 1, 0);
    var second = issuance.history(OWNER, WEEK, 1, 25);
    assertThat(first.items()).hasSize(25);
    assertThat(first.hasMore()).isTrue();
    assertThat(second.items()).hasSize(2);
    assertThat(second.hasMore()).isFalse();
    assertThat(first.items()).doesNotContainAnyElementsOf(second.items());
  }
}
