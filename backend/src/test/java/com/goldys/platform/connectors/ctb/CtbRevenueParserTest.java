package com.goldys.platform.connectors.ctb;

import static org.assertj.core.api.Assertions.assertThat;

import com.goldys.platform.config.VenueClock;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import org.junit.jupiter.api.Test;

class CtbRevenueParserTest {

  private static final CtbRevenueParser PARSER =
      new CtbRevenueParser(VenueClock.system(ZoneId.of("Australia/Melbourne")));

  @Test
  void parsesEnvelopeAndConvertsTicksToLocalDate() throws Exception {
    byte[] json =
        Files.readAllBytes(Path.of("src/test/resources/fixtures/ctb/revenues_sample.json"));

    List<CtbRevenue> rows = PARSER.parse(json);

    assertThat(rows).hasSize(2);
    assertThat(rows.get(0).revenueDate()).isEqualTo(LocalDate.of(2026, 8, 24));
    assertThat(rows.get(0).departmentName()).isEqualTo("Beverage");
    assertThat(rows.get(0).totalSales()).isEqualByComparingTo("4087.478");
    assertThat(rows.get(1).departmentName()).isEqualTo("Food");
  }

  @org.junit.jupiter.params.ParameterizedTest
  @org.junit.jupiter.params.provider.ValueSource(
      strings = {
        "{",
        "{}",
        "null",
        "{\"data\":null}",
        "{\"data\":{}}",
        "{\"data\":\"PRIVATE_SOURCE_MARKER\"}"
      })
  void rejectsMalformedOrWrongShapeRatherThanReturningEmpty(String json) {
    org.assertj.core.api.Assertions.assertThatThrownBy(
            () -> PARSER.parse(json.getBytes(java.nio.charset.StandardCharsets.UTF_8)))
        .hasFieldOrPropertyWithValue("failureType", "CONNECTOR_SCHEMA_MISMATCH")
        .hasMessageNotContaining("PRIVATE_SOURCE_MARKER")
        .hasNoCause();
  }

  @Test
  void boundedRecoveryRejectsRowsBeforeMappingTheirFields() {
    byte[] bytes = "{\"data\":[{},{}]}".getBytes(java.nio.charset.StandardCharsets.UTF_8);
    org.assertj.core.api.Assertions.assertThatThrownBy(() -> PARSER.parse(bytes, 1))
        .isInstanceOf(IllegalArgumentException.class)
        .hasMessageContaining("row limit")
        .hasNoCause();
  }

  @Test
  void explicitEmptyDataIsValid() {
    assertThat(PARSER.parse("{\"data\":[]}".getBytes(java.nio.charset.StandardCharsets.UTF_8)))
        .isEmpty();
  }
}
