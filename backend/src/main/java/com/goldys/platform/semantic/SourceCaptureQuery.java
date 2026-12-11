package com.goldys.platform.semantic;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface SourceCaptureQuery {
  /**
   * Only the API connector counts: its runs record whether they were FULL, so the refetched window
   * is known. A reservations CSV drop can hold any date range, so it settles and freshens nothing.
   */
  Set<String> OPENTABLE_CAPTURE_CONNECTORS = Set.of("opentable-api");

  record Capture(Instant startedAt, boolean full) {}

  Optional<Instant> lastSuccessfulCapture(String sourceSystem, Set<String> connectorNames);

  List<Capture> successfulCaptures(String sourceSystem, Set<String> connectorNames);
}
