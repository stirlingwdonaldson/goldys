package com.goldys.platform.semantic;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record DataCompleteness(
    LocalDate from,
    LocalDate to,
    String timezone,
    Instant generatedAt,
    List<SourceFreshness> sources,
    List<SourceDay> days,
    List<SalesAgreementDay> salesAgreement) {

  public enum DayStatus {
    COMPLETE,
    EMPTY,
    NEEDS_REVIEW,
    FAILED,
    MISSING,
    IN_PROGRESS,
    NOT_EXPECTED
  }

  public record SourceFreshness(
      String source,
      Instant lastRunAt,
      Instant lastSuccessAt,
      long expectedEveryMinutes,
      boolean stale,
      boolean signInNeeded,
      LocalDate capturedThrough) {}

  public record SourceDay(
      String source,
      LocalDate date,
      DayStatus status,
      String reason,
      long runs,
      long landed,
      List<DatasetDay> published,
      List<Issue> held,
      List<Issue> failed,
      long recoveredFailures) {}

  public record DatasetDay(String dataset, long records, boolean expected, boolean missing) {}

  public record Issue(
      String type, String failureClass, String connectorName, long runs, UUID latestRunId) {}

  public record SalesAgreementDay(
      LocalDate date,
      BigDecimal lightspeed,
      String lightspeedBasis,
      BigDecimal ctb,
      BigDecimal difference,
      BigDecimal tolerance,
      boolean conflict) {}
}
