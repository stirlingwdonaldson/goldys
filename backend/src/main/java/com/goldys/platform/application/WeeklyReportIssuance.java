package com.goldys.platform.application;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.goldys.platform.auth.*;
import com.goldys.platform.config.VenueClock;
import java.security.MessageDigest;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class WeeklyReportIssuance {
  public static final String DEFINITION_VERSION = "weekly-report-v1";
  public static final String CALCULATION_VERSION = "weekly-report-calculation-v2";
  private static final ResourceKey RESOURCE = new ResourceKey("weekly-report.issuance");
  private final WeeklyReportService reports;
  private final PermissionService permissions;
  private final JdbcTemplate jdbc;
  private final ObjectMapper json;
  private final VenueClock clock;

  public WeeklyReportIssuance(
      WeeklyReportService reports,
      PermissionService permissions,
      JdbcTemplate jdbc,
      ObjectMapper json,
      VenueClock clock) {
    this.reports = reports;
    this.permissions = permissions;
    this.jdbc = jdbc;
    this.json = json;
    this.clock = clock;
  }

  public record DraftRequest(LocalDate from, int weeks) {}

  public record Snapshot(
      UUID id,
      WeeklyReport report,
      String definitionVersion,
      String calculationVersion,
      String workbookSha256) {}

  public record IssueRequest(UUID draftId, UUID priorIssueId, String correctionReason) {}

  public record Issued(
      UUID id,
      UUID draftId,
      UUID priorIssueId,
      String correctionReason,
      Instant issuedAt,
      String issuedBy,
      Snapshot snapshot) {}

  public record IssueSummary(
      UUID id,
      UUID draftId,
      UUID priorIssueId,
      String correctionReason,
      Instant issuedAt,
      String issuedBy,
      LocalDate from,
      LocalDate to) {}

  public record History(List<IssueSummary> items, boolean hasMore) {}

  public record Workbook(String filename, String contentType, String base64, String sha256) {}

  private record Stored(Snapshot snapshot, List<String> resources, byte[] workbook) {}

  @Transactional(isolation = org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
  public Snapshot prepare(UserRole role, String actor, DraftRequest request) {
    requireWrite(role);
    if (request == null) throw new IllegalArgumentException("Report range is required");
    var observed = permissions.observe(() -> reports.report(role, request.from(), request.weeks()));
    WeeklyReport report = observed.value();
    var resources =
        observed.checks().stream()
            .filter(c -> c.action() == PermissionAction.READ)
            .map(c -> c.resource().value())
            .distinct()
            .sorted()
            .toList();
    byte[] workbook = WeeklyReportWorkbook.render(report);
    String digest = sha256(workbook);
    UUID id = UUID.randomUUID();
    jdbc.update(
        """
        INSERT INTO weekly_report_snapshot(id,report_from,report_to,generated_at,
          definition_version,calculation_version,report_json,required_resources,
          workbook_bytes,workbook_sha256,created_by)
        VALUES(?,?,?,?,?,?,?,?,?,?,?)
        """,
        id,
        report.from(),
        report.to(),
        java.sql.Timestamp.from(report.generatedAt()),
        DEFINITION_VERSION,
        CALCULATION_VERSION,
        write(report),
        write(resources),
        workbook,
        digest,
        actor);
    return new Snapshot(id, report, DEFINITION_VERSION, CALCULATION_VERSION, digest);
  }

  @Transactional(readOnly = true)
  public Snapshot draft(UserRole role, UUID id) {
    return authorized(role, id).snapshot();
  }

  @Transactional(readOnly = true)
  public Workbook draftWorkbook(UserRole role, UUID id) {
    return workbook(authorized(role, id));
  }

  @Transactional
  public Issued issue(UserRole role, String actor, IssueRequest request) {
    requireWrite(role);
    if (request == null || request.draftId() == null)
      throw new IllegalArgumentException("Prepared report is required");
    Stored draft = authorized(role, request.draftId());
    var report = draft.snapshot().report();
    jdbc.queryForObject(
        "SELECT count(*) FROM pg_advisory_xact_lock(hashtextextended(?, 0))",
        Integer.class,
        "weekly-report-issue:" + report.from() + ":" + report.to());
    String reason = request.correctionReason() == null ? null : request.correctionReason().strip();
    if (request.priorIssueId() == null) {
      if (reason != null && !reason.isEmpty())
        throw new IllegalArgumentException("A correction reason requires a prior issue");
      reason = null;
    } else if (reason == null || reason.isEmpty() || reason.length() > 2000) {
      throw new IllegalArgumentException("Corrections require a reason of 1–2000 characters");
    }
    var existing =
        jdbc.query(
            "SELECT id FROM weekly_report_issue WHERE draft_id=?",
            (rs, row) -> rs.getObject(1, UUID.class),
            request.draftId());
    if (!existing.isEmpty())
      return sameIssue(role, existing.getFirst(), request.priorIssueId(), reason);
    if (request.priorIssueId() == null
        && Boolean.TRUE.equals(
            jdbc.queryForObject(
                """
                SELECT EXISTS(SELECT 1 FROM weekly_report_issue i
                JOIN weekly_report_snapshot s ON s.id=i.draft_id
                WHERE s.report_from=? AND s.report_to=?)
                """,
                Boolean.class,
                report.from(),
                report.to())))
      throw conflict(
          "This report period is already issued; reopen history and prepare a linked correction");
    if (request.priorIssueId() != null) {
      Issued prior = issued(role, request.priorIssueId());
      if (!prior.snapshot().report().from().equals(draft.snapshot().report().from())
          || !prior.snapshot().report().to().equals(draft.snapshot().report().to()))
        throw new IllegalArgumentException("A correction must have the same report range");
    }
    UUID id = UUID.randomUUID();
    int inserted =
        jdbc.update(
            """
        INSERT INTO weekly_report_issue(id,draft_id,prior_issue_id,correction_reason,issued_at,issued_by)
        VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING
        """,
            id,
            request.draftId(),
            request.priorIssueId(),
            reason,
            java.sql.Timestamp.from(clock.clock().instant()),
            actor);
    if (inserted == 0) {
      var duplicates =
          jdbc.query(
              "SELECT id FROM weekly_report_issue WHERE draft_id=?",
              (rs, row) -> rs.getObject(1, UUID.class),
              request.draftId());
      if (duplicates.isEmpty())
        throw conflict("The prior report already has a correction; reopen history");
      return sameIssue(role, duplicates.getFirst(), request.priorIssueId(), reason);
    }
    return issued(role, id);
  }

  private Issued sameIssue(UserRole role, UUID id, UUID prior, String reason) {
    Issued existing = issued(role, id);
    if (!Objects.equals(existing.priorIssueId(), prior)
        || !Objects.equals(existing.correctionReason(), reason))
      throw conflict("This prepared report was already issued with different correction details");
    return existing;
  }

  @Transactional(readOnly = true)
  public Issued issued(UserRole role, UUID id) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    var records =
        jdbc.query(
            "SELECT * FROM weekly_report_issue WHERE id=?",
            (rs, row) ->
                new Issued(
                    rs.getObject("id", UUID.class),
                    rs.getObject("draft_id", UUID.class),
                    rs.getObject("prior_issue_id", UUID.class),
                    rs.getString("correction_reason"),
                    rs.getTimestamp("issued_at").toInstant(),
                    rs.getString("issued_by"),
                    null),
            id);
    if (records.isEmpty()) throw notFound();
    var issue = records.getFirst();
    return new Issued(
        issue.id(),
        issue.draftId(),
        issue.priorIssueId(),
        issue.correctionReason(),
        issue.issuedAt(),
        issue.issuedBy(),
        authorized(role, issue.draftId()).snapshot());
  }

  @Transactional(readOnly = true)
  public Workbook issuedWorkbook(UserRole role, UUID id) {
    return draftWorkbook(role, issued(role, id).draftId());
  }

  @Transactional(readOnly = true)
  public History history(UserRole role, LocalDate from, int weeks, int offset) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    if (from == null
        || from.getDayOfWeek() != DayOfWeek.MONDAY
        || weeks < 1
        || weeks > 13
        || from.getYear() < 2000
        || from.getYear() > 2100
        || offset < 0
        || offset > 1000000)
      throw new IllegalArgumentException(
          "Select a Monday, 1–13 weeks and an offset from 0 to 1000000");
    var items =
        jdbc.query(
            """
        SELECT i.*, s.report_from, s.report_to, s.required_resources
        FROM weekly_report_issue i JOIN weekly_report_snapshot s ON s.id=i.draft_id
        WHERE s.report_from=? AND s.report_to=?
        ORDER BY i.issued_at DESC,i.id DESC LIMIT 26 OFFSET ?
        """,
            (rs, row) -> {
              requireResources(role, readResources(rs.getString("required_resources")));
              return new IssueSummary(
                  rs.getObject("id", UUID.class),
                  rs.getObject("draft_id", UUID.class),
                  rs.getObject("prior_issue_id", UUID.class),
                  rs.getString("correction_reason"),
                  rs.getTimestamp("issued_at").toInstant(),
                  rs.getString("issued_by"),
                  rs.getDate("report_from").toLocalDate(),
                  rs.getDate("report_to").toLocalDate());
            },
            from,
            from.plusWeeks(weeks).minusDays(1),
            offset);
    return new History(
        List.copyOf(items.subList(0, Math.min(25, items.size()))), items.size() > 25);
  }

  private Stored authorized(UserRole role, UUID id) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    var grants =
        jdbc.query(
            "SELECT required_resources FROM weekly_report_snapshot WHERE id=?",
            (rs, row) -> readResources(rs.getString("required_resources")),
            id);
    if (grants.isEmpty()) throw notFound();
    requireResources(role, grants.getFirst());
    return jdbc.query("SELECT * FROM weekly_report_snapshot WHERE id=?", this::stored, id)
        .getFirst();
  }

  private Stored stored(ResultSet rs, int row) throws SQLException {
    try {
      return new Stored(
          new Snapshot(
              rs.getObject("id", UUID.class),
              json.readValue(rs.getString("report_json"), WeeklyReport.class),
              rs.getString("definition_version"),
              rs.getString("calculation_version"),
              rs.getString("workbook_sha256")),
          readResources(rs.getString("required_resources")),
          rs.getBytes("workbook_bytes"));
    } catch (java.io.IOException failure) {
      throw new IllegalStateException("Retained report could not be read", failure);
    }
  }

  private List<String> readResources(String value) {
    try {
      return json.readValue(value, new TypeReference<List<String>>() {});
    } catch (java.io.IOException failure) {
      throw new IllegalStateException("Retained permissions could not be read", failure);
    }
  }

  private void requireResources(UserRole role, List<String> resources) {
    for (String resource : resources)
      permissions.require(role, new ResourceKey(resource), PermissionAction.READ);
  }

  private void requireWrite(UserRole role) {
    permissions.require(role, RESOURCE, PermissionAction.READ);
    permissions.require(role, RESOURCE, PermissionAction.WRITE);
  }

  private Workbook workbook(Stored stored) {
    var report = stored.snapshot().report();
    return new Workbook(
        "Goldys-weekly-" + report.from() + "-to-" + report.to() + ".xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        Base64.getEncoder().encodeToString(stored.workbook()),
        stored.snapshot().workbookSha256());
  }

  private String write(Object value) {
    try {
      return json.writeValueAsString(value);
    } catch (java.io.IOException failure) {
      throw new IllegalStateException("Report could not be retained", failure);
    }
  }

  static String sha256(byte[] bytes) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
    } catch (java.security.NoSuchAlgorithmException impossible) {
      throw new IllegalStateException(impossible);
    }
  }

  private static ResponseStatusException notFound() {
    return new ResponseStatusException(HttpStatus.NOT_FOUND, "Retained report not found");
  }

  private static ResponseStatusException conflict(String message) {
    return new ResponseStatusException(HttpStatus.CONFLICT, message);
  }
}
