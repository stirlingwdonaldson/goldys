package com.goldys.platform.canonical;

public class InvoiceIdentityWithheldException extends IllegalArgumentException {
  public InvoiceIdentityWithheldException() {
    super(
        "Invoice identity withheld: placeholder number or ambiguous supplier/line parentage requires review");
  }

  protected InvoiceIdentityWithheldException(String message) {
    super(message);
  }
}
