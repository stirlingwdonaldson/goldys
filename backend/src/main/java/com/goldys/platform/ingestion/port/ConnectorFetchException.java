package com.goldys.platform.ingestion.port;

import java.util.Objects;

public class ConnectorFetchException extends RuntimeException {
  private final String failureType;

  public ConnectorFetchException(String failureType, String message) {
    super(message);
    this.failureType = Objects.requireNonNull(failureType, "failureType");
  }

  public ConnectorFetchException(String failureType, String message, Throwable cause) {
    super(message, cause);
    this.failureType = Objects.requireNonNull(failureType, "failureType");
  }

  public String failureType() {
    return failureType;
  }
}
