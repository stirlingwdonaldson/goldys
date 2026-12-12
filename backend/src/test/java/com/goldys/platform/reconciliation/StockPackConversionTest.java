package com.goldys.platform.reconciliation;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;

class StockPackConversionTest {
  @Test
  void pintPotAndJugConvertToShareOfOneKegIncludingLineLoss() {
    var keg = new BigDecimal("50");
    var pint =
        StockPackConversion.packsPerServe(
            new BigDecimal("570"), "ml", keg, "l", new BigDecimal("97"));
    var pot =
        StockPackConversion.packsPerServe(
            new BigDecimal("285"), "ml", keg, "l", new BigDecimal("97"));
    var jug =
        StockPackConversion.packsPerServe(
            new BigDecimal("1140"), "ml", keg, "l", new BigDecimal("97"));

    assertThat(pint.doubleValue()).isCloseTo(0.0117526, org.assertj.core.data.Offset.offset(1e-6));
    assertThat(pint.doubleValue())
        .isCloseTo(pot.doubleValue() * 2, org.assertj.core.data.Offset.offset(1e-12));
    assertThat(jug.doubleValue())
        .isCloseTo(pint.doubleValue() * 2, org.assertj.core.data.Offset.offset(1e-12));
  }

  @Test
  void convertsMassAndCountsButRefusesCrossDimensionUnits() {
    assertThat(
            StockPackConversion.packsPerServe(
                new BigDecimal("200"), "grams", new BigDecimal("2"), "kg", null))
        .isEqualByComparingTo("0.1");
    assertThat(
            StockPackConversion.packsPerServe(
                BigDecimal.ONE, "each", new BigDecimal("12"), "each", BigDecimal.valueOf(100)))
        .isEqualByComparingTo(new BigDecimal("0.08333333333333333"));
    assertThat(
            StockPackConversion.packsPerServe(
                new BigDecimal("30"), "ml", new BigDecimal("1"), "kg", null))
        .isNull();
    assertThat(
            StockPackConversion.packsPerServe(
                new BigDecimal("30"), "ml", BigDecimal.ZERO, "ml", null))
        .isNull();
    assertThat(StockPackConversion.baseVolumePerPack(new BigDecimal("700"), "ml"))
        .isEqualByComparingTo("0.7");
    assertThat(StockPackConversion.baseVolumePerPack(new BigDecimal("12"), "each")).isNull();
    assertThat(StockPackConversion.baseUnit("gr")).isEqualTo("kg");
  }
}
