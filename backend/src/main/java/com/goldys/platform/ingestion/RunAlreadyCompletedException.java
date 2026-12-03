package com.goldys.platform.ingestion;

final class RunAlreadyCompletedException extends IllegalStateException {
  RunAlreadyCompletedException(String message) {
    super(message);
  }
}
