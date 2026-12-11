package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.ingestion.IngestionDayActivity.Activity;
import com.goldys.platform.ingestion.IngestionDayActivity.ConnectorRuns;
import com.goldys.platform.ingestion.IngestionDayActivity.Flag;
import com.goldys.platform.reconciliation.DataCompletenessAssembly.Published;
import com.goldys.platform.reconciliation.DataCompletenessAssembly.SalesTotal;
import com.goldys.platform.semantic.DataCompleteness;
import com.goldys.platform.semantic.DataCompleteness.DayStatus;
import com.goldys.platform.semantic.DataCompleteness.SourceDay;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class DataCompletenessAssemblyTest {
  private static final ZoneId ZONE = ZoneId.of("Australia/Melbourne");
  private static final LocalDate D1 = LocalDate.of(2026, 12, 1);
  private static final LocalDate D2 = LocalDate.of(2026, 12, 2);
  private static final LocalDate D3 = LocalDate.of(2026, 12, 3);
  private static final LocalDate TODAY = LocalDate.of(2026, 12, 4);
  private static final Instant NOW = TODAY.atTime(10, 0).atZone(ZONE).toInstant();

  @Test
  void openFailureOutranksMissingAndHeldAndAClosedFailureCountsAsRecovered() {
    var result =
        assemble(
            List.of(
                new Published("LIGHTSPEED", "daily-sales", D1, 1),
                new Published("LIGHTSPEED", "payments", D1, 10),
                new Published("LIGHTSPEED", "sale-items", D1, 20)),
            List.of(
                flag("LIGHTSPEED", D1, "SOURCE_COVERAGE_UNVERIFIED", "NEEDS_REVIEW", false),
                flag("LIGHTSPEED", D2, "RECEIPT_EVIDENCE_UNVERIFIED", "FALSE_FLAG", false),
                flag("LIGHTSPEED", D1, "PROCESSING_CANONICALIZED_FAILED", "RECOVERABLE", true),
                flag("LIGHTSPEED", D2, "PROCESSING_PARSED_FAILED", "RECOVERABLE", false),
                flag("LIGHTSPEED", D2, "PROCESSING_CANONICALIZED_FAILED", "FALSE_FLAG", false)),
            List.of());
    SourceDay d1 = day(result, "LIGHTSPEED", D1);
    assertThat(d1.status()).isEqualTo(DayStatus.NEEDS_REVIEW);
    assertThat(d1.recoveredFailures()).isEqualTo(1);
    assertThat(d1.failed()).isEmpty();
    assertThat(d1.runs()).isEqualTo(2);
    assertThat(d1.landed()).isEqualTo(3);
    SourceDay d2 = day(result, "LIGHTSPEED", D2);
    assertThat(d2.status()).isEqualTo(DayStatus.FAILED);
    assertThat(d2.failed())
        .singleElement()
        .satisfies(i -> assertThat(i.type()).isEqualTo("PROCESSING_PARSED_FAILED"));
    assertThat(d2.held()).isEmpty();
    assertThat(day(result, "LIGHTSPEED", D3).status()).isEqualTo(DayStatus.MISSING);
    assertThat(day(result, "LIGHTSPEED", D3).published())
        .allSatisfy(d -> assertThat(d.missing()).isTrue());
    assertThat(day(result, "LIGHTSPEED", TODAY).status()).isEqualTo(DayStatus.IN_PROGRESS);
  }

  @Test
  void tandaCoverageStartsOnTheAgreedDayAndSparseDatasetsAreNeverMissing() {
    var early = LocalDate.of(2026, 11, 22);
    var result =
        DataCompletenessAssembly.assemble(
            early,
            LocalDate.of(2026, 11, 23),
            NOW,
            ZONE,
            List.of(new Published("CTB", "daily-sales", early, 1)),
            List.of(
                new Published("TANDA", "labour", LocalDate.of(2026, 11, 9), 0),
                new Published("CTB", "daily-sales", early, 0)),
            List.of(),
            List.of(),
            List.of(),
            List.of());
    assertThat(day(result, "TANDA", early).status()).isEqualTo(DayStatus.NOT_EXPECTED);
    assertThat(day(result, "TANDA", LocalDate.of(2026, 11, 23)).status())
        .isEqualTo(DayStatus.MISSING);
    assertThat(day(result, "CTB", early).status()).isEqualTo(DayStatus.COMPLETE);
    assertThat(day(result, "CTB", early).published())
        .filteredOn(d -> d.dataset().equals("invoices"))
        .singleElement()
        .satisfies(d -> assertThat(d.expected()).isFalse());
  }

  @Test
  void openTableDaysAfterTheLastSuccessfulCaptureAreMissingAndSignInIsReported() {
    Instant lastSuccess = D1.atTime(6, 0).atZone(ZONE).toInstant();
    var runs =
        List.of(
            new ConnectorRuns("OPENTABLE", "opentable-api", NOW, lastSuccess, true),
            new ConnectorRuns("TANDA", "tanda-api", NOW, NOW.minusSeconds(3600), false));
    var result =
        DataCompletenessAssembly.assemble(
            D1,
            D3,
            NOW,
            ZONE,
            List.of(
                new Published("OPENTABLE", "reservations", D1, 0),
                new Published("OPENTABLE", "reservations", D2, 40)),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            runs);
    assertThat(day(result, "OPENTABLE", D1).status()).isEqualTo(DayStatus.EMPTY);
    SourceDay d2 = day(result, "OPENTABLE", D2);
    assertThat(d2.status()).isEqualTo(DayStatus.MISSING);
    assertThat(d2.reason()).contains("2026-12-01");
    var opentable = freshness(result, "OPENTABLE");
    assertThat(opentable.signInNeeded()).isTrue();
    assertThat(opentable.stale()).isTrue();
    assertThat(opentable.capturedThrough()).isEqualTo(D1);
    assertThat(freshness(result, "TANDA").stale()).isFalse();
    assertThat(freshness(result, "CTB").stale()).isTrue();
    assertThat(freshness(result, "CTB").lastSuccessAt()).isNull();
  }

  @Test
  void salesConflictUsesTheGreaterOfFiftyDollarsAndOnePercentOfLightspeed() {
    var sales =
        List.of(
            new SalesTotal(D1, "LIGHTSPEED", new BigDecimal("1000.00")),
            new SalesTotal(D1, "CTB", new BigDecimal("1050.00")),
            new SalesTotal(D2, "LIGHTSPEED", new BigDecimal("10000.00")),
            new SalesTotal(D2, "CTB", new BigDecimal("10100.01")),
            new SalesTotal(D3, "LIGHTSPEED_PAYMENTS", new BigDecimal("900.00")),
            new SalesTotal(TODAY, "CTB", new BigDecimal("10.00")));
    var days = DataCompletenessAssembly.agreement(D1, TODAY, sales);
    assertThat(days).hasSize(4);
    assertThat(days.get(0).conflict()).isFalse();
    assertThat(days.get(0).tolerance()).isEqualByComparingTo("50");
    assertThat(days.get(1).conflict()).isTrue();
    assertThat(days.get(1).tolerance()).isEqualByComparingTo("100");
    assertThat(days.get(2).lightspeedBasis()).isEqualTo("LIGHTSPEED_PAYMENTS");
    assertThat(days.get(2).ctb()).isNull();
    assertThat(days.get(2).difference()).isNull();
    assertThat(days.get(2).conflict()).isFalse();
    assertThat(days.get(3).lightspeed()).isNull();
    assertThat(days.get(3).tolerance()).isNull();
    assertThat(days.get(3).conflict()).isFalse();
  }

  private static DataCompleteness assemble(
      List<Published> published, List<Flag> flags, List<ConnectorRuns> runs) {
    return DataCompletenessAssembly.assemble(
        D1,
        TODAY,
        NOW,
        ZONE,
        published,
        List.of(
            new Published("LIGHTSPEED", "daily-sales", D1, 0),
            new Published("LIGHTSPEED", "payments", D1, 0),
            new Published("LIGHTSPEED", "sale-items", D1, 0)),
        List.<SalesTotal>of(),
        List.of(new Activity("LIGHTSPEED", D1, 2, 3)),
        flags,
        runs);
  }

  private static Flag flag(
      String source, LocalDate day, String type, String failureClass, boolean closed) {
    return new Flag(source, day, "connector", type, failureClass, closed, 1, UUID.randomUUID());
  }

  private static SourceDay day(DataCompleteness result, String source, LocalDate date) {
    return result.days().stream()
        .filter(d -> d.source().equals(source) && d.date().equals(date))
        .findFirst()
        .orElseThrow();
  }

  private static DataCompleteness.SourceFreshness freshness(
      DataCompleteness result, String source) {
    return result.sources().stream()
        .filter(s -> s.source().equals(source))
        .findFirst()
        .orElseThrow();
  }
}
