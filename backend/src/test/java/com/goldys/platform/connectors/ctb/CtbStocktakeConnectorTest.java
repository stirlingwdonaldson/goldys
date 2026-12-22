package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;

import com.goldys.platform.config.VenueClock;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import com.goldys.platform.ingestion.port.IngestionSink;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;

class CtbStocktakeConnectorTest {
  private final CtbClient client = mock(CtbClient.class);
  private final CtbStocktakeRefresh stocktakes = mock(CtbStocktakeRefresh.class);
  private final IngestionSink sink = mock(IngestionSink.class);
  private final CtbStocktakeConnector connector =
      new CtbStocktakeConnector(
          client,
          "email",
          "password",
          stocktakes,
          VenueClock.fixed(
              ZoneId.of("Australia/Melbourne"), Instant.parse("2026-12-21T14:00:00Z")));

  @Test
  void signsInThenReadsTheLastSevenVenueDays() {
    connector.fetch(null, sink);

    var ordered = inOrder(client, stocktakes);
    ordered.verify(client).login("email", "password");
    ordered.verify(stocktakes).fetchSince(client, sink, LocalDate.of(2026, 12, 15));
    assertThat(connector.sourceSystem()).isEqualTo("CTB");
    assertThat(connector.connectorName()).isEqualTo("ctb-stocktakes");
  }

  @Test
  void aRejectedSignInReadsNothing() {
    doThrow(new ConnectorFetchException("CONNECTOR_AUTH_FAILED", "Sign-in rejected"))
        .when(client)
        .login(any(), any());

    assertThatThrownBy(() -> connector.fetch(null, sink))
        .isInstanceOf(ConnectorFetchException.class);
    verifyNoInteractions(stocktakes);
  }
}
