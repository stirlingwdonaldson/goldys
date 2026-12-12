package com.goldys.platform.reconciliation;

import com.goldys.platform.ingestion.PaymentImportIssues;
import com.goldys.platform.semantic.PaymentImportQualification;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

@Service
public class ResolvedPaymentImportQualification implements PaymentImportQualification {
  private final PaymentImportIssues issues;

  public ResolvedPaymentImportQualification(PaymentImportIssues issues) {
    this.issues = issues;
  }

  @Override
  public Qualification qualification(LocalDate from, LocalDate to) {
    return describe(issues.coverage(from, to));
  }

  @Override
  public Qualification allHistory() {
    return describe(issues.coverageAll());
  }

  private static Qualification describe(PaymentImportIssues.Coverage coverage) {
    long rows = coverage.unresolvedRows();
    var notices =
        rows == 0
            ? List.<String>of()
            : List.of(
                "Incomplete payment subtotal: "
                    + rows
                    + (rows == 1
                        ? " payment import issue is awaiting recovery."
                        : " payment import issues are awaiting recovery.")
                    + " Displayed amounts, tips and counts include accepted rows only."
                    + (coverage.hasUndatedRows()
                        ? " Some import issues have no reliable date and may affect any selected period."
                        : " Affected dates: "
                            + coverage.affectedDates().stream()
                                .map(LocalDate::toString)
                                .collect(Collectors.joining(", "))
                            + "."));
    return new Qualification(
        coverage.unresolvedRows(),
        coverage.affectedDates(),
        coverage.hasUndatedRows(),
        notices,
        coverage.days().stream()
            .map(day -> new PaymentImportQualification.DayCount(day.date(), day.count()))
            .toList(),
        coverage.undatedRows());
  }
}
