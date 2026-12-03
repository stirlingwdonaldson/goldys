package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.CanonicalInvoiceLineIngest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "app.invoice-logical-id-backfill", havingValue = "true")
public class InvoiceLogicalIdBackfillRunner implements ApplicationRunner {
  private static final Logger log = LoggerFactory.getLogger(InvoiceLogicalIdBackfillRunner.class);

  private final CanonicalInvoiceLineIngest lineIngest;

  public InvoiceLogicalIdBackfillRunner(CanonicalInvoiceLineIngest lineIngest) {
    this.lineIngest = lineIngest;
  }

  @Override
  public void run(ApplicationArguments args) {
    int migrated = lineIngest.backfillInvoiceLogicalId();
    log.info("invoice_logical_id backfill re-keyed {} legacy line(s)", migrated);
  }
}
