package com.goldys.platform.reconciliation;

import java.math.BigDecimal;
import java.math.MathContext;
import java.util.Locale;
import java.util.Map;

final class StockPackConversion {
  private static final MathContext MC = MathContext.DECIMAL64;

  private record Unit(String dimension, BigDecimal toBase) {}

  private static final Map<String, Unit> UNITS =
      Map.ofEntries(
          Map.entry("ml", new Unit("volume", new BigDecimal("0.001"))),
          Map.entry("l", new Unit("volume", BigDecimal.ONE)),
          Map.entry("lt", new Unit("volume", BigDecimal.ONE)),
          Map.entry("litre", new Unit("volume", BigDecimal.ONE)),
          Map.entry("litres", new Unit("volume", BigDecimal.ONE)),
          Map.entry("g", new Unit("mass", new BigDecimal("0.001"))),
          Map.entry("gr", new Unit("mass", new BigDecimal("0.001"))),
          Map.entry("gram", new Unit("mass", new BigDecimal("0.001"))),
          Map.entry("grams", new Unit("mass", new BigDecimal("0.001"))),
          Map.entry("kg", new Unit("mass", BigDecimal.ONE)),
          Map.entry("kilogram", new Unit("mass", BigDecimal.ONE)),
          Map.entry("kilograms", new Unit("mass", BigDecimal.ONE)),
          Map.entry("each", new Unit("count", BigDecimal.ONE)));

  private StockPackConversion() {}

  static BigDecimal packsPerServe(
      BigDecimal quantity,
      String unit,
      BigDecimal packSize,
      String packUnit,
      BigDecimal usablePercent) {
    Unit from = unit(unit);
    Unit to = unit(packUnit);
    if (quantity == null
        || packSize == null
        || packSize.signum() <= 0
        || from == null
        || to == null
        || !from.dimension().equals(to.dimension())) return null;
    BigDecimal packs = quantity.multiply(from.toBase()).divide(packSize.multiply(to.toBase()), MC);
    if (usablePercent != null
        && usablePercent.signum() > 0
        && usablePercent.compareTo(BigDecimal.valueOf(100)) < 0)
      packs = packs.multiply(BigDecimal.valueOf(100)).divide(usablePercent, MC);
    return packs;
  }

  static BigDecimal baseVolumePerPack(BigDecimal packSize, String packUnit) {
    Unit to = unit(packUnit);
    if (packSize == null || to == null || to.dimension().equals("count")) return null;
    return packSize.multiply(to.toBase());
  }

  static String baseUnit(String packUnit) {
    Unit to = unit(packUnit);
    if (to == null) return null;
    return switch (to.dimension()) {
      case "volume" -> "l";
      case "mass" -> "kg";
      default -> null;
    };
  }

  private static Unit unit(String value) {
    return value == null ? null : UNITS.get(value.trim().toLowerCase(Locale.ROOT));
  }
}
