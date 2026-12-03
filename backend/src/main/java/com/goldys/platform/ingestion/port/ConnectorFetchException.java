package com.goldys.platform.ingestion.port;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

public class ConnectorFetchException extends RuntimeException {
  private final String failureType;
  private final List<UUID> retainedRawIds;

  public ConnectorFetchException(String failureType, String message) {
    this(failureType, message, null);
  }

  public ConnectorFetchException(String failureType, String message, Throwable cause) {
    this(failureType, message, cause, List.of());
  }

  public ConnectorFetchException(
      String failureType, String message, Throwable cause, List<UUID> retainedRawIds) {
    super(message, cause);
    this.failureType = Objects.requireNonNull(failureType, "failureType");
    this.retainedRawIds = List.copyOf(retainedRawIds);
  }

  public List<UUID> retainedRawIds() {
    return retainedRawIds;
  }

  public String failureType() {
    return failureType;
  }
}
