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

  public static com.goldys.platform.ingestion.port.SourceConnector saleRecipeConnector(
      String mode, com.goldys.platform.canonical.SaleRecipeLinkIngest ingest) {
    var client = CtbConnectorTest.emptyClient();
    org.mockito.Mockito.when(
            client.searchDistinctSaleItemsForLinking(
                org.mockito.ArgumentMatchers.anyInt(), org.mockito.ArgumentMatchers.anyInt()))
        .thenAnswer(
            call -> {
              int start = call.getArgument(0);
              int count = mode.equals("valid") ? 1 : start == 0 ? 200 : 1;
              if (mode.equals("short")) count = 199;
              String rows =
                  java.util.stream.IntStream.range(0, count)
                      .mapToObj(
                          i ->
                              "{\"saleItemRecipeId\":"
                                  + (1700000 + start + i)
                                  + ",\"recipeId\":"
                                  + (mode.equals("valid") ? 627 : 628)
                                  + "}")
                      .collect(java.util.stream.Collectors.joining(","));
              int total = mode.equals("valid") ? 1 : start == 0 ? 201 : 202;
              return new CtbClient.CtbPage("{\"data\":[" + rows + "]}", total);
            });
    return CtbConnectorTest.connector(
        client,
        new CtbRevenueParser(
            com.goldys.platform.config.VenueClock.system(
                java.time.ZoneId.of("Australia/Melbourne"))),
        new CtbSaleItemParser(),
        new CtbSaleRecipeLinkParser(),
        ingest);
  }

  public static com.goldys.platform.ingestion.port.SourceConnector observedLinkConnector(
      byte[] firstPage, String mode, com.goldys.platform.canonical.SaleRecipeLinkIngest ingest) {
    var client = CtbConnectorTest.emptyClient();
    org.mockito.Mockito.when(
            client.searchDistinctSaleItemsForLinking(
                org.mockito.ArgumentMatchers.anyInt(), org.mockito.ArgumentMatchers.anyInt()))
        .thenAnswer(
            call -> {
              int start = call.getArgument(0);
              if (start == 0)
                return new CtbClient.CtbPage(
                    new String(firstPage, java.nio.charset.StandardCharsets.UTF_8), 201);
              String row =
                  switch (mode) {
                    case "duplicate" ->
                        "{\"saleItemRecipeId\":-199,\"recipeId\":-1,\"isRecipeActive\":false}";
                    case "unlinked" ->
                        "{\"saleItemRecipeId\":-201,\"recipeId\":-1,\"isRecipeActive\":false}";
                    default ->
                        "{\"saleItemRecipeId\":1800999,\"recipeId\":627,\"isRecipeActive\":true}";
                  };
              if (mode.equals("short")) row = "";
              return new CtbClient.CtbPage(
                  "{\"data\":[" + row + "]}", mode.equals("changed") ? 202 : 201);
            });
    return CtbConnectorTest.connector(
        client,
        new CtbRevenueParser(
            com.goldys.platform.config.VenueClock.system(
                java.time.ZoneId.of("Australia/Melbourne"))),
        new CtbSaleItemParser(),
        new CtbSaleRecipeLinkParser(),
        ingest);
  }

  public static ConnectorFetchException aggregate(
      boolean detail, Map<String, ConnectorFetchException> failures) {
    return detail
        ? CtbDetailBackfillConnector.aggregate(failures)
        : CtbConnector.aggregate(failures);
  }
}
