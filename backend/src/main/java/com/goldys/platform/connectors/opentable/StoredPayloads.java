package com.goldys.platform.connectors.opentable;

import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

@FunctionalInterface
public interface StoredPayloads {
  Optional<Stored> latest(String fetcherIdentity, String sourceRecordRef);

  record Stored(UUID rawRecordId, String sha256, Supplier<byte[]> bytes) {}

  StoredPayloads NONE = (fetcherIdentity, sourceRecordRef) -> Optional.empty();
}
