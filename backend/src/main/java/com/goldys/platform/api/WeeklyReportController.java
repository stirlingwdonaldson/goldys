package com.goldys.platform.api;

import com.goldys.platform.application.WeeklyReport;
import com.goldys.platform.application.WeeklyReportExport;
import com.goldys.platform.application.WeeklyReportService;
import com.goldys.platform.auth.AccountUserDetails;
import com.goldys.platform.auth.CurrentUserService;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reports/weekly")
public class WeeklyReportController {
  private final WeeklyReportService reports;
  private final com.goldys.platform.application.WeeklyReportIssuance issuance;
  private final CurrentUserService currentUser;
  private final com.goldys.platform.application.WeeklyReportTargets targets;
  private final WeeklyReportExport export;

  public WeeklyReportController(
      WeeklyReportService reports,
      CurrentUserService currentUser,
      com.goldys.platform.application.WeeklyReportTargets targets,
      com.goldys.platform.application.WeeklyReportIssuance issuance,
      WeeklyReportExport export) {
    this.reports = reports;
    this.currentUser = currentUser;
    this.targets = targets;
    this.issuance = issuance;
    this.export = export;
  }

  @GetMapping("/targets")
  java.util.List<com.goldys.platform.application.WeeklyReportTargets.Target> targets(
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate week,
      @AuthenticationPrincipal AccountUserDetails user) {
    return targets.get(currentUser.roleOf(user), week);
  }

  @PutMapping("/targets")
  java.util.List<com.goldys.platform.application.WeeklyReportTargets.Target> saveTargets(
      @RequestBody com.goldys.platform.application.WeeklyReportTargets.Edit edit,
      @AuthenticationPrincipal AccountUserDetails user) {
    return targets.save(currentUser.roleOf(user), user.getUsername(), edit);
  }

  @GetMapping
  WeeklyReport report(
      @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam(defaultValue = "4") int weeks,
      @AuthenticationPrincipal AccountUserDetails user) {
    return reports.cachedReport(currentUser.roleOf(user), from, weeks);
  }

  @GetMapping("/workbook")
  WeeklyReportExport.Download workbook(
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam(defaultValue = "1") int weeks,
      @AuthenticationPrincipal AccountUserDetails user) {
    return export.download(currentUser.roleOf(user), from, weeks);
  }

  @PostMapping("/drafts")
  com.goldys.platform.application.WeeklyReportIssuance.Snapshot prepare(
      @RequestBody com.goldys.platform.application.WeeklyReportIssuance.DraftRequest request,
      @AuthenticationPrincipal AccountUserDetails user) {
    return issuance.prepare(currentUser.roleOf(user), user.getUsername(), request);
  }

  @GetMapping("/drafts/{id}")
  com.goldys.platform.application.WeeklyReportIssuance.Snapshot draft(
      @PathVariable java.util.UUID id, @AuthenticationPrincipal AccountUserDetails user) {
    return issuance.draft(currentUser.roleOf(user), id);
  }

  @GetMapping("/drafts/{id}/workbook")
  com.goldys.platform.application.WeeklyReportIssuance.Workbook draftWorkbook(
      @PathVariable java.util.UUID id, @AuthenticationPrincipal AccountUserDetails user) {
    return issuance.draftWorkbook(currentUser.roleOf(user), id);
  }

  @PostMapping("/issued")
  com.goldys.platform.application.WeeklyReportIssuance.Issued issue(
      @RequestBody com.goldys.platform.application.WeeklyReportIssuance.IssueRequest request,
      @AuthenticationPrincipal AccountUserDetails user) {
    return issuance.issue(currentUser.roleOf(user), user.getUsername(), request);
  }

  @GetMapping("/issued")
  com.goldys.platform.application.WeeklyReportIssuance.History history(
      @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
      @RequestParam(defaultValue = "4") int weeks,
      @RequestParam(defaultValue = "0") int offset,
      @AuthenticationPrincipal AccountUserDetails user) {
    return issuance.history(currentUser.roleOf(user), from, weeks, offset);
  }

  @GetMapping("/issued/{id}")
  com.goldys.platform.application.WeeklyReportIssuance.Issued issued(
      @PathVariable java.util.UUID id, @AuthenticationPrincipal AccountUserDetails user) {
    return issuance.issued(currentUser.roleOf(user), id);
  }

  @GetMapping("/issued/{id}/workbook")
  com.goldys.platform.application.WeeklyReportIssuance.Workbook issuedWorkbook(
      @PathVariable java.util.UUID id, @AuthenticationPrincipal AccountUserDetails user) {
    return issuance.issuedWorkbook(currentUser.roleOf(user), id);
  }
}
