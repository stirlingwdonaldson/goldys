package com.goldys.platform.semantic.query;

import java.util.List;

public record DatasetDescriptor(
    String id,
    String table,
    ReadMode readMode,
    String grain,
    String permission,
    boolean currentFact,
    List<FieldDescriptor> fields) {

  public FieldDescriptor field(String name) {
    return fields.stream().filter(f -> f.name().equals(name)).findFirst().orElse(null);
  }
}
