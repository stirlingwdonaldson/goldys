package com.goldys.platform.connectors.lightspeed;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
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
  @Override
  public void run(ApplicationArguments args) {
    throw new ConnectorFetchException(
        "PAYMENT_REPLAY_WITHHELD",
        "Broad payment history replay is withheld pending a safe recovery contract");
  }
}
