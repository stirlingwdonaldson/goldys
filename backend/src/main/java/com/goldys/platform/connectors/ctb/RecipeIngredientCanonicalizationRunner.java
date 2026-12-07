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
@ConditionalOnProperty(name = "app.recipe-ingredients-canonicalize", havingValue = "true")
public class RecipeIngredientCanonicalizationRunner implements ApplicationRunner {
  @Override
  public void run(ApplicationArguments args) {
    throw new ConnectorFetchException(
        "RECIPE_INGREDIENT_REPLAY_WITHHELD",
        "app.recipe-ingredients-canonicalize is withheld: Recipe-ingredient replay requires reviewed durable observation receipts and ordering protection");
  }
}
