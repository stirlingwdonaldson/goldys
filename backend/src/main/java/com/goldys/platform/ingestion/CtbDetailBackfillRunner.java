package com.goldys.platform.ingestion;

import com.goldys.platform.connectors.ctb.CtbClient;
import com.goldys.platform.connectors.ctb.CtbDetailBackfillConnector;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@ConditionalOnProperty(name = "app.ctb-detail-backfill", havingValue = "true")
public class CtbDetailBackfillRunner implements ApplicationRunner {
  private static final Logger log = LoggerFactory.getLogger(CtbDetailBackfillRunner.class);

  private final ConnectorRunner connectorRunner;
  private final Supplier<CtbDetailBackfillConnector> connectorFactory;

  @Autowired
  public CtbDetailBackfillRunner(
      ConnectorRunner connectorRunner,
      @Value("${ctb.base-url:https://web.cookingthebooks.com.au}") String baseUrl,
      @Value("${ctb.email:}") String email,
      @Value("${ctb.password:}") String password) {
    this(
        connectorRunner,
        () -> new CtbDetailBackfillConnector(new CtbClient(baseUrl), email, password));
  }

  CtbDetailBackfillRunner(
      ConnectorRunner connectorRunner, Supplier<CtbDetailBackfillConnector> connectorFactory) {
    this.connectorRunner = connectorRunner;
    this.connectorFactory = connectorFactory;
  }

  @Override
  public void run(ApplicationArguments args) {
    log.info("Starting one-off CTB detail backfill (connector ctb-detail-backfill)");
    connectorRunner.run(connectorFactory.get(), null);
  }
}
