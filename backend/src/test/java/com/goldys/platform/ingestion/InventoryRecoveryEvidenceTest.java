package com.goldys.platform.ingestion;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class InventoryRecoveryEvidenceTest {
  @Test
  void rejectedMetadataDoesNotLoadPayloadBytes() {
    var records = mock(RawRecordRepository.class);
    UUID raw = UUID.randomUUID();
    when(records.boundedCtbInventoryPageId(raw, "ctb-stocktake-detail", "stocktake:38"))
        .thenReturn(Optional.empty());
    assertThatThrownBy(
            () ->
                new RawLedgerQuery(records, new PaymentRecoveryLimits(8388608, 10000, 30))
                    .ctbInventoryPage(raw, "ctb-stocktake-detail", "stocktake:38"))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("size mismatch");
    verify(records, never()).findById(any());
  }
}
