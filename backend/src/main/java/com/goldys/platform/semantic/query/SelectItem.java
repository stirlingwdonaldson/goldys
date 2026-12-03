package com.goldys.platform.semantic.query;

public record SelectItem(String field, AggregateFunction aggregate, boolean distinct) {}
