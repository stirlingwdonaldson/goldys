package com.goldys.platform.auth;

import java.util.regex.Pattern;

public record ResourceKey(String value) {
  private static final Pattern PATTERN = Pattern.compile("[a-z][a-z0-9.-]{0,99}");

  public ResourceKey {
    if (value == null || !PATTERN.matcher(value).matches()) {
      throw new IllegalArgumentException("Invalid resource key: " + value);
    }
  }
}
