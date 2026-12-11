package com.goldys.platform.canonical;

import com.goldys.platform.ingestion.PaymentImportIssues;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LightspeedDailySalesCorrection {
  static final String HEADLINE = "LIGHTSPEED";
  static final String DERIVED = "LIGHTSPEED_PAYMENTS";
  private static final BigDecimal GST_DIVISOR = new BigDecimal("11");
  private static final int MAX_DAYS = 400;
  private static final ZoneId VENUE_ZONE = ZoneId.of("Australia/Melbourne");

  private final CanonicalDailySalesRepository repository;
  private final CanonicalDailySalesService service;
  private final PaymentImportIssues paymentIssues;
  private final JdbcTemplate jdbc;
  private final DailySalesWriteLock writeLock;
  private final Clock clock = Clock.systemUTC();

  LightspeedDailySalesCorrection(
      CanonicalDailySalesRepository repository,
      CanonicalDailySalesService service,
      PaymentImportIssues paymentIssues,
      JdbcTemplate jdbc,
      DailySalesWriteLock writeLock) {
    this.repository = repository;
    this.service = service;
    this.paymentIssues = paymentIssues;
    this.jdbc = jdbc;
    this.writeLock = writeLock;
  }

  public record Retraction(UUID factId, LocalDate tradingDate, BigDecimal totalSales) {}

  public record Derivation(
      LocalDate tradingDate, BigDecimal previousTotal, BigDecimal totalSales, UUID rawRecordId) {}

  public record Plan(
      LocalDate from,
      LocalDate to,
      List<Retraction> retractions,
      List<Derivation> derivations,
      int unchangedDerivations,
      List<LocalDate> heldDates,
      boolean undatedPaymentIssues,
      List<LocalDate> datesWithoutLightspeed) {}

  @Transactional(readOnly = true)
  public Plan plan(LocalDate from, LocalDate to) {
    validate(from, to);
    return build(from, to);
  }

  @Transactional
  public Plan apply(LocalDate from, LocalDate to) {
    validate(from, to);
    writeLock.acquire();
    Plan plan = build(from, to);
    Instant now = clock.instant();
    for (Retraction r : plan.retractions()) {
      service.retract(r.factId(), r.tradingDate(), HEADLINE, now);
    }
    for (Derivation d : plan.derivations()) {
      service.record(derive(d));
    }
    return plan;
  }

  static DailySalesInput derive(Derivation d) {
    BigDecimal gst = d.totalSales().divide(GST_DIVISOR, 4, RoundingMode.HALF_UP);
    return new DailySalesInput(
        DERIVED,
        d.tradingDate(),
        d.totalSales(),
        gst,
        d.totalSales().subtract(gst),
        d.rawRecordId());
  }

  private void validate(LocalDate from, LocalDate to) {
    if (from == null || to == null || from.isAfter(to))
      throw new IllegalArgumentException("Invalid daily-sales correction range");
    if (!to.isBefore(LocalDate.now(clock.withZone(VENUE_ZONE))))
      throw new IllegalArgumentException("Daily-sales correction must end before today");
    if (from.plusDays(MAX_DAYS).isBefore(to))
      throw new IllegalArgumentException("Daily-sales correction range is limited to 400 days");
  }

  private Plan build(LocalDate from, LocalDate to) {
    List<CanonicalDailySales> current = repository.findCurrentBetween(from, to);
    Set<UUID> legacy = new HashSet<>(legacyHeadlineFacts(from, to));
    Set<LocalDate> headlineDates = new HashSet<>();
    Map<LocalDate, CanonicalDailySales> derivedByDate = new HashMap<>();
    List<Retraction> retractions = new ArrayList<>();
    for (CanonicalDailySales fact : current) {
      if (HEADLINE.equals(fact.sourceSystem())) {
        if (legacy.contains(fact.id())) {
          retractions.add(new Retraction(fact.id(), fact.tradingDate(), fact.totalSales()));
        } else {
          headlineDates.add(fact.tradingDate());
        }
      } else if (DERIVED.equals(fact.sourceSystem())) {
        derivedByDate.put(fact.tradingDate(), fact);
      }
    }
    PaymentImportIssues.Coverage issues = paymentIssues.coverage(from, to);
    Set<LocalDate> held = new HashSet<>(issues.affectedDates());
    Map<LocalDate, PaymentDay> payments = paymentDays(from, to);

    List<Derivation> derivations = new ArrayList<>();
    List<LocalDate> heldDates = new ArrayList<>();
    List<LocalDate> without = new ArrayList<>();
    int unchanged = 0;
    for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
      if (headlineDates.contains(d)) continue;
      PaymentDay day = payments.get(d);
      if (held.contains(d) || (day != null && day.total() == null)) {
        heldDates.add(d);
        continue;
      }
      if (day == null) {
        without.add(d);
        continue;
      }
      CanonicalDailySales previous = derivedByDate.get(d);
      Derivation derivation =
          new Derivation(
              d, previous == null ? null : previous.totalSales(), day.total(), day.rawRecordId());
      if (previous != null && previous.sameFact(derive(derivation))) {
        unchanged++;
      } else {
        derivations.add(derivation);
      }
    }
    retractions.sort(java.util.Comparator.comparing(Retraction::tradingDate));
    return new Plan(
        from,
        to,
        List.copyOf(retractions),
        List.copyOf(derivations),
        unchanged,
        List.copyOf(heldDates),
        issues.hasUndatedRows(),
        List.copyOf(without));
  }

  private List<UUID> legacyHeadlineFacts(LocalDate from, LocalDate to) {
    return jdbc.queryForList(
        """
        select d.id from canonical_daily_sales d join raw_record r on r.id = d.raw_record_id
        where d.superseded_at is null and d.source_system = 'LIGHTSPEED'
          and d.trading_date between ? and ? and r.fetcher_identity = 'lightspeed-insights'
          and position(convert_to('Reconciliation Date', 'UTF8') in r.payload_bytes) > 0
        """,
        UUID.class,
        from,
        to);
  }

  private record PaymentDay(BigDecimal total, UUID rawRecordId) {}

  private Map<LocalDate, PaymentDay> paymentDays(LocalDate from, LocalDate to) {
    Map<LocalDate, PaymentDay> out = new HashMap<>();
    jdbc.query(
        """
        select trading_date,
          case when count(amount) = count(*) then sum(amount) end as total,
          (array_agg(raw_record_id order by recorded_at desc, id))[1] as raw_record_id
        from canonical_payment
        where superseded_at is null and trading_date between ? and ?
        group by trading_date
        """,
        rs -> {
          out.put(
              rs.getObject("trading_date", LocalDate.class),
              new PaymentDay(rs.getBigDecimal("total"), rs.getObject("raw_record_id", UUID.class)));
        },
        from,
        to);
    return out;
  }
}
