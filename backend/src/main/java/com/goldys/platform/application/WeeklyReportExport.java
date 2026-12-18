package com.goldys.platform.application;

import com.goldys.platform.auth.UserRole;
import com.goldys.platform.config.VenueClock;
import java.time.LocalDate;
import java.util.Base64;
import org.springframework.stereotype.Service;

@Service
public class WeeklyReportExport {
  private final WeeklyReportService reports;
  private final VenueClock clock;

  public WeeklyReportExport(WeeklyReportService reports, VenueClock clock) {
    this.reports = reports;
    this.clock = clock;
  }

  public record Download(String filename, String contentType, String base64) {}

  public Download download(UserRole role, LocalDate from, int weeks) {
    if (from == null) throw new IllegalArgumentException("Select the Monday the report starts on");
    WeeklyReport report = reports.report(role, from, weeks);
    LocalDate today = clock.today();
    byte[] workbook = WeeklyReportWorkbook.render(report, today);
    String suffix = WeeklyReportWorkbook.weekToDate(report, today) ? "-Week-to-date" : "";
    return new Download(
        "Goldys-weekly-" + report.from() + "-to-" + report.to() + suffix + ".xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        Base64.getEncoder().encodeToString(workbook));
  }
}
