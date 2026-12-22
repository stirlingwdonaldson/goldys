package com.goldys.platform.connectors.ctb;

import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.port.IngestionSink;
import com.goldys.platform.ingestion.port.SourceConnector;

public class CtbStocktakeConnector implements SourceConnector {
  static final int RECENT_DAYS = 7;

  private final CtbClient client;
  private final String email;
  private final String password;
  private final CtbStocktakeRefresh stocktakes;
  private final VenueClock venueClock;

  CtbStocktakeConnector(
      CtbClient client,
      String email,
      String password,
      CtbStocktakeRefresh stocktakes,
      VenueClock venueClock) {
    this.client = client;
    this.email = email;
    this.password = password;
    this.stocktakes = stocktakes;
    this.venueClock = venueClock;
  }

  @Override
  public String sourceSystem() {
    return "CTB";
  }

  @Override
  public String connectorName() {
    return "ctb-stocktakes";
  }

  @Override
  public void fetch(String watermark, IngestionSink sink) {
    client.login(email, password);
    stocktakes.fetchSince(client, sink, venueClock.today().minusDays(RECENT_DAYS));
  }
}
