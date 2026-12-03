package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.ingestion.port.ConnectorFetchException;
import org.junit.jupiter.api.Test;

class StockWastageCanonicalizationRunnerTest {
  @Test
  void individualPageReplayIsHeldBeforeAnyLedgerScanOrWrite() {
    assertThatThrownBy(() -> new StockWastageCanonicalizationRunner().run(null))
        .isInstanceOf(ConnectorFetchException.class)
        .hasFieldOrPropertyWithValue("failureType", "INVENTORY_REPLAY_WITHHELD")
        .hasMessageContaining("complete parent captures");
  }
}
