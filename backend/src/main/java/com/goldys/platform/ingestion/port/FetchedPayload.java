package com.goldys.platform.ingestion.port;

import com.goldys.platform.ingestion.FetchMethod;
import java.util.Objects;

public record FetchedPayload(
    FetchMethod fetchMethod,
    String contentType,
    byte[] bytes,
    String characterEncoding,
    String fetcherIdentity,
    String sourceRecordRef) {

  public FetchedPayload {
    Objects.requireNonNull(fetchMethod, "fetchMethod");
    Objects.requireNonNull(contentType, "contentType");
    Objects.requireNonNull(fetcherIdentity, "fetcherIdentity");
    bytes = Objects.requireNonNull(bytes, "bytes").clone();
  }

  @Override
  public byte[] bytes() {
    return bytes.clone();
  }
}
