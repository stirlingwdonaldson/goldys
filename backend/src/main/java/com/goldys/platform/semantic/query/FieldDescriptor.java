package com.goldys.platform.semantic.query;

public record FieldDescriptor(
    String name,
    String column,
    FieldType type,
    String unit,
    boolean nullable,
    FieldKind kind,
    String permission) {}
