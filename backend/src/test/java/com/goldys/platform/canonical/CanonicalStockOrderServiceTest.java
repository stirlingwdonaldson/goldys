package com.goldys.platform.canonical;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.nullable;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CanonicalStockOrderServiceTest {
  private static final Instant T1 = Instant.parse("2026-08-20T00:00:00Z");
  private static final Instant T2 = Instant.parse("2026-08-21T00:00:00Z");

  private CanonicalStockOrderRepository repository;
  private InventoryObservationReceiptRepository receipts;
  private CanonicalStockOrderService service;

  @BeforeEach
  void setUp() {
    repository = mock(CanonicalStockOrderRepository.class);
    receipts = mock(InventoryObservationReceiptRepository.class);
    when(receipts.accept(anyString(), anyString(), anyString(), any(), nullable(UUID.class)))
        .thenReturn(true);
    when(repository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    service = new CanonicalStockOrderService(repository, receipts);
  }

  private static StockOrderInput input(String status, String total) {
    return new StockOrderInput(
        "CTB",
        1791,
        "1787-0791",
        LocalDate.of(2026, 8, 20),
        12,
        "Supplier A",
        status,
        new BigDecimal(total),
        null,
        null,
        false,
        false,
        UUID.randomUUID());
  }

  @Test
  void statusChangeSupersedesTheCurrentVersion() {
    when(repository.lockCurrentSourceFact(eq("CTB"), anyString())).thenReturn(Optional.empty());
    CanonicalStockOrder first =
        service.recordAt(input("WAIT_FOR_PDF_INV", "100.00"), T1).orElseThrow();
    assertThat(first.logicalEntityId())
        .isEqualTo(UUID.nameUUIDFromBytes("stock-order:1791".getBytes(StandardCharsets.UTF_8)));

    when(repository.lockCurrentSourceFact(eq("CTB"), eq("stock-order:1791")))
        .thenReturn(Optional.of(first));
    CanonicalStockOrder second =
        service.recordAt(input("INVOICE_SENT", "100.00"), T2).orElseThrow();

    assertThat(first.supersededAt()).isEqualTo(T2);
    assertThat(second.status()).isEqualTo("INVOICE_SENT");
    assertThat(second.logicalEntityId()).isEqualTo(first.logicalEntityId());
    verify(repository).saveAndFlush(first);
    verify(repository, times(2)).save(any(CanonicalStockOrder.class));
  }

  @Test
  void equalObservationAtSourceScaleIsANoop() {
    when(repository.lockCurrentSourceFact(eq("CTB"), anyString())).thenReturn(Optional.empty());
    CanonicalStockOrder first = service.recordAt(input("INVOICE_SENT", "62.19"), T1).orElseThrow();
    when(repository.lockCurrentSourceFact(eq("CTB"), anyString())).thenReturn(Optional.of(first));

    assertThat(service.recordAt(input("INVOICE_SENT", "62.1900"), T2)).containsSame(first);
    assertThat(first.supersededAt()).isNull();
    verify(repository, times(1)).save(any(CanonicalStockOrder.class));
  }

  @Test
  void olderOrRepeatedObservationNeverReplacesTheCurrentVersion() {
    when(receipts.accept(anyString(), anyString(), anyString(), any(), nullable(UUID.class)))
        .thenReturn(false);
    when(repository.lockCurrentSourceFact(eq("CTB"), anyString())).thenReturn(Optional.empty());

    assertThat(service.recordAt(input("WAIT_FOR_PDF_INV", "1"), T1)).isEmpty();
    verify(repository, never()).save(any());
  }
}
