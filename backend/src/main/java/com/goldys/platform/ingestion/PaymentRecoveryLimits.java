package com.goldys.platform.ingestion;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public record PaymentRecoveryLimits(int maxBytes, int maxRows, int transactionSeconds) {
  public PaymentRecoveryLimits(
      @Value("${app.lightspeed-payment-recovery.max-bytes:8388608}") int maxBytes,
      @Value("${app.lightspeed-payment-recovery.max-rows:10000}") int maxRows,
      @Value("${app.lightspeed-payment-recovery.transaction-seconds:30}") int transactionSeconds) {
    if (maxBytes < 1
        || maxBytes > 64 * 1024 * 1024
        || maxRows < 1
        || maxRows > 100_000
        || transactionSeconds < 1
        || transactionSeconds > 300)
      throw new IllegalArgumentException("Payment recovery limits exceed bounded safety limits");
    this.maxBytes = maxBytes;
    this.maxRows = maxRows;
    this.transactionSeconds = transactionSeconds;
  }
}
