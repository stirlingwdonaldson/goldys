package com.goldys.platform.connectors.ctb;

import com.goldys.platform.canonical.RecipeCostIngest;
import com.goldys.platform.canonical.RecipeCostInput;
import com.goldys.platform.ingestion.RawLedgerQuery;
import java.util.ArrayList;
import java.util.List;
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
@ConditionalOnProperty(name = "app.recipe-cost-canonicalize", havingValue = "true")
public class RecipeCostCanonicalizationRunner implements ApplicationRunner {
  private static final Logger log = LoggerFactory.getLogger(RecipeCostCanonicalizationRunner.class);

  private final RawLedgerQuery rawLedger;
  private final CtbRecipeCostParser parser;
  private final RecipeCostIngest ingest;

  public RecipeCostCanonicalizationRunner(
      RawLedgerQuery rawLedger, CtbRecipeCostParser parser, RecipeCostIngest ingest) {
    this.rawLedger = rawLedger;
    this.parser = parser;
    this.ingest = ingest;
  }

  @Override
  public void run(ApplicationArguments args) {
    List<RecipeCostInput> all = new ArrayList<>();
    for (RawLedgerQuery.RawPayload payload :
        rawLedger.rawPayloadsForFetcher("CTB", "ctb-recipe-cost")) {
      all.addAll(parser.parse(payload.bytes(), payload.id()));
    }
    ingest.recordAll(all);
    log.info("CTB recipe-cost canonicalization replayed {} recipes", all.size());
  }
}
