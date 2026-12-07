package com.goldys.platform.ingestion;

import java.util.List;

public final class PermanentOccurrenceHoldException extends RuntimeException {
  private final List<Occurrence> occurrences;

  public PermanentOccurrenceHoldException(List<Occurrence> occurrences, RuntimeException cause) {
    super("Known source occurrences remain permanently held", cause);
    if (occurrences.isEmpty())
      throw new IllegalArgumentException("At least one held occurrence required");
    this.occurrences = List.copyOf(occurrences);
  }

  public List<Occurrence> occurrences() {
    return occurrences;
  }

  public record Occurrence(int exportPosition, int lineCount, String failureType) {}
}
