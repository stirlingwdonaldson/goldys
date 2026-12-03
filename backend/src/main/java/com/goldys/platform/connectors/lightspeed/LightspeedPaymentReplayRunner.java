package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.ingestion.RawLedgerQuery;
import java.util.UUID;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "app.lightspeed-payments-replay", havingValue = "true")
public class LightspeedPaymentReplayRunner implements ApplicationRunner {
  private final RawLedgerQuery rawLedger;
  private final LightspeedPaymentIngestService payments;

  public LightspeedPaymentReplayRunner(
      RawLedgerQuery rawLedger, LightspeedPaymentIngestService payments) {
    this.rawLedger = rawLedger;
    this.payments = payments;
  }

  @Override
  public void run(ApplicationArguments args) {
    for (UUID id : rawLedger.rawRecordIdsForFetcher("lightspeed-payments")) {
      byte[] bytes = rawLedger.payloadBytes(id);
      if (bytes != null) {
        payments.backfill(new RawLedgerQuery.RawPayload(id, bytes));
      }
    }
  }
}
