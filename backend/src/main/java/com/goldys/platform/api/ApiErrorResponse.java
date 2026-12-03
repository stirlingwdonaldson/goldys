package com.goldys.platform.api;

import java.util.Map;

public record ApiErrorResponse(
    String code, String message, String correlationId, Map<String, String> fields) {
  public ApiErrorResponse {
    fields = fields == null ? Map.of() : Map.copyOf(fields);
  }
}
