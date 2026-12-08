package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;

import com.goldys.platform.canonical.ProductMappingIngest;
import com.goldys.platform.canonical.SaleRecipeLinkIngest;
import com.goldys.platform.canonical.SourceProductInput;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.StreamSupport;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

class CtbUnlinkedProductMappingTest {
  @ParameterizedTest
  @ValueSource(strings = {"valid", "unlinked", "short", "changed", "duplicate"})
  void mapsEveryObservedStockCodeOnlyAfterCompleteValidation(String mode) throws Exception {
    byte[] bytes;
    try (var fixture =
        getClass().getResourceAsStream("/fixtures/ctb/sale-recipe-links-signed.json")) {
      bytes = Objects.requireNonNull(fixture).readAllBytes();
    }
    var connector =
        CtbAggregateTestBridge.observedLinkConnector(bytes, mode, mock(SaleRecipeLinkIngest.class));
    var products = (ProductMappingIngest) ReflectionTestUtils.getField(connector, "productMapping");
    UUID raw = UUID.randomUUID();
    if (mode.equals("valid") || mode.equals("unlinked")) {
      connector.fetch(null, payload -> raw);
      var captured = ArgumentCaptor.forClass(SourceProductInput.class);
      verify(products, times(196)).mapSourceProduct(captured.capture());
      var expectedCodes =
          StreamSupport.stream(
                  new com.fasterxml.jackson.databind.ObjectMapper()
                      .readTree(bytes)
                      .path("data")
                      .spliterator(),
                  false)
              .map(row -> row.path("saleItemStockCode").asText())
              .filter(code -> !code.isBlank())
              .toList();
      assertThat(captured.getAllValues())
          .extracting(SourceProductInput::sourceRecordRef)
          .containsExactlyElementsOf(expectedCodes);
      assertThat(
              captured.getAllValues().stream().map(SourceProductInput::sourceRecordRef).distinct())
          .hasSize(192);
      assertThat(captured.getAllValues())
          .allSatisfy(
              product -> {
                assertThat(product.sourceSystem()).isEqualTo("CTB");
                assertThat(product.rawRecordId()).isEqualTo(raw);
                assertThat(product.sourceProductId()).isNull();
              });
    } else {
      assertThatThrownBy(() -> connector.fetch(null, payload -> raw))
          .isInstanceOf(ConnectorFetchException.class);
      verify(products, never()).mapSourceProduct(any());
    }
  }
}
