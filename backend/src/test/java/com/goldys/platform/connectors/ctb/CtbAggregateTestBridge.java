package com.goldys.platform.connectors.ctb;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.util.Map;

public final class CtbAggregateTestBridge {
  private CtbAggregateTestBridge() {}

  public static com.goldys.platform.ingestion.port.SourceConnector multiDateConnector() {
    var client = CtbConnectorTest.emptyClient();
    org.mockito.Mockito.when(client.searchSaleItems("2026-09-01", "2026-09-01", 0, 200))
        .thenReturn(new CtbClient.CtbPage("PRIVATE_SOURCE_MARKER token=SECRET", 1));
    org.mockito.Mockito.when(client.searchSaleItems("2026-09-02", "2026-09-02", 0, 200))
        .thenThrow(new ConnectorFetchException("CONNECTOR_RATE_LIMITED", "token=SECRET"));
    return CtbConnectorTest.connector(
        client,
        new CtbRevenueParser(
            com.goldys.platform.config.VenueClock.system(
                java.time.ZoneId.of("Australia/Melbourne"))),
        new CtbSaleItemParser());
  }

  public static ConnectorFetchException aggregate(
      boolean detail, Map<String, ConnectorFetchException> failures) {
    return detail
        ? CtbDetailBackfillConnector.aggregate(failures)
        : CtbConnector.aggregate(failures);
  }
}
