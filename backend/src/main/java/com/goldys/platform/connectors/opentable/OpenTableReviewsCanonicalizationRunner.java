package com.goldys.platform.connectors.opentable;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "app.opentable-reviews-canonicalize", havingValue = "true")
public class OpenTableReviewsCanonicalizationRunner implements ApplicationRunner {
  @Override
  public void run(ApplicationArguments args) {
    throw new ConnectorFetchException(
        "OPENTABLE_REVIEW_REPLAY_WITHHELD",
        "app.opentable-reviews-canonicalize is withheld: Review replay requires reviewed format eligibility, durable observation receipts and ordering protection");
  }
}
