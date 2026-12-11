package com.goldys.platform.canonical;

public class InvoicePlaceholderHeldException extends InvoiceIdentityWithheldException {
  private final String reason;

  InvoicePlaceholderHeldException(String reason) {
    super("Invoice held for review: " + reason);
    this.reason = reason;
  }

  public String reason() {
    return reason;
  }
}
