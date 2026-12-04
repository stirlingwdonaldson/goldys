package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.canonical.CanonicalDailySalesIngest;
import com.goldys.platform.canonical.CanonicalPaymentQuery;
import com.goldys.platform.canonical.CanonicalPaymentQuery.PaymentDailyTotal;
import com.goldys.platform.canonical.DailySalesInput;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1)
@ConditionalOnProperty(name = "app.lightspeed-daily-sales-derivation", havingValue = "true")
public class LightspeedDailySalesDerivationRunner implements ApplicationRunner {
  static final String SOURCE = "LIGHTSPEED_PAYMENTS";
  private static final BigDecimal GST_DIVISOR = new BigDecimal("11");
  private static final LocalDate FROM = LocalDate.of(2026, 1, 1);
  private static final LocalDate TO = LocalDate.of(2026, 3, 31);

  private final CanonicalPaymentQuery payments;
  private final CanonicalDailySalesIngest dailySales;
  private final com.goldys.platform.ingestion.PaymentImportIssues issues;

  public LightspeedDailySalesDerivationRunner(
      CanonicalPaymentQuery payments,
      CanonicalDailySalesIngest dailySales,
      com.goldys.platform.ingestion.PaymentImportIssues issues) {
    this.payments = payments;
    this.dailySales = dailySales;
    this.issues = issues;
  }

  @Override
  public void run(ApplicationArguments args) {
    if (issues.coverage(FROM, TO).unresolvedRows() > 0)
      throw new IllegalStateException(
          "Payment import issues must be recovered before deriving daily sales");
    var totals = payments.dailyTotals(FROM, TO);

    if (issues.coverage(FROM, TO).unresolvedRows() > 0)
      throw new IllegalStateException(
          "Payment import issues must be recovered before deriving daily sales");
    for (PaymentDailyTotal total : totals) {
      dailySales.record(derive(total));
    }
  }

  static DailySalesInput derive(PaymentDailyTotal total) {
    BigDecimal gst = total.totalAmount().divide(GST_DIVISOR, 4, RoundingMode.HALF_UP);
    BigDecimal net = total.totalAmount().subtract(gst);
    return new DailySalesInput(
        SOURCE, total.tradingDate(), total.totalAmount(), gst, net, total.rawRecordId());
  }
}
