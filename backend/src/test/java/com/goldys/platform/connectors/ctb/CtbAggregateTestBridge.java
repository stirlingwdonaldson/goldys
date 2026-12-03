package com.goldys.platform.connectors.ctb;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.util.Map;

public final class CtbAggregateTestBridge {
  private CtbAggregateTestBridge() {}

  public static ConnectorFetchException aggregate(
      boolean detail, Map<String, ConnectorFetchException> failures) {
    return detail
        ? CtbDetailBackfillConnector.aggregate(failures)
        : CtbConnector.aggregate(failures);
  }
}
