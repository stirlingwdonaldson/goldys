package com.goldys.platform.semantic.query;

import java.util.List;

public record RelationshipDescriptor(
    String id,
    String from,
    String to,
    List<JoinKey> joinKeys,
    Cardinality cardinality,
    boolean fanoutRisk,
    String permission) {

  public record JoinKey(String fromField, String toField) {}
}
