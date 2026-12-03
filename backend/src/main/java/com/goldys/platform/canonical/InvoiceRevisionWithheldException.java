package com.goldys.platform.canonical;

public class InvoiceRevisionWithheldException extends IllegalArgumentException {
  public InvoiceRevisionWithheldException() {
    super(
        "Invoice export revision withheld: line identity or invoice-total change could not be reconciled");
  }
}
