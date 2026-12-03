package com.goldys.platform.widget;

import java.util.Objects;

public record RankedItem(String label, String primary, String secondary, String badge) {
  public RankedItem {
    Objects.requireNonNull(label, "label");
  }
}
