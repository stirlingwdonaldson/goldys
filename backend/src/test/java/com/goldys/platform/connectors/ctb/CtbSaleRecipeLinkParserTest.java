package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.goldys.platform.canonical.SaleRecipeLinkInput;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class CtbSaleRecipeLinkParserTest {

  private static final UUID RAW = UUID.randomUUID();
  private final CtbSaleRecipeLinkParser parser = new CtbSaleRecipeLinkParser();

  @Test
  void retainedPageIncludesUnlinkedObservationsWithoutInventingRecipeIdentity() throws Exception {
    byte[] bytes;
    try (var fixture =
        getClass().getResourceAsStream("/fixtures/ctb/sale-recipe-links-signed.json")) {
      bytes = java.util.Objects.requireNonNull(fixture).readAllBytes();
    }
    var rows = parser.parse(bytes, RAW);
    assertThat(rows).hasSize(200).allSatisfy(row -> assertThat(row.rawRecordId()).isEqualTo(RAW));
    assertThat(rows.stream().filter(row -> row.saleItemRecipeId() > 0)).hasSize(156);
    assertThat(rows.stream().filter(row -> row.saleItemStockCode().isBlank())).hasSize(4);
    assertThat(rows.stream().map(SaleRecipeLinkInput::saleItemStockCode).distinct()).hasSize(193);
    assertThat(rows.stream().filter(row -> row.saleItemRecipeId() < 0))
        .hasSize(44)
        .allSatisfy(
            row -> {
              assertThat(row.recipeId()).isEqualTo(-1);
              assertThat(row.isRecipeActive()).isFalse();
            });
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {
        "{\"saleItemRecipeId\":-1,\"recipeId\":627,\"isRecipeActive\":false}",
        "{\"saleItemRecipeId\":-1,\"recipeId\":-1,\"isRecipeActive\":true}",
        "{\"saleItemRecipeId\":-1,\"recipeId\":-1}",
        "{\"saleItemRecipeId\":-1,\"recipeId\":-1,\"isRecipeActive\":\"false\"}",
        "{\"saleItemRecipeId\":-2147483649,\"recipeId\":-1,\"isRecipeActive\":false}"
      })
  void unexpectedNegativeIdentityStillFailsClosed(String row) {
    assertThatThrownBy(
            () -> parser.parse(("{\"data\":[" + row + "]}").getBytes(StandardCharsets.UTF_8), RAW))
        .isInstanceOf(ConnectorFetchException.class)
        .satisfies(
            error ->
                assertThat(((ConnectorFetchException) error).retainedRawIds())
                    .containsExactly(RAW));
  }

  @Test
  void repeatedUnlinkedSentinelRowsAreBothObserved() {
    String row = "{\"saleItemRecipeId\":-1,\"recipeId\":-1,\"isRecipeActive\":false}";
    var rows =
        parser.parse(
            ("{\"data\":[" + row + "," + row + "]}").getBytes(StandardCharsets.UTF_8), RAW);
    assertThat(rows).hasSize(2).extracting(SaleRecipeLinkInput::saleItemRecipeId).containsOnly(-1);
  }

  @Test
  void parsesLinkFields() {
    byte[] json =
        ("{\"data\":[{\"saleItemRecipeId\":9001,\"saleItemStockCode\":\"STOCK-1\","
                + "\"saleItemStockDescription\":\"Kids Fish\",\"recipeId\":627,\"recipeName\":\"Kids Fish\","
                + "\"recipeFolderName\":\"Food\",\"isRecipeActive\":true}]}")
            .getBytes(StandardCharsets.UTF_8);

    List<SaleRecipeLinkInput> out = parser.parse(json, RAW);

    assertThat(out).hasSize(1);
    SaleRecipeLinkInput l = out.get(0);
    assertThat(l.sourceSystem()).isEqualTo("CTB");
    assertThat(l.saleItemRecipeId()).isEqualTo(9001);
    assertThat(l.saleItemStockCode()).isEqualTo("STOCK-1");
    assertThat(l.saleItemStockDescription()).isEqualTo("Kids Fish");
    assertThat(l.recipeId()).isEqualTo(627);
    assertThat(l.recipeName()).isEqualTo("Kids Fish");
    assertThat(l.recipeFolderName()).isEqualTo("Food");
    assertThat(l.isRecipeActive()).isTrue();
    assertThat(l.rawRecordId()).isEqualTo(RAW);
  }

  @Test
  void missingActiveFlagIsNull() {
    byte[] json =
        "{\"data\":[{\"saleItemRecipeId\":9001,\"saleItemStockDescription\":\"Kids Fish\",\"recipeId\":627}]}"
            .getBytes(StandardCharsets.UTF_8);

    SaleRecipeLinkInput l = parser.parse(json, RAW).get(0);

    assertThat(l.isRecipeActive()).isNull();
  }

  @Test
  void stripsNullEscapes() {
    String nul = "\\u" + "0000";
    byte[] json =
        ("{\"data\":[{\"saleItemRecipeId\":9001,\"recipeName\":\"Kids"
                + nul
                + " Fish\",\"recipeId\":627}]}")
            .getBytes(StandardCharsets.UTF_8);

    SaleRecipeLinkInput l = parser.parse(json, RAW).get(0);

    assertThat(l.recipeName()).isEqualTo("Kids Fish");
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {
        "{}",
        "{\"data\":null}",
        "{\"data\":[null]}",
        "{\"data\":[{\"saleItemRecipeId\":\"1\",\"recipeId\":2}]}",
        "{\"data\":[{\"saleItemRecipeId\":0,\"recipeId\":2}]}",
        "{\"data\":[{\"saleItemRecipeId\":1,\"recipeId\":2.5}]}"
      })
  void malformedIdentityOrDatasetIsRejected(String json) {
    assertThatThrownBy(() -> parser.parse(json.getBytes(StandardCharsets.UTF_8), RAW))
        .isInstanceOf(ConnectorFetchException.class);
  }

  @Test
  void nonJsonThrowsSchemaMismatch() {
    assertThatThrownBy(() -> parser.parse("not json".getBytes(StandardCharsets.UTF_8), RAW))
        .isInstanceOf(ConnectorFetchException.class)
        .satisfies(
            e ->
                assertThat(((ConnectorFetchException) e).failureType())
                    .isEqualTo("CONNECTOR_SCHEMA_MISMATCH"));
  }
}
