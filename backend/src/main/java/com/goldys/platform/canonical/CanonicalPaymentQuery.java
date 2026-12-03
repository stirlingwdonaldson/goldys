package com.goldys.platform.canonical;

import com.goldys.platform.semantic.DataPage;
import com.goldys.platform.semantic.PaymentRow;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;

@Service
public class CanonicalPaymentQuery {
  @jakarta.persistence.PersistenceContext private jakarta.persistence.EntityManager entityManager;

  private static final int MAX_PAGE_SIZE = 200;

  private final CanonicalPaymentRepository repository;

  public CanonicalPaymentQuery(CanonicalPaymentRepository repository) {
    this.repository = repository;
  }

  public List<PaymentView> currentPayments() {
    return repository.findAllCurrent().stream().map(this::toView).toList();
  }

  public List<PaymentView> currentPaymentsForDates(Collection<LocalDate> dates) {
    return repository.findCurrentByTradingDateIn(dates).stream().map(this::toView).toList();
  }

  public List<PaymentDailyTotal> dailyTotals(LocalDate from, LocalDate to) {
    Map<LocalDate, MutableDailyTotal> byDate = new LinkedHashMap<>();
    for (CanonicalPayment p : repository.findCurrentByTradingDateBetween(from, to)) {
      byDate
          .computeIfAbsent(p.tradingDate(), d -> new MutableDailyTotal(p.rawRecordId()))
          .add(p.amount());
    }
    return byDate.entrySet().stream()
        .map(e -> new PaymentDailyTotal(e.getKey(), e.getValue().total, e.getValue().rawRecordId))
        .sorted(Comparator.comparing(PaymentDailyTotal::tradingDate))
        .toList();
  }

  public record PaymentDailyTotal(
      LocalDate tradingDate, BigDecimal totalAmount, UUID rawRecordId) {}

  private static final class MutableDailyTotal {
    final UUID rawRecordId;
    BigDecimal total = BigDecimal.ZERO;

    MutableDailyTotal(UUID rawRecordId) {
      this.rawRecordId = rawRecordId;
    }

    void add(BigDecimal amount) {
      if (amount != null) {
        total = total.add(amount);
      }
    }
  }

  public DataPage<PaymentRow> page(
      String paymentType, String saleNumber, LocalDate from, LocalDate to, int page, int size) {
    int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
    var result =
        repository.findCurrent(
            from, to, paymentType, saleNumber, PageRequest.of(Math.max(page, 0), safeSize));
    return new DataPage<>(
        result.getContent().stream().map(this::toRow).toList(),
        result.getTotalElements(),
        Math.max(page, 0),
        safeSize);
  }

  public DataPage<PaymentRow> page(
      String paymentType,
      String saleNumber,
      LocalDate from,
      LocalDate to,
      int page,
      int size,
      com.goldys.platform.semantic.RecordSort sort) {
    int safeSize = Math.clamp(size, 1, MAX_PAGE_SIZE);
    int safePage = Math.max(page, 0);
    var fields =
        java.util.Map.ofEntries(
            java.util.Map.entry("tradingDate", "p.tradingDate"),
            java.util.Map.entry("saleNumber", "p.saleNumber"),
            java.util.Map.entry("paymentTypeName", "p.paymentTypeName"),
            java.util.Map.entry("lspayPaymentMode", "p.lspayPaymentMode"),
            java.util.Map.entry("reconciled", "p.reconciled"),
            java.util.Map.entry("registerName", "p.registerName"),
            java.util.Map.entry("staffName", "p.staffName"),
            java.util.Map.entry("amount", "p.amount"),
            java.util.Map.entry("tip", "p.tip"),
            java.util.Map.entry("surcharge", "p.surcharge"),
            java.util.Map.entry("tendered", "p.tendered"),
            java.util.Map.entry("paymentCount", "p.paymentCount"));
    String where =
        " where p.supersededAt is null and p.tradingDate >= :from and p.tradingDate <= :to and (:saleNumber is null or p.saleNumber = :saleNumber) and (:paymentType is null or p.paymentTypeName = :paymentType)";
    var query =
        entityManager.createQuery(
            "select p from CanonicalPayment p"
                + where
                + " order by "
                + sort.orderBy(fields, "p.id asc"),
            CanonicalPayment.class);
    var count =
        entityManager.createQuery("select count(p) from CanonicalPayment p" + where, Long.class);
    query.setParameter("from", from).setParameter("to", to).setParameter("saleNumber", saleNumber);
    query.setParameter("paymentType", paymentType);
    count.setParameter("from", from).setParameter("to", to).setParameter("saleNumber", saleNumber);
    count.setParameter("paymentType", paymentType);
    var rows =
        query
            .setFirstResult(Math.toIntExact((long) safePage * safeSize))
            .setMaxResults(safeSize)
            .getResultList();
    return new DataPage<>(
        rows.stream().map(this::toRow).toList(), count.getSingleResult(), safePage, safeSize);
  }

  private PaymentView toView(CanonicalPayment p) {
    return new PaymentView(
        p.tradingDate(), p.paymentTypeName(), p.amount(), p.tip(), p.paymentCount());
  }

  private PaymentRow toRow(CanonicalPayment p) {
    return new PaymentRow(
        p.tradingDate(),
        p.saleNumber(),
        p.paymentTypeName(),
        p.paymentTypeCode(),
        p.paymentSourceType(),
        p.lspayPaymentMode(),
        p.clearingAccount(),
        p.amount(),
        p.tip(),
        p.tendered(),
        p.surcharge(),
        p.paymentCount(),
        p.tipCount(),
        p.reconciled(),
        p.registerCode(),
        p.registerName(),
        p.staffName(),
        p.staffCode(),
        p.siteId(),
        p.customerName());
  }
}
