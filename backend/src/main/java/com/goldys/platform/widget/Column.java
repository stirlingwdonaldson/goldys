package com.goldys.platform.widget;

import java.util.Objects;

public record Column(String key, String label, String format) {
  public Column {
    Objects.requireNonNull(key, "key");
    Objects.requireNonNull(label, "label");
  }
}
