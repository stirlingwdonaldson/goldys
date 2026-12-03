package com.goldys.platform.ingestion.port;

import java.util.UUID;

@FunctionalInterface
public interface IngestionSink {
  UUID accept(FetchedPayload payload);
}
