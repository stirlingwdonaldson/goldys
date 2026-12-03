package com.goldys.platform.connectors.ctb;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "app.stock-wastage-canonicalize", havingValue = "true")
public class StockWastageCanonicalizationRunner implements ApplicationRunner {
  @Override
  public void run(ApplicationArguments args) {
    throw new ConnectorFetchException(
        "INVENTORY_REPLAY_WITHHELD",
        "Individual-page inventory replay is withheld; reviewed recovery must reconstruct complete parent captures before publication");
  }
}
