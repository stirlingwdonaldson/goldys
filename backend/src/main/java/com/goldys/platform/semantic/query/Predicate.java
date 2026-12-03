package com.goldys.platform.semantic.query;

import com.fasterxml.jackson.databind.JsonNode;

public record Predicate(String field, FilterOp op, JsonNode value) {}
