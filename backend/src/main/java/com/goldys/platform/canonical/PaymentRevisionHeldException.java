package com.goldys.platform.canonical;

public class PaymentRevisionHeldException extends RuntimeException {
  private final transient PaymentRevisionHold hold;

  PaymentRevisionHeldException(PaymentRevisionHold hold) {
    super("Payment observation conflicts with an existing fact: " + hold.changedFields());
    this.hold = hold;
  }

  public PaymentRevisionHold hold() {
    return hold;
  }
}
