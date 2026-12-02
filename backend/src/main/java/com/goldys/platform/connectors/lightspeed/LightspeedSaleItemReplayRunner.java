package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.ingestion.RawLedgerQuery;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

/** Rejects the unsafe legacy broad replay flag before scanning retained raw payloads. */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "app.lightspeed-sale-items-replay", havingValue = "true")
public class LightspeedSaleItemReplayRunner implements ApplicationRunner {

  public LightspeedSaleItemReplayRunner(
      RawLedgerQuery rawLedger, LightspeedSaleItemIngestService saleItems) {}

  @Override
  public void run(ApplicationArguments args) {
    throw new IllegalStateException(
        "app.lightspeed-sale-items-replay is withheld: use reviewed one-raw insert-only recovery instead");
  }
}
