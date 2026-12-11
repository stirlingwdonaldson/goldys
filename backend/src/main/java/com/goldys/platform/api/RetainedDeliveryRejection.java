package com.goldys.platform.api;

import com.goldys.platform.config.CorrelationIdFilter;
import com.goldys.platform.ingestion.port.ConnectorFetchException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.http.ResponseEntity;

final class RetainedDeliveryRejection {
  private RetainedDeliveryRejection() {}

  static ResponseEntity<ApiErrorResponse> accepted(
      ConnectorFetchException rejection, HttpServletRequest request) {
    return ResponseEntity.accepted()
        .body(
            new ApiErrorResponse(
                rejection.failureType(),
                rejection.getMessage(),
                CorrelationIdFilter.of(request),
                Map.of()));
  }
}
