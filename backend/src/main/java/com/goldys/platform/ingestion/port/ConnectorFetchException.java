package com.goldys.platform.ingestion.port;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

public class ConnectorFetchException extends RuntimeException {
  private final String failureType;
  private final List<UUID> retainedRawIds;
  private final List<ConnectorFailureScope> failureScopes;

  public ConnectorFetchException(String failureType, String message) {
    this(failureType, message, null);
  }

  public ConnectorFetchException(String failureType, String message, Throwable cause) {
    this(failureType, message, cause, List.of());
  }

  public ConnectorFetchException(
      String failureType, String message, Throwable cause, List<UUID> retainedRawIds) {
    this(failureType, message, cause, retainedRawIds, List.of());
  }

  public ConnectorFetchException(
      String failureType,
      String message,
      Throwable cause,
      List<UUID> retainedRawIds,
      List<ConnectorFailureScope> failureScopes) {
    super(message, cause);
    this.failureType = Objects.requireNonNull(failureType, "failureType");
    this.retainedRawIds = List.copyOf(retainedRawIds);
    if (failureScopes.size() > 150100)
      throw new IllegalArgumentException("Too many failure scopes");
    this.failureScopes = List.copyOf(failureScopes);
  }

  public List<ConnectorFailureScope> failureScopes() {
    return failureScopes;
  }

  public List<UUID> retainedRawIds() {
    return retainedRawIds;
  }

  public String failureType() {
    return failureType;
  }
}
