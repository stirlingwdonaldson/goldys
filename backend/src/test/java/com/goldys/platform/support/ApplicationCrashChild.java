package com.goldys.platform.support;

import com.goldys.platform.PlatformApplication;
import com.goldys.platform.application.PaymentReportingService;
import com.goldys.platform.auth.AccessDeniedException;
import com.goldys.platform.auth.DepartmentCode;
import com.goldys.platform.auth.SeniorityCode;
import com.goldys.platform.auth.UserRole;
import com.goldys.platform.canonical.CanonicalPaymentIngest;
import com.goldys.platform.canonical.PaymentInput;
import com.goldys.platform.ingestion.FetchMethod;
import com.goldys.platform.ingestion.IngestionService;
import com.goldys.platform.semantic.ProjectionPendingException;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import org.springframework.boot.SpringApplication;

public class ApplicationCrashChild {
  private static final LocalDate DAY = LocalDate.of(2026, 11, 6);
  private static final UserRole OWNER =
      new UserRole(new DepartmentCode("ALL"), new SeniorityCode("OWNER"));
  private static final UserRole STAFF =
      new UserRole(new DepartmentCode("FOH"), new SeniorityCode("STAFF"));

  public static void main(String[] arguments) throws Exception {
    try (var context = SpringApplication.run(PlatformApplication.class, arguments);
        var input = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8))) {
      System.out.println("CRASH_PROBE_READY");
      System.out.flush();
      String command;
      while ((command = input.readLine()) != null) {
        var reporting = context.getBean(PaymentReportingService.class);
        if (command.equals("WRITE")) {
          for (String amount : new String[] {"100", "20"}) {
            var raw =
                context
                    .getBean(IngestionService.class)
                    .ingestPush(
                        "LIGHTSPEED",
                        "isolated-jvm-crash",
                        FetchMethod.FILE_EXPORT,
                        "text/plain",
                        ("synthetic payment " + amount).getBytes(StandardCharsets.UTF_8),
                        "UTF-8",
                        "isolated-jvm-crash");
            context
                .getBean(CanonicalPaymentIngest.class)
                .record(
                    new PaymentInput(
                        "LIGHTSPEED",
                        DAY,
                        "isolated-crash-sale-" + amount,
                        "CASH",
                        "Cash",
                        "4",
                        null,
                        null,
                        new BigDecimal(amount),
                        BigDecimal.ZERO,
                        new BigDecimal(amount),
                        BigDecimal.ZERO,
                        1,
                        0,
                        "Reconciled",
                        null,
                        null,
                        null,
                        null,
                        "96181",
                        null,
                        raw));
          }
          try {
            reporting.dailyMix(OWNER, DAY, DAY);
            throw new IllegalStateException("Pending publication was served as ready");
          } catch (ProjectionPendingException expected) {
            System.out.println("CRASH_PROBE_COMMITTED_AND_HELD");
          }
        } else if (command.equals("REPORT")) {
          var rows = reporting.dailyMix(OWNER, DAY, DAY);
          if (rows.size() != 1 || rows.getFirst().amount().compareTo(new BigDecimal("120")) != 0)
            throw new IllegalStateException("Recovered authorized payment differs");
          try {
            reporting.dailyMix(STAFF, DAY, DAY);
            throw new IllegalStateException("Staff unexpectedly received payment access");
          } catch (AccessDeniedException expected) {
            System.out.println("CRASH_PROBE_AUTHORIZED_120_AND_STAFF_DENIED");
          }
        } else {
          throw new IllegalArgumentException("Unknown isolated crash probe command");
        }
        System.out.flush();
      }
    }
  }
}
