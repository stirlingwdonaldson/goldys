package com.goldys.platform.connectors.lightspeed;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

import com.goldys.platform.ingestion.RawLedgerQuery;
import org.junit.jupiter.api.Test;

class LightspeedSaleItemReplayRunnerTest {
  @Test
  void rejectsLegacyFlagBeforeScanningOrWriting() {
    var ledger = mock(RawLedgerQuery.class);
    var service = mock(LightspeedSaleItemIngestService.class);
    assertThatThrownBy(() -> new LightspeedSaleItemReplayRunner(ledger, service).run(null))
        .isInstanceOf(IllegalStateException.class)
        .hasMessageContaining("one-raw insert-only");
    verifyNoInteractions(ledger, service);
  }
}
