package com.goldys.platform.semantic;

import java.time.Instant;
import java.util.Optional;
import java.util.Set;

public interface SourceCaptureQuery {
  Set<String> OPENTABLE_RESERVATION_CONNECTORS = Set.of("opentable-api", "opentable-reservations");

  Optional<Instant> lastSuccessfulCapture(String sourceSystem, Set<String> connectorNames);
}
