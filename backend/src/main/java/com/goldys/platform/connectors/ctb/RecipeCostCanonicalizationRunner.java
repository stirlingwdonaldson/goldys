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
@ConditionalOnProperty(name = "app.recipe-cost-canonicalize", havingValue = "true")
public class RecipeCostCanonicalizationRunner implements ApplicationRunner {
  @Override
  public void run(ApplicationArguments args) {
    throw new ConnectorFetchException(
        "RECIPE_COST_REPLAY_WITHHELD",
        "app.recipe-cost-canonicalize is withheld: Recipe-cost replay requires reviewed durable observation receipts and ordering protection");
  }
}
