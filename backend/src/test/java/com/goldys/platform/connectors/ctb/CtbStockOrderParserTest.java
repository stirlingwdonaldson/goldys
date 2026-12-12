package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.goldys.platform.canonical.CanonicalStockOrderIngest;
import com.goldys.platform.canonical.StockOrderInput;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CtbStockOrderParserTest {
  private static final UUID RAW = UUID.randomUUID();
  private final CtbStockOrderParser parser = new CtbStockOrderParser();

  private static String fixture() throws Exception {
    return Files.readString(Path.of("src/test/resources/fixtures/ctb/stock-orders-sample.json"));
  }

  @Test
  void parsesRealShapedHeaders() throws Exception {
    List<StockOrderInput> out = parser.parse(fixture().getBytes(StandardCharsets.UTF_8), RAW);

    assertThat(out).hasSize(3);
    StockOrderInput waiting = out.getFirst();
    assertThat(waiting.sourceSystem()).isEqualTo("CTB");
    assertThat(waiting.stockOrderId()).isEqualTo(1791);
    assertThat(waiting.stockOrderNo()).isEqualTo("1787-0791");
    assertThat(waiting.orderDate()).isEqualTo(LocalDate.of(2026, 8, 20));
    assertThat(waiting.supplierId()).isEqualTo(12);
    assertThat(waiting.supplierName()).isEqualTo("Beverage Supplier A");
    assertThat(waiting.status()).isEqualTo("WAIT_FOR_PDF_INV");
    assertThat(waiting.orderTotal()).isEqualByComparingTo("10034.8454");
    assertThat(waiting.invoiceReferenceNo()).isNull();
    assertThat(waiting.proformaInvoiceId()).isNull();
    assertThat(waiting.creditNote()).isFalse();
    assertThat(waiting.template()).isFalse();
    assertThat(waiting.rawRecordId()).isEqualTo(RAW);

    StockOrderInput sent = out.get(1);
    assertThat(sent.invoiceReferenceNo()).isEqualTo("INV-88213");
    assertThat(sent.proformaInvoiceId()).isEqualTo(4412);
    assertThat(sent.creditNote()).isTrue();
    assertThat(out.get(2).template()).isTrue();
    assertThat(out.get(2).orderTotal()).isEqualByComparingTo("0");
  }

  @Test
  void missingIdentityOrDateIsSchemaMismatch() {
    for (String row :
        List.of(
            "{\"stockOrderDate\":\"Thursday, 20 August 2026\"}",
            "{\"stockOrderId\":5,\"stockOrderDate\":\"\"}",
            "{\"stockOrderId\":5,\"stockOrderDate\":\"Friday, 20 August 2026\"}")) {
      byte[] json = ("{\"data\":[" + row + "],\"totalCount\":1}").getBytes(StandardCharsets.UTF_8);
      assertThatThrownBy(() -> parser.parse(json, RAW))
          .isInstanceOf(ConnectorFetchException.class)
          .extracting(e -> ((ConnectorFetchException) e).failureType())
          .isEqualTo("CONNECTOR_SCHEMA_MISMATCH");
    }
  }

  @Test
  void refreshCapturesEveryPageRawThenPublishesTheCompletePopulation() throws Exception {
    CtbClient client = mock(CtbClient.class);
    when(client.searchStockOrders(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage(fixture(), 3));
    CanonicalStockOrderIngest ingest = mock(CanonicalStockOrderIngest.class);
    List<String> fetchers = new ArrayList<>();

    new CtbStockOrderRefresh(parser, ingest)
        .fetch(
            client,
            payload -> {
              fetchers.add(payload.fetcherIdentity());
              return UUID.randomUUID();
            });

    assertThat(fetchers).containsExactly("ctb-stock-orders");
    verify(ingest)
        .recordAll(
            org.mockito.ArgumentMatchers.argThat(
                (List<StockOrderInput> l) ->
                    l.stream()
                        .map(StockOrderInput::stockOrderId)
                        .toList()
                        .equals(List.of(1791, 1790, 1702))));
  }

  @Test
  void refreshPublishesNothingWhenThePopulationIsShort() throws Exception {
    CtbClient client = mock(CtbClient.class);
    when(client.searchStockOrders(anyInt(), anyInt()))
        .thenReturn(new CtbClient.CtbPage(fixture(), 4));
    CanonicalStockOrderIngest ingest = mock(CanonicalStockOrderIngest.class);
    List<String> fetchers = new ArrayList<>();

    assertThatThrownBy(
            () ->
                new CtbStockOrderRefresh(parser, ingest)
                    .fetch(
                        client,
                        payload -> {
                          fetchers.add(payload.fetcherIdentity());
                          return UUID.randomUUID();
                        }))
        .isInstanceOf(ConnectorFetchException.class)
        .extracting(e -> ((ConnectorFetchException) e).failureType())
        .isEqualTo("CONNECTOR_TRUNCATED");
    assertThat(fetchers).containsExactly("ctb-stock-orders");
    verify(ingest, never()).recordAll(org.mockito.ArgumentMatchers.any());
  }
}
