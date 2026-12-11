package com.goldys.platform.semantic;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface SourceCaptureQuery {
  Set<String> OPENTABLE_CAPTURE_CONNECTORS = Set.of("opentable-api");

  record Capture(Instant startedAt, boolean full) {}

  Optional<Instant> lastSuccessfulCapture(String sourceSystem, Set<String> connectorNames);

  List<Capture> successfulCaptures(String sourceSystem, Set<String> connectorNames);
}
